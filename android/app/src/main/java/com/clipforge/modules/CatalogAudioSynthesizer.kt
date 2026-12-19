package com.clipforge.modules

import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/**
 * Generates original, royalty-free (CC0) studio audio assets into app-private WAV cache files.
 * Uses 22.05 kHz 16-bit PCM mono (~44 KB/s) so tracks synthesize in ~15-30ms on-device,
 * cache cleanly on disk, decode real waveforms via MediaCodec, play smoothly via ExoPlayer,
 * and mix cleanly during Media3 Transformer exports.
 */
object CatalogAudioSynthesizer {
  private const val SAMPLE_RATE = 22_050
  private const val TWO_PI = 2.0 * PI

  fun ensureTrackWav(
      cacheDir: File,
      trackId: String,
      bpm: Int,
      durationMs: Int,
      style: String,
  ): File {
    val dir =
        File(cacheDir, "clipora_catalog_audio").apply {
          if (!exists()) {
            mkdirs()
          }
        }
    val safeName = trackId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
    val outFile = File(dir, "${safeName}_v2.wav")
    if (outFile.exists() && outFile.length() > 1024L) {
      return outFile
    }

    val safeDurationMs = durationMs.coerceIn(500, 60_000)
    val safeBpm = bpm.coerceIn(60, 180)
    val totalSamples = ((safeDurationMs.toLong() * SAMPLE_RATE) / 1000L).toInt().coerceAtLeast(1024)
    val pcm = ShortArray(totalSamples)
    val seed = trackId.hashCode().toLong() and 0x7FFFFFFFL

    when {
      style.startsWith("sfx_") -> renderSfx(pcm, style, seed)
      else -> renderMusicTrack(pcm, safeBpm, style, seed)
    }

    val tempFile = File(dir, "${safeName}_v2.tmp")
    writeWavFile(tempFile, pcm)
    if (outFile.exists()) {
      outFile.delete()
    }
    if (!tempFile.renameTo(outFile)) {
      tempFile.copyTo(outFile, overwrite = true)
      tempFile.delete()
    }
    return outFile
  }

