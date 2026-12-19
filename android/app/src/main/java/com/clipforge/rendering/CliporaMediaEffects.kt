package com.clipforge.rendering

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.graphics.Typeface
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
 * Timed bitmap overlay for Media3 Transformer that renders styled text/stickers
 * exclusively inside [startUs, endUs] at the clip's normalized position & rotation.
 */
@OptIn(UnstableApi::class)
class TimedTextBitmapOverlay(
    private val bitmap: Bitmap,
    private val startUs: Long,
    private val endUs: Long,
    private val ndcX: Float,
    private val ndcY: Float,
    private val rotationDeg: Float,
) : BitmapOverlay() {

  private val visibleSettings: OverlaySettings =
      OverlaySettings.Builder()
          .setOverlayFrameAnchor(0f, 0f)
          .setBackgroundFrameAnchor(ndcX, ndcY)
          .setRotationDegrees(-rotationDeg)
          .setAlphaScale(1f)
          .build()

  private val hiddenSettings: OverlaySettings =
      OverlaySettings.Builder()
          .setOverlayFrameAnchor(0f, 0f)
          .setBackgroundFrameAnchor(ndcX, ndcY)
          .setRotationDegrees(-rotationDeg)
          .setAlphaScale(0f)
          .build()

  override fun getBitmap(presentationTimeUs: Long): Bitmap = bitmap

  override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings =
      if (presentationTimeUs in startUs..endUs) visibleSettings else hiddenSettings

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
private class StaticFullFrameOverlay(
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
      targetHeight: Int,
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
      val fxW = (targetHeight * 9 / 16).coerceIn(360, 1080)
      val fxH = targetHeight.coerceIn(480, 1920)
      when (effectId) {
        "cinematic" -> {
          val bmp = createCinematicLetterboxBitmap(fxW, fxH)
          effects.add(OverlayEffect(listOf(StaticFullFrameOverlay(bmp, ek))))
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

  fun buildTextAndStickerOverlays(
      overlaysJson: org.json.JSONArray?,
      targetHeight: Int,
  ): List<TextureOverlay> {
    if (overlaysJson == null || overlaysJson.length() == 0) {
      return emptyList()
    }
    val result = mutableListOf<TextureOverlay>()
    val scaleFactor = (targetHeight.toFloat() / 640f).coerceIn(0.8f, 3.2f)

    for (i in 0 until overlaysJson.length()) {
      val item = overlaysJson.optJSONObject(i) ?: continue
      val style = item.optJSONObject("textStyle") ?: continue
      val content = style.optString("content", "").trim()
      if (content.isBlank()) {
        continue
      }

      val startMs = item.optLong("timelineStartMs", 0L).coerceAtLeast(0L)
      val durationMs = item.optLong("timelineDurationMs", 3000L).coerceAtLeast(300L)
      val posX = item.optDouble("positionX", 0.0).toFloat()
      val posY = item.optDouble("positionY", 0.0).toFloat()
      val rotationDeg = item.optDouble("rotationDeg", 0.0).toFloat()

      val bitmap = renderTextBitmap(style, scaleFactor)
      val ndcX = (posX * 2f).coerceIn(-0.9f, 0.9f)
      val ndcY = (-posY * 2f).coerceIn(-0.9f, 0.9f)

      result.add(
          TimedTextBitmapOverlay(
              bitmap = bitmap,
              startUs = startMs * 1000L,
              endUs = (startMs + durationMs) * 1000L,
              ndcX = ndcX,
              ndcY = ndcY,
              rotationDeg = rotationDeg,
          ),
      )
    }

    return result
  }

  private fun renderTextBitmap(style: JSONObject, scaleFactor: Float): Bitmap {
    val content = style.optString("content", "Text")
    val fontSizePx = (style.optDouble("fontSize", 24.0).toFloat() * scaleFactor).coerceIn(18f, 160f)
    val isBold = style.optBoolean("isBold", false)
    val isItalic = style.optBoolean("isItalic", false)
    val fontFamily = style.optString("fontFamily", "System")
    val alignmentStr = style.optString("alignment", "center")
    val textColor = parseCssColor(style.optString("color", "#FFFFFF"), Color.WHITE)
    val bgStr = if (style.isNull("backgroundColor")) null else style.optString("backgroundColor", "")
    val strokeStr = if (style.isNull("strokeColor")) null else style.optString("strokeColor", "")
    val strokeWidthPx = (style.optDouble("strokeWidth", 0.0).toFloat() * scaleFactor).coerceAtLeast(0f)

    val baseFamily =
        when (fontFamily.lowercase()) {
          "serif" -> Typeface.SERIF
          "monospace" -> Typeface.MONOSPACE
          else -> Typeface.SANS_SERIF
        }
    val tfStyle =
        when {
          isBold && isItalic -> Typeface.BOLD_ITALIC
          isBold -> Typeface.BOLD
          isItalic -> Typeface.ITALIC
          else -> Typeface.NORMAL
        }
    val typeface = Typeface.create(baseFamily, tfStyle)

    val textPaint =
        TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
          color = textColor
          textSize = fontSizePx
          this.typeface = typeface
          setShadowLayer(4f * scaleFactor, 0f, 2f * scaleFactor, Color.argb(170, 0, 0, 0))
        }

    val maxLineWidth =
        content
            .split("\n")
            .maxOfOrNull { line -> textPaint.measureText(line) }
            ?.coerceAtLeast(fontSizePx)
            ?: fontSizePx
    val maxBoxWidth = (640f * scaleFactor).roundToInt().coerceAtLeast(120)
    val layoutWidth = ceil(maxLineWidth).toInt().coerceIn(40, maxBoxWidth)

    val layoutAlign =
        when (alignmentStr) {
          "left" -> Layout.Alignment.ALIGN_NORMAL
          "right" -> Layout.Alignment.ALIGN_OPPOSITE
          else -> Layout.Alignment.ALIGN_CENTER
        }

    val staticLayout =
        StaticLayout.Builder.obtain(content, 0, content.length, textPaint, layoutWidth)
            .setAlignment(layoutAlign)
            .setIncludePad(true)
            .build()

    val padX = (18f * scaleFactor).roundToInt()
    val padY = (10f * scaleFactor).roundToInt()
    val strokeMargin = ceil(strokeWidthPx).toInt()
    val bmpW = (layoutWidth + padX * 2 + strokeMargin * 2).coerceAtLeast(16)
    val bmpH = (staticLayout.height + padY * 2 + strokeMargin * 2).coerceAtLeast(16)

    val bitmap = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)

    val rect =
        RectF(
            strokeMargin.toFloat(),
            strokeMargin.toFloat(),
            (bmpW - strokeMargin).toFloat(),
            (bmpH - strokeMargin).toFloat(),
        )
    val radius = 10f * scaleFactor

    if (!bgStr.isNullOrBlank()) {
      val bgPaint =
          Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = parseCssColor(bgStr, Color.argb(200, 20, 21, 24))
            this.style = Paint.Style.FILL
          }
      canvas.drawRoundRect(rect, radius, radius, bgPaint)
    }

    if (!strokeStr.isNullOrBlank() && strokeWidthPx > 0.5f) {
      val borderPaint =
          Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = parseCssColor(strokeStr, Color.BLACK)
            this.style = Paint.Style.STROKE
            strokeWidth = strokeWidthPx
          }
      canvas.drawRoundRect(rect, radius, radius, borderPaint)
    }

    canvas.save()
    canvas.translate((padX + strokeMargin).toFloat(), (padY + strokeMargin).toFloat())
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
}
