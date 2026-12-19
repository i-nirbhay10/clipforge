package com.clipforge.storage

import android.content.Context
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Crash-safe, atomic offline-first JSON storage module persisting Clipforge
 * projects, onboarding status, and user settings into app-private storage
 * (filesDir/clipora_state) with synchronous SharedPreferences backup for
 * compact settings keys.
 */
class CliporaStorageModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val ioExecutor = Executors.newSingleThreadExecutor()
  private val prefs by lazy {
    reactContext.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
  }

  override fun getName(): String = MODULE_NAME

  override fun invalidate() {
    // Allow queued atomic writes to finish cleanly before shutting down
    ioExecutor.shutdown()
    try {
      ioExecutor.awaitTermination(1500, TimeUnit.MILLISECONDS)
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
    super.invalidate()
  }

  @ReactMethod
  fun readItem(key: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val file = resolveKeyFile(key)
        if (file.exists() && file.length() > 0L) {
          promise.resolve(file.readText(Charsets.UTF_8))
          return@execute
        }
        val backup = prefs.getString(sanitizeKey(key), null)
        promise.resolve(backup)
      } catch (err: Exception) {
        val backup = try {
          prefs.getString(sanitizeKey(key), null)
        } catch (_: Exception) {
          null
        }
        if (backup != null) {
          promise.resolve(backup)
        } else {
          promise.reject("STORAGE_READ_ERROR", err.message ?: "Failed to read storage key.", err)
        }
      }
    }
  }

  @ReactMethod
  fun writeItem(key: String, value: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val safeKey = sanitizeKey(key)
        val targetFile = resolveKeyFile(key)
        val tmpFile = File(targetFile.parentFile, "${targetFile.name}.tmp")

        // Write and fsync to flash before atomic POSIX rename (never pre-delete target)
        FileOutputStream(tmpFile).use { fos ->
          fos.write(value.toByteArray(Charsets.UTF_8))
          fos.flush()
          fos.fd.sync()
        }

        if (!tmpFile.renameTo(targetFile)) {
          tmpFile.copyTo(targetFile, overwrite = true)
          tmpFile.delete()
        }

        // Mirror compact payloads (such as settings/profile/onboarding) into
        // SharedPreferences via synchronous commit() on this IO thread.
        if (value.length <= MAX_PREFS_BACKUP_CHARS) {
          prefs.edit().putString(safeKey, value).commit()
        }

        promise.resolve(true)
      } catch (err: Exception) {
        promise.reject("STORAGE_WRITE_ERROR", err.message ?: "Failed to write storage key.", err)
      }
    }
  }

  @ReactMethod
  fun removeItem(key: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val safeKey = sanitizeKey(key)
        val file = resolveKeyFile(key)
        if (file.exists()) {
          file.delete()
        }
        prefs.edit().remove(safeKey).commit()
        promise.resolve(true)
      } catch (err: Exception) {
        promise.reject("STORAGE_DELETE_ERROR", err.message ?: "Failed to remove storage key.", err)
      }
    }
  }

  private fun sanitizeKey(rawKey: String): String =
      rawKey.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")

  private fun resolveKeyFile(rawKey: String): File {
    val safeKey = sanitizeKey(rawKey)
    val dir =
        File(reactContext.applicationContext.filesDir, "clipora_state").apply {
          if (!exists()) {
            mkdirs()
          }
        }
    return File(dir, "$safeKey.json")
  }

  companion object {
    const val MODULE_NAME = "CliporaStorage"
    private const val PREFS_NAME = "clipforge_state_backup"
    private const val MAX_PREFS_BACKUP_CHARS = 65_536
  }
}
