package com.clipforge.modules

import android.app.Activity
import android.content.Intent
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.media.MediaRecorder
import android.media.audiofx.LoudnessEnhancer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.PlaybackParameters
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.sqrt
import org.json.JSONArray

/**
 * Native Android audio bridge supporting:
 * - Local audio import via SAF (ACTION_OPEN_DOCUMENT for audio MIME types) with persistable URI permissions
 * - On-device AAC voiceover recording via MediaRecorder into app-private storage
 */
class CliporaAudioModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val ioExecutor = Executors.newFixedThreadPool(2)
  private val mainHandler = Handler(Looper.getMainLooper())
  private var pendingAudioPickPromise: Promise? = null
  private var mediaRecorder: MediaRecorder? = null
  private var activeVoiceoverFile: File? = null
  private var recordingStartedAtMs: Long = 0L

  private var audioPreviewPlayer: ExoPlayer? = null
  private var activePreviewUri: String? = null

  // Dedicated audition player for Trending Audio browser preview & portion selection
  private var auditionPlayer: ExoPlayer? = null
  private var auditionUri: String? = null
  private var auditionStartMs: Long = 0L
  private var auditionEndMs: Long = 0L
  private val auditionLoopRunnable =
      object : Runnable {
        override fun run() {
          val player = auditionPlayer ?: return
          if (!player.playWhenReady) {
            return
          }
          if (auditionEndMs > auditionStartMs + 250L && player.currentPosition >= auditionEndMs) {
            player.seekTo(auditionStartMs)
          }
          mainHandler.postDelayed(this, 80L)
        }
      }

  private class LayerChannel(
      val clipId: String,
      val uri: String,
      val player: ExoPlayer,
      var enhancer: LoudnessEnhancer? = null,
      var enhancerSessionId: Int = C.AUDIO_SESSION_ID_UNSET,
      var targetVolume: Float = 1f,
      var failed: Boolean = false,
  )

  // Keyed by clipId (max 3 concurrent) to guarantee zero duplicate playback,
  // zero track-shift reloads, and immediate cleanup on clip removal.
  private val layerChannels = LinkedHashMap<String, LayerChannel>()

  private val activityEventListener: ActivityEventListener =
      object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?,
        ) {
          if (requestCode != REQUEST_CODE_PICK_AUDIO) {
            return
          }
          val promise = pendingAudioPickPromise ?: return
          pendingAudioPickPromise = null

          if (resultCode != Activity.RESULT_OK || data?.data == null) {
            promise.resolve(null)
            return
          }

          val uri = data.data!!
          ioExecutor.execute {
            try {
              try {
                reactContext.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION,
                )
              } catch (_: SecurityException) {
                // Temporary read permission remains valid for the session.
              }

              val map = inspectAudioUri(uri)
              promise.resolve(map)
            } catch (err: Exception) {
              promise.reject("AUDIO_INSPECT_ERROR", err.message, err)
            }
          }
        }
      }

  init {
    reactContext.addActivityEventListener(activityEventListener)
  }

  override fun getName(): String = MODULE_NAME

  override fun invalidate() {
    reactContext.removeActivityEventListener(activityEventListener)
    releaseRecorder(deleteFile = true)
    mainHandler.post {
      releaseAudioPreviewPlayer()
      releaseAuditionPlayer()
      releaseAllLayerPlayers()
    }
    ioExecutor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun pickLocalAudio(promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Active Android activity is unavailable.")
      return
    }
    if (pendingAudioPickPromise != null) {
      promise.reject("PICKER_BUSY", "An audio picker session is already open.")
      return
    }

    pendingAudioPickPromise = promise
    try {
      val intent =
          Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION,
            )
          }
      activity.startActivityForResult(intent, REQUEST_CODE_PICK_AUDIO)
    } catch (err: Exception) {
      pendingAudioPickPromise = null
      promise.reject("AUDIO_PICK_ERROR", err.message ?: "Unable to launch audio picker.", err)
    }
  }

  @ReactMethod
  fun startVoiceoverRecording(promise: Promise) {
    try {
      releaseRecorder(deleteFile = true)

      val dir =
          File(reactContext.cacheDir, "clipora_voiceovers").apply {
            if (!exists()) {
              mkdirs()
            }
          }
      val outFile = File(dir, "voiceover_${System.currentTimeMillis()}.m4a")
      val recorder =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            MediaRecorder(reactContext)
          } else {
            @Suppress("DEPRECATION") MediaRecorder()
          }

      recorder.apply {
        setAudioSource(MediaRecorder.AudioSource.MIC)
        setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
        setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
        setAudioEncodingBitRate(128_000)
        setAudioSamplingRate(44_100)
        setOutputFile(outFile.absolutePath)
        prepare()
        start()
      }

      mediaRecorder = recorder
      activeVoiceoverFile = outFile
      recordingStartedAtMs = System.currentTimeMillis()
      promise.resolve(Uri.fromFile(outFile).toString())
    } catch (err: SecurityException) {
      releaseRecorder(deleteFile = true)
      promise.reject("MIC_PERMISSION_DENIED", "Microphone permission is required.", err)
    } catch (err: Exception) {
      releaseRecorder(deleteFile = true)
      promise.reject(
          "VOICEOVER_START_ERROR",
          err.message ?: "Failed to start voiceover recording.",
          err,
      )
    }
  }

  @ReactMethod
  fun stopVoiceoverRecording(promise: Promise) {
    val recorder = mediaRecorder
    val file = activeVoiceoverFile
    if (recorder == null || file == null) {
      promise.resolve(null)
      return
    }

    try {
      recorder.stop()
      recorder.release()
      mediaRecorder = null
      activeVoiceoverFile = null

      val fallbackDurationMs =
          (System.currentTimeMillis() - recordingStartedAtMs).coerceAtLeast(500L)
      val measuredDurationMs = extractDurationMs(Uri.fromFile(file)) ?: fallbackDurationMs

      val map =
          Arguments.createMap().apply {
            putString("uri", Uri.fromFile(file).toString())
            putString("displayName", "Voiceover ${file.nameWithoutExtension.takeLast(4)}")
            putDouble("durationMs", measuredDurationMs.toDouble())
            putString("mimeType", "audio/mp4")
          }
      promise.resolve(map)
    } catch (err: Exception) {
      releaseRecorder(deleteFile = true)
      promise.reject(
          "VOICEOVER_STOP_ERROR",
          err.message ?: "Failed to finalize voiceover recording.",
          err,
      )
    }
  }

  @ReactMethod
  fun cancelVoiceoverRecording(promise: Promise) {
    releaseRecorder(deleteFile = true)
    promise.resolve(true)
  }

  /**
   * Decodes sampled PCM amplitude peaks across an audio/video URI and caches the
   * normalized waveform array (0.08..1.0) in app-private storage.
   */
  @ReactMethod
  fun extractAudioWaveform(uriString: String, sampleCount: Int, promise: Promise) {
    ioExecutor.execute {
      val safeCount = sampleCount.coerceIn(12, 96)
      try {
        val cacheDir =
            File(reactContext.cacheDir, "clipora_waveforms").apply {
              if (!exists()) {
                mkdirs()
              }
            }
        val cacheFile = File(cacheDir, "${sha256("${uriString}_$safeCount")}.json")
        if (cacheFile.exists() && cacheFile.length() > 2) {
          val arr = JSONArray(cacheFile.readText())
          val result = Arguments.createArray()
          for (i in 0 until arr.length()) {
            result.pushDouble(arr.optDouble(i, 0.25))
          }
          promise.resolve(result)
          return@execute
        }

        val peaks = decodeSampledPeaks(Uri.parse(uriString), safeCount)
        if (peaks.isNotEmpty()) {
          val json = JSONArray()
          val result = Arguments.createArray()
          for (p in peaks) {
            val clamped = p.toDouble().coerceIn(0.08, 1.0)
            json.put(clamped)
            result.pushDouble(clamped)
          }
          cacheFile.writeText(json.toString())
          promise.resolve(result)
        } else {
          promise.resolve(Arguments.createArray())
        }
      } catch (_: Exception) {
        promise.resolve(Arguments.createArray())
      }
    }
  }

  /**
   * Synchronizes a lightweight native ExoPlayer instance for live audio track
   * playback alongside the video preview.
   */
  @ReactMethod
  fun syncAudioPreview(
      uriString: String?,
      positionMs: Double,
      volume: Double,
      isPlaying: Boolean,
  ) {
    mainHandler.post {
      if (uriString.isNullOrBlank() || !isPlaying) {
        audioPreviewPlayer?.playWhenReady = false
        return@post
      }

      val player =
          audioPreviewPlayer
              ?: ExoPlayer.Builder(reactContext).build().also { audioPreviewPlayer = it }

      val targetPosMs = positionMs.toLong().coerceAtLeast(0L)
      if (activePreviewUri != uriString) {
        activePreviewUri = uriString
        player.setMediaItem(MediaItem.fromUri(Uri.parse(uriString)))
        player.prepare()
        player.seekTo(targetPosMs)
      } else if (abs(player.currentPosition - targetPosMs) > 350L) {
        player.seekTo(targetPosMs)
      }

      player.volume = volume.toFloat().coerceIn(0f, 1.5f)
      player.playWhenReady = true
    }
  }

  /**
   * Generates (or retrieves from disk cache) an original CC0 royalty-free WAV audio file
   * for a built-in Trending Audio / SFX catalog track so it supports live preview,
   * real waveform extraction, multi-layer playback, and Media3 export.
   */
  @ReactMethod
  fun ensureCatalogTrackAudio(
      trackId: String,
      bpm: Int,
      durationMs: Int,
      style: String,
      promise: Promise,
  ) {
    ioExecutor.execute {
      try {
        val wavFile =
            CatalogAudioSynthesizer.ensureTrackWav(
                cacheDir = reactContext.cacheDir,
                trackId = trackId,
                bpm = bpm,
                durationMs = durationMs,
                style = style,
            )
        promise.resolve(Uri.fromFile(wavFile).toString())
      } catch (err: Exception) {
        promise.reject(
            "CATALOG_AUDIO_ERROR",
            err.message ?: "Failed to prepare catalog audio track.",
            err,
        )
      }
    }
  }

  /**
   * Starts or resumes audition playback for a Trending Audio track inside [startMs, endMs].
   */
  @ReactMethod
  fun previewAudioTrack(
      uriString: String,
      startMs: Double,
      endMs: Double,
      promise: Promise,
  ) {
    mainHandler.post {
      try {
        val safeStart = startMs.toLong().coerceAtLeast(0L)
        val safeEnd = endMs.toLong().coerceAtLeast(0L)
        auditionStartMs = safeStart
        auditionEndMs = safeEnd

        val player =
            auditionPlayer
                ?: ExoPlayer.Builder(reactContext).build().also { p ->
                  p.repeatMode = Player.REPEAT_MODE_ONE
                  auditionPlayer = p
                }

        if (auditionUri != uriString) {
          auditionUri = uriString
          player.setMediaItem(MediaItem.fromUri(Uri.parse(uriString)))
          player.prepare()
        }
        player.seekTo(safeStart)
        player.volume = 1f
        player.playWhenReady = true
        mainHandler.removeCallbacks(auditionLoopRunnable)
        mainHandler.postDelayed(auditionLoopRunnable, 80L)
        promise.resolve(true)
      } catch (err: Exception) {
        promise.reject("AUDIO_PREVIEW_ERROR", err.message ?: "Unable to preview audio.", err)
      }
    }
  }

  @ReactMethod
  fun pausePreviewAudio() {
    mainHandler.post {
      mainHandler.removeCallbacks(auditionLoopRunnable)
      auditionPlayer?.playWhenReady = false
    }
  }

  @ReactMethod
  fun seekPreviewAudio(positionMs: Double) {
    mainHandler.post {
      val target = positionMs.toLong().coerceAtLeast(0L)
      auditionPlayer?.seekTo(target)
    }
  }

  @ReactMethod
  fun updatePreviewAudioRange(startMs: Double, endMs: Double) {
    mainHandler.post {
      auditionStartMs = startMs.toLong().coerceAtLeast(0L)
      auditionEndMs = endMs.toLong().coerceAtLeast(0L)
      val player = auditionPlayer ?: return@post
      if (player.currentPosition < auditionStartMs ||
          (auditionEndMs > auditionStartMs && player.currentPosition > auditionEndMs)) {
        player.seekTo(auditionStartMs)
      }
    }
  }

  @ReactMethod
  fun getPreviewAudioStatus(promise: Promise) {
    mainHandler.post {
      val player = auditionPlayer
      val map =
          Arguments.createMap().apply {
            putBoolean("isPlaying", player?.isPlaying == true || player?.playWhenReady == true)
            putDouble("positionMs", (player?.currentPosition ?: 0L).toDouble())
            putDouble("durationMs", (player?.duration?.takeIf { it > 0 } ?: 0L).toDouble())
            putString("uri", auditionUri)
          }
      promise.resolve(map)
    }
  }

  @ReactMethod
  fun stopPreviewAudio() {
    mainHandler.post { releaseAuditionPlayer() }
  }

  /**
   * Synchronizes up to 3 concurrent audio layers (music + SFX + voiceover) keyed by clipId,
   * with per-layer speed (PlaybackParameters), live fade/volume envelopes (+ LoudnessEnhancer >100%),
   * tight drift correction (180ms), and automatic teardown of removed/inactive tracks.
   */
  @ReactMethod
  fun syncAudioLayers(layersJson: String, isPlaying: Boolean) {
    mainHandler.post {
      if (!isPlaying) {
        for (channel in layerChannels.values) {
          channel.player.playWhenReady = false
        }
        return@post
      }

      val arr =
          try {
            JSONArray(layersJson)
          } catch (_: Exception) {
            JSONArray()
          }

      val activeCount = minOf(arr.length(), MAX_AUDIO_LAYERS)
      val activeClipIds = HashSet<String>(activeCount)

      for (i in 0 until activeCount) {
        val obj = arr.optJSONObject(i) ?: continue
        val uri = obj.optString("uri", "")
        if (uri.isBlank() || !isLocalFileReadable(uri)) {
          continue
        }
        val clipId = obj.optString("clipId", "").ifBlank { "layer_$i:$uri" }
        val posMs = obj.optDouble("positionMs", 0.0).toLong().coerceAtLeast(0L)
        val vol = obj.optDouble("volume", 1.0).toFloat().coerceIn(0f, 1.5f)
        val speed = obj.optDouble("speed", 1.0).toFloat().coerceIn(0.25f, 4f)

        activeClipIds.add(clipId)

        var channel = layerChannels[clipId]
        if (channel != null && (channel.uri != uri || channel.failed)) {
          releaseSingleLayerChannel(channel)
          layerChannels.remove(clipId)
          channel = null
        }

        if (channel == null) {
          // Enforce hard ceiling of MAX_AUDIO_LAYERS simultaneous ExoPlayers
          while (layerChannels.size >= MAX_AUDIO_LAYERS) {
            val evictKey =
                layerChannels.keys.firstOrNull { it !in activeClipIds }
                    ?: layerChannels.keys.firstOrNull()
                    ?: break
            layerChannels.remove(evictKey)?.let { releaseSingleLayerChannel(it) }
          }

          val player = ExoPlayer.Builder(reactContext).build()
          val created =
              LayerChannel(
                  clipId = clipId,
                  uri = uri,
                  player = player,
                  targetVolume = vol,
              )
          player.addListener(
              object : Player.Listener {
                override fun onAudioSessionIdChanged(audioSessionId: Int) {
                  applyChannelVolume(created, created.targetVolume)
                }

                override fun onPlayerError(error: PlaybackException) {
                  created.failed = true
                  player.playWhenReady = false
                }
              },
          )
          player.setMediaItem(MediaItem.fromUri(Uri.parse(uri)))
          player.prepare()
          player.seekTo(posMs)
          layerChannels[clipId] = created
          channel = created
        } else if (abs(channel.player.currentPosition - posMs) > LAYER_DRIFT_THRESHOLD_MS) {
          channel.player.seekTo(posMs)
        }

        if (!channel.failed) {
          if (abs(channel.player.playbackParameters.speed - speed) > 0.02f) {
            channel.player.playbackParameters = PlaybackParameters(speed)
          }
          applyChannelVolume(channel, vol)
          channel.player.playWhenReady = true
        }
      }

      // Immediately pause any cached channels not currently playing at this timestamp
      for ((id, ch) in layerChannels) {
        if (id !in activeClipIds) {
          ch.player.playWhenReady = false
        }
      }
    }
  }

  /**
   * Immediately releases the native ExoPlayer and AudioEffect for a removed audio clip.
   */
  @ReactMethod
  fun releaseAudioClipPlayer(clipId: String) {
    mainHandler.post {
      layerChannels.remove(clipId)?.let { releaseSingleLayerChannel(it) }
    }
  }

  @ReactMethod
  fun stopAudioPreview() {
    mainHandler.post {
      releaseAudioPreviewPlayer()
      releaseAllLayerPlayers()
    }
  }

  private fun isLocalFileReadable(uriString: String): Boolean {
    if (!uriString.startsWith("file://")) {
      return true
    }
    val path = Uri.parse(uriString).path ?: return false
    val file = File(path)
    return file.exists() && file.length() > 0L
  }

  private fun applyChannelVolume(channel: LayerChannel, volume: Float) {
    channel.targetVolume = volume
    val baseVol = volume.coerceIn(0f, 1f)
    channel.player.volume = baseVol
    val sessionId = channel.player.audioSessionId
    if (volume > 1.01f && sessionId != C.AUDIO_SESSION_ID_UNSET && sessionId > 0) {
      try {
        if (channel.enhancer != null && channel.enhancerSessionId != sessionId) {
          try {
            channel.enhancer?.enabled = false
            channel.enhancer?.release()
          } catch (_: Exception) {}
          channel.enhancer = null
          channel.enhancerSessionId = C.AUDIO_SESSION_ID_UNSET
        }
        val enhancer =
            channel.enhancer
                ?: LoudnessEnhancer(sessionId).also {
                  channel.enhancer = it
                  channel.enhancerSessionId = sessionId
                }
        val gainMb = (2000.0 * log10(volume.toDouble())).toInt().coerceIn(0, 600)
        enhancer.setTargetGain(gainMb)
        enhancer.enabled = true
      } catch (_: Exception) {
        try {
          channel.enhancer?.release()
        } catch (_: Exception) {}
        channel.enhancer = null
        channel.enhancerSessionId = C.AUDIO_SESSION_ID_UNSET
      }
    } else {
      try {
        channel.enhancer?.enabled = false
      } catch (_: Exception) {}
    }
  }

  private fun releaseSingleLayerChannel(channel: LayerChannel) {
    try {
      channel.enhancer?.enabled = false
      channel.enhancer?.release()
    } catch (_: Exception) {}
    channel.enhancer = null
    channel.enhancerSessionId = C.AUDIO_SESSION_ID_UNSET
    try {
      channel.player.playWhenReady = false
      channel.player.stop()
      channel.player.release()
    } catch (_: Exception) {}
  }

  private fun releaseAuditionPlayer() {
    mainHandler.removeCallbacks(auditionLoopRunnable)
    auditionPlayer?.let { p ->
      p.playWhenReady = false
      p.stop()
      p.release()
    }
    auditionPlayer = null
    auditionUri = null
    auditionStartMs = 0L
    auditionEndMs = 0L
  }

  private fun releaseAllLayerPlayers() {
    for (channel in layerChannels.values) {
      releaseSingleLayerChannel(channel)
    }
    layerChannels.clear()
  }

  private fun releaseAudioPreviewPlayer() {
    audioPreviewPlayer?.let { p ->
      p.playWhenReady = false
      p.stop()
      p.release()
    }
    audioPreviewPlayer = null
    activePreviewUri = null
  }

  private fun decodeSampledPeaks(uri: Uri, bucketCount: Int): FloatArray {
    val extractor = MediaExtractor()
    var codec: MediaCodec? = null
    try {
      extractor.setDataSource(reactContext, uri, null)
      var audioTrackIdx = -1
      var format: MediaFormat? = null
      for (i in 0 until extractor.trackCount) {
        val f = extractor.getTrackFormat(i)
        val mime = f.getString(MediaFormat.KEY_MIME) ?: ""
        if (mime.startsWith("audio/")) {
          audioTrackIdx = i
          format = f
          break
        }
      }
      if (audioTrackIdx < 0 || format == null) {
        return FloatArray(0)
      }
      val mime = format.getString(MediaFormat.KEY_MIME) ?: return FloatArray(0)
      val durationUs =
          if (format.containsKey(MediaFormat.KEY_DURATION)) {
            format.getLong(MediaFormat.KEY_DURATION)
          } else {
            0L
          }
      if (durationUs <= 0L) {
        return FloatArray(0)
      }

      extractor.selectTrack(audioTrackIdx)

      val rawPeaks = FloatArray(bucketCount) { 0.1f }
      val stepUs = (durationUs / bucketCount.coerceAtLeast(1)).coerceAtLeast(10_000L)

      // Uncompressed PCM/WAV files ("audio/raw") have no MediaCodec decoder on Android:
      // sample 16-bit PCM amplitudes directly from MediaExtractor.
      if (mime.equals(MediaFormat.MIMETYPE_AUDIO_RAW, ignoreCase = true)) {
        val pcmBuf = java.nio.ByteBuffer.allocate(8192).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        for (b in 0 until bucketCount) {
          val targetUs = (b * stepUs).coerceIn(0L, durationUs - 1L)
          extractor.seekTo(targetUs, MediaExtractor.SEEK_TO_CLOSEST_SYNC)
          var sumSquares = 0.0
          var sampleTotal = 0
          for (chunk in 0 until 2) {
            pcmBuf.clear()
            val bytesRead = extractor.readSampleData(pcmBuf, 0)
            if (bytesRead <= 0) {
              break
            }
            pcmBuf.limit(bytesRead)
            val shortBuf = pcmBuf.asShortBuffer()
            val count = minOf(shortBuf.remaining(), 1024)
            for (s in 0 until count) {
              val norm = shortBuf.get(s) / 32768.0
              sumSquares += norm * norm
              sampleTotal += 1
            }
            extractor.advance()
          }
          if (sampleTotal > 0) {
            rawPeaks[b] = sqrt(sumSquares / sampleTotal).toFloat()
          }
        }
        val maxPeak = rawPeaks.maxOrNull()?.coerceAtLeast(0.05f) ?: 1f
        return FloatArray(bucketCount) { i ->
          (0.12f + (rawPeaks[i] / maxPeak) * 0.88f).coerceIn(0.1f, 1.0f)
        }
      }

      codec = MediaCodec.createDecoderByType(mime)
      codec.configure(format, null, null, 0)
      codec.start()

      val bufferInfo = MediaCodec.BufferInfo()

      for (b in 0 until bucketCount) {
        val targetUs = (b * stepUs).coerceIn(0L, durationUs - 1L)
        extractor.seekTo(targetUs, MediaExtractor.SEEK_TO_CLOSEST_SYNC)
        codec.flush()

        var sumSquares = 0.0
        var sampleTotal = 0
        var framesRead = 0

        while (framesRead < 3) {
          val inIdx = codec.dequeueInputBuffer(8_000L)
          if (inIdx >= 0) {
            val inBuf = codec.getInputBuffer(inIdx) ?: break
            val size = extractor.readSampleData(inBuf, 0)
            if (size < 0) {
              codec.queueInputBuffer(inIdx, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              break
            } else {
              codec.queueInputBuffer(inIdx, 0, size, extractor.sampleTime, 0)
              extractor.advance()
            }
          }

          val outIdx = codec.dequeueOutputBuffer(bufferInfo, 8_000L)
          if (outIdx >= 0) {
            val outBuf = codec.getOutputBuffer(outIdx)
            if (outBuf != null && bufferInfo.size > 0) {
              outBuf.position(bufferInfo.offset)
              outBuf.limit(bufferInfo.offset + bufferInfo.size)
              val shortBuf = outBuf.asShortBuffer()
              val count = minOf(shortBuf.remaining(), 1024)
              for (s in 0 until count) {
                val norm = shortBuf.get(s) / 32768.0
                sumSquares += norm * norm
                sampleTotal += 1
              }
            }
            codec.releaseOutputBuffer(outIdx, false)
            framesRead += 1
            if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
              break
            }
          } else if (outIdx == MediaCodec.INFO_TRY_AGAIN_LATER) {
            framesRead += 1
          }
        }

        if (sampleTotal > 0) {
          val rms = sqrt(sumSquares / sampleTotal).toFloat()
          rawPeaks[b] = rms
        }
      }

      val maxPeak = rawPeaks.maxOrNull()?.coerceAtLeast(0.05f) ?: 1f
      return FloatArray(bucketCount) { i ->
        (0.12f + (rawPeaks[i] / maxPeak) * 0.88f).coerceIn(0.1f, 1.0f)
      }
    } catch (_: Exception) {
      return FloatArray(0)
    } finally {
      try {
        codec?.stop()
        codec?.release()
      } catch (_: Exception) {
        // Ignore cleanup errors.
      }
      try {
        extractor.release()
      } catch (_: Exception) {
        // Ignore cleanup errors.
      }
    }
  }

  private fun sha256(input: String): String {
    val bytes = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
    return bytes.joinToString("") { "%02x".format(it) }
  }

  private fun releaseRecorder(deleteFile: Boolean) {
    try {
      mediaRecorder?.reset()
      mediaRecorder?.release()
    } catch (_: Exception) {
      // Ignore cleanup errors on already-stopped recorder.
    }
    mediaRecorder = null
    if (deleteFile) {
      activeVoiceoverFile?.delete()
    }
    activeVoiceoverFile = null
  }

  private fun inspectAudioUri(uri: Uri) =
      Arguments.createMap().apply {
        val resolver = reactContext.contentResolver
        var displayName = uri.lastPathSegment ?: "Imported Audio"
        resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
          if (cursor.moveToFirst()) {
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0) {
              displayName = cursor.getString(idx) ?: displayName
            }
          }
        }
        val durationMs = extractDurationMs(uri) ?: 10_000L
        putString("uri", uri.toString())
        putString("displayName", displayName)
        putDouble("durationMs", durationMs.toDouble())
        putString("mimeType", resolver.getType(uri) ?: "audio/mpeg")
      }

  private fun extractDurationMs(uri: Uri): Long? {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(reactContext, uri)
      retriever
          .extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
          ?.toLongOrNull()
          ?.takeIf { it > 0L }
    } catch (_: Exception) {
      null
    } finally {
      retriever.release()
    }
  }

  companion object {
    const val MODULE_NAME = "CliporaAudio"
    private const val REQUEST_CODE_PICK_AUDIO = 40918
    private const val MAX_AUDIO_LAYERS = 3
    private const val LAYER_DRIFT_THRESHOLD_MS = 180L
  }
}
