package com.clipforge.modules

import android.content.ContentValues
import android.content.Intent
import android.media.MediaCodecList
import android.media.MediaFormat
import android.net.Uri
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.annotation.OptIn
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.SonicAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.SpeedChangeEffect
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import com.clipforge.rendering.AudioFxPcmProcessor
import com.clipforge.rendering.ClipTransformMatrixEffect
import com.clipforge.rendering.CliporaMaskRenderer
import com.clipforge.rendering.CliporaMediaEffects
import com.clipforge.rendering.DuckingAudioProcessor
import com.clipforge.rendering.KeyframeTrackEvaluator
import com.clipforge.rendering.SpeedRampProvider
import com.clipforge.rendering.StaticFullFrameOverlay
import com.clipforge.rendering.TransitionTintOverlay
import com.clipforge.rendering.VolumeFadeAudioProcessor
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileInputStream
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Native Android export engine backed by Jetpack Media3 Transformer,
 * hardware MediaCodec capability inspection, and Android MediaStore gallery saving.
 */
@OptIn(UnstableApi::class)
class CliporaExportModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val ioExecutor = Executors.newSingleThreadExecutor()

  private var activeTransformer: Transformer? = null
  private var activeOutputFile: File? = null
  private var activeExportPromise: Promise? = null
  private var progressRunnable: Runnable? = null
  private var exportStartedAtMs: Long = 0L
  private var currentStatus: String = "idle"
  private var currentProgress: Double = 0.0

  override fun getName(): String = MODULE_NAME

  override fun invalidate() {
    mainHandler.post { cancelInternal() }
    ioExecutor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {
    // Required for NativeEventEmitter compatibility.
  }

  @ReactMethod
  fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Int) {
    // Required for NativeEventEmitter compatibility.
  }

  @ReactMethod
  fun getDeviceExportCapabilities(promise: Promise) {
    ioExecutor.execute {
      try {
        var maxWidth = 1920
        var maxHeight = 1080
        var supports60Fps = true

        val codecList = MediaCodecList(MediaCodecList.REGULAR_CODECS)
        for (info in codecList.codecInfos) {
          if (!info.isEncoder) {
            continue
          }
          if (!info.supportedTypes.any { it.equals(MediaFormat.MIMETYPE_VIDEO_AVC, ignoreCase = true) }) {
            continue
          }
          val caps = info.getCapabilitiesForType(MediaFormat.MIMETYPE_VIDEO_AVC).videoCapabilities
          if (caps != null) {
            maxWidth = maxOf(maxWidth, caps.supportedWidths.upper)
            maxHeight = maxOf(maxHeight, caps.supportedHeights.upper)
            supports60Fps = caps.supportedFrameRates.upper >= 60
          }
        }

        val maxDim = maxOf(maxWidth, maxHeight)
        val result =
            Arguments.createMap().apply {
              putInt("maxWidth", maxWidth)
              putInt("maxHeight", maxHeight)
              putBoolean("supports2K", maxDim >= 2560)
              putBoolean("supports4K", maxDim >= 3840)
              putBoolean("supports60Fps", supports60Fps)
            }
        promise.resolve(result)
      } catch (_: Exception) {
        val fallback =
            Arguments.createMap().apply {
              putInt("maxWidth", 1920)
              putInt("maxHeight", 1080)
              putBoolean("supports2K", false)
              putBoolean("supports4K", false)
              putBoolean("supports60Fps", true)
            }
        promise.resolve(fallback)
      }
    }
  }

  @ReactMethod
  fun getExportStatus(promise: Promise) {
    val map =
        Arguments.createMap().apply {
          putString("state", currentStatus)
          putDouble("progress", currentProgress)
          putString("outputPath", activeOutputFile?.absolutePath)
        }
    promise.resolve(map)
  }

  @ReactMethod
  fun exportProject(configJson: String, promise: Promise) {
    mainHandler.post {
      if (activeTransformer != null) {
        promise.reject("EXPORT_BUSY", "An export is already in progress.")
        return@post
      }

      try {
        val root = JSONObject(configJson)
        val aspectRatioStr = root.optString("aspectRatio", "9:16")
        val targetShortSide = root.optInt("targetHeight", 1080).coerceIn(480, 2160)
        val (outputWidth, outputHeight) =
            resolveExportDimensions(aspectRatioStr, targetShortSide)
        val targetFrameRate = root.optInt("frameRate", 30).coerceIn(24, 60)
        val bitrateMbps = root.optDouble("bitrateMbps", 10.0).coerceIn(2.0, 50.0)
        val exportCodec = root.optString("codec", "h264").lowercase()
        val audioOnly = root.optBoolean("audioOnly", false)
        val clipsArray = root.optJSONArray("clips")
        val overlaysArray = root.optJSONArray("overlays")
        val audioClipsArray = root.optJSONArray("audioClips")
        val duckWindows = parseDuckingWindows(root.optJSONArray("duckingWindows"))

        val editedItems = mutableListOf<EditedMediaItem>()
        var totalVideoDurationMs = 0L

        if (clipsArray != null) {
          for (i in 0 until clipsArray.length()) {
            val clip = clipsArray.getJSONObject(i)
            val uriStr = clip.optString("uri", "")
            if (uriStr.isBlank()) {
              continue
            }
            val startMs = clip.optLong("sourceStartMs", 0L).coerceAtLeast(0L)
            val endMs = clip.optLong("sourceEndMs", 0L)
            val timelineDurationMs = clip.optLong("timelineDurationMs", 3000L).coerceAtLeast(400L)
            val speed = clip.optDouble("playbackSpeed", 1.0).toFloat().coerceIn(0.25f, 4.0f)
            val speedRamp = clip.optString("speedRamp", "none")
            val volume = clip.optDouble("volume", 1.0).toFloat().coerceIn(0f, 1.5f)
            val isMuted = clip.optBoolean("isMuted", false) || volume <= 0.001f
            val fadeInMs = clip.optLong("fadeInMs", 0L).coerceAtLeast(0L)
            val fadeOutMs = clip.optLong("fadeOutMs", 0L).coerceAtLeast(0L)
            val positionX = clip.optDouble("positionX", 0.0).toFloat()
            val positionY = clip.optDouble("positionY", 0.0).toFloat()
            val rotationDeg = clip.optInt("rotationDeg", 0)
            val scale = clip.optDouble("scale", 1.0).toFloat().coerceIn(0.2f, 4.0f)
            val flipH = clip.optBoolean("flipH", false)
            val flipV = clip.optBoolean("flipV", false)
            val colorGradingObj = clip.optJSONObject("colorGrading")
            val maskObj = clip.optJSONObject("mask")
            val transitionObj = clip.optJSONObject("transitionIn")
            val clipKeyframes = KeyframeTrackEvaluator.parseKeyframes(clip.optJSONArray("keyframes"))
            val mediaType = clip.optString("type", "video")
            val filterId = clip.optString("filterId", "none")
            val filterIntensity = clip.optDouble("filterIntensity", 0.0).toFloat()
            val effectId = clip.optString("effectId", "none")
            val effectIntensity = clip.optDouble("effectIntensity", 0.0).toFloat()
            val audioFxId = clip.optString("audioFx", "none")

            val transitionType = transitionObj?.optString("type", "none") ?: "none"
            val transitionDurationMs = transitionObj?.optLong("durationMs", 0L)?.coerceAtLeast(0L) ?: 0L

            val mediaItemBuilder = MediaItem.Builder().setUri(Uri.parse(uriStr))
            if (mediaType == "video" && endMs > startMs) {
              mediaItemBuilder.setClippingConfiguration(
                  MediaItem.ClippingConfiguration.Builder()
                      .setStartPositionMs(startMs)
                      .setEndPositionMs(endMs)
                      .build(),
              )
            }

            val videoEffects =
                mutableListOf<Effect>(
                    Presentation.createForWidthAndHeight(
                        outputWidth,
                        outputHeight,
                        Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP,
                    ),
                )
            val hasMatrixTransform =
                rotationDeg != 0 ||
                    kotlin.math.abs(scale - 1.0f) > 0.02f ||
                    kotlin.math.abs(positionX) > 0.005f ||
                    kotlin.math.abs(positionY) > 0.005f ||
                    flipH ||
                    flipV ||
                    clipKeyframes.isNotEmpty() ||
                    transitionType in listOf("slideLeft", "zoomIn", "whipBlur", "cube3d")
            if (hasMatrixTransform) {
              videoEffects.add(
                  ClipTransformMatrixEffect(
                      basePosX = positionX,
                      basePosY = positionY,
                      baseScale = scale,
                      flipH = flipH,
                      flipV = flipV,
                      baseRotationDeg = rotationDeg.toFloat(),
                      keyframes = clipKeyframes,
                      transitionType = transitionType,
                      transitionDurationMs = transitionDurationMs,
                  ),
              )
            }
            if (mediaType == "video") {
              if (speedRamp != "none" && speedRamp.isNotBlank()) {
                val srcSpanUs = ((endMs - startMs).coerceAtLeast(timelineDurationMs)) * 1000L
                videoEffects.add(
                    SpeedChangeEffect(SpeedRampProvider(speedRamp, srcSpanUs, speed)),
                )
              } else if (kotlin.math.abs(speed - 1.0f) > 0.02f) {
                videoEffects.add(SpeedChangeEffect(speed))
              }
            }
            videoEffects.addAll(
                CliporaMediaEffects.buildColorGradingEffects(colorGradingObj),
            )
            videoEffects.addAll(
                CliporaMediaEffects.buildColorAndVisualEffects(
                    filterId = filterId,
                    filterIntensity = filterIntensity,
                    effectId = effectId,
                    effectIntensity = effectIntensity,
                    outputWidth = outputWidth,
                    outputHeight = outputHeight,
                ),
            )
            if (maskObj != null) {
              val maskShape = maskObj.optString("shape", "none")
              val maskSize = maskObj.optDouble("size", 0.85).toFloat()
              val maskBmp =
                  CliporaMaskRenderer.createMaskOverlayBitmap(
                      maskShape,
                      maskSize,
                      outputWidth,
                      outputHeight,
                  )
              if (maskBmp != null) {
                videoEffects.add(OverlayEffect(listOf(StaticFullFrameOverlay(maskBmp, 1f))))
              }
            }
            if (transitionDurationMs > 0L) {
              when (transitionType) {
                "fade" ->
                    videoEffects.add(
                        OverlayEffect(
                            listOf(
                                TransitionTintOverlay(
                                    android.graphics.Color.BLACK,
                                    transitionDurationMs,
                                    0.95f,
                                ),
                            ),
                        ),
                    )
                "flashWhite" ->
                    videoEffects.add(
                        OverlayEffect(
                            listOf(
                                TransitionTintOverlay(
                                    android.graphics.Color.WHITE,
                                    transitionDurationMs,
                                    0.88f,
                                ),
                            ),
                        ),
                    )
              }
            }

            val audioProcessors = mutableListOf<AudioProcessor>()
            if (!isMuted && mediaType == "video") {
              if (kotlin.math.abs(speed - 1.0f) > 0.02f) {
                audioProcessors.add(SonicAudioProcessor().apply { setSpeed(speed) })
              }
              if (audioFxId != "none" && audioFxId.isNotBlank()) {
                audioProcessors.add(AudioFxPcmProcessor(audioFxId))
              }
              if (kotlin.math.abs(volume - 1.0f) > 0.02f || fadeInMs > 0L || fadeOutMs > 0L) {
                audioProcessors.add(
                    VolumeFadeAudioProcessor(
                        volume = volume,
                        fadeInMs = fadeInMs,
                        fadeOutMs = fadeOutMs,
                        clipDurationMs = timelineDurationMs,
                    ),
                )
              }
            }

            val editedBuilder =
                EditedMediaItem.Builder(mediaItemBuilder.build())
                    .setRemoveVideo(audioOnly)
                    .setRemoveAudio(isMuted)
                    .setEffects(Effects(audioProcessors, if (audioOnly) emptyList() else videoEffects))

            if (mediaType == "image") {
              val durUs = timelineDurationMs * 1000L
              editedBuilder.setDurationUs(durUs).setFrameRate(targetFrameRate)
            }

            editedItems.add(editedBuilder.build())
            totalVideoDurationMs += timelineDurationMs
          }
        }

        if (editedItems.isEmpty()) {
          promise.reject("NO_MEDIA_CLIPS", "Add at least one video or photo clip before exporting.")
          return@post
        }

        val exportDir =
            File(reactContext.cacheDir, "clipora_exports").apply {
              if (!exists()) {
                mkdirs()
              }
            }
        // Auto-prune temp exports older than 24 hours to protect device storage
        val staleCutoffMs = System.currentTimeMillis() - 24L * 60L * 60L * 1000L
        exportDir.listFiles()?.forEach { f ->
          if (f.isFile && f.lastModified() < staleCutoffMs) {
            f.delete()
          }
        }
        val fileExt = if (audioOnly) "m4a" else "mp4"
        val outFile = File(exportDir, "Clipforge_${System.currentTimeMillis()}.$fileExt")

        val encoderFactory =
            DefaultEncoderFactory.Builder(reactContext)
                .setRequestedVideoEncoderSettings(
                    VideoEncoderSettings.Builder()
                        .setBitrate((bitrateMbps * 1_000_000.0).toInt())
                        .build(),
                )
                .build()

        val transformerBuilder =
            Transformer.Builder(reactContext)
                .setEncoderFactory(encoderFactory)
                .setAudioMimeType(MimeTypes.AUDIO_AAC)
        if (!audioOnly) {
          transformerBuilder.setVideoMimeType(
              if (exportCodec == "hevc" || exportCodec == "h265") {
                MimeTypes.VIDEO_H265
              } else {
                MimeTypes.VIDEO_H264
              },
          )
        }

        val transformer =
            transformerBuilder
                .addListener(
                    object : Transformer.Listener {
                      override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                        stopProgressPolling()
                        currentStatus = "completed"
                        currentProgress = 1.0
                        val fileBytes = outFile.length()
                        val payload =
                            Arguments.createMap().apply {
                              putString("outputPath", outFile.absolutePath)
                              putString("outputUri", Uri.fromFile(outFile).toString())
                              putDouble("fileSizeBytes", fileBytes.toDouble())
                            }
                        emitEvent("onExportCompleted", payload)
                        activeExportPromise?.resolve(
                            Arguments.createMap().apply {
                              putString("outputPath", outFile.absolutePath)
                              putString("outputUri", Uri.fromFile(outFile).toString())
                              putDouble("fileSizeBytes", fileBytes.toDouble())
                            },
                        )
                        activeTransformer = null
                        activeExportPromise = null
                      }

                      override fun onError(
                          composition: Composition,
                          exportResult: ExportResult,
                          exportException: ExportException,
                      ) {
                        stopProgressPolling()
                        currentStatus = "failed"
                        outFile.delete()
                        val msg = exportException.message ?: "Hardware export failed."
                        val payload =
                            Arguments.createMap().apply {
                              putString("message", msg)
                            }
                        emitEvent("onExportFailed", payload)
                        activeExportPromise?.reject("EXPORT_FAILED", msg, exportException)
                        activeTransformer = null
                        activeExportPromise = null
                        activeOutputFile = null
                      }
                    },
                )
                .build()

        val sequences = mutableListOf<EditedMediaItemSequence>()
        val videoSequence = EditedMediaItemSequence.Builder(editedItems).build()
        sequences.add(videoSequence)

        // Multi-layer audio sequences (up to 3 concurrent tracks: music, SFX, voiceover)
        val audioSequences =
            buildAudioSequences(audioClipsArray, totalVideoDurationMs, duckWindows)
        for (audioSeq in audioSequences) {
          sequences.add(audioSeq)
        }

        val compositionBuilder = Composition.Builder(sequences)
        if (!audioOnly) {
          val textOverlays =
              CliporaMediaEffects.buildTextAndStickerOverlays(
                  context = reactContext,
                  overlaysJson = overlaysArray,
                  outputWidth = outputWidth,
                  outputHeight = outputHeight,
              )
          if (textOverlays.isNotEmpty()) {
            compositionBuilder.setEffects(
                Effects(emptyList(), listOf(OverlayEffect(textOverlays))),
            )
          }
        }
        val composition = compositionBuilder.build()

        activeTransformer = transformer
        activeOutputFile = outFile
        activeExportPromise = promise
        exportStartedAtMs = System.currentTimeMillis()
        currentStatus = "running"
        currentProgress = 0.0

        transformer.start(composition, outFile.absolutePath)
        startProgressPolling()
      } catch (err: Exception) {
        currentStatus = "failed"
        promise.reject("EXPORT_INIT_ERROR", err.message ?: "Unable to start export.", err)
      }
    }
  }

  @ReactMethod
  fun cancelExport(promise: Promise) {
    mainHandler.post {
      cancelInternal()
      promise.resolve(true)
    }
  }

  @ReactMethod
  fun saveToGallery(filePath: String, displayName: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val sourceFile = File(filePath)
        if (!sourceFile.exists()) {
          promise.reject("FILE_NOT_FOUND", "Exported video file was not found.")
          return@execute
        }

        val safeName =
            displayName.replace(Regex("[^a-zA-Z0-9_\\- ]"), "").trim().ifBlank { "Clipora_Export" }
        val values =
            ContentValues().apply {
              put(MediaStore.Video.Media.DISPLAY_NAME, "$safeName.mp4")
              put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
              put(
                  MediaStore.Video.Media.RELATIVE_PATH,
                  "${Environment.DIRECTORY_MOVIES}/Clipora",
              )
              put(MediaStore.Video.Media.IS_PENDING, 1)
            }

        val resolver = reactContext.contentResolver
        val targetUri =
            resolver.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values)
                ?: throw IllegalStateException("MediaStore failed to allocate output URI.")

        resolver.openOutputStream(targetUri)?.use { out ->
          FileInputStream(sourceFile).use { input -> input.copyTo(out) }
        } ?: throw IllegalStateException("Unable to open MediaStore output stream.")

        values.clear()
        values.put(MediaStore.Video.Media.IS_PENDING, 0)
        resolver.update(targetUri, values, null, null)

        promise.resolve(targetUri.toString())
      } catch (err: Exception) {
        promise.reject("GALLERY_SAVE_ERROR", err.message ?: "Could not save video to gallery.", err)
      }
    }
  }

  @ReactMethod
  fun shareVideo(contentUriString: String, title: String, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Active Android activity is unavailable.")
      return
    }
    try {
      val shareIntent =
          Intent(Intent.ACTION_SEND).apply {
            type = "video/mp4"
            putExtra(Intent.EXTRA_STREAM, Uri.parse(contentUriString))
            putExtra(Intent.EXTRA_SUBJECT, title)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          }
      activity.startActivity(Intent.createChooser(shareIntent, "Share $title"))
      promise.resolve(true)
    } catch (err: Exception) {
      promise.reject("SHARE_ERROR", err.message ?: "Could not launch share sheet.", err)
    }
  }

  /**
   * Computes even-aligned output dimensions matching the project's selected aspect
   * ratio and resolution tier (where e.g. 1080p = 1080x1920 in 9:16 and 1920x1080 in 16:9).
   */
  private fun resolveExportDimensions(aspectRatio: String, shortSide: Int): Pair<Int, Int> {
    val safeShort = (shortSide.coerceIn(480, 2160) / 2) * 2
    fun makeEven(value: Double): Int = ((value / 2.0).toInt().coerceAtLeast(120)) * 2
    return when (aspectRatio) {
      "16:9" -> Pair(makeEven(safeShort * 16.0 / 9.0), safeShort)
      "1:1" -> Pair(safeShort, safeShort)
      "4:5" -> Pair(safeShort, makeEven(safeShort * 5.0 / 4.0))
      "9:16" -> Pair(safeShort, makeEven(safeShort * 16.0 / 9.0))
      else -> Pair(safeShort, makeEven(safeShort * 16.0 / 9.0))
    }
  }

  private fun parseDuckingWindows(arr: org.json.JSONArray?): List<Pair<Long, Long>> {
    if (arr == null || arr.length() == 0) return emptyList()
    val list = ArrayList<Pair<Long, Long>>(arr.length())
    for (i in 0 until arr.length()) {
      val item = arr.optJSONObject(i) ?: continue
      val start = item.optLong("startMs", 0L).coerceAtLeast(0L)
      val end = item.optLong("endMs", start).coerceAtLeast(start)
      if (end > start) {
        list.add(start to end)
      }
    }
    return list
  }

  private fun buildAudioSequences(
      audioClipsArray: org.json.JSONArray?,
      maxTimelineMs: Long,
      duckWindows: List<Pair<Long, Long>>,
  ): List<EditedMediaItemSequence> {
    if (audioClipsArray == null || audioClipsArray.length() == 0 || maxTimelineMs <= 0L) {
      return emptyList()
    }

    val validClips = mutableListOf<JSONObject>()
    for (i in 0 until audioClipsArray.length()) {
      val clip = audioClipsArray.optJSONObject(i) ?: continue
      val uriStr = clip.optString("uri", "")
      val isMuted = clip.optBoolean("isMuted", false)
      val vol = clip.optDouble("volume", 1.0)
      if (uriStr.isBlank() || isMuted || vol <= 0.001) {
        continue
      }
      if (uriStr.startsWith("file://")) {
        val path = Uri.parse(uriStr).path
        if (path.isNullOrBlank() || !File(path).exists()) {
          continue
        }
      }
      validClips.add(clip)
    }
    if (validClips.isEmpty()) {
      return emptyList()
    }

    validClips.sortBy { it.optLong("timelineStartMs", 0L) }

    // Partition overlapping clips into up to 3 concurrent Media3 audio sequences
    val layerBuckets = mutableListOf<MutableList<JSONObject>>()
    val layerEndMs = mutableListOf<Long>()
    for (clip in validClips) {
      val startMs = clip.optLong("timelineStartMs", 0L).coerceAtLeast(0L)
      val durMs = clip.optLong("timelineDurationMs", 3000L).coerceAtLeast(250L)
      var placedIdx = -1
      for (idx in layerBuckets.indices) {
        if (layerEndMs[idx] <= startMs + 50L) {
          placedIdx = idx
          break
        }
      }
      if (placedIdx >= 0) {
        layerBuckets[placedIdx].add(clip)
        layerEndMs[placedIdx] = startMs + durMs
      } else if (layerBuckets.size < 3) {
        layerBuckets.add(mutableListOf(clip))
        layerEndMs.add(startMs + durMs)
      } else {
        layerBuckets[layerBuckets.lastIndex].add(clip)
        layerEndMs[layerEndMs.lastIndex] = maxOf(layerEndMs.last(), startMs + durMs)
      }
    }

    val builtSequences = mutableListOf<EditedMediaItemSequence>()
    for (bucket in layerBuckets) {
      val seqBuilder = EditedMediaItemSequence.Builder()
      var cursorMs = 0L
      var addedCount = 0

      for (clip in bucket) {
        val startOnTimelineMs = clip.optLong("timelineStartMs", 0L).coerceAtLeast(0L)
        if (startOnTimelineMs >= maxTimelineMs) {
          continue
        }
        val effectiveStartMs = maxOf(cursorMs, startOnTimelineMs)
        val gapMs = effectiveStartMs - cursorMs
        if (gapMs > 20L) {
          seqBuilder.addGap(gapMs * 1000L)
          cursorMs += gapMs
        }

        val remainingTimelineMs = (maxTimelineMs - cursorMs).coerceAtLeast(0L)
        val requestedDurMs = clip.optLong("timelineDurationMs", 3000L).coerceAtLeast(250L)
        val clampedDurMs = minOf(requestedDurMs, remainingTimelineMs)
        if (clampedDurMs < 200L) {
          continue
        }

        val speed = clip.optDouble("playbackSpeed", 1.0).toFloat().coerceIn(0.25f, 4.0f)
        val sourceStartMs = clip.optLong("sourceStartMs", 0L).coerceAtLeast(0L)
        val sourceSpanMs = (clampedDurMs * speed).toLong().coerceAtLeast(200L)
        val sourceEndMs = sourceStartMs + sourceSpanMs
        val volume = clip.optDouble("volume", 1.0).toFloat().coerceIn(0f, 1.5f)
        val fadeInMs = clip.optLong("fadeInMs", 0L).coerceAtLeast(0L)
        val fadeOutMs = clip.optLong("fadeOutMs", 0L).coerceAtLeast(0L)
        val audioFxId = clip.optString("audioFx", "none")
        val isVoiceover = clip.optBoolean("isVoiceover", false)

        val mediaItem =
            MediaItem.Builder()
                .setUri(Uri.parse(clip.optString("uri")))
                .setClippingConfiguration(
                    MediaItem.ClippingConfiguration.Builder()
                        .setStartPositionMs(sourceStartMs)
                        .setEndPositionMs(sourceEndMs)
                        .build(),
                )
                .build()

        val processors = mutableListOf<AudioProcessor>()
        if (kotlin.math.abs(speed - 1.0f) > 0.02f) {
          processors.add(SonicAudioProcessor().apply { setSpeed(speed) })
        }
        if (audioFxId != "none" && audioFxId.isNotBlank()) {
          processors.add(AudioFxPcmProcessor(audioFxId))
        }
        if (!isVoiceover && duckWindows.isNotEmpty()) {
          processors.add(DuckingAudioProcessor(cursorMs, duckWindows))
        }
        if (kotlin.math.abs(volume - 1.0f) > 0.02f || fadeInMs > 0L || fadeOutMs > 0L) {
          processors.add(
              VolumeFadeAudioProcessor(
                  volume = volume,
                  fadeInMs = fadeInMs,
                  fadeOutMs = fadeOutMs,
                  clipDurationMs = clampedDurMs,
              ),
          )
        }

        val editedAudio =
            EditedMediaItem.Builder(mediaItem)
                .setRemoveVideo(true)
                .setEffects(Effects(processors, emptyList()))
                .build()

        seqBuilder.addItem(editedAudio)
        cursorMs += clampedDurMs
        addedCount += 1
      }

      if (addedCount > 0) {
        builtSequences.add(seqBuilder.build())
      }
    }

    return builtSequences
  }

  private fun startProgressPolling() {
    val holder = ProgressHolder()
    val runnable =
        object : Runnable {
          override fun run() {
            val transformer = activeTransformer ?: return
            val state = transformer.getProgress(holder)
            if (state == Transformer.PROGRESS_STATE_AVAILABLE) {
              val normalized = (holder.progress.coerceIn(0, 100)) / 100.0
              currentProgress = normalized
              val elapsedMs = (System.currentTimeMillis() - exportStartedAtMs).coerceAtLeast(1L)
              val remainingMs =
                  if (normalized > 0.02) {
                    ((elapsedMs / normalized) * (1.0 - normalized)).toLong().coerceAtLeast(0L)
                  } else {
                    0L
                  }
              emitEvent(
                  "onExportProgress",
                  Arguments.createMap().apply {
                    putDouble("progress", normalized)
                    putDouble("elapsedMs", elapsedMs.toDouble())
                    putDouble("estimatedRemainingMs", remainingMs.toDouble())
                  },
              )
            }
            mainHandler.postDelayed(this, 160L)
          }
        }
    progressRunnable = runnable
    mainHandler.postDelayed(runnable, 160L)
  }

  private fun stopProgressPolling() {
    progressRunnable?.let { mainHandler.removeCallbacks(it) }
    progressRunnable = null
  }

  private fun cancelInternal() {
    stopProgressPolling()
    activeTransformer?.cancel()
    activeTransformer = null
    activeOutputFile?.delete()
    activeOutputFile = null
    currentStatus = "cancelled"
    currentProgress = 0.0
    activeExportPromise?.reject("EXPORT_CANCELLED", "Export was cancelled by user.")
    activeExportPromise = null
  }

  private fun emitEvent(eventName: String, params: com.facebook.react.bridge.WritableMap) {
    if (reactContext.hasActiveReactInstance()) {
      reactContext
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          .emit(eventName, params)
    }
  }

  companion object {
    const val MODULE_NAME = "CliporaExport"
  }
}
