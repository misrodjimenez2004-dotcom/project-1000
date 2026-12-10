import Phaser from 'phaser';
import { drawDigits, drawRoom, drawRoomExtensions, WIDTH, HEIGHT } from './art.js';
import { drawCity } from './city.js';
import { drawCap, drawMachine, drawSmallDeskObjects } from './machine.js';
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
      this.city = this.textures.createCanvas('city', 306, 103);
      this.add.image(87, 133, 'city').setOrigin(0);
      this.ambient = this.textures.createCanvas('window-light', WIDTH, HEIGHT);
      this.add.image(0, 0, 'window-light').setOrigin(0);
      this.machine = this.textures.createCanvas('machine', WIDTH, HEIGHT);
      this.add.image(0, 0, 'machine').setOrigin(0);

      for (const [key, down] of [['button-up', false], ['button-down', true]]) {
        const texture = this.textures.createCanvas(key, 132, 62);
        drawCap(texture.context, down);
        texture.refresh();
      }

      this.props = this.textures.createCanvas('props', WIDTH, HEIGHT);
      this.add.image(0, 0, 'props').setOrigin(0);
      this.button = this.add.image(174, 260, 'button-up').setOrigin(0);
      this.display = this.textures.createCanvas('displays', WIDTH, HEIGHT);
      this.add.image(0, 0, 'displays').setOrigin(0);
      this.show(1000, 0n);
      this.outside(0);
      ready(this);
    }

    outside(ms) {
      const step = Math.floor(ms / 100);
      if (step === this.outsideStep) return;
      this.outsideStep = step;
      const { darkness, horizon } = drawCity(this.city.context, step / 600);
      this.city.refresh();
      const ambient = this.ambient.context;
      ambient.clearRect(0, 0, WIDTH, HEIGHT);
      const glow = ambient.createRadialGradient(240, 231, 2, 240, 231, 147);
      glow.addColorStop(0, 'rgba(' + horizon.join(',') + ',' + (.027 + .062 * (1 - darkness)) + ')');
      glow.addColorStop(1, '#0000');
      ambient.fillStyle = glow;
      ambient.fillRect(44, 241, 392, 112);
      this.ambient.refresh();
    }

    show(days, cents, level = 0, packet = false, deliveries = [], phoneLifted = false, tickets = false) {
      if (this.level !== level) {
        this.level = level;
        this.machine.context.clearRect(0, 0, WIDTH, HEIGHT);
        drawMachine(this.machine.context, level);
        this.machine.refresh();
      }
      const order = deliveries[0];
      const parcelState = order ? `${order.type}:${order.level}:${order.kind}:${order.opened}:${deliveries.length}` : '';
      if (this.packet !== packet || this.tickets !== tickets || this.parcelState !== parcelState || this.phoneLifted !== phoneLifted) {
        this.packet = packet;
        this.tickets = tickets;
        this.parcelState = parcelState;
        this.phoneLifted = phoneLifted;
        const ctx = this.props.context;
        ctx.clearRect(0, 0, WIDTH, HEIGHT);
        ctx.imageSmoothingEnabled = false;
        drawSmallDeskObjects(ctx, packet, phoneLifted, tickets);
        const boxes = Math.min(deliveries.length, 3);
        for (let i = boxes - 1; i >= 0; i--) {
          const x = 78 + i * 6;
          const y = 249 - i * 4;
          const opened = !i && order.opened;
          ctx.drawImage(sprite(opened ? 'parcel:4' : 'parcel:0'), x, y, 66, 49);
          if (opened) ctx.drawImage(sprite(deliveryProduct(order).art), x + 16, y - 3, 35, 28);
        }
        this.props.refresh();
      }
      if (days === this.days && cents === this.cents) return;
      this.days = days;
      this.cents = cents;
      const ctx = this.display.context;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      ctx.save();
      ctx.shadowColor = '#e33b26';
      ctx.shadowBlur = 7;
      drawDigits(ctx, String(days).padStart(4, '0'), 180, 72, 1.42, '#ff5b45', '#451c16', 115);
      ctx.restore();

      const amount = money(cents);
      ctx.save();
      ctx.shadowColor = '#499d62';
      ctx.shadowBlur = 5;
      const units = [...amount].reduce((length, char) => length + (char === '.' || char === ',' ? 9 : 21), -5);
      const scale = Math.min(.79, 99 / units);
      drawDigits(ctx, amount, 354, 89 - 13.5 * scale, scale, '#a6e087', '#203626', units * scale);
      ctx.restore();
      this.display.refresh();
    }

    install() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const scan = this.add.rectangle(241, 334, 204, 2, 0xc7efa6, .7);
      const rim = this.add.rectangle(241, 304, 190, 70, 0xe8bd85, .16);
      this.tweens.add({ targets: scan, y: 268, alpha: 0, duration: 385, onComplete: () => scan.destroy() });
      this.tweens.add({ targets: rim, alpha: 0, duration: 330, onComplete: () => rim.destroy() });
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
    type: Phaser.CANVAS, parent, width: WIDTH, height: HEIGHT, backgroundColor: '#171314',
    pixelArt: true, banner: false, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    audio: { noAudio: true }, scene: Room
  });
}