  private fun renderMusicTrack(
      pcm: ShortArray,
      bpm: Int,
      style: String,
      seed: Long,
  ) {
    val beatsPerSec = bpm / 60.0
    val samplesPerBeat = SAMPLE_RATE / beatsPerSec
    val totalSamples = pcm.size

    // Select musical scale & chord progression based on style
    val rootMidi =
        when (style) {
          "viral_beat" -> 57 // A3
          "synthwave" -> 53 // F3
          "cinematic" -> 50 // D3
          "lofi" -> 60 // C4
          "tropical" -> 62 // D4
          "electronic" -> 55 // G3
          "piano" -> 60 // C4
          "acoustic" -> 59 // B3
          "ambient" -> 52 // E3
          else -> 57
        } + ((seed % 3).toInt() - 1)

    val chordOffsets =
        when (style) {
          "cinematic", "ambient" ->
              arrayOf(
                  intArrayOf(0, 3, 7, 12),
                  intArrayOf(-4, 0, 3, 7),
                  intArrayOf(-2, 2, 5, 10),
                  intArrayOf(-5, -2, 2, 7),
              )
          "lofi", "piano" ->
              arrayOf(
                  intArrayOf(0, 4, 7, 11),
                  intArrayOf(-3, 0, 4, 7),
                  intArrayOf(-5, -1, 2, 7),
                  intArrayOf(-7, -3, 0, 4),
              )
          "viral_beat", "electronic" ->
              arrayOf(
                  intArrayOf(0, 3, 7, 10),
                  intArrayOf(5, 8, 12, 15),
                  intArrayOf(3, 7, 10, 14),
                  intArrayOf(7, 10, 14, 17),
              )
          else ->
              arrayOf(
                  intArrayOf(0, 4, 7, 12),
                  intArrayOf(7, 11, 14, 19),
                  intArrayOf(9, 12, 16, 19),
                  intArrayOf(5, 9, 12, 17),
              )
        }

    val hasDrums = style !in setOf("piano", "ambient")
    val hasArp = style in setOf("synthwave", "electronic", "viral_beat", "tropical")
    val hasWarmPad = style in setOf("cinematic", "ambient", "lofi", "piano")

    val fadeInSamples = (SAMPLE_RATE * 0.12).toInt()
    val fadeOutSamples = (SAMPLE_RATE * 0.35).toInt()

    var noiseState = (seed or 1L)
    for (i in 0 until totalSamples) {
      val t = i.toDouble() / SAMPLE_RATE
      val beatPos = i / samplesPerBeat
      val beatIndex = floor(beatPos).toInt()
      val beatFrac = beatPos - beatIndex
      val barIndex = (beatIndex / 4) % chordOffsets.size
      val chord = chordOffsets[barIndex]

      // Dynamics curve: intro -> groove -> energetic hook -> outro
      val progress = i.toDouble() / totalSamples
      val sectionEnergy =
          when {
            progress < 0.15 -> 0.65 + (progress / 0.15) * 0.2
            progress < 0.78 -> 1.0
            else -> 0.85
          }

      var sample = 0.0

      // 1. Sub / Bass foundation
      val bassFreq = midiToFreq(rootMidi + chord[0] - 12)
      val bassEnv = exp(-beatFrac * (if (hasDrums) 2.4 else 1.1))
      sample +=
          (0.24 * sin(TWO_PI * bassFreq * t) + 0.08 * sin(TWO_PI * bassFreq * 2.0 * t)) *
              (0.45 + 0.55 * bassEnv)

      // 2. Chord pad / Rhodes / Piano harmony
      val chordPulse = exp(-((beatPos % 2.0) * (if (hasWarmPad) 0.85 else 1.8)))
      var padSum = 0.0
      for (n in chord) {
        val freq = midiToFreq(rootMidi + n)
        padSum += sin(TWO_PI * freq * t) + 0.25 * sin(TWO_PI * freq * 2.0 * t)
      }
      val padGain = if (hasWarmPad) 0.11 else 0.07
      sample += padSum * padGain * (0.4 + 0.6 * chordPulse)

      // 3. Catchy rhythmic lead / arpeggio hook
      val stepPos = beatPos * (if (hasArp) 2.0 else 1.0)
      val stepIdx = floor(stepPos).toInt()
      val stepFrac = stepPos - stepIdx
      val noteIndex = (stepIdx + (seed.toInt() and 3)) % chord.size
      val melodyOctave = if (stepIdx % 8 == 6) 12 else 0
      val leadFreq = midiToFreq(rootMidi + chord[noteIndex] + 12 + melodyOctave)
      val leadEnv = exp(-stepFrac * (if (style == "piano") 3.2 else 4.8)) * min(1.0, stepFrac * 35.0)
      val leadWave =
          if (style == "synthwave" || style == "electronic") {
            0.7 * sin(TWO_PI * leadFreq * t) + 0.3 * sin(TWO_PI * leadFreq * 3.0 * t)
          } else {
            sin(TWO_PI * leadFreq * t) + 0.2 * sin(TWO_PI * leadFreq * 2.0 * t)
          }
      sample += leadWave * (0.18 * sectionEnergy) * leadEnv

      // 4. Percussion groove (kick, snare, hi-hat)
      if (hasDrums) {
        // Kick on beats 0 & 2 (or four-on-the-floor for electronic/viral)
        val isKickBeat =
            if (style == "electronic" || style == "viral_beat" || style == "synthwave") {
              true
            } else {
              beatIndex % 2 == 0
            }
        if (isKickBeat && beatFrac < 0.28) {
          val kickFreq = 46.0 + 110.0 * exp(-beatFrac * 24.0)
          val kickEnv = exp(-beatFrac * 14.0)
          sample += sin(TWO_PI * kickFreq * beatFrac / beatsPerSec) * 0.32 * kickEnv * sectionEnergy
        }

        // Snare/clap on beats 1 & 3
        if (beatIndex % 2 == 1 && beatFrac < 0.22) {
          noiseState = (noiseState * 1103515245L + 12345L) and 0x7FFFFFFFL
          val white = (noiseState.toDouble() / 0x7FFFFFFFL) * 2.0 - 1.0
          val snareEnv = exp(-beatFrac * 22.0)
          sample += (white * 0.22 + sin(TWO_PI * 195.0 * t) * 0.1) * snareEnv * sectionEnergy
        }

        // Crisp 8th-note hi-hat
        val hatFrac = (beatPos * 2.0) % 1.0
        if (hatFrac < 0.08) {
          noiseState = (noiseState * 1103515245L + 12345L) and 0x7FFFFFFFL
          val white = (noiseState.toDouble() / 0x7FFFFFFFL) * 2.0 - 1.0
          val hatEnv = exp(-hatFrac * 45.0)
          sample += white * 0.07 * hatEnv * sectionEnergy
        }
      }

      // Smooth master fade in/out & soft limiter
      var masterEnv = 1.0
      if (i < fadeInSamples) {
        masterEnv = i.toDouble() / max(1, fadeInSamples)
      } else if (i > totalSamples - fadeOutSamples) {
        masterEnv = (totalSamples - i).toDouble() / max(1, fadeOutSamples)
      }
      val limited = softClip(sample * masterEnv * 0.92)
      pcm[i] = (limited * 32_767.0).toInt().coerceIn(-32_767, 32_767).toShort()
    }
  }

