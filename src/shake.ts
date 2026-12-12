// feat: shake input with fallbacks (Telegram Accelerometer -> devicemotion -> manual)

type Tg = {
  Accelerometer?: { start(p: { refresh_rate: number }, cb?: (ok: boolean) => void): void; x: number; y: number; z: number };
  HapticFeedback?: {
    impactOccurred(s: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(t: 'error' | 'success' | 'warning'): void;
  };
  onEvent(e: string, cb: () => void): void;
  ready(): void;
  expand(): void;
};

export const tg: Tg | undefined = (window as unknown as { Telegram?: { WebApp?: Tg } }).Telegram?.WebApp;

export type ShakeSource = 'telegram' | 'devicemotion' | 'none';
export type ShakeHandler = (strength: number) => void; // strength in m/s^2, gravity removed

export function haptic(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void {
  if (tg?.HapticFeedback) tg.HapticFeedback.impactOccurred(style);
  else navigator.vibrate?.(style === 'heavy' || style === 'rigid' ? 60 : 20);
}

export function startShake(onShake: ShakeHandler): Promise<ShakeSource> {
  return new Promise((resolve) => {
    const G = 9.81;
    if (tg?.Accelerometer) {
      const acc = tg.Accelerometer;
      tg.onEvent('accelerometerChanged', () => {
        onShake(Math.abs(Math.hypot(acc.x, acc.y, acc.z) - G));
      });
      acc.start({ refresh_rate: 20 }, (ok) => resolve(ok ? 'telegram' : 'none'));
      return;
    }
    if (typeof DeviceMotionEvent !== 'undefined') {
      const attach = () => {
        window.addEventListener('devicemotion', (e) => {
          const a = e.accelerationIncludingGravity;
          if (a) onShake(Math.abs(Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0) - G));
        });
        resolve('devicemotion');
      };
      const req = (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
      if (req) {
        // NOTE: iOS browsers need a user gesture; resolved on first tap
        window.addEventListener('pointerdown', () => req().then((r) => (r === 'granted' ? attach() : resolve('none'))), { once: true });
      } else attach();
      return;
    }
    resolve('none');
  });
}
