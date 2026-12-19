package com.clipforge.preview

import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

/**
 * React Native ViewManager bridging CliporaPreviewView (Jetpack Media3 ExoPlayer).
 */
class CliporaPreviewViewManager : SimpleViewManager<CliporaPreviewView>() {

  override fun getName(): String = REACT_CLASS

  override fun createViewInstance(reactContext: ThemedReactContext): CliporaPreviewView =
      CliporaPreviewView(reactContext)

  @ReactProp(name = "active", defaultBoolean = true)
  fun setActive(view: CliporaPreviewView, active: Boolean) {
    view.setActive(active)
  }

  @ReactProp(name = "sourceUri")
  fun setSourceUri(view: CliporaPreviewView, uri: String?) {
    view.setSourceUri(uri)
  }

  @ReactProp(name = "paused", defaultBoolean = true)
  fun setPaused(view: CliporaPreviewView, paused: Boolean) {
    view.setPaused(paused)
  }

  @ReactProp(name = "seekPositionMs", defaultDouble = 0.0)
  fun setSeekPositionMs(view: CliporaPreviewView, positionMs: Double) {
    view.seekToPosition(positionMs.toLong())
  }

  @ReactProp(name = "volume", defaultFloat = 1f)
  fun setVolume(view: CliporaPreviewView, volume: Float) {
    view.setVolumeLevel(volume)
  }

  @ReactProp(name = "playbackSpeed", defaultFloat = 1f)
  fun setPlaybackSpeed(view: CliporaPreviewView, speed: Float) {
    view.setPlaybackSpeed(speed)
  }

  override fun onDropViewInstance(view: CliporaPreviewView) {
    view.releasePlayer()
    super.onDropViewInstance(view)
  }

  companion object {
    const val REACT_CLASS = "CliporaPreviewView"
  }
}
