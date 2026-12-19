# Clipora

Offline-first Android mobile video editor built with **React Native CLI (TypeScript strict mode)**, **Shopify React Native Skia**, **Reanimated 4**, and a native **Android Kotlin + Jetpack Media3** video engine.

## Toolchain & Compatibility

Verified in this workspace:

- **React Native**: `0.89.1` (New Architecture + Hermes + Edge-to-Edge)
- **React**: `19.3.0`
- **TypeScript**: `6.0.3` (strict mode)
- **Node.js**: `v26.1.0` / **npm**: `11.13.0`
- **Java**: OpenJDK `17.0.19`
- **Gradle**: `9.4.1` / **Kotlin**: `2.3.21`
- **Android SDK**: `compileSdk 37`, `targetSdk 37`, `minSdk 29` (Android 10+), `NDK 28.2.13676358`
- **Jetpack Media3**: `1.5.1` (ExoPlayer preview + Media3 Transformer export)

## Features

- **Splash & Onboarding**: Animated Skia/Reanimated 3D glass visuals with 3-slide onboarding flow.
- **Home Dashboard & My Projects**: Quick actions (New Project, Import Video, Create from Photos), Quick Tools, Trending Templates carousel, Recent Projects, Grid/List toggle, Search, Draft/Exported filters, Sort (Recent / Oldest / Name), Rename, Duplicate, and Delete.
- **Native Media Picker**: Android MediaStore browsing (Videos, Photos, Albums), search/sort, numbered multi-selection, disk-cached thumbnails, and Android Photo Picker / SAF fallback.
- **Multi-Track Video Editor**: Native Media3 ExoPlayer live preview + Fullscreen modal, 4-track Skia timeline (`V1` Video, `V2` Overlay, `A1` Audio waveform, `T1` Text/Subtitles), zoom `0.5x–4.0x`, centered playhead scrubbing, Undo/Redo history, and 8-tool editing dock.
- **Trim & Split Studio**: Frame-by-frame `-1F`/`+1F` stepping, draggable Start/End trim handles, Split, Trim, Duplicate, and Delete.
- **Audio Studio**: Music library with search & categories, Sound Effects, Extract Audio from video, native `MediaRecorder` AAC voiceover capture, SAF local audio import, waveform timeline, volume, fade-in/out, trimming, and sync offset.
- **Text & Subtitle Studio**: Live draggable & animated text overlays, Auto Captions / Subtitle Editor, fonts, sizes, colors, bold/italic/alignment, background & outline, rotation, and bottom text timeline.
- **Filters & Visual Effects Studio**: Live preview with Before/After/Split compare, 7 filter categories (15 presets), 6 visual effects (`Glitch`, `Blur`, `Light Leaks`, `VHS`, `Motion Blur`, `Cinematic`), intensity slider, and Apply to All Clips.
- **Transitions Studio**: Interactive animated transition preview between adjacent clips, 6 categories (16 transitions), duration slider (`0.2s–2.0s`), and Apply to All Transitions.
- **Native Export Pipeline**: Hardware capability detection via `MediaCodecList`, `480p–4K`, `24/30/60 FPS`, MP4 quality tiers, live file-size estimator, Skia radial progress indicator with ETA & cancellation, Save to Device (`Movies/Clipora` via `MediaStore`), and Share sheet.
- **Profile & Settings + Offline Persistence**: Editable creator profile, default export resolution & frame rate, auto-save settings, download history, and atomic local JSON persistence (`CliporaStorage`).

## Architecture Overview

Clipora follows a **non-destructive, offline-first architecture**:

- Original device media is never mutated.
- Editing state lives in a serializable TypeScript/JSON timeline model (`src/types/project.ts`) managed by Redux Toolkit (`src/store/slices/projectsSlice.ts` and `src/store/slices/settingsSlice.ts`), persisted atomically via `CliporaStorage` (`src/database/localStorePersistence.ts`), with Zustand (`src/store/useEditorUiStore.ts`) for high-frequency transient editor UI state.
- Native Android processing lives under `android/app/src/main/java/com/clipforge/` and is registered via `ClipForgePackage`.

### Folder Structure

```text
src/
  components/         # Reusable UI primitives, AppErrorBoundary, CliporaLogo, AppIcon
  screens/            # Top-level route screens (Splash, Onboarding, Home, MediaPicker,
                      #   Editor, TrimSplit, AudioEditor, TextEditor, FiltersEffects,
                      #   Transitions, Export)
  navigation/         # Strictly typed React Navigation native-stack setup
  features/
    onboarding/       # Skia 3D illustrations, pagination pills
    dashboard/        # Header, quick actions, templates, Profile & Settings tab
    projects/         # My Projects grid/list view, ProjectCard, modals
    media/            # Android MediaStore & Photo Picker/SAF bridge + tiles
    editor/           # EditorTopBar, EditorPreviewArea, NativeVideoSurface, toolbars
    timeline/         # Skia ruler, waveform, multi-track clip blocks & seams
    trimSplit/        # Precision draggable trim handles & transport bar
    audio/            # Music/SFX catalog, voiceover bridge, audio inspector
    text/             # Draggable animated text preview, style & subtitle inspector
    filters/          # 15 filters, 6 visual effects, Before/After/Split compare
    transitions/      # 16 transitions, adjacent clips seam switcher, animated preview
    export/           # Native Media3 export service, Skia progress ring, success view
    profile/          # Edit profile, preference picker, download history modals
  store/              # Redux Toolkit store & Zustand transient UI store
  database/           # Atomic native local persistence bridge & debounced auto-save
  hooks/              # Typed Redux hooks
  services/           # Native Kotlin engine bridge contracts
  types/              # Non-destructive project & timeline models
  utils/              # Formatters, IDs, project factories
  theme/              # Dark purple/blue theme tokens & navigation theme

android/app/src/main/java/com/clipforge/
  MainActivity.kt     # ReactActivity with react-native-screens fragment guard
  MainApplication.kt  # Registers autolinked packages + ClipForgePackage
  modules/            # ClipForgePackage, CliporaMediaModule, CliporaAudioModule,
                      #   CliporaExportModule
  preview/            # CliporaPreviewView & CliporaPreviewViewManager (Media3 ExoPlayer)
  storage/            # CliporaStorageModule (atomic app-private JSON persistence)
```

## Development Commands

Install dependencies:

```sh
npm install
```

Run static checks and tests:

```sh
npm run typecheck
npm run lint
npm test
```

Start Metro bundler:

```sh
npm start
```

Build and launch on an attached Android 10+ device or emulator:

```sh
npm run android
```

Build a debug APK directly with Gradle (single-ABI fast build for modern ARM64 devices):

```powershell
Set-Location android
.\gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a
```