  private fun renderSfx(
      pcm: ShortArray,
      style: String,
      seed: Long,
  ) {
    val totalSamples = pcm.size
    var noiseState = (seed or 1L)
    var lpState = 0.0

    for (i in 0 until totalSamples) {
      val progress = i.toDouble() / max(1, totalSamples)
      val t = i.toDouble() / SAMPLE_RATE
      noiseState = (noiseState * 1103515245L + 12345L) and 0x7FFFFFFFL
      val white = (noiseState.toDouble() / 0x7FFFFFFFL) * 2.0 - 1.0

      val sample =
          when (style) {
            "sfx_whoosh" -> {
              val alpha = 0.04 + 0.32 * sin(PI * progress)
              lpState += alpha * (white - lpState)
              val env = sin(PI * progress).pow(1.4)
              (lpState * 1.6 + sin(TWO_PI * (90.0 + 260.0 * progress) * t) * 0.18) * env
            }
            "sfx_bass_drop" -> {
              val freq = 34.0 + 130.0 * exp(-progress * 6.5)
              val env = exp(-progress * 3.8) * min(1.0, progress * 80.0)
              (sin(TWO_PI * freq * t) * 0.85 + sin(TWO_PI * freq * 0.5 * t) * 0.25) * env
            }
            "sfx_shutter" -> {
              val click1 = exp(-progress * 45.0)
              val click2 = if (progress > 0.18) exp(-(progress - 0.18) * 55.0) else 0.0
              (white * 0.65 + sin(TWO_PI * 1400.0 * t) * 0.35) * (click1 + click2 * 0.75)
            }
            "sfx_glitch" -> {
              val gate = if (((progress * 18.0).toInt() % 2) == 0) 1.0 else 0.15
              val freq = 220.0 + ((progress * 11.0).toInt() % 5) * 280.0
              val env = exp(-progress * 2.4) * gate
              (sin(TWO_PI * freq * t) * 0.5 + white * 0.4) * env
            }
            "sfx_riser" -> {
              val freq = 140.0 + 780.0 * progress.pow(1.8)
              val alpha = 0.05 + 0.45 * progress
              lpState += alpha * (white - lpState)
              val env = progress.pow(1.2) * (if (progress > 0.92) (1.0 - progress) / 0.08 else 1.0)
              (sin(TWO_PI * freq * t) * 0.45 + lpState * 0.8) * env
            }
            "sfx_pop" -> {
              val freq = 280.0 + 520.0 * exp(-progress * 14.0)
              val env = exp(-progress * 11.0) * min(1.0, progress * 90.0)
              sin(TWO_PI * freq * t) * 0.85 * env
            }
            else -> {
              // Warm crystalline glass chime
              val env = exp(-progress * 3.2) * min(1.0, progress * 60.0)
              (sin(TWO_PI * 523.25 * t) * 0.45 +
                  sin(TWO_PI * 783.99 * t) * 0.32 +
                  sin(TWO_PI * 1046.5 * t) * 0.22) * env
            }
          }

      pcm[i] = (softClip(sample) * 32_767.0).toInt().coerceIn(-32_767, 32_767).toShort()
    }
  }

  private fun midiToFreq(midi: Int): Double = 440.0 * 2.0.pow((midi - 69) / 12.0)

  private fun softClip(x: Double): Double = x / (1.0 + kotlin.math.abs(x) * 0.65)

  private fun writeWavFile(file: File, pcm: ShortArray) {
    val dataSize = pcm.size * 2
    val totalDataLen = dataSize + 36
    val byteRate = SAMPLE_RATE * 2

    BufferedOutputStream(FileOutputStream(file)).use { out ->
      fun writeIntLE(v: Int) {
        out.write(v and 0xFF)
        out.write((v shr 8) and 0xFF)
        out.write((v shr 16) and 0xFF)
        out.write((v shr 24) and 0xFF)
      }
      fun writeShortLE(v: Int) {
        out.write(v and 0xFF)
        out.write((v shr 8) and 0xFF)
      }

      out.write("RIFF".toByteArray(Charsets.US_ASCII))
      writeIntLE(totalDataLen)
      out.write("WAVE".toByteArray(Charsets.US_ASCII))
      out.write("fmt ".toByteArray(Charsets.US_ASCII))
      writeIntLE(16) // PCM chunk size
      writeShortLE(1) // PCM format
      writeShortLE(1) // Mono
      writeIntLE(SAMPLE_RATE)
      writeIntLE(byteRate)
      writeShortLE(2) // Block align
      writeShortLE(16) // Bits per sample
      out.write("data".toByteArray(Charsets.US_ASCII))
      writeIntLE(dataSize)

      val bytes = ByteArray(4096)
      var idx = 0
      while (idx < pcm.size) {
        val chunk = min(pcm.size - idx, bytes.size / 2)
        for (j in 0 until chunk) {
          val s = pcm[idx + j].toInt()
          bytes[j * 2] = (s and 0xFF).toByte()
          bytes[j * 2 + 1] = ((s shr 8) and 0xFF).toByte()
        }
        out.write(bytes, 0, chunk * 2)
        idx += chunk
      }
    }
  }
}
