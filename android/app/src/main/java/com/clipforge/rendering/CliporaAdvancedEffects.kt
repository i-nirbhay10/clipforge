package com.clipforge.rendering

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.audio.SpeedProvider
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import androidx.media3.effect.MatrixTransformation
import androidx.media3.effect.OverlaySettings
import java.nio.ByteBuffer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import org.json.JSONArray
import org.json.JSONObject

data class KeyframePoint(
    val timeMs: Long,
    val property: String,
    val value: Float,
    val easing: String,
)

/**
 * Exact Kotlin port of `src/utils/keyframes.ts` so exported video and overlay
 * motion matches live preview interpolation frame-for-frame.
 */
object KeyframeTrackEvaluator {

  fun parseKeyframes(arr: JSONArray?): List<KeyframePoint> {
    if (arr == null || arr.length() == 0) {
      return emptyList()
    }
    val list = ArrayList<KeyframePoint>(arr.length())
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      val prop = obj.optString("property", "")
      if (prop.isBlank()) continue
      list.add(
          KeyframePoint(
              timeMs = obj.optLong("timeMs", 0L).coerceAtLeast(0L),
              property = prop,
              value = obj.optDouble("value", 0.0).toFloat(),
              easing = obj.optString("easing", "easeInOut"),
          ),
      )
    }
    return list
  }

  fun applyEasing(rawT: Float, easing: String): Float {
    val t = rawT.coerceIn(0f, 1f)
    return when (easing) {
      "linear" -> t
      "easeIn" -> t * t
      "easeOut" -> 1f - (1f - t) * (1f - t)
      else ->
          if (t < 0.5f) {
            2f * t * t
          } else {
            1f - (-2f * t + 2f).pow(2f) / 2f
          }
    }
  }

  fun evaluate(
      keyframes: List<KeyframePoint>,
      property: String,
      localTimeMs: Long,
      fallback: Float,
  ): Float {
    if (keyframes.isEmpty()) return fallback
    val matching = keyframes.filter { it.property == property }.sortedBy { it.timeMs }
    if (matching.isEmpty()) return fallback
    val first = matching.first()
    if (matching.size == 1 || localTimeMs <= first.timeMs) return first.value
    val last = matching.last()
    if (localTimeMs >= last.timeMs) return last.value

    for (i in 0 until matching.size - 1) {
      val prev = matching[i]
      val next = matching[i + 1]
      if (localTimeMs in prev.timeMs..next.timeMs) {
        val span = (next.timeMs - prev.timeMs).coerceAtLeast(1L).toFloat()
        val rawT = (localTimeMs - prev.timeMs).toFloat() / span
        val eased = applyEasing(rawT, next.easing)
        return prev.value + (next.value - prev.value) * eased
      }
    }
    return fallback
  }
}

/**
 * Per-frame OpenGL 2D MatrixTransformation unifying main-video pan, scale,
 * flip, rotation, keyframed camera motion, and incoming scene transitions
 * (`slideLeft`, `zoomIn`, `whipBlur`, `cube3d`).
 */
@OptIn(UnstableApi::class)
class ClipTransformMatrixEffect(
    private val basePosX: Float,
    private val basePosY: Float,
    private val baseScale: Float,
    private val flipH: Boolean,
    private val flipV: Boolean,
    private val baseRotationDeg: Float,
    private val keyframes: List<KeyframePoint>,
    private val transitionType: String,
    private val transitionDurationMs: Long,
) : MatrixTransformation {

  private val matrix = Matrix()

  override fun getMatrix(presentationTimeUs: Long): Matrix {
    matrix.reset()
    val localMs = (presentationTimeUs / 1000L).coerceAtLeast(0L)

    var posX = KeyframeTrackEvaluator.evaluate(keyframes, "positionX", localMs, basePosX)
    var posY = KeyframeTrackEvaluator.evaluate(keyframes, "positionY", localMs, basePosY)
    var scale = KeyframeTrackEvaluator.evaluate(keyframes, "scale", localMs, baseScale)
        .coerceIn(0.2f, 4.0f)
    val rotDeg = KeyframeTrackEvaluator.evaluate(keyframes, "rotationDeg", localMs, baseRotationDeg)

    var transScaleX = 1f
    var transScaleY = 1f
    var transShiftX = 0f

    if (transitionType != "none" && transitionDurationMs > 0L && localMs < transitionDurationMs) {
      val p = (localMs.toFloat() / transitionDurationMs.toFloat()).coerceIn(0f, 1f)
      val eased = 1f - (1f - p) * (1f - p)
      when (transitionType) {
        "slideLeft" -> transShiftX = (1f - eased) * 0.9f
        "whipBlur" -> {
          transShiftX = (1f - eased) * 0.7f
          transScaleX = 1f + (1f - eased) * 0.14f
        }
        "zoomIn" -> {
          val s = 0.7f + 0.3f * eased
          transScaleX = s
          transScaleY = s
        }
        "cube3d" -> {
          transScaleX = (0.35f + 0.65f * eased).coerceAtLeast(0.15f)
          transScaleY = 0.86f + 0.14f * eased
        }
      }
    }

    val sx = scale * transScaleX * (if (flipH) -1f else 1f)
    val sy = scale * transScaleY * (if (flipV) -1f else 1f)

    // Media3 MatrixTransformation operates in NDC [-1, 1] space
    matrix.postScale(sx, sy)
    if (kotlin.math.abs(rotDeg) > 0.05f) {
      matrix.postRotate(-rotDeg)
    }
    val ndcDx = (posX * 2f) + transShiftX
    val ndcDy = -posY * 2f
    if (kotlin.math.abs(ndcDx) > 0.001f || kotlin.math.abs(ndcDy) > 0.001f) {
      matrix.postTranslate(ndcDx, ndcDy)
    }
    return matrix
  }
}

