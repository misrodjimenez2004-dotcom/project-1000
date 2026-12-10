import Phaser from 'phaser';
import { drawButton, drawDigits, drawRoom, WIDTH, HEIGHT } from './art.js';
import { money } from './run.js';

export function createRoom(parent, ready) {
  class Room extends Phaser.Scene {
    create() {
      const room = this.textures.createCanvas('chamber', WIDTH, HEIGHT);
      drawRoom(room.context);
      room.refresh();
      this.add.image(0, 0, 'chamber').setOrigin(0);

      for (const [key, down] of [['button-up', false], ['button-down', true]]) {
        const texture = this.textures.createCanvas(key, 130, 58);
        drawButton(texture.context, down);
        texture.refresh();
      }

      this.button = this.add.image(175, 260, 'button-up').setOrigin(0);
      this.display = this.textures.createCanvas('displays', WIDTH, HEIGHT);
      this.add.image(0, 0, 'displays').setOrigin(0);
      this.show(1000, 0);
      ready(this);
    }

    show(days, cents) {
      if (days === this.days && cents === this.cents) return;
      this.days = days;
      this.cents = cents;
      const ctx = this.display.context;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.save();
      ctx.shadowColor = '#e33b26';
      ctx.shadowBlur = 8;
      drawDigits(ctx, String(days).padStart(4, '0'), 240, 90, 1.84, '#ff513b', '#411b15', 150);
      ctx.restore();

      const amount = money(cents);
      ctx.save();
      ctx.shadowColor = '#4d9d55';
      ctx.shadowBlur = 7;
      drawDigits(ctx, amount, 240, 181, .87, '#9bcf83', '#193020', (amount.length * 21 - 12) * .87);
      ctx.restore();
      this.display.refresh();
    }

    depress() {
      this.release?.remove();
      this.button.setTexture('button-down');
      this.release = this.time.delayedCall(95, () => this.button.setTexture('button-up'));
    }

    resetButton() {
      this.release?.remove();
      this.button.setTexture('button-up');
    }
  }

  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: WIDTH,
    height: HEIGHT,
    backgroundColor: '#171314',
    pixelArt: true,
    banner: false,
    audio: { noAudio: true },
    scene: Room
  });
}
