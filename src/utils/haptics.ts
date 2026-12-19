import { NativeModules } from 'react-native';

interface CliporaHapticBridge {
  performHaptic?: (kind: 'tick' | 'impact' | 'selection') => void;
}

const nativeMedia = NativeModules.CliporaMedia as CliporaHapticBridge | undefined;

let lastTickAt = 0;

/**
 * Light tactile tick for timeline scrub boundaries, frame steps, and slider detents.
 * Uses Android's built-in HapticFeedbackConstants.CLOCK_TICK via CliporaMedia.
 */
export function triggerHapticTick(minIntervalMs = 45): void {
  const now = Date.now();
  if (now - lastTickAt < minIntervalMs) {
    return;
  }
  lastTickAt = now;
  try {
    nativeMedia?.performHaptic?.('tick');
  } catch {
    // Gracefully ignore in tests or devices without haptic motor
  }
}

/**
 * Crisp light impact for play/pause, split, and trim commit.
 */
export function triggerHapticImpact(): void {
  try {
    nativeMedia?.performHaptic?.('impact');
  } catch {
    // Gracefully ignore when unavailable
  }
}

/**
 * Subtle selection feedback for tool switching, panel toggles, and preset changes.
 */
export function triggerHapticSelection(): void {
  try {
    nativeMedia?.performHaptic?.('selection');
  } catch {
    // Gracefully ignore when unavailable
  }
}
