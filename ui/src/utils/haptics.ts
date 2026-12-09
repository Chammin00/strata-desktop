// Tactile haptic detent helpers for Galaxy Z Fold 6 & Z Fold 3 (safe no-op on Windows)
let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function hapticTick(): void {
  if (!hapticsEnabled) return;
  try {
    navigator.vibrate?.(10);
  } catch {
    // ignore
  }
}

export function hapticSwitch(): void {
  if (!hapticsEnabled) return;
  try {
    navigator.vibrate?.([12, 22, 16]);
  } catch {
    // ignore
  }
}

export function hapticPageFlip(): void {
  if (!hapticsEnabled) return;
  try {
    navigator.vibrate?.([8, 16, 12]);
  } catch {
    // ignore
  }
}

export function hapticApprove(): void {
  if (!hapticsEnabled) return;
  try {
    navigator.vibrate?.([14, 28, 22]);
  } catch {
    // ignore
  }
}
