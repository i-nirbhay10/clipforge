package com.clipforge.rendering

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
import android.net.Uri
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Effect
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.Contrast
import androidx.media3.effect.HslAdjustment
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.OverlaySettings
import androidx.media3.effect.RgbAdjustment
import androidx.media3.effect.TextureOverlay
import java.nio.ByteBuffer
import kotlin.math.ceil
import kotlin.math.roundToInt
import org.json.JSONObject

/**
 * Custom Media3 PCM AudioProcessor that applies per-clip gain scaling (0..1.5x)
 * and smooth linear fade-in / fade-out envelopes during hardware export.
 */
@OptIn(UnstableApi::class)
class VolumeFadeAudioProcessor(
    private val volume: Float,
    private val fadeInMs: Long,
    private val fadeOutMs: Long,
    private val clipDurationMs: Long,
) : BaseAudioProcessor() {

  private var framesProcessed: Long = 0L

  override fun onConfigure(
      inputAudioFormat: AudioProcessor.AudioFormat,
  ): AudioProcessor.AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT) {
      return AudioProcessor.AudioFormat.NOT_SET
    }
    framesProcessed = 0L
    return inputAudioFormat
  }

  override fun queueInput(inputBuffer: ByteBuffer) {
    val remaining = inputBuffer.remaining()
    if (remaining == 0) {
      return
    }
    val channelCount = inputAudioFormat.channelCount.coerceAtLeast(1)
    val sampleRate = inputAudioFormat.sampleRate.coerceAtLeast(1)
    val totalFrames = ((clipDurationMs.coerceAtLeast(1L) * sampleRate) / 1000L).coerceAtLeast(1L)
    val fadeInFrames = ((fadeInMs.coerceAtLeast(0L) * sampleRate) / 1000L)
    val fadeOutFrames = ((fadeOutMs.coerceAtLeast(0L) * sampleRate) / 1000L)
    val fadeOutStartFrame = (totalFrames - fadeOutFrames).coerceAtLeast(0L)

    val outBuffer = replaceOutputBuffer(remaining)
    val frameCount = remaining / (2 * channelCount)

    for (f in 0 until frameCount) {
      val currentFrame = framesProcessed + f
      var gain = volume
      if (fadeInFrames > 0L && currentFrame < fadeInFrames) {
        gain *= (currentFrame.toFloat() / fadeInFrames.toFloat()).coerceIn(0f, 1f)
      }
      if (fadeOutFrames > 0L && currentFrame >= fadeOutStartFrame) {
        val remainingFade = (totalFrames - currentFrame).coerceAtLeast(0L)
        gain *= (remainingFade.toFloat() / fadeOutFrames.toFloat()).coerceIn(0f, 1f)
      }

      for (ch in 0 until channelCount) {
        val sample = inputBuffer.short.toInt()
        val scaled = (sample * gain).roundToInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
        outBuffer.putShort(scaled.toShort())
      }
    }

    // Copy any trailing byte if buffer wasn't frame-aligned
    while (inputBuffer.hasRemaining()) {
      outBuffer.put(inputBuffer.get())
    }
    framesProcessed += frameCount
    outBuffer.flip()
  }

  override fun onFlush() {
    framesProcessed = 0L
  }

  override fun onReset() {
    framesProcessed = 0L
  }
}

/**
 * Timed bitmap overlay for Media3 Transformer that renders styled text, stickers,
 * or PiP images exclusively inside [startUs, endUs] with per-frame keyframe
 * interpolation and entrance/loop animation matching the live editor preview.
 */
