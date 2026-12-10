import Phaser from 'phaser';
import { drawButton, drawDeskProps, drawDigits, drawRoom, drawRoomExtensions, WIDTH, HEIGHT } from './art.js';
import { money } from './run.js';
import { sprite } from './sprites.js';
import { deliveryProduct } from './shop.js';

export function createRoom(parent, ready) {
  const extensions = drawRoomExtensions();
  const world = parent.parentElement;
  world.style.setProperty('--ceiling-art', `url(${extensions.ceiling})`);
  world.style.setProperty('--desk-art', `url(${extensions.desk})`);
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

      this.props = this.textures.createCanvas('props', WIDTH, HEIGHT);
      this.add.image(0, 0, 'props').setOrigin(0);
      this.button = this.add.image(175, 260, 'button-up').setOrigin(0);
      this.display = this.textures.createCanvas('displays', WIDTH, HEIGHT);
      this.add.image(0, 0, 'displays').setOrigin(0);
      this.show(1000, 0);
      ready(this);
    }

    show(days, cents, level = 0, packet = false, deliveries = [], phoneLifted = false) {
      const parcelState = deliveries.map(delivery => `${delivery.type}:${delivery.level}:${delivery.opened}`).join('|');
      if (this.level !== level || this.packet !== packet || this.parcelState !== parcelState || this.phoneLifted !== phoneLifted) {
        this.level = level;
        this.packet = packet;
        this.parcelState = parcelState;
        this.phoneLifted = phoneLifted;
        this.props.context.clearRect(0, 0, WIDTH, HEIGHT);
        drawDeskProps(this.props.context, level, packet, deliveries, (ctx, x, y, width, height, delivery) => {
          ctx.drawImage(sprite(delivery.opened ? 'parcel:4' : 'parcel:0'), x, y, width, height);
          if (delivery.opened) {
            ctx.drawImage(sprite(deliveryProduct(delivery).art), x + 14, y - 1, 28, 21);
          }
        }, phoneLifted);
        this.props.refresh();
      }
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
      const units = [...amount].reduce((length, char) => length + (char === '.' || char === ',' ? 9 : 21), -5);
      const scale = Math.min(.87, 112 / units);
      drawDigits(ctx, amount, 240, 193 - 13.5 * scale, scale, '#9bcf83', '#193020', units * scale);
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
    input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true },
    scene: Room
  });
}
