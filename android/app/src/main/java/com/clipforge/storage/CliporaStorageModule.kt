package com.clipforge.storage

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.util.concurrent.Executors

/**
 * Atomic, offline-first JSON storage module persisting Clipora projects and
 * user preferences into app-private storage (filesDir/clipora_state).
 */
class CliporaStorageModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val ioExecutor = Executors.newSingleThreadExecutor()

  override fun getName(): String = MODULE_NAME

  override fun invalidate() {
    ioExecutor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun readItem(key: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val file = resolveKeyFile(key)
        if (!file.exists()) {
          promise.resolve(null)
          return@execute
        }
        promise.resolve(file.readText(Charsets.UTF_8))
      } catch (err: Exception) {
        promise.reject("STORAGE_READ_ERROR", err.message ?: "Failed to read storage key.", err)
      }
    }
  }

  @ReactMethod
  fun writeItem(key: String, value: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val targetFile = resolveKeyFile(key)
        val tmpFile = File(targetFile.parentFile, "${targetFile.name}.tmp")
        tmpFile.writeText(value, Charsets.UTF_8)
        if (targetFile.exists()) {
          targetFile.delete()
        }
        if (!tmpFile.renameTo(targetFile)) {
          tmpFile.copyTo(targetFile, overwrite = true)
          tmpFile.delete()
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
        val file = resolveKeyFile(key)
        if (file.exists()) {
          file.delete()
        }
        promise.resolve(true)
      } catch (err: Exception) {
        promise.reject("STORAGE_DELETE_ERROR", err.message ?: "Failed to remove storage key.", err)
      }
    }
  }

  private fun resolveKeyFile(rawKey: String): File {
    val safeKey = rawKey.replace(Regex("[^a-zA-Z0-9_\\-]"), "_")
    val dir =
        File(reactContext.filesDir, "clipora_state").apply {
          if (!exists()) {
            mkdirs()
          }
        }
    return File(dir, "$safeKey.json")
  }

  companion object {
    const val MODULE_NAME = "CliporaStorage"
  }
}
