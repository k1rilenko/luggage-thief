// Throwaway spike: does shaking a suitcase feel good in a Telegram Mini App?
import Phaser from 'phaser';
import { haptic, startShake, tg } from './shake';

const SHAKE_THRESHOLD = 12; // m/s^2 above gravity; NOTE: tune on a real device

class ShakeScene extends Phaser.Scene {
  private info!: Phaser.GameObjects.Text;
  private bag!: Phaser.GameObjects.Rectangle;
  private meter!: Phaser.GameObjects.Rectangle;
  private peak = 0;
  private hits = 0;
  private lastHit = 0;

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#14161c');
    this.bag = this.add.rectangle(width / 2, height * 0.45, width * 0.55, height * 0.22, 0x8a5a2b).setStrokeStyle(6, 0x3b2410);
    this.add.rectangle(width / 2, height * 0.45 - height * 0.13, width * 0.18, 14, 0x3b2410);
    this.info = this.add.text(width / 2, height * 0.72, 'Подключаю датчики…', { fontSize: '22px', color: '#e8e8e8', align: 'center', wordWrap: { width: width - 40 } }).setOrigin(0.5);
    this.meter = this.add.rectangle(20, height - 40, 1, 16, 0x4ade80).setOrigin(0, 0.5);

    const btn = this.add.text(width / 2, height * 0.9, '[ потрясти вручную ]', { fontSize: '20px', color: '#fbbf24' }).setOrigin(0.5).setInteractive();
    btn.on('pointerdown', () => this.onShake(20));

    startShake((s) => this.onShake(s)).then((src) => {
      this.info.setText(src === 'none' ? 'Датчиков нет — используй кнопку' : `Датчик: ${src}. Тряси телефон!`);
    });
    tg?.ready();
    tg?.expand();
  }

  private onShake(strength: number) {
    this.peak = Math.max(this.peak, strength);
    const now = this.time.now;
    if (strength > SHAKE_THRESHOLD && now - this.lastHit > 120) {
      this.lastHit = now;
      this.hits++;
      haptic(strength > 25 ? 'heavy' : strength > 18 ? 'rigid' : 'light');
      this.tweens.add({ targets: this.bag, angle: Phaser.Math.Between(-6, 6), duration: 60, yoyo: true });
      this.info.setText(`Удары: ${this.hits}\nпик: ${this.peak.toFixed(1)} м/с²`);
    }
    this.meter.width = Math.min(strength / 30, 1) * (this.scale.width - 40);
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  scene: ShakeScene,
});