/**
 * Per-frame timed color veil overlay for `fade` (black fade-in) and
 * `flashWhite` (white exposure flash) scene transitions during export.
 */
@OptIn(UnstableApi::class)
class TransitionTintOverlay(
    private val colorInt: Int,
    private val durationMs: Long,
    private val maxAlpha: Float = 0.92f,
) : BitmapOverlay() {

  private val pixelBitmap: Bitmap =
      Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888).apply {
        eraseColor(colorInt)
      }

  private val durationUs = durationMs.coerceAtLeast(100L) * 1000L

  override fun getBitmap(presentationTimeUs: Long): Bitmap = pixelBitmap

  override fun getOverlaySettings(presentationTimeUs: Long): OverlaySettings {
    val alpha =
        if (presentationTimeUs in 0L..durationUs) {
          val p = (presentationTimeUs.toFloat() / durationUs.toFloat()).coerceIn(0f, 1f)
          ((1f - p) * maxAlpha).coerceIn(0f, 1f)
        } else {
          0f
        }
    return OverlaySettings.Builder()
        .setOverlayFrameAnchor(0f, 0f)
        .setBackgroundFrameAnchor(0f, 0f)
        .setScale(512f, 512f)
        .setAlphaScale(alpha)
        .build()
  }

  override fun release() {
    super.release()
    if (!pixelBitmap.isRecycled) {
      pixelBitmap.recycle()
    }
  }
}

/**
 * Generates a matte mask overlay bitmap (`circle`, `rounded`, `rectangle`,
 * `split`, `filmstrip`) matching live preview framing.
 */
object CliporaMaskRenderer {

  fun createMaskOverlayBitmap(
      shape: String,
      size: Float,
      outputWidth: Int,
      outputHeight: Int,
  ): Bitmap? {
    if (shape == "none" || shape.isBlank()) return null
    val w = outputWidth.coerceIn(360, 1920)
    val h = outputHeight.coerceIn(360, 1920)
    val safeSize = size.coerceIn(0.3f, 1.0f)

    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    canvas.drawColor(Color.BLACK)

    val clearPaint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
          xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
        }

    val cx = w / 2f
    val cy = h / 2f
    when (shape) {
      "circle" -> {
        val radius = (min(w, h) * safeSize) / 2f
        canvas.drawCircle(cx, cy, radius, clearPaint)
      }
      "rounded" -> {
        val rw = w * safeSize
        val rh = h * safeSize
        val rect = RectF(cx - rw / 2f, cy - rh / 2f, cx + rw / 2f, cy + rh / 2f)
        val corner = min(rw, rh) * 0.14f
        canvas.drawRoundRect(rect, corner, corner, clearPaint)
      }
      "rectangle" -> {
        val rw = w * safeSize
        val rh = h * safeSize
        val rect = RectF(cx - rw / 2f, cy - rh / 2f, cx + rw / 2f, cy + rh / 2f)
        canvas.drawRect(rect, clearPaint)
      }
      "split" -> {
        val rw = w * 0.52f
        val rect = RectF(cx - rw / 2f, 0f, cx + rw / 2f, h.toFloat())
        canvas.drawRect(rect, clearPaint)
      }
      "filmstrip" -> {
        val rh = h * (safeSize * 0.68f).coerceAtLeast(0.45f)
        val rect = RectF(0f, cy - rh / 2f, w.toFloat(), cy + rh / 2f)
        canvas.drawRect(rect, clearPaint)
      }
      else -> {
        bmp.recycle()
        return null
      }
    }
    return bmp
  }
}

