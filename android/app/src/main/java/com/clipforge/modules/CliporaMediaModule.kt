package com.clipforge.modules

import android.app.Activity
import android.content.ContentUris
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Size
import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * Native Android Kotlin module providing offline-first device media browsing
 * via MediaStore, Android Photo Picker / SAF import with persistable URI access,
 * and asynchronous cached thumbnail generation.
 */
class CliporaMediaModule(
    private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val ioExecutor = Executors.newFixedThreadPool(3)
  private var pendingPickerPromise: Promise? = null

  private val activityEventListener: ActivityEventListener =
      object : BaseActivityEventListener() {
        override fun onActivityResult(
            activity: Activity,
            requestCode: Int,
            resultCode: Int,
            data: Intent?,
        ) {
          if (requestCode != REQUEST_CODE_SYSTEM_PICKER) {
            return
          }
          val promise = pendingPickerPromise ?: return
          pendingPickerPromise = null

          if (resultCode != Activity.RESULT_OK || data == null) {
            promise.resolve(Arguments.createArray())
            return
          }

          val pickedUris = mutableListOf<Uri>()
          val clipData = data.clipData
          if (clipData != null) {
            for (i in 0 until clipData.itemCount) {
              clipData.getItemAt(i)?.uri?.let { pickedUris.add(it) }
            }
          } else {
            data.data?.let { pickedUris.add(it) }
          }

          ioExecutor.execute {
            try {
              val resultArray = Arguments.createArray()
              for (uri in pickedUris) {
                try {
                  reactContext.contentResolver.takePersistableUriPermission(
                      uri,
                      Intent.FLAG_GRANT_READ_URI_PERMISSION,
                  )
                } catch (_: SecurityException) {
                  // Photo Picker URIs may grant temporary read access without persistable flags.
                }
                resultArray.pushMap(inspectPickedUri(uri))
              }
              promise.resolve(resultArray)
            } catch (err: Exception) {
              promise.reject("PICKER_INSPECT_ERROR", err.message, err)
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
    ioExecutor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun performHaptic(kind: String) {
    val activity = reactContext.currentActivity ?: return
    val constant =
        when (kind) {
          "impact" -> HapticFeedbackConstants.KEYBOARD_TAP
          "selection" -> HapticFeedbackConstants.CONTEXT_CLICK
          else -> HapticFeedbackConstants.CLOCK_TICK
        }
    activity.runOnUiThread {
      activity.window?.decorView?.performHapticFeedback(constant)
    }
  }

  @ReactMethod
  fun queryDeviceMedia(
      mediaType: String,
      sortBy: String,
      albumId: String?,
      searchQuery: String?,
      limit: Int,
      promise: Promise,
  ) {
    ioExecutor.execute {
      try {
        val normalizedType = mediaType.lowercase()
        val items = mutableListOf<MediaRecord>()

        if (normalizedType == "video" || normalizedType == "all") {
          items.addAll(queryVideos(albumId, searchQuery, limit))
        }
        if (normalizedType == "photo" || normalizedType == "all") {
          items.addAll(queryPhotos(albumId, searchQuery, limit))
        }

        val sorted = sortRecords(items, sortBy).take(limit.coerceIn(1, 500))
        val array = Arguments.createArray()
        for (record in sorted) {
          array.pushMap(record.toWritableMap())
        }
        promise.resolve(array)
      } catch (err: SecurityException) {
        promise.reject("PERMISSION_DENIED", "Media permission is required.", err)
      } catch (err: Exception) {
        promise.reject("MEDIA_QUERY_ERROR", err.message ?: "Failed to query device media.", err)
      }
    }
  }

  @ReactMethod
  fun queryDeviceAlbums(promise: Promise) {
    ioExecutor.execute {
      try {
        val albumMap = linkedMapOf<String, AlbumAccumulator>()
        collectAlbumsFromCollection(
            MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
            isVideo = true,
            albumMap = albumMap,
        )
        collectAlbumsFromCollection(
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            isVideo = false,
            albumMap = albumMap,
        )

        val result = Arguments.createArray()
        albumMap.values
            .sortedByDescending { it.latestModifiedSec }
            .forEach { acc ->
              val map = Arguments.createMap().apply {
                putString("id", acc.id)
                putString("name", acc.name)
                putInt("count", acc.videoCount + acc.photoCount)
                putInt("videoCount", acc.videoCount)
                putInt("photoCount", acc.photoCount)
                putString("coverUri", acc.coverUri)
                putString("coverMediaType", acc.coverMediaType)
              }
              result.pushMap(map)
            }
        promise.resolve(result)
      } catch (err: SecurityException) {
        promise.reject("PERMISSION_DENIED", "Media permission is required.", err)
      } catch (err: Exception) {
        promise.reject("ALBUM_QUERY_ERROR", err.message ?: "Failed to query device albums.", err)
      }
    }
  }

  @ReactMethod
  fun generateMediaThumbnail(uriString: String, timeMs: Double, promise: Promise) {
    ioExecutor.execute {
      try {
        val thumbDir = File(reactContext.cacheDir, "clipora_thumbs").apply {
          if (!exists()) {
            mkdirs()
          }
        }
        val cacheKey = sha256("${uriString}_${timeMs.toLong()}")
        val outFile = File(thumbDir, "$cacheKey.jpg")
        if (outFile.exists() && outFile.length() > 0) {
          promise.resolve(Uri.fromFile(outFile).toString())
          return@execute
        }

        val uri = Uri.parse(uriString)
        val bitmap = decodeThumbnailBitmap(uri, timeMs.toLong())
        if (bitmap == null) {
          promise.resolve(null)
          return@execute
        }

        FileOutputStream(outFile).use { stream ->
          bitmap.compress(Bitmap.CompressFormat.JPEG, 82, stream)
        }
        bitmap.recycle()
        promise.resolve(Uri.fromFile(outFile).toString())
      } catch (err: Exception) {
        promise.reject("THUMBNAIL_ERROR", err.message ?: "Failed to generate thumbnail.", err)
      }
    }
  }

  @ReactMethod
  fun generateFilmstripThumbnails(
      uriString: String,
      startMs: Double,
      endMs: Double,
      frameCount: Int,
      promise: Promise,
  ) {
    ioExecutor.execute {
      val safeCount = frameCount.coerceIn(1, 16)
      val safeStart = startMs.toLong().coerceAtLeast(0L)
      val safeEnd = endMs.toLong().coerceAtLeast(safeStart + 250L)
      val span = (safeEnd - safeStart).coerceAtLeast(250L)

      val thumbDir =
          File(reactContext.cacheDir, "clipora_thumbs").apply {
            if (!exists()) {
              mkdirs()
            }
          }

      // Sample evenly inside the clip span (offset half a step from edges for cleaner frames)
      val timestamps =
          List(safeCount) { idx ->
            val raw =
                if (safeCount == 1) {
                  safeStart + span / 2L
                } else {
                  safeStart + ((span * (idx * 2L + 1L)) / (safeCount * 2L))
                }
            // Quantize to 200ms buckets for high disk-cache hit rate across zooms/trims
            ((raw.coerceIn(safeStart, safeEnd)) / 200L) * 200L
          }

      val resultUris = arrayOfNulls<String>(safeCount)
      val missingIndices = mutableListOf<Int>()

      for (i in 0 until safeCount) {
        val cacheKey = sha256("${uriString}_fs2_${timestamps[i]}")
        val outFile = File(thumbDir, "$cacheKey.jpg")
        if (outFile.exists() && outFile.length() > 0) {
          resultUris[i] = Uri.fromFile(outFile).toString()
        } else {
          missingIndices.add(i)
        }
      }

      if (missingIndices.isNotEmpty()) {
        val retriever = MediaMetadataRetriever()
        // Use exact-frame decoding when spacing is <= 3.5s so short clips don't repeat one I-frame
        val stepMs = span / safeCount.toLong()
        val preferredOption =
            if (stepMs <= 3500L) {
              MediaMetadataRetriever.OPTION_CLOSEST
            } else {
              MediaMetadataRetriever.OPTION_CLOSEST_SYNC
            }
        try {
          retriever.setDataSource(reactContext, Uri.parse(uriString))
          for (i in missingIndices) {
            val tMs = timestamps[i]
            val cacheKey = sha256("${uriString}_fs2_$tMs")
            val outFile = File(thumbDir, "$cacheKey.jpg")
            if (outFile.exists() && outFile.length() > 0) {
              resultUris[i] = Uri.fromFile(outFile).toString()
              continue
            }
            val bmp = decodeScaledFilmstripFrame(retriever, tMs * 1000L, preferredOption)
            if (bmp != null) {
              FileOutputStream(outFile).use { stream ->
                bmp.compress(Bitmap.CompressFormat.JPEG, 72, stream)
              }
              bmp.recycle()
              resultUris[i] = Uri.fromFile(outFile).toString()
            }
          }
        } catch (_: Exception) {
          // Return whatever frames succeeded without failing the timeline UI.
        } finally {
          try {
            retriever.release()
          } catch (_: Exception) {
            // Ignore release error.
          }
        }
      }

      // Fill any single missing slot from nearest decoded neighbor to keep slot alignment
      var lastValid: String? = null
      for (i in 0 until safeCount) {
        if (resultUris[i] != null) {
          lastValid = resultUris[i]
        } else if (lastValid != null) {
          resultUris[i] = lastValid
        }
      }
      var nextValid: String? = null
      for (i in (safeCount - 1) downTo 0) {
        if (resultUris[i] != null) {
          nextValid = resultUris[i]
        } else if (nextValid != null) {
          resultUris[i] = nextValid
        }
      }

      val output = Arguments.createArray()
      for (uri in resultUris) {
        if (uri != null) {
          output.pushString(uri)
        }
      }
      promise.resolve(output)
    }
  }

  private fun decodeScaledFilmstripFrame(
      retriever: MediaMetadataRetriever,
      timeUs: Long,
      preferredOption: Int,
  ): Bitmap? {
    val safeUs = timeUs.coerceAtLeast(0L)
    val scaled =
        try {
          retriever.getScaledFrameAtTime(safeUs, preferredOption, 144, 144)
        } catch (_: Exception) {
          null
        }
    if (scaled != null) {
      return scaled
    }
    if (preferredOption != MediaMetadataRetriever.OPTION_CLOSEST_SYNC) {
      val syncScaled =
          try {
            retriever.getScaledFrameAtTime(
                safeUs,
                MediaMetadataRetriever.OPTION_CLOSEST_SYNC,
                144,
                144,
            )
          } catch (_: Exception) {
            null
          }
      if (syncScaled != null) {
        return syncScaled
      }
    }
    val raw =
        try {
          retriever.getFrameAtTime(safeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
        } catch (_: Exception) {
          null
        } ?: return null
    return try {
      val maxDim = maxOf(raw.width, raw.height).coerceAtLeast(1)
      val ratio = (144f / maxDim.toFloat()).coerceAtMost(1f)
      val dstW = (raw.width * ratio).toInt().coerceAtLeast(16)
      val dstH = (raw.height * ratio).toInt().coerceAtLeast(16)
      val resized = Bitmap.createScaledBitmap(raw, dstW, dstH, true)
      if (resized !== raw) {
        raw.recycle()
      }
      resized
    } catch (_: Exception) {
      raw
    }
  }

  @ReactMethod
  fun launchSystemPhotoPicker(maxItems: Int, promise: Promise) {
    val activity = reactContext.currentActivity
    if (activity == null) {
      promise.reject("NO_ACTIVITY", "Active Android activity is unavailable.")
      return
    }
    if (pendingPickerPromise != null) {
      promise.reject("PICKER_BUSY", "A system media picker session is already open.")
      return
    }

    pendingPickerPromise = promise
    try {
      val intent =
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Intent(MediaStore.ACTION_PICK_IMAGES).apply {
              type = "*/*"
              putExtra(MediaStore.EXTRA_PICK_IMAGES_MAX, maxItems.coerceIn(1, 50))
            }
          } else {
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
              addCategory(Intent.CATEGORY_OPENABLE)
              type = "*/*"
              putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("video/*", "image/*"))
              putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
              addFlags(
                  Intent.FLAG_GRANT_READ_URI_PERMISSION or
                      Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION,
              )
            }
          }
      activity.startActivityForResult(intent, REQUEST_CODE_SYSTEM_PICKER)
    } catch (err: Exception) {
      pendingPickerPromise = null
      promise.reject("PICKER_LAUNCH_ERROR", err.message ?: "Unable to launch picker.", err)
    }
  }

  private fun queryVideos(
      albumId: String?,
      searchQuery: String?,
      limit: Int,
  ): List<MediaRecord> {
    val projection =
        arrayOf(
            MediaStore.Video.Media._ID,
            MediaStore.Video.Media.DISPLAY_NAME,
            MediaStore.Video.Media.DURATION,
            MediaStore.Video.Media.WIDTH,
            MediaStore.Video.Media.HEIGHT,
            MediaStore.Video.Media.SIZE,
            MediaStore.Video.Media.DATE_MODIFIED,
            MediaStore.Video.Media.MIME_TYPE,
            MediaStore.Video.Media.BUCKET_ID,
            MediaStore.Video.Media.BUCKET_DISPLAY_NAME,
        )

    val selectionParts = mutableListOf<String>()
    val selectionArgs = mutableListOf<String>()
    if (!albumId.isNullOrBlank()) {
      selectionParts.add("${MediaStore.Video.Media.BUCKET_ID} = ?")
      selectionArgs.add(albumId)
    }
    if (!searchQuery.isNullOrBlank()) {
      selectionParts.add("${MediaStore.Video.Media.DISPLAY_NAME} LIKE ?")
      selectionArgs.add("%${searchQuery.trim()}%")
    }

    val selection = if (selectionParts.isEmpty()) null else selectionParts.joinToString(" AND ")
    val args = if (selectionArgs.isEmpty()) null else selectionArgs.toTypedArray()

    val results = mutableListOf<MediaRecord>()
    reactContext.contentResolver
        .query(
            MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
            projection,
            selection,
            args,
            "${MediaStore.Video.Media.DATE_MODIFIED} DESC",
        )
        ?.use { cursor ->
          val idCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media._ID)
          val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DISPLAY_NAME)
          val durCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DURATION)
          val widthCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.WIDTH)
          val heightCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.HEIGHT)
          val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.SIZE)
          val modCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.DATE_MODIFIED)
          val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.MIME_TYPE)
          val bucketIdCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.BUCKET_ID)
          val bucketNameCol = cursor.getColumnIndexOrThrow(MediaStore.Video.Media.BUCKET_DISPLAY_NAME)

          while (cursor.moveToNext() && results.size < limit) {
            val id = cursor.getLong(idCol)
            val uri = ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, id)
            results.add(
                MediaRecord(
                    id = "vid_$id",
                    uri = uri.toString(),
                    displayName = cursor.getString(nameCol) ?: "Video $id",
                    mediaType = "video",
                    durationMs = cursor.getLong(durCol).coerceAtLeast(0L),
                    width = cursor.getInt(widthCol).coerceAtLeast(0),
                    height = cursor.getInt(heightCol).coerceAtLeast(0),
                    sizeBytes = cursor.getLong(sizeCol).coerceAtLeast(0L),
                    dateModifiedMs = cursor.getLong(modCol) * 1000L,
                    mimeType = cursor.getString(mimeCol) ?: "video/mp4",
                    albumId = cursor.getString(bucketIdCol) ?: "unknown",
                    albumName = cursor.getString(bucketNameCol) ?: "Videos",
                ),
            )
          }
        }
    return results
  }

  private fun queryPhotos(
      albumId: String?,
      searchQuery: String?,
      limit: Int,
  ): List<MediaRecord> {
    val projection =
        arrayOf(
            MediaStore.Images.Media._ID,
            MediaStore.Images.Media.DISPLAY_NAME,
            MediaStore.Images.Media.WIDTH,
            MediaStore.Images.Media.HEIGHT,
            MediaStore.Images.Media.SIZE,
            MediaStore.Images.Media.DATE_MODIFIED,
            MediaStore.Images.Media.MIME_TYPE,
            MediaStore.Images.Media.BUCKET_ID,
            MediaStore.Images.Media.BUCKET_DISPLAY_NAME,
        )

    val selectionParts = mutableListOf<String>()
    val selectionArgs = mutableListOf<String>()
    if (!albumId.isNullOrBlank()) {
      selectionParts.add("${MediaStore.Images.Media.BUCKET_ID} = ?")
      selectionArgs.add(albumId)
    }
    if (!searchQuery.isNullOrBlank()) {
      selectionParts.add("${MediaStore.Images.Media.DISPLAY_NAME} LIKE ?")
      selectionArgs.add("%${searchQuery.trim()}%")
    }

    val selection = if (selectionParts.isEmpty()) null else selectionParts.joinToString(" AND ")
    val args = if (selectionArgs.isEmpty()) null else selectionArgs.toTypedArray()

    val results = mutableListOf<MediaRecord>()
    reactContext.contentResolver
        .query(
            MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
            projection,
            selection,
            args,
            "${MediaStore.Images.Media.DATE_MODIFIED} DESC",
        )
        ?.use { cursor ->
          val idCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media._ID)
          val nameCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DISPLAY_NAME)
          val widthCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.WIDTH)
          val heightCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.HEIGHT)
          val sizeCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.SIZE)
          val modCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.DATE_MODIFIED)
          val mimeCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.MIME_TYPE)
          val bucketIdCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_ID)
          val bucketNameCol = cursor.getColumnIndexOrThrow(MediaStore.Images.Media.BUCKET_DISPLAY_NAME)

          while (cursor.moveToNext() && results.size < limit) {
            val id = cursor.getLong(idCol)
            val uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id)
            results.add(
                MediaRecord(
                    id = "img_$id",
                    uri = uri.toString(),
                    displayName = cursor.getString(nameCol) ?: "Photo $id",
                    mediaType = "photo",
                    durationMs = 0L,
                    width = cursor.getInt(widthCol).coerceAtLeast(0),
                    height = cursor.getInt(heightCol).coerceAtLeast(0),
                    sizeBytes = cursor.getLong(sizeCol).coerceAtLeast(0L),
                    dateModifiedMs = cursor.getLong(modCol) * 1000L,
                    mimeType = cursor.getString(mimeCol) ?: "image/jpeg",
                    albumId = cursor.getString(bucketIdCol) ?: "unknown",
                    albumName = cursor.getString(bucketNameCol) ?: "Photos",
                ),
            )
          }
        }
    return results
  }

  private fun collectAlbumsFromCollection(
      collectionUri: Uri,
      isVideo: Boolean,
      albumMap: MutableMap<String, AlbumAccumulator>,
  ) {
    val projection =
        arrayOf(
            MediaStore.MediaColumns._ID,
            MediaStore.MediaColumns.BUCKET_ID,
            MediaStore.MediaColumns.BUCKET_DISPLAY_NAME,
            MediaStore.MediaColumns.DATE_MODIFIED,
        )
    reactContext.contentResolver
        .query(
            collectionUri,
            projection,
            null,
            null,
            "${MediaStore.MediaColumns.DATE_MODIFIED} DESC",
        )
        ?.use { cursor ->
          val idCol = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns._ID)
          val bucketIdCol = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.BUCKET_ID)
          val bucketNameCol = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.BUCKET_DISPLAY_NAME)
          val modCol = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.DATE_MODIFIED)

          while (cursor.moveToNext()) {
            val bucketId = cursor.getString(bucketIdCol) ?: continue
            val bucketName = cursor.getString(bucketNameCol) ?: "Device Album"
            val modSec = cursor.getLong(modCol)
            val itemUri = ContentUris.withAppendedId(collectionUri, cursor.getLong(idCol)).toString()
            val mediaType = if (isVideo) "video" else "photo"

            val acc =
                albumMap.getOrPut(bucketId) {
                  AlbumAccumulator(
                      id = bucketId,
                      name = bucketName,
                      coverUri = itemUri,
                      coverMediaType = mediaType,
                      latestModifiedSec = modSec,
                  )
                }
            if (isVideo) {
              acc.videoCount += 1
            } else {
              acc.photoCount += 1
            }
            if (modSec > acc.latestModifiedSec) {
              acc.latestModifiedSec = modSec
              acc.coverUri = itemUri
              acc.coverMediaType = mediaType
            }
          }
        }
  }

  private fun inspectPickedUri(uri: Uri): WritableMap {
    val resolver = reactContext.contentResolver
    val mimeType = resolver.getType(uri) ?: "application/octet-stream"
    val isVideo = mimeType.startsWith("video/")
    var displayName = uri.lastPathSegment ?: "Imported Media"
    var sizeBytes = 0L

    resolver
        .query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)
        ?.use { cursor ->
          if (cursor.moveToFirst()) {
            val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
            if (nameIdx >= 0) {
              displayName = cursor.getString(nameIdx) ?: displayName
            }
            if (sizeIdx >= 0) {
              sizeBytes = cursor.getLong(sizeIdx)
            }
          }
        }

    var durationMs = 0L
    var width = 0
    var height = 0

    if (isVideo) {
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(reactContext, uri)
        durationMs =
            retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toLongOrNull() ?: 0L
        width =
            retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
                ?.toIntOrNull() ?: 0
        height =
            retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
                ?.toIntOrNull() ?: 0
      } catch (_: Exception) {
        // Leave defaults if metadata extraction fails for unsupported container.
      } finally {
        retriever.release()
      }
    }

    return MediaRecord(
            id = "picked_${sha256(uri.toString()).take(12)}",
            uri = uri.toString(),
            displayName = displayName,
            mediaType = if (isVideo) "video" else "photo",
            durationMs = durationMs,
            width = width,
            height = height,
            sizeBytes = sizeBytes,
            dateModifiedMs = System.currentTimeMillis(),
            mimeType = mimeType,
            albumId = "system_picker",
            albumName = "System Picker",
        )
        .toWritableMap()
  }

  private fun decodeThumbnailBitmap(uri: Uri, timeMs: Long): Bitmap? {
    if (timeMs <= 0L) {
      try {
        return reactContext.contentResolver.loadThumbnail(uri, Size(320, 320), null)
      } catch (_: Exception) {
        // Fall through to MediaMetadataRetriever for videos if loadThumbnail fails.
      }
    }

    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(reactContext, uri)
      val timeUs = timeMs.coerceAtLeast(0L) * 1000L
      retriever.getFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
    } catch (_: Exception) {
      null
    } finally {
      retriever.release()
    }
  }

  private fun sortRecords(records: List<MediaRecord>, sortBy: String): List<MediaRecord> =
      when (sortBy) {
        "oldest" -> records.sortedBy { it.dateModifiedMs }
        "longest" -> records.sortedByDescending { it.durationMs }
        "largest" -> records.sortedByDescending { it.sizeBytes }
        "name" -> records.sortedBy { it.displayName.lowercase() }
        else -> records.sortedByDescending { it.dateModifiedMs }
      }

  private fun sha256(input: String): String {
    val bytes = MessageDigest.getInstance("SHA-256").digest(input.toByteArray())
    return bytes.joinToString("") { "%02x".format(it) }
  }

  private data class AlbumAccumulator(
      val id: String,
      val name: String,
      var coverUri: String,
      var coverMediaType: String,
      var latestModifiedSec: Long,
      var videoCount: Int = 0,
      var photoCount: Int = 0,
  )

  private data class MediaRecord(
      val id: String,
      val uri: String,
      val displayName: String,
      val mediaType: String,
      val durationMs: Long,
      val width: Int,
      val height: Int,
      val sizeBytes: Long,
      val dateModifiedMs: Long,
      val mimeType: String,
      val albumId: String,
      val albumName: String,
  ) {
    fun toWritableMap(): WritableMap =
        Arguments.createMap().apply {
          putString("id", id)
          putString("uri", uri)
          putString("displayName", displayName)
          putString("mediaType", mediaType)
          putDouble("durationMs", durationMs.toDouble())
          putInt("width", width)
          putInt("height", height)
          putDouble("sizeBytes", sizeBytes.toDouble())
          putDouble("dateModifiedMs", dateModifiedMs.toDouble())
          putString("mimeType", mimeType)
          putString("albumId", albumId)
          putString("albumName", albumName)
        }
  }

  companion object {
    const val MODULE_NAME = "CliporaMedia"
    private const val REQUEST_CODE_SYSTEM_PICKER = 40912
  }
}
