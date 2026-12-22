package com.clipforge.preview

import android.content.Context
import android.media.MediaFormat
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.widget.FrameLayout
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.SeekParameters
import androidx.media3.exoplayer.video.VideoFrameMetadataListener
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import kotlin.math.abs
import kotlin.math.log10

/**
 * Hardware-accelerated Jetpack Media3 ExoPlayer surface view hosted inside React Native.
 *
 * Performance & frame-accurate scrubbing architecture:
 * - Seek-in-flight pipelining: never cancels an in-progress MediaCodec decode with overlapping
 *   seeks. Incoming scrub timestamps coalesce into `latestQueuedSeekMs` and dispatch immediately
 *   the moment the hardware decoder finishes rendering the active frame.
 * - Adaptive SeekParameters: fine continuous scrubbing uses ±16ms frame-accurate seeking for true
 *   real-time frame-by-frame preview; large rapid jumps use CLOSEST_SYNC followed by a 95ms exact
 *   frame settle so the resting preview always matches the playhead.
 * - Zero-drift playback handoff: starting playback snaps to the exact scrubbed position and lets
 *   ExoPlayer's internal clock drive frames uninterrupted.
 */
@OptIn(UnstableApi::class)
class CliporaPreviewView(context: Context) : FrameLayout(context) {

  private val mainHandler = Handler(Looper.getMainLooper())

  private val playerView: PlayerView =
      PlayerView(context).apply {
        useController = false
        resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
        setKeepContentOnPlayerReset(true)
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
      }

  private var exoPlayer: ExoPlayer? = null
  private var loudnessEnhancer: LoudnessEnhancer? = null
  private var loudnessEnhancerSessionId: Int = C.AUDIO_SESSION_ID_UNSET
  private var currentUri: String? = null
  @Volatile private var isPaused: Boolean = true
  private var isActive: Boolean = true
  private var currentVolume: Float = 1f
  private var currentSpeed: Float = 1f

  private var pendingSeekMs: Long? = null
  private var latestQueuedSeekMs: Long? = null
  private var lastRequestedSeekMs: Long = -1L
  private var lastCommittedSeekMs: Long = -1L
  private var lastSeekUptimeMs: Long = 0L
  @Volatile private var isSeekInFlight: Boolean = false
  private var lastSeekUsedSyncApprox: Boolean = false

  private val seekCompletionTimeoutRunnable = Runnable {
    onSeekFrameCompleted()
  }

  private val exactSettleRunnable = Runnable {
    if (!isPaused || !lastSeekUsedSyncApprox) {
      return@Runnable
    }
    val settleTarget = latestQueuedSeekMs ?: lastRequestedSeekMs
    if (settleTarget < 0L) {
      return@Runnable
    }
    if (isSeekInFlight) {
      latestQueuedSeekMs = settleTarget
      return@Runnable
    }
    dispatchSeek(settleTarget, forceExact = true)
  }

  private val playerListener =
      object : Player.Listener {
        override fun onPlaybackStateChanged(playbackState: Int) {
          if (playbackState == Player.STATE_READY && isSeekInFlight) {
            onSeekFrameCompleted()
          }
        }

        override fun onRenderedFirstFrame() {
          if (isSeekInFlight) {
            onSeekFrameCompleted()
          }
        }

        override fun onAudioSessionIdChanged(audioSessionId: Int) {
          applyVolumeToPlayer(exoPlayer, audioSessionId)
        }

        override fun onPlayerError(error: PlaybackException) {
          // Recover cleanly from transient decode/source errors without crashing UI
          resetScrubPipeline()
        }
      }

  private val frameMetadataListener =
      VideoFrameMetadataListener { _: Long, _: Long, _: Format, _: MediaFormat? ->
        if (isPaused && isSeekInFlight) {
          mainHandler.post { onSeekFrameCompleted() }
        }
      }

  init {
    addView(playerView)
  }

  private fun ensurePlayer(): ExoPlayer {
    val existing = exoPlayer
    if (existing != null) {
      return existing
    }
    val created =
        ExoPlayer.Builder(context).build().apply {
          repeatMode = Player.REPEAT_MODE_OFF
          setSeekParameters(if (isPaused) FRAME_ACCURATE_SEEK_PARAMS else SeekParameters.EXACT)
          playWhenReady = !isPaused
          volume = currentVolume.coerceIn(0f, 1f)
          playbackParameters = PlaybackParameters(currentSpeed)
          addListener(playerListener)
          setVideoFrameMetadataListener(frameMetadataListener)
        }
    exoPlayer = created
    playerView.player = created
    applyVolumeToPlayer(created, created.audioSessionId)
    return created
  }