/**
 * Exact Kotlin port of `src/utils/speedRamps.ts` implementing Media3 `SpeedProvider`
 * for piecewise-stepped velocity curves (`montage`, `hero`, `bullet`, `jumpCut`, `flashIn`, `flashOut`).
 */
@OptIn(UnstableApi::class)
class SpeedRampProvider(
    presetId: String,
    sourceDurationUs: Long,
    fallbackSpeed: Float = 1f,
) : SpeedProvider {

  private val segments: List<Pair<Long, Float>>
  private val safeFallback = fallbackSpeed.coerceIn(0.25f, 4f)

  init {
    val controlPoints: List<Pair<Float, Float>> =
        when (presetId) {
          "montage" -> listOf(0f to 2.4f, 0.28f to 0.6f, 0.72f to 0.6f, 1f to 2.2f)
          "hero" -> listOf(0f to 2.2f, 0.35f to 0.45f, 0.65f to 0.45f, 1f to 1.8f)
          "bullet" -> listOf(0f to 1.8f, 0.4f to 0.35f, 0.6f to 0.35f, 1f to 1.8f)
          "jumpCut" -> listOf(0f to 2.6f, 0.25f to 0.8f, 0.5f to 2.6f, 0.75f to 0.8f, 1f to 2.4f)
          "flashIn" -> listOf(0f to 3.0f, 0.3f to 1.0f, 1f to 1.0f)
          "flashOut" -> listOf(0f to 1.0f, 0.7f to 1.0f, 1f to 3.0f)
          else -> emptyList()
        }

    val durUs = sourceDurationUs.coerceAtLeast(500_000L)
    if (controlPoints.isEmpty()) {
      segments = listOf(0L to safeFallback)
    } else {
      val steps = 16
      val built = ArrayList<Pair<Long, Float>>(steps)
      for (i in 0 until steps) {
        val t = i.toFloat() / steps.toFloat()
        val timeUs = (t * durUs).toLong()
        val speed = evalControlPoints(controlPoints, t)
        built.add(timeUs to speed)
      }
      segments = built
    }
  }

  private fun evalControlPoints(pts: List<Pair<Float, Float>>, t: Float): Float {
    val clamped = t.coerceIn(0f, 1f)
    for (i in 0 until pts.size - 1) {
      val (t0, s0) = pts[i]
      val (t1, s1) = pts[i + 1]
      if (clamped in t0..t1) {
        val span = (t1 - t0).coerceAtLeast(0.0001f)
        val local = (clamped - t0) / span
        val eased = (1f - cos(local * PI).toFloat()) / 2f
        return (s0 + (s1 - s0) * eased).coerceIn(0.25f, 4f)
      }
    }
    return pts.last().second.coerceIn(0.25f, 4f)
  }

  override fun getSpeed(timeUs: Long): Float {
    var result = safeFallback
    for ((segTime, segSpeed) in segments) {
      if (timeUs >= segTime) {
        result = segSpeed
      } else {
        break
      }
    }
    return result
  }

  override fun getNextSpeedChangeTimeUs(timeUs: Long): Long {
    for ((segTime, _) in segments) {
      if (segTime > timeUs) {
        return segTime
      }
    }
    return C.TIME_UNSET
  }
}

/**
 * Real 16-bit PCM Audio FX DSP processor supporting `studio`, `warm`, `bass`,
 * `echo`, and `radio` acoustic treatments in native Media3 export.
 */