@OptIn(UnstableApi::class)
class TimedTextBitmapOverlay(
    private val bitmap: Bitmap,
    private val startUs: Long,
    private val endUs: Long,
    private val basePosX: Float,
    private val basePosY: Float,
    private val rotationDeg: Float,
    private val scaleX: Float = 1f,
    private val scaleY: Float = scaleX,
    private val opacity: Float = 1f,
    private val keyframes: List<KeyframePoint> = emptyList(),
    private val animationId: String = "none",
) : BitmapOverlay() {

  private val baseNdcX = (basePosX * 2f).coerceIn(-1.3f, 1.3f)
  private val baseNdcY = (-basePosY * 2f).coerceIn(-1.3f, 1.3f)
  private val safeScaleX = scaleX.coerceIn(0.2f, 4.0f)
  private val safeScaleY = scaleY.coerceIn(0.2f, 4.0f)
  private val safeAlpha = opacity.coerceIn(0f, 1f)
  private val isDynamic = keyframes.isNotEmpty() || (animationId.isNotBlank() && animationId != "none")

  private val staticVisibleSettings: OverlaySettings =
      OverlaySettings.Builder()
          .setOverlayFrameAnchor(0f, 0f)
          .setBackgroundFrameAnchor(baseNdcX, baseNdcY)
          .setScale(safeScaleX, safeScaleY)
          .setRotationDegrees(-rotationDeg)
          .setAlphaScale(safeAlpha)
          .build()

  private val hiddenSettings: OverlaySettings =
      OverlaySettings.Builder()
          .setOverlayFrameAnchor(0f, 0f)
          .setBackgroundFrameAnchor(baseNdcX, baseNdcY)
          .setScale(safeScaleX, safeScaleY)
          .setRotationDegrees(-rotationDeg)
          .setAlphaScale(0f)
          .build()

  override fun getBitmap(presentationTimeUs: Long): Bitmap = bitmap

  override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings {
    if (presentationTimeUs !in startUs..endUs) {
      return hiddenSettings
    }
    if (!isDynamic) {
      return staticVisibleSettings
    }

    val localMs = ((presentationTimeUs - startUs) / 1000L).coerceAtLeast(0L)
    val kfPosX = KeyframeTrackEvaluator.evaluate(keyframes, "positionX", localMs, basePosX)
    val kfPosY = KeyframeTrackEvaluator.evaluate(keyframes, "positionY", localMs, basePosY)
    val kfScaleRatio =
        if (keyframes.any { it.property == "scale" }) {
          val baseAvg = ((safeScaleX + safeScaleY) / 2f).coerceAtLeast(0.1f)
          KeyframeTrackEvaluator.evaluate(keyframes, "scale", localMs, baseAvg) / baseAvg
        } else {
          1f
        }
    val kfRot = KeyframeTrackEvaluator.evaluate(keyframes, "rotationDeg", localMs, rotationDeg)
    val kfAlpha = KeyframeTrackEvaluator.evaluate(keyframes, "opacity", localMs, safeAlpha)

    val anim = OverlayAnimationEvaluator.evaluate(animationId, localMs)
    val finalNdcX = (kfPosX * 2f).coerceIn(-1.3f, 1.3f)
    val finalNdcY = ((-kfPosY * 2f) + anim.ndcOffsetY).coerceIn(-1.3f, 1.3f)
    val finalSX = (safeScaleX * kfScaleRatio * anim.scaleMultiplier).coerceIn(0.1f, 4.5f)
    val finalSY = (safeScaleY * kfScaleRatio * anim.scaleMultiplier).coerceIn(0.1f, 4.5f)
    val finalRot = kfRot + anim.rotDeltaDeg
    val finalAlpha = (kfAlpha * anim.alphaMultiplier).coerceIn(0f, 1f)

    return OverlaySettings.Builder()
        .setOverlayFrameAnchor(0f, 0f)
        .setBackgroundFrameAnchor(finalNdcX, finalNdcY)
        .setScale(finalSX, finalSY)
        .setRotationDegrees(-finalRot)
        .setAlphaScale(finalAlpha)
        .build()
  }

  override fun release() {
    super.release()
    if (!bitmap.isRecycled) {
      bitmap.recycle()
    }
  }
}

/**
 * Static full-frame GPU bitmap overlay (e.g., cinematic 2.39:1 letterbox, VHS scanlines, light leaks).
 */
@OptIn(UnstableApi::class)
class StaticFullFrameOverlay(
    private val bitmap: Bitmap,
    private val alpha: Float,
) : BitmapOverlay() {
  private val settings: OverlaySettings =
      OverlaySettings.Builder()
          .setOverlayFrameAnchor(0f, 0f)
          .setBackgroundFrameAnchor(0f, 0f)
          .setAlphaScale(alpha.coerceIn(0f, 1f))
          .build()

  override fun getBitmap(presentationTimeUs: Long): Bitmap = bitmap

  override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings = settings

  override fun release() {
    super.release()
    if (!bitmap.isRecycled) {
      bitmap.recycle()
    }
  }
}

@OptIn(UnstableApi::class)
object CliporaMediaEffects {