  fun setActive(active: Boolean) {
    if (isActive == active) {
      return
    }
    isActive = active
    if (!active) {
      val savedPos = exoPlayer?.currentPosition ?: pendingSeekMs ?: lastRequestedSeekMs.takeIf { it >= 0L }
      val savedUri = currentUri
      releasePlayerInternal(clearUri = false)
      currentUri = savedUri
      if (savedPos != null && savedPos > 0L) {
        pendingSeekMs = savedPos
      }
    } else if (!currentUri.isNullOrBlank()) {
      val uriToRestore = currentUri
      currentUri = null
      setSourceUri(uriToRestore)
    }
  }

  fun setSourceUri(uriString: String?) {
    if (uriString == currentUri && (exoPlayer != null || !isActive)) {
      return
    }
    currentUri = uriString
    resetScrubPipeline()
    lastCommittedSeekMs = -1L
    if (uriString.isNullOrBlank()) {
      exoPlayer?.stop()
      exoPlayer?.clearMediaItems()
      pendingSeekMs = null
      lastRequestedSeekMs = -1L
      return
    }
    if (!isActive) {
      return
    }
    val player = ensurePlayer()
    player.setMediaItem(MediaItem.fromUri(Uri.parse(uriString)))
    player.prepare()
    val initialSeek = pendingSeekMs ?: lastRequestedSeekMs.takeIf { it > 0L }
    pendingSeekMs = null
    if (initialSeek != null) {
      dispatchSeek(initialSeek, forceExact = true)
    }
    player.playWhenReady = !isPaused
  }

  fun setPaused(paused: Boolean) {
    if (isPaused == paused) {
      return
    }
    isPaused = paused
    val player = exoPlayer ?: return
    if (!paused) {
      val resumeTarget = latestQueuedSeekMs ?: pendingSeekMs ?: lastRequestedSeekMs.takeIf { it >= 0L }
      resetScrubPipeline()
      pendingSeekMs = null
      player.setSeekParameters(SeekParameters.EXACT)
      if (resumeTarget != null && abs(player.currentPosition - resumeTarget) > RESUME_SYNC_THRESHOLD_MS) {
        player.seekTo(resumeTarget)
        lastCommittedSeekMs = resumeTarget
        lastSeekUptimeMs = SystemClock.uptimeMillis()
      }
      player.playWhenReady = true
    } else {
      player.playWhenReady = false
      resetScrubPipeline()
      player.setSeekParameters(FRAME_ACCURATE_SEEK_PARAMS)
      lastCommittedSeekMs = player.currentPosition
    }
  }

  fun seekToPosition(positionMs: Long) {
    val clamped = positionMs.coerceAtLeast(0L)
    lastRequestedSeekMs = clamped
    val player = exoPlayer
    if (player == null) {
      pendingSeekMs = clamped
      return
    }

    if (!isPaused) {
      // While playing, let ExoPlayer's own clock render frames smoothly; only jump on real drifts/loops.
      if (abs(player.currentPosition - clamped) > PLAYING_DRIFT_SEEK_THRESHOLD_MS) {
        player.setSeekParameters(SeekParameters.EXACT)
        player.seekTo(clamped)
        lastCommittedSeekMs = clamped
        lastSeekUptimeMs = SystemClock.uptimeMillis()
      }
      return
    }

    // While paused/scrubbing, allow micro-deltas down to ~1 frame (and always allow exact 0ms).
    if (clamped > 0L &&
        lastCommittedSeekMs >= 0L &&
        abs(lastCommittedSeekMs - clamped) < SCRUB_MIN_DELTA_MS &&
        latestQueuedSeekMs == null) {
      return
    }

    if (isSeekInFlight) {
      // Coalesce to the freshest finger position without cancelling the active hardware decode.
      latestQueuedSeekMs = clamped
      return
    }

    dispatchSeek(clamped, forceExact = false)
  }

  private fun dispatchSeek(targetMs: Long, forceExact: Boolean) {
    val player = exoPlayer ?: return
    if (!forceExact &&
        targetMs > 0L &&
        abs(player.currentPosition - targetMs) < SCRUB_MIN_DELTA_MS) {
      lastCommittedSeekMs = targetMs
      return
    }

    val nowUptime = SystemClock.uptimeMillis()
    val elapsedSinceLastSeekMs =
        if (lastSeekUptimeMs > 0L) (nowUptime - lastSeekUptimeMs) else Long.MAX_VALUE
    val deltaMs =
        if (lastCommittedSeekMs >= 0L) abs(targetMs - lastCommittedSeekMs) else Long.MAX_VALUE
    val useFastSync =
        !forceExact &&
            isPaused &&
            deltaMs > FAST_SCRUB_DELTA_MS &&
            elapsedSinceLastSeekMs < FAST_SWEEP_WINDOW_MS

    val seekParams =
        when {
          !isPaused || forceExact -> SeekParameters.EXACT
          useFastSync -> SeekParameters.CLOSEST_SYNC
          else -> FRAME_ACCURATE_SEEK_PARAMS
        }

    mainHandler.removeCallbacks(exactSettleRunnable)
    mainHandler.removeCallbacks(seekCompletionTimeoutRunnable)

    lastSeekUsedSyncApprox = useFastSync
    isSeekInFlight = isPaused
    lastCommittedSeekMs = targetMs
    lastSeekUptimeMs = nowUptime

    player.setSeekParameters(seekParams)
    player.seekTo(targetMs)

    if (isPaused) {
      mainHandler.postDelayed(seekCompletionTimeoutRunnable, SEEK_COMPLETION_TIMEOUT_MS)
      if (useFastSync) {
        mainHandler.postDelayed(exactSettleRunnable, EXACT_SETTLE_DELAY_MS)
      }
    }
  }