@OptIn(UnstableApi::class)
class AudioFxPcmProcessor(
    private val presetId: String,
) : BaseAudioProcessor() {

  private var lpStateL = 0f
  private var lpStateR = 0f
  private var hpStateL = 0f
  private var hpStateR = 0f
  private var prevInL = 0f
  private var prevInR = 0f
  private var echoBuf: FloatArray = FloatArray(0)
  private var echoIdx = 0

  override fun onConfigure(
      inputAudioFormat: AudioProcessor.AudioFormat,
  ): AudioProcessor.AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT || presetId == "none") {
      return AudioProcessor.AudioFormat.NOT_SET
    }
    val sr = inputAudioFormat.sampleRate.coerceAtLeast(8000)
    val ch = inputAudioFormat.channelCount.coerceAtLeast(1)
    if (presetId == "echo") {
      val delayFrames = (sr * 0.24f).roundToInt().coerceIn(256, 32768)
      echoBuf = FloatArray(delayFrames * ch)
      echoIdx = 0
    } else {
      echoBuf = FloatArray(0)
    }
    lpStateL = 0f
    lpStateR = 0f
    hpStateL = 0f
    hpStateR = 0f
    prevInL = 0f
    prevInR = 0f
    return inputAudioFormat
  }

  override fun queueInput(inputBuffer: ByteBuffer) {
    val remaining = inputBuffer.remaining()
    if (remaining == 0) return

    val ch = inputAudioFormat.channelCount.coerceAtLeast(1)
    val frameCount = remaining / (2 * ch)
    val outBuffer = replaceOutputBuffer(remaining)

    for (f in 0 until frameCount) {
      for (c in 0 until ch) {
        val raw = inputBuffer.short.toFloat() / 32768f
        val isRight = c == 1
        val processed =
            when (presetId) {
              "studio" -> {
                // High-pass rumble cut + subtle presence boost + soft limiter
                val prevIn = if (isRight) prevInR else prevInL
                val hpPrev = if (isRight) hpStateR else hpStateL
                val hp = 0.985f * (hpPrev + raw - prevIn)
                if (isRight) {
                  prevInR = raw
                  hpStateR = hp
                } else {
                  prevInL = raw
                  hpStateL = hp
                }
                val lpPrev = if (isRight) lpStateR else lpStateL
                val lp = lpPrev + 0.28f * (hp - lpPrev)
                if (isRight) lpStateR = lp else lpStateL = lp
                val presence = hp + (hp - lp) * 0.32f
                softLimit(presence * 1.08f)
              }
              "warm" -> {
                val lpPrev = if (isRight) lpStateR else lpStateL
                val lp = lpPrev + 0.18f * (raw - lpPrev)
                if (isRight) lpStateR = lp else lpStateL = lp
                softLimit(raw * 0.72f + lp * 0.48f)
              }
              "bass" -> {
                val lpPrev = if (isRight) lpStateR else lpStateL
                val lp = lpPrev + 0.06f * (raw - lpPrev)
                if (isRight) lpStateR = lp else lpStateL = lp
                softLimit(raw * 0.88f + lp * 0.78f)
              }
              "radio" -> {
                val prevIn = if (isRight) prevInR else prevInL
                val hpPrev = if (isRight) hpStateR else hpStateL
                val hp = 0.92f * (hpPrev + raw - prevIn)
                if (isRight) {
                  prevInR = raw
                  hpStateR = hp
                } else {
                  prevInL = raw
                  hpStateL = hp
                }
                val lpPrev = if (isRight) lpStateR else lpStateL
                val bp = lpPrev + 0.24f * (hp - lpPrev)
                if (isRight) lpStateR = bp else lpStateL = bp
                softLimit(bp * 1.45f)
              }
              "echo" -> {
                if (echoBuf.isNotEmpty()) {
                  val delayed = echoBuf[echoIdx]
                  val mixed = softLimit(raw + delayed * 0.34f)
                  echoBuf[echoIdx] = softLimit(raw + delayed * 0.28f)
                  echoIdx = (echoIdx + 1) % echoBuf.size
                  mixed
                } else {
                  raw
                }
              }
              else -> raw
            }

        val sampleInt = (processed * 32767f).roundToInt().coerceIn(-32768, 32767)
        outBuffer.putShort(sampleInt.toShort())
      }
    }

    while (inputBuffer.hasRemaining()) {
      outBuffer.put(inputBuffer.get())
    }
    outBuffer.flip()
  }

  private fun softLimit(x: Float): Float {
    val clamped = x.coerceIn(-2.5f, 2.5f)
    return clamped / (1f + kotlin.math.abs(clamped) * 0.32f)
  }

  override fun onFlush() {
    lpStateL = 0f
    lpStateR = 0f
    hpStateL = 0f
    hpStateR = 0f
    prevInL = 0f
    prevInR = 0f
    echoIdx = 0
    if (echoBuf.isNotEmpty()) {
      echoBuf.fill(0f)
    }
  }

  override fun onReset() {
    onFlush()
    echoBuf = FloatArray(0)
  }
}

