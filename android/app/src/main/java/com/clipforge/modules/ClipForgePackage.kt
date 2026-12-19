package com.clipforge.modules

import com.clipforge.preview.CliporaPreviewViewManager
import com.clipforge.storage.CliporaStorageModule
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

/**
 * Registers Clipora native Kotlin modules and Media3 preview view managers.
 */
class ClipForgePackage : ReactPackage {

  @Suppress("OVERRIDE_DEPRECATION")
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
      listOf(
          CliporaMediaModule(reactContext),
          CliporaAudioModule(reactContext),
          CliporaExportModule(reactContext),
          CliporaStorageModule(reactContext),
      )

  override fun createViewManagers(
      reactContext: ReactApplicationContext,
  ): List<ViewManager<*, *>> = listOf(CliporaPreviewViewManager())
}