  private fun onSeekFrameCompleted() {
    if (!isSeekInFlight) {
      return
    }
    isSeekInFlight = false
    mainHandler.removeCallbacks(seekCompletionTimeoutRunnable)

    if (!isPaused) {
      latestQueuedSeekMs = null
      return
    }

    val nextTarget = latestQueuedSeekMs
    if (nextTarget != null) {
      latestQueuedSeekMs = null
      dispatchSeek(nextTarget, forceExact = false)
    }
  }

  private fun resetScrubPipeline() {
    mainHandler.removeCallbacks(seekCompletionTimeoutRunnable)
    mainHandler.removeCallbacks(exactSettleRunnable)
    isSeekInFlight = false
    latestQueuedSeekMs = null
    lastSeekUsedSyncApprox = false
  }

  fun setVolumeLevel(volume: Float) {
    val clamped = volume.coerceIn(0f, 1.5f)
    currentVolume = clamped
    val player = exoPlayer ?: return
    applyVolumeToPlayer(player, player.audioSessionId)
  }

  private fun applyVolumeToPlayer(player: ExoPlayer?, audioSessionId: Int) {
    if (player == null) {
      return
    }
    val baseVol = currentVolume.coerceIn(0f, 1f)
    player.volume = baseVol
    if (currentVolume > 1.01f && audioSessionId != C.AUDIO_SESSION_ID_UNSET && audioSessionId > 0) {
      try {
        if (loudnessEnhancer != null && loudnessEnhancerSessionId != audioSessionId) {
          releaseLoudnessEnhancer()
        }
        val enhancer =
            loudnessEnhancer
                ?: LoudnessEnhancer(audioSessionId).also {
                  loudnessEnhancer = it
                  loudnessEnhancerSessionId = audioSessionId
                }
        // Gain in millibels: 2000 * log10(gain) -> 1.5x ≈ +352 mB
        val gainMb = (2000.0 * log10(currentVolume.toDouble())).toInt().coerceIn(0, 600)
        enhancer.setTargetGain(gainMb)
        enhancer.enabled = true
      } catch (_: Exception) {
        releaseLoudnessEnhancer()
      }
    } else {
      loudnessEnhancer?.let {
        try {
          it.enabled = false
        } catch (_: Exception) {
          // Ignore AudioEffect state errors
        }
      }
    }
  }

  private fun releaseLoudnessEnhancer() {
    try {
      loudnessEnhancer?.enabled = false
      loudnessEnhancer?.release()
    } catch (_: Exception) {
      // Ignore cleanup errors
    }
    loudnessEnhancer = null
    loudnessEnhancerSessionId = C.AUDIO_SESSION_ID_UNSET
  }

  fun setPlaybackSpeed(speed: Float) {
    val clamped = speed.coerceIn(0.25f, 4f)
    if (currentSpeed == clamped) {
      return
    }
    currentSpeed = clamped
    exoPlayer?.playbackParameters = PlaybackParameters(currentSpeed)
  }

  fun releasePlayer() {
    releasePlayerInternal(clearUri = true)
  }

  private fun releasePlayerInternal(clearUri: Boolean) {
    resetScrubPipeline()
    releaseLoudnessEnhancer()
    playerView.player = null
    exoPlayer?.let { player ->
      player.removeListener(playerListener)
      player.clearVideoFrameMetadataListener(frameMetadataListener)
      player.release()
    }
    exoPlayer = null
    lastCommittedSeekMs = -1L
    if (clearUri) {
      currentUri = null
      pendingSeekMs = null
      lastRequestedSeekMs = -1L
    }
  }

  override fun onDetachedFromWindow() {
    releasePlayer()
    super.onDetachedFromWindow()
  }

  companion object {
    // ±16ms tolerance = exact single-frame precision at 30fps and 60fps
    private val FRAME_ACCURATE_SEEK_PARAMS = SeekParameters(16_000L, 16_000L)
    private const val SCRUB_MIN_DELTA_MS = 16L
    private const val FAST_SCRUB_DELTA_MS = 850L
    private const val FAST_SWEEP_WINDOW_MS = 180L
    private const val SEEK_COMPLETION_TIMEOUT_MS = 120L
    private const val EXACT_SETTLE_DELAY_MS = 95L
    private const val RESUME_SYNC_THRESHOLD_MS = 35L
    private const val PLAYING_DRIFT_SEEK_THRESHOLD_MS = 240L
  }
}