/**
 * Automatically dips background music tracks by ~-10 dB (gain 0.32) with smooth
 * 200ms linear ramps whenever any voiceover window is active on the timeline.
 */
@OptIn(UnstableApi::class)
class DuckingAudioProcessor(
    private val clipStartMs: Long,
    private val duckWindowsMs: List<Pair<Long, Long>>,
    private val duckGain: Float = 0.32f,
) : BaseAudioProcessor() {

  private var framesProcessed: Long = 0L

  override fun onConfigure(
      inputAudioFormat: AudioProcessor.AudioFormat,
  ): AudioProcessor.AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT || duckWindowsMs.isEmpty()) {
      return AudioProcessor.AudioFormat.NOT_SET
    }
    framesProcessed = 0L
    return inputAudioFormat
  }

  override fun queueInput(inputBuffer: ByteBuffer) {
    val remaining = inputBuffer.remaining()
    if (remaining == 0) return

    val ch = inputAudioFormat.channelCount.coerceAtLeast(1)
    val sr = inputAudioFormat.sampleRate.coerceAtLeast(8000)
    val frameCount = remaining / (2 * ch)
    val outBuffer = replaceOutputBuffer(remaining)
    val rampMs = 200f

    for (f in 0 until frameCount) {
      val timelineMs = clipStartMs + ((framesProcessed + f) * 1000L) / sr
      var gain = 1f
      for ((wStart, wEnd) in duckWindowsMs) {
        if (timelineMs in (wStart - 200L)..(wEnd + 200L)) {
          val g =
              when {
                timelineMs < wStart -> {
                  val p = ((timelineMs - (wStart - 200L)).toFloat() / rampMs).coerceIn(0f, 1f)
                  1f - p * (1f - duckGain)
                }
                timelineMs > wEnd -> {
                  val p = ((timelineMs - wEnd).toFloat() / rampMs).coerceIn(0f, 1f)
                  duckGain + p * (1f - duckGain)
                }
                else -> duckGain
              }
          if (g < gain) gain = g
        }
      }
      for (c in 0 until ch) {
        val sample = inputBuffer.short.toInt()
        val scaled = (sample * gain).roundToInt().coerceIn(-32768, 32767)
        outBuffer.putShort(scaled.toShort())
      }
    }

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
 * Evaluates text & sticker entrance/loop animation deltas at `localMs` inside
 * a timed overlay so exported overlays animate smoothly matching live preview.
 */
object OverlayAnimationEvaluator {

  data class AnimDelta(
      val alphaMultiplier: Float = 1f,
      val scaleMultiplier: Float = 1f,
      val ndcOffsetY: Float = 0f,
      val rotDeltaDeg: Float = 0f,
  )

  fun evaluate(animationId: String, localMs: Long): AnimDelta {
    if (animationId.isBlank() || animationId == "none") return AnimDelta()
    val tSec = localMs.coerceAtLeast(0L) / 1000f
    return when (animationId.lowercase()) {
      "fade", "fade in" -> {
        val p = (localMs.toFloat() / 600f).coerceIn(0f, 1f)
        AnimDelta(alphaMultiplier = p)
      }
      "pop" -> {
        val p = (localMs.toFloat() / 420f).coerceIn(0f, 1f)
        // Slight overshoot spring feel
        val s =
            if (p < 0.7f) {
              0.65f + (p / 0.7f) * 0.43f
            } else {
              1.08f - ((p - 0.7f) / 0.3f) * 0.08f
            }
        AnimDelta(scaleMultiplier = s)
      }
      "slideup", "slide up" -> {
        val p = (localMs.toFloat() / 480f).coerceIn(0f, 1f)
        val eased = 1f - (1f - p).pow(3f)
        AnimDelta(alphaMultiplier = p, ndcOffsetY = -(1f - eased) * 0.14f)
      }
      "bounce" -> {
        val wave = sin(tSec * PI * 2.5).toFloat()
        AnimDelta(ndcOffsetY = kotlin.math.abs(wave) * 0.045f)
      }
      "pulse", "typewriter" -> {
        val wave = sin(tSec * PI * 2.0).toFloat()
        AnimDelta(scaleMultiplier = 1f + wave * 0.06f)
      }
      "float" -> {
        val wave = sin(tSec * PI * 1.4).toFloat()
        AnimDelta(ndcOffsetY = wave * 0.035f)
      }
      "spin", "gentle spin" -> {
        AnimDelta(rotDeltaDeg = (tSec * 48f) % 360f)
      }
      else -> AnimDelta()
    }
  }
}
