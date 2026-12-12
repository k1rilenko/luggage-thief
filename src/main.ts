// Throwaway spike: does shaking a suitcase feel good in a Telegram Mini App?
import Phaser from 'phaser';
import { haptic, lastHapticMethod, startShake, tg } from './shake';

// NOTE: measured on Android in Telegram: a hard shake peaks at ~76 m/s^2
const MAX_STRENGTH = 80;
const DEFAULT_THRESHOLD = 4; // m/s^2 above gravity; picked on a real Android phone, adjustable in-game with -/+
const THRESHOLD_STEP = 2;
const THRESHOLD_MIN = 2;
const THRESHOLD_MAX = 40;
const HIT_COOLDOWN_MS = 120; // avoid counting one shake as many hits

type Tier = { name: string; from: number; haptic: 'light' | 'medium' | 'rigid' | 'heavy'; color: number };

// NOTE: tier borders are fractions of MAX_STRENGTH, so the scale stays consistent
const TIERS: Tier[] = [
  { name: 'лёгкая', from: 0, haptic: 'light', color: 0x4ade80 },
  { name: 'средняя', from: 0.2, haptic: 'medium', color: 0xfacc15 },
  { name: 'сильная', from: 0.45, haptic: 'rigid', color: 0xfb923c },
  { name: 'жёсткая', from: 0.75, haptic: 'heavy', color: 0xef4444 },
];

function tierFor(strength: number): Tier {
  const ratio = strength / MAX_STRENGTH;
  let result = TIERS[0];
  for (const t of TIERS) if (ratio >= t.from) result = t;
  return result;
}

class ShakeScene extends Phaser.Scene {
  private info!: Phaser.GameObjects.Text;
  private thresholdText!: Phaser.GameObjects.Text;
  private bag!: Phaser.GameObjects.Rectangle;
  private meter!: Phaser.GameObjects.Rectangle;
  private peak = 0;
  private hits = 0;
  private lastHit = 0;
  private threshold = DEFAULT_THRESHOLD;

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#14161c');
    this.bag = this.add.rectangle(width / 2, height * 0.4, width * 0.55, height * 0.22, 0x8a5a2b).setStrokeStyle(6, 0x3b2410);
    this.add.rectangle(width / 2, height * 0.4 - height * 0.13, width * 0.18, 14, 0x3b2410);
    this.info = this.add.text(width / 2, height * 0.62, 'Подключаю датчики…', { fontSize: '22px', color: '#e8e8e8', align: 'center', wordWrap: { width: width - 40 } }).setOrigin(0.5);
    this.meter = this.add.rectangle(20, height - 40, 1, 16, 0x4ade80).setOrigin(0, 0.5);

    // feat: in-game sensitivity control (lower threshold = more sensitive)
    this.thresholdText = this.add.text(width / 2, height * 0.8, '', { fontSize: '20px', color: '#e8e8e8' }).setOrigin(0.5);
    const minus = this.add.text(width * 0.15, height * 0.8, '[ − ]', { fontSize: '28px', color: '#fbbf24' }).setOrigin(0.5).setInteractive();
    const plus = this.add.text(width * 0.85, height * 0.8, '[ + ]', { fontSize: '28px', color: '#fbbf24' }).setOrigin(0.5).setInteractive();
    minus.on('pointerdown', () => this.setThreshold(this.threshold - THRESHOLD_STEP));
    plus.on('pointerdown', () => this.setThreshold(this.threshold + THRESHOLD_STEP));
    this.setThreshold(this.threshold);

    const btn = this.add.text(width / 2, height * 0.9, '[ потрясти вручную ]', { fontSize: '20px', color: '#fbbf24' }).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', () => this.onShake(40));

    startShake((s) => this.onShake(s)).then((src) => {
      this.info.setText(src === 'none' ? 'Датчиков нет — используй кнопку' : `Датчик: ${src}. Тряси телефон!`);
    });
    tg?.ready();
    tg?.expand();
  }

  private setThreshold(value: number) {
    this.threshold = Phaser.Math.Clamp(value, THRESHOLD_MIN, THRESHOLD_MAX);
    this.thresholdText.setText(`чувствительность: порог ${this.threshold} м/с²\n(− чувствительнее, + жёстче)`);
  }

  private onShake(strength: number) {
    this.peak = Math.max(this.peak, strength);
    const tier = tierFor(strength);
    this.meter.fillColor = tier.color;
    this.meter.width = Math.max(1, Math.min(strength / MAX_STRENGTH, 1) * (this.scale.width - 40));

    const now = this.time.now;
    if (strength > this.threshold && now - this.lastHit > HIT_COOLDOWN_MS) {
      this.lastHit = now;
      this.hits++;
      haptic(tier.haptic);
      const wobble = 3 + (strength / MAX_STRENGTH) * 12;
      this.tweens.add({ targets: this.bag, angle: Phaser.Math.FloatBetween(-wobble, wobble), duration: 60, yoyo: true });
      this.info.setText(`Удары: ${this.hits}\nсила: ${tier.name} (${strength.toFixed(0)} м/с²)\nпик: ${this.peak.toFixed(0)}\nвибро: ${lastHapticMethod()}`);
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  scene: ShakeScene,
});