  fun buildColorAndVisualEffects(
      filterId: String,
      filterIntensity: Float,
      effectId: String,
      effectIntensity: Float,
      outputWidth: Int,
      outputHeight: Int,
  ): List<Effect> {
    val effects = mutableListOf<Effect>()
    val k = filterIntensity.coerceIn(0f, 1f)

    if (filterId != "none" && k > 0.01f) {
      when (filterId) {
        "cinematic_teal" -> {
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.06f * k)
                  .setGreenScale(1f + 0.03f * k)
                  .setBlueScale(1f + 0.14f * k)
                  .build(),
          )
          effects.add(Contrast(0.14f * k))
        }
        "cinematic_obsidian" -> {
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f - 0.12f * k)
                  .setGreenScale(1f - 0.08f * k)
                  .setBlueScale(1f + 0.12f * k)
                  .build(),
          )
          effects.add(Contrast(0.22f * k))
        }
        "vintage_sepia" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustSaturation(-45f * k)
                  .build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.18f * k)
                  .setGreenScale(1f + 0.05f * k)
                  .setBlueScale(1f - 0.22f * k)
                  .build(),
          )
        }
        "vintage_1974" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustSaturation(-28f * k)
                  .adjustLightness(6f * k)
                  .build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.12f * k)
                  .setGreenScale(1f + 0.04f * k)
                  .setBlueScale(1f - 0.12f * k)
                  .build(),
          )
        }
        "retro_synth" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustHue(-12f * k)
                  .adjustSaturation(28f * k)
                  .build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.14f * k)
                  .setGreenScale(1f - 0.08f * k)
                  .setBlueScale(1f + 0.18f * k)
                  .build(),
          )
        }
        "retro_vapor" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustHue(10f * k)
                  .adjustSaturation(22f * k)
                  .build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f - 0.05f * k)
                  .setGreenScale(1f + 0.06f * k)
                  .setBlueScale(1f + 0.2f * k)
                  .build(),
          )
        }
        "film_gold" -> {
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.14f * k)
                  .setGreenScale(1f + 0.08f * k)
                  .setBlueScale(1f - 0.1f * k)
                  .build(),
          )
          effects.add(Contrast(0.1f * k))
        }
        "film_velvet" -> {
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.04f * k)
                  .setGreenScale(1f - 0.06f * k)
                  .setBlueScale(1f + 0.15f * k)
                  .build(),
          )
          effects.add(Contrast(0.12f * k))
        }
        "bw_noir" -> {
          effects.add(HslAdjustment.Builder().adjustSaturation(-100f * k).build())
          effects.add(Contrast(0.32f * k))
        }
        "bw_silver" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustSaturation(-100f * k)
                  .adjustLightness(8f * k)
                  .build(),
          )
          effects.add(Contrast(0.14f * k))
        }
        "nature_emerald" -> {
          effects.add(
              HslAdjustment.Builder().adjustSaturation(24f * k).build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f - 0.06f * k)
                  .setGreenScale(1f + 0.14f * k)
                  .setBlueScale(1f)
                  .build(),
          )
        }
        "nature_golden" -> {
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.18f * k)
                  .setGreenScale(1f + 0.1f * k)
                  .setBlueScale(1f - 0.12f * k)
                  .build(),
          )
        }
        "portrait_glow" -> {
          effects.add(
              HslAdjustment.Builder()
                  .adjustLightness(8f * k)
                  .adjustSaturation(10f * k)
                  .build(),
          )
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f + 0.08f * k)
                  .setGreenScale(1f + 0.02f * k)
                  .setBlueScale(1f + 0.04f * k)
                  .build(),
          )
        }
        "portrait_crisp" -> {
          effects.add(Contrast(0.16f * k))
          effects.add(
              RgbAdjustment.Builder()
                  .setRedScale(1f)
                  .setGreenScale(1f + 0.02f * k)
                  .setBlueScale(1f + 0.08f * k)
                  .build(),
          )
        }
      }
    }

    val ek = effectIntensity.coerceIn(0f, 1f)
    if (effectId != "none" && ek > 0.01f) {
      val fxW = outputWidth.coerceIn(360, 1920)
      val fxH = outputHeight.coerceIn(360, 1920)
      when (effectId) {
        "cinematic", "cinema" -> {
          val bmp = createCinematicLetterboxBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, ek))))
        }
        "vignette" -> {
          val bmp = createVignetteBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, 0.72f * ek))))
        }
        "glow" -> {
          val bmp = createGlowBorderBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, 0.65f * ek))))
        }
        "vhs" -> {
          val bmp = createVhsScanlineBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, 0.55f * ek))))
        }
        "lightLeaks" -> {
          val bmp = createLightLeakBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, 0.5f * ek))))
        }
        "glitch" -> {
          val bmp = createGlitchOverlayBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, 0.6f * ek))))
        }
        "blur" -> {
          effects.add(Contrast(-0.18f * ek))
        }
        "motionBlur" -> {
          effects.add(Contrast(0.12f * ek))
          effects.add(
              HslAdjustment.Builder().adjustSaturation(14f * ek).build(),
          )
        }
      }
    }

    return effects
  }

  /**
   * Maps fine-grained color grading sliders (exposure, contrast, saturation, warmth in [-1, 1])
   * into real GPU Media3 effects so exported MP4s match live preview adjustments.
   */
  fun buildColorGradingEffects(colorGrading: JSONObject?): List<Effect> {
    if (colorGrading == null) {
      return emptyList()
    }
    val effects = mutableListOf<Effect>()
    val exposure = colorGrading.optDouble("exposure", 0.0).toFloat().coerceIn(-1f, 1f)
    val contrast = colorGrading.optDouble("contrast", 0.0).toFloat().coerceIn(-1f, 1f)
    val saturation = colorGrading.optDouble("saturation", 0.0).toFloat().coerceIn(-1f, 1f)
    val warmth = colorGrading.optDouble("warmth", 0.0).toFloat().coerceIn(-1f, 1f)

    if (kotlin.math.abs(exposure) > 0.02f || kotlin.math.abs(saturation) > 0.02f) {
      val hsl = HslAdjustment.Builder()
      if (kotlin.math.abs(exposure) > 0.02f) {
        hsl.adjustLightness((exposure * 38f).coerceIn(-60f, 60f))
      }
      if (kotlin.math.abs(saturation) > 0.02f) {
        hsl.adjustSaturation((saturation * 75f).coerceIn(-100f, 100f))
      }
      effects.add(hsl.build())
    }
    if (kotlin.math.abs(contrast) > 0.02f) {
      effects.add(Contrast((contrast * 0.45f).coerceIn(-0.8f, 0.8f)))
    }
    if (kotlin.math.abs(warmth) > 0.02f) {
      effects.add(
          RgbAdjustment.Builder()
              .setRedScale((1f + warmth * 0.22f).coerceIn(0.65f, 1.35f))
              .setGreenScale((1f + warmth * 0.04f).coerceIn(0.85f, 1.15f))
              .setBlueScale((1f - warmth * 0.22f).coerceIn(0.65f, 1.35f))
              .build(),
      )
    }
    return effects
  }

  fun buildTextAndStickerOverlays(
      context: Context,
      overlaysJson: org.json.JSONArray?,
      outputWidth: Int,
      outputHeight: Int,
  ): List<TextureOverlay> {
    if (overlaysJson == null || overlaysJson.length() == 0) {
      return emptyList()
    }
    val result = mutableListOf<TextureOverlay>()
    // Canonical design scale matching InteractiveOverlayNode (`pxPerUnit = canvasH / 360`)
    val pxPerUnit = (outputHeight.toFloat() / 360f).coerceIn(1.0f, 12.0f)
    val maxBoxWidthPx = (outputWidth * 0.88f).roundToInt().coerceAtLeast(120)

    for (i in 0 until overlaysJson.length()) {
      val item = overlaysJson.optJSONObject(i) ?: continue
      val overlayType = item.optString("type", "text")
      val stickerCategory =
          if (item.isNull("stickerCategory")) null else item.optString("stickerCategory", "")
      val startMs = item.optLong("timelineStartMs", 0L).coerceAtLeast(0L)
      val durationMs = item.optLong("timelineDurationMs", 3000L).coerceAtLeast(300L)
      val posX = item.optDouble("positionX", 0.0).toFloat()
      val posY = item.optDouble("positionY", 0.0).toFloat()
      val rotationDeg = item.optDouble("rotationDeg", 0.0).toFloat()
      val scale = item.optDouble("scale", 1.0).toFloat().coerceIn(0.2f, 4.0f)
      val scaleX = item.optDouble("scaleX", scale.toDouble()).toFloat().coerceIn(0.2f, 4.0f)
      val scaleY = item.optDouble("scaleY", scale.toDouble()).toFloat().coerceIn(0.2f, 4.0f)
      val opacity = item.optDouble("opacity", 1.0).toFloat().coerceIn(0f, 1f)
      val keyframes = KeyframeTrackEvaluator.parseKeyframes(item.optJSONArray("keyframes"))
      val animObj = item.optJSONObject("animation")
      val stickerMotion = item.optString("stickerMotion", "none")

      if (overlayType == "image") {
        val uriStr = item.optString("uri", "")
        if (uriStr.isBlank()) {
          continue
        }
        val pipRenderSX = scaleX.coerceIn(0.2f, 2.5f)
        val pipRenderSY = scaleY.coerceIn(0.2f, 2.5f)
        val pipBmp =
            decodePipImageBitmap(
                context,
                uriStr,
                outputWidth,
                outputHeight,
                pipRenderSX,
                pipRenderSY,
            ) ?: continue
        val pipAnim =
            animObj?.optString("entrance", "")?.takeIf { it.isNotBlank() && it != "none" }
                ?: animObj?.optString("loop", "")?.takeIf { it.isNotBlank() && it != "none" }
                ?: "none"
        result.add(
            TimedTextBitmapOverlay(
                bitmap = pipBmp,
                startUs = startMs * 1000L,
                endUs = (startMs + durationMs) * 1000L,
                basePosX = posX,
                basePosY = posY,
                rotationDeg = rotationDeg,
                scaleX = (scaleX / pipRenderSX).coerceIn(0.2f, 4.0f),
                scaleY = (scaleY / pipRenderSY).coerceIn(0.2f, 4.0f),
                opacity = opacity,
                keyframes = keyframes,
                animationId = pipAnim,
            ),
        )
        continue
      }

      val style = item.optJSONObject("textStyle") ?: continue
      val content = style.optString("content", "").trim()
      if (content.isBlank()) {
        continue
      }

      val boxWidthNorm =
          style.optDouble("boxWidthNorm", 0.88).toFloat().coerceIn(0.20f, 0.96f)
      val itemMaxBoxW = (outputWidth * boxWidthNorm).roundToInt().coerceAtLeast(120)

      // Render bitmap at high effective resolution so enlarged/stretched text stays razor-sharp
      val renderScale = maxOf(scaleX, scaleY).coerceIn(0.6f, 2.5f)
      val residualScaleX = (scaleX / renderScale).coerceIn(0.2f, 4.0f)
      val residualScaleY = (scaleY / renderScale).coerceIn(0.2f, 4.0f)

      val bitmap =
          renderTextBitmap(
              style = style,
              overlayType = overlayType,
              stickerCategory = stickerCategory,
              pxPerUnit = pxPerUnit * renderScale,
              maxBoxWidthPx = (itemMaxBoxW * renderScale).roundToInt().coerceAtLeast(120),
          )
      val resolvedAnim =
          style.optString("animation", "").takeIf { it.isNotBlank() && it != "none" }
              ?: stickerMotion.takeIf { it.isNotBlank() && it != "none" }
              ?: animObj?.optString("entrance", "")?.takeIf { it.isNotBlank() && it != "none" }
              ?: animObj?.optString("loop", "")?.takeIf { it.isNotBlank() && it != "none" }
              ?: "none"
      result.add(
          TimedTextBitmapOverlay(
              bitmap = bitmap,
              startUs = startMs * 1000L,
              endUs = (startMs + durationMs) * 1000L,
              basePosX = posX,
              basePosY = posY,
              rotationDeg = rotationDeg,
              scaleX = residualScaleX,
              scaleY = residualScaleY,
              opacity = opacity,
              keyframes = keyframes,
              animationId = resolvedAnim,
          ),
      )
    }

    return result
  }

  private fun decodePipImageBitmap(
      context: Context,
      uriString: String,
      outputWidth: Int,
      outputHeight: Int,
      scaleX: Float,
      scaleY: Float,
  ): Bitmap? {
    // Matches InteractiveOverlayNode: basePipW = canvasW * 0.44, basePipH = basePipW * 1.25, scaled by (scaleX, scaleY)
    val safeSX = scaleX.coerceIn(0.2f, 2.5f)
    val safeSY = scaleY.coerceIn(0.2f, 2.5f)
    val maxSide = maxOf(outputWidth, outputHeight).coerceAtLeast(480)
    val basePipW = outputWidth * 0.44f
    val basePipH = basePipW * 1.25f
    val targetW = (basePipW * safeSX).roundToInt().coerceIn(72, maxSide)
    val targetH = (basePipH * safeSY).roundToInt().coerceIn(72, maxSide)
    val raw =
        try {
          val uri = Uri.parse(uriString)
          context.contentResolver.openInputStream(uri)?.use { stream ->
            BitmapFactory.decodeStream(stream)
          }
        } catch (_: Exception) {
          null
        } ?: return null

    return try {
      val out = Bitmap.createBitmap(targetW, targetH, Bitmap.Config.ARGB_8888)
      val canvas = Canvas(out)
      val radius = (targetW * 0.08f).coerceIn(8f, 28f)
      val rect = RectF(0f, 0f, targetW.toFloat(), targetH.toFloat())
      val clipPath = Path().apply { addRoundRect(rect, radius, radius, Path.Direction.CW) }

      canvas.save()
      canvas.clipPath(clipPath)
      val srcRatio = raw.width.toFloat() / raw.height.coerceAtLeast(1).toFloat()
      val dstRatio = targetW.toFloat() / targetH.toFloat()
      val drawRect =
          if (srcRatio > dstRatio) {
            val scaledW = targetH * srcRatio
            val left = (targetW - scaledW) / 2f
            RectF(left, 0f, left + scaledW, targetH.toFloat())
          } else {
            val scaledH = targetW / srcRatio
            val top = (targetH - scaledH) / 2f
            RectF(0f, top, targetW.toFloat(), top + scaledH)
          }
      canvas.drawBitmap(raw, null, drawRect, Paint(Paint.FILTER_BITMAP_FLAG))
      canvas.restore()

      val borderPaint =
          Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(225, 255, 255, 255)
            style = Paint.Style.STROKE
            strokeWidth = (targetW * 0.015f).coerceIn(2f, 5f)
          }
      canvas.drawRoundRect(rect, radius, radius, borderPaint)
      raw.recycle()
      out
    } catch (_: Exception) {
      if (!raw.isRecycled) {
        raw.recycle()
      }
      null
    }
  }

  private fun renderTextBitmap(
      style: JSONObject,
      overlayType: String,
      stickerCategory: String?,
      pxPerUnit: Float,
      maxBoxWidthPx: Int,
  ): Bitmap {
    val content = style.optString("content", "Text")
    val isSticker = overlayType == "sticker"
    val isEmoji = isSticker && stickerCategory == "emoji"
    val defaultDesignSize =
        when {
          isEmoji -> 34f
          isSticker -> 14f
          else -> 22f
        }
    val designFontSize =
        if (isSticker) {
          defaultDesignSize
        } else {
          style.optDouble("fontSize", defaultDesignSize.toDouble()).toFloat()
        }
    val fontSizePx = (designFontSize * pxPerUnit).coerceIn(14f, 1600f)
    val isBold = style.optBoolean("isBold", true)
    val isItalic = style.optBoolean("isItalic", false)
    val fontFamily = style.optString("fontFamily", "System")
    val alignmentStr = style.optString("alignment", "center")
    val textColor = parseCssColor(style.optString("color", "#FFFFFF"), Color.WHITE)
    val rawBg =
        if (style.isNull("backgroundColor")) "" else style.optString("backgroundColor", "").trim()
    val hasBg =
        !isEmoji &&
            rawBg.isNotBlank() &&
            !rawBg.equals("transparent", ignoreCase = true)
    val bgColor =
        when {
          hasBg -> parseCssColor(rawBg, Color.argb(220, 20, 21, 23))
          isSticker && !isEmoji -> Color.parseColor("#005C55")
          else -> Color.TRANSPARENT
        }
    val drawBgPill = hasBg || (isSticker && !isEmoji)

    val rawStroke =
        if (style.isNull("strokeColor")) "" else style.optString("strokeColor", "").trim()
    val strokeWidthDesign = style.optDouble("strokeWidth", 0.0).toFloat().coerceAtLeast(0f)
    val hasStroke =
        !isEmoji &&
            rawStroke.isNotBlank() &&
            !rawStroke.equals("transparent", ignoreCase = true) &&
            strokeWidthDesign > 0.1f
    val strokeColor = if (hasStroke) parseCssColor(rawStroke, Color.BLACK) else Color.TRANSPARENT
    val strokeWidthPx = if (hasStroke) (strokeWidthDesign * pxPerUnit).coerceAtLeast(1.5f) else 0f

    val tfStyle =
        when {
          isBold && isItalic -> Typeface.BOLD_ITALIC
          isBold -> Typeface.BOLD
          isItalic -> Typeface.ITALIC
          else -> Typeface.NORMAL
        }
    val typeface =
        when (fontFamily.trim().lowercase()) {
          "serif" -> Typeface.create(Typeface.SERIF, tfStyle)
          "monospace" -> Typeface.create(Typeface.MONOSPACE, tfStyle)
          "sans-serif-condensed" -> Typeface.create("sans-serif-condensed", tfStyle)
          "sans-serif-medium" -> Typeface.create("sans-serif-medium", tfStyle)
          "sans-serif", "system", "" -> Typeface.create(Typeface.SANS_SERIF, tfStyle)
          else -> Typeface.create(fontFamily.trim(), tfStyle)
        }

    val shadowRadius =
        if (hasStroke) {
          (strokeWidthPx * 2.2f).coerceAtLeast(3f)
        } else {
          (3f * pxPerUnit).coerceAtLeast(2f)
        }
    val shadowDy = (1f * pxPerUnit).coerceAtLeast(1f)
    val shadowColor = if (hasStroke) strokeColor else Color.argb(190, 0, 0, 0)

    val letterSpacingDesign = style.optDouble("letterSpacing", 0.0).toFloat().coerceIn(-4f, 20f)
    val lineHeightMultiplier =
        style.optDouble("lineHeightMultiplier", 1.24).toFloat().coerceIn(0.85f, 2.2f)

    val textPaint =
        TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
          color = textColor
          textSize = fontSizePx
          this.typeface = typeface
          if (isSticker && !isEmoji) {
            letterSpacing = 0.04f
          } else if (!isSticker && kotlin.math.abs(letterSpacingDesign) > 0.01f) {
            // Android TextPaint.letterSpacing is in ems; (design / designFontSize) * fontSizePx == design * pxPerUnit
            letterSpacing = letterSpacingDesign / designFontSize.coerceAtLeast(8f)
          }
          setShadowLayer(shadowRadius, 0f, shadowDy, shadowColor)
        }

    // Match React Native's exact lineHeight = fontSize * lineHeightMultiplier (1.20 for sticker badges)
    val fm = textPaint.fontMetrics
    val naturalLineH = (fm.descent - fm.ascent).coerceAtLeast(fontSizePx)
    val targetLineH = fontSizePx * (if (isSticker) 1.20f else lineHeightMultiplier)
    val lineSpacingAdd = (targetLineH - naturalLineH).coerceAtLeast(-fontSizePx * 0.25f)

    // Match InteractiveOverlayNode padding & maxWidth (88% of canvas width) exactly
    val padX =
        when {
          drawBgPill -> (10f * pxPerUnit).roundToInt()
          hasStroke -> (6f * pxPerUnit).roundToInt()
          else -> (4f * pxPerUnit).roundToInt()
        }
    val padY =
        when {
          drawBgPill -> (4f * pxPerUnit).roundToInt()
          hasStroke -> (3f * pxPerUnit).roundToInt()
          else -> (2f * pxPerUnit).roundToInt()
        }
    val strokeMargin = ceil(strokeWidthPx).toInt()
    val maxInnerTextWidth =
        (maxBoxWidthPx - (padX + strokeMargin) * 2).coerceAtLeast(ceil(fontSizePx).toInt())

    // Use exact preview-measured line breaks when available so exported line count matches preview 1:1
    val renderedLinesArr = style.optJSONArray("renderedLines")
    val previewLines = mutableListOf<String>()
    if (renderedLinesArr != null && renderedLinesArr.length() > 0) {
      for (idx in 0 until renderedLinesArr.length()) {
        previewLines.add(renderedLinesArr.optString(idx, ""))
      }
    }
    val hasExactPreviewLines = previewLines.isNotEmpty()
    val effectiveContent =
        if (hasExactPreviewLines) {
          previewLines.joinToString("\n")
        } else {
          content
        }

    // Use Layout.getDesiredWidth + safety buffer so lines never unexpectedly re-wrap
    val desiredWidth =
        effectiveContent
            .split("\n")
            .maxOfOrNull { line -> Layout.getDesiredWidth(line, textPaint) }
            ?.plus(fontSizePx * (if (isItalic) 0.18f else 0.12f))
            ?: fontSizePx
    val maxAllowedWidth =
        if (hasExactPreviewLines) {
          maxOf(maxInnerTextWidth, ceil(desiredWidth).toInt())
              .coerceAtMost((maxBoxWidthPx * 1.12f).roundToInt())
        } else {
          maxInnerTextWidth
        }
    val layoutWidth =
        ceil(desiredWidth).toInt().coerceIn(ceil(fontSizePx).toInt(), maxAllowedWidth)

    val layoutAlign =
        when (alignmentStr) {
          "left" -> Layout.Alignment.ALIGN_NORMAL
          "right" -> Layout.Alignment.ALIGN_OPPOSITE
          else -> Layout.Alignment.ALIGN_CENTER
        }

    val staticLayout =
        StaticLayout.Builder.obtain(
                effectiveContent,
                0,
                effectiveContent.length,
                textPaint,
                layoutWidth,
            )
            .setAlignment(layoutAlign)
            .setLineSpacing(lineSpacingAdd, 1.0f)
            .setIncludePad(true)
            .build()

    // Tightly fit single-line width while preserving multi-line alignment box width
    val actualTextWidth =
        if (staticLayout.lineCount <= 1) {
          ceil(staticLayout.getLineWidth(0)).toInt().coerceIn(1, layoutWidth)
        } else {
          layoutWidth
        }

    // Symmetric transparent bleed pad prevents clipping of drop shadows, borders & italic overhangs without shifting center
    val bleedPad = ceil(shadowRadius + shadowDy + strokeMargin).toInt().coerceAtLeast(4)
    val boxW = (actualTextWidth + padX * 2 + strokeMargin * 2).coerceAtLeast(16)
    val boxH = (staticLayout.height + padY * 2 + strokeMargin * 2).coerceAtLeast(16)
    val bmpW = boxW + bleedPad * 2
    val bmpH = boxH + bleedPad * 2

    val bitmap = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)

    val rect =
        RectF(
            (bleedPad + strokeMargin).toFloat(),
            (bleedPad + strokeMargin).toFloat(),
            (bleedPad + boxW - strokeMargin).toFloat(),
            (bleedPad + boxH - strokeMargin).toFloat(),
        )
    val radius =
        if (isSticker && !isEmoji) {
          boxH / 2f
        } else {
          (6f * pxPerUnit).coerceAtLeast(4f)
        }

    if (drawBgPill && bgColor != Color.TRANSPARENT) {
      val bgPaint =
          Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = bgColor
            this.style = Paint.Style.FILL
          }
      canvas.drawRoundRect(rect, radius, radius, bgPaint)
    }

    if (hasStroke && strokeWidthPx > 0.5f) {
      val borderPaint =
          Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = strokeColor
            this.style = Paint.Style.STROKE
            strokeWidth = strokeWidthPx
          }
      canvas.drawRoundRect(rect, radius, radius, borderPaint)
    }

    // Offset single-line text if StaticLayout centered/right-aligned inside a slightly wider layoutWidth
    val singleLineShiftX =
        if (staticLayout.lineCount <= 1) {
          -staticLayout.getLineLeft(0)
        } else {
          0f
        }

    canvas.save()
    canvas.translate(
        (bleedPad + padX + strokeMargin).toFloat() + singleLineShiftX,
        (bleedPad + padY + strokeMargin).toFloat(),
    )
    staticLayout.draw(canvas)
    canvas.restore()

    return bitmap
  }

  private fun parseCssColor(raw: String, fallback: Int): Int {
    val trimmed = raw.trim()
    if (trimmed.startsWith("rgba(", ignoreCase = true) && trimmed.endsWith(")")) {
      val parts =
          trimmed
              .substring(5, trimmed.length - 1)
              .split(",")
              .map { it.trim() }
      if (parts.size == 4) {
        val r = parts[0].toIntOrNull()?.coerceIn(0, 255) ?: 0
        val g = parts[1].toIntOrNull()?.coerceIn(0, 255) ?: 0
        val b = parts[2].toIntOrNull()?.coerceIn(0, 255) ?: 0
        val aFloat = parts[3].toFloatOrNull()?.coerceIn(0f, 1f) ?: 1f
        return Color.argb((aFloat * 255f).roundToInt(), r, g, b)
      }
    }
    return try {
      Color.parseColor(trimmed)
    } catch (_: Exception) {
      fallback
    }
  }

  private fun createCinematicLetterboxBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val paint = Paint().apply { color = Color.BLACK }
    val barH = (h * 0.12f)
    canvas.drawRect(0f, 0f, w.toFloat(), barH, paint)
    canvas.drawRect(0f, h - barH, w.toFloat(), h.toFloat(), paint)
    return bmp
  }

  private fun createVhsScanlineBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val paint = Paint().apply { color = Color.argb(65, 255, 255, 255) }
    val step = (h / 36).coerceAtLeast(8)
    var y = 0
    while (y < h) {
      canvas.drawRect(0f, y.toFloat(), w.toFloat(), (y + 2).toFloat(), paint)
      y += step
    }
    return bmp
  }

  private fun createLightLeakBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
          shader =
              LinearGradient(
                  0f,
                  0f,
                  w.toFloat(),
                  h.toFloat(),
                  intArrayOf(
                      Color.argb(175, 255, 138, 0),
                      Color.argb(0, 255, 138, 0),
                      Color.argb(150, 239, 68, 68),
                  ),
                  floatArrayOf(0f, 0.55f, 1f),
                  Shader.TileMode.CLAMP,
              )
        }
    canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
    return bmp
  }

  private fun createGlitchOverlayBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val pink = Paint().apply { color = Color.argb(145, 236, 72, 153) }
    val cyan = Paint().apply { color = Color.argb(145, 34, 211, 238) }
    canvas.drawRect(0f, h * 0.22f, w.toFloat(), h * 0.235f, pink)
    canvas.drawRect(0f, h * 0.48f, w.toFloat(), h * 0.492f, cyan)
    canvas.drawRect(0f, h * 0.74f, w.toFloat(), h * 0.758f, pink)
    return bmp
  }

  private fun createVignetteBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val cx = w / 2f
    val cy = h / 2f
    val radius = maxOf(w, h) * 0.68f
    val paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
          shader =
              RadialGradient(
                  cx,
                  cy,
                  radius,
                  intArrayOf(
                      Color.TRANSPARENT,
                      Color.argb(40, 0, 0, 0),
                      Color.argb(190, 0, 0, 0),
                  ),
                  floatArrayOf(0.45f, 0.78f, 1f),
                  Shader.TileMode.CLAMP,
              )
        }
    canvas.drawRect(0f, 0f, w.toFloat(), h.toFloat(), paint)
    return bmp
  }

  private fun createGlowBorderBitmap(w: Int, h: Int): Bitmap {
    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val strokeW = (minOf(w, h) * 0.03f).coerceIn(8f, 24f)
    val paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
          color = Color.argb(165, 255, 183, 77)
          style = Paint.Style.STROKE
          strokeWidth = strokeW
        }
    canvas.drawRect(
        strokeW / 2f,
        strokeW / 2f,
        w - strokeW / 2f,
        h - strokeW / 2f,
        paint,
    )
    return bmp
  }
}
