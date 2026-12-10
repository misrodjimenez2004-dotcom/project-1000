import { painter } from './art.js';

const W = 306;
const H = 103;
const keys = [
  [0, [12, 19, 43], [35, 42, 68], .94],
  [.18, [25, 32, 63], [82, 57, 79], .75],
  [.26, [79, 78, 124], [244, 153, 106], .28],
  [.37, [94, 143, 178], [205, 189, 158], .06],
  [.61, [79, 116, 157], [203, 171, 143], .09],
  [.75, [65, 53, 97], [242, 103, 66], .55],
  [.86, [19, 27, 55], [91, 56, 76], .86],
  [1, [12, 19, 43], [35, 42, 68], .94]
];

function mix(a, b, weight) {
  return a.map((value, index) => Math.round(value + (b[index] - value) * weight));
}
const rgb = (color, alpha = 1) => 'rgba(' + color.join(',') + ',' + alpha + ')';

function hash(x, y) {
  return ((Math.imul(x + 711, 295559667) ^ Math.imul(y + 114, 1597334677)) >>> 0) % 997;
}

const districts = [0, 1, 2].map(layer => {
  const buildings = [];
  for (let x = -6, index = 0; x < W; index++) {
    const width = (layer === 2 ? 13 : 8) + hash(index, layer) % (layer === 2 ? 26 : 16);
    const height = 10 + hash(index, layer + 5) % (layer === 2 ? 46 : 28);
    buildings.push({ x, width, height, style: hash(index, layer + 3) % 5, index });
    x += width + (layer === 2 ? 3 : 1) + hash(index, layer + 8) % 5;
  }
  return buildings;
});

export function drawCity(ctx, phase) {
  const { rect, poly, light } = painter(ctx);
  const t = ((phase + .29) % 1 + 1) % 1;
  const high = keys.findIndex(key => key[0] > t);
  const [start, a, b, nightA] = keys[high - 1];
  const [end, c, d, nightB] = keys[high];
  const f = (t - start) / (end - start);
  const smooth = f * f * (3 - 2 * f);
  const darkness = nightA + (nightB - nightA) * smooth;
  const zenith = mix(a, c, smooth);
  const horizon = mix(b, d, smooth);
  for (let y = 0; y < H; y += 2) rect(0, y, W, 2, rgb(mix(zenith, horizon, (y / H) ** .84)));

  if (darkness > .5) {
    for (let index = 0; index < 75; index++) {
      const x = hash(index, 79) % W;
      const y = hash(index, 39) % 62;
      rect(x, y, index % 12 ? 1 : 2, 1, rgb([226, 222, 191], (darkness - .5) * (.55 + (index % 5) / 7)));
    }
  }

  const daylight = (t - .23) / .57;
  const night = ((t - .79 + 1) % 1) / .45;
  const isSun = daylight >= 0 && daylight <= 1;
  const progress = isSun ? daylight : night;
  if (progress <= 1) {
    const x = Math.round(24 + progress * 260);
    const y = Math.round(84 - 62 * Math.sin(Math.PI * progress));
    light(x, y, isSun ? 28 : 18, isSun ? '#ffcf8865' : '#e1e9f33c');
    const size = isSun ? 9 : 7;
    for (let i = -size; i <= size; i++) {
      const width = Math.floor(Math.sqrt(size * size - i * i));
      rect(x - width, y + i, width * 2 + 1, 1, isSun ? '#ffe0a0' : '#d9e7ec');
    }
    if (!isSun) {
      rect(x - 3, y - 2, 4, 2, '#9cacc0');
      rect(x + 1, y + 4, 3, 1, '#aabac8');
    }
  }

  for (let group = 0; group < 9; group++) {
    const x = (hash(group, 10) % (W + 90) + Math.floor(t * (W + 90))) % (W + 90) - 58;
    const y = 17 + hash(group, 11) % 49;
    const width = 15 + hash(group, 14) % 45;
    const shade = rgb(mix(horizon, [219, 197, 187], .37), .18 + (1 - darkness) * .18);
    poly([[x, y + 3], [x + 8, y + 2], [x + 13, y], [x + width - 7, y], [x + width, y + 3], [x + width + 9, y + 4], [x + 2, y + 5]], shade);
    rect(x + 10, y + 6, width - 13, 1, rgb(zenith, .32));
  }

  districts.forEach((buildings, layer) => {
    const base = 83 + layer * 10;
    const surface = mix([[103, 101, 105], [63, 70, 80], [49, 55, 63]][layer], [14, 22, 39], darkness * .83);
    const trim = mix(surface, horizon, layer ? .15 : .29);
    for (const { x, width, height, style, index } of buildings) {
      const top = base - height;
      rect(x, top, width, height + 25, rgb(surface));
      rect(x + 1, top, width - 2, 1, rgb(trim));
      rect(x + width - 4, top + 1, 4, height + 22, rgb(mix(surface, [9, 14, 27], .38)));
      if (style === 0 || style === 3) {
        rect(x + 5, top - 4, width - 10, 4, rgb(surface));
        rect(x + 8, top - 10, 1, 6, rgb(trim));
        if (layer === 2) rect(x + 8, top - 10, 2, 1, rgb([236, 114, 80], darkness));
      }
      if (style === 2) rect(x + 3, top - 2, width - 6, 2, rgb(trim));
      for (let y = top + 4, row = 0; y < base + 10; y += 5, row++) {
        for (let col = 0; x + 4 + col * 5 < x + width - 3; col++) {
          const n = hash(index * 6 + row, col * 9 + layer * 44);
          if (n % 5 === 0) continue;
          const lit = darkness > .33 && n % 14 < darkness * 8;
          rect(x + 3 + col * 5, y, 2, 2, lit ? rgb(n % 3 ? [232, 177, 94] : [113, 179, 188], darkness) : rgb(trim, .57));
          if (lit && layer === 2) rect(x + 3 + col * 5, y, 1, 1, '#edcf91');
        }
      }
    }
    rect(0, base + 2, W, 1, rgb(trim, .5));
  });

  rect(0, 0, W, 3, '#222028bb');
  rect(0, H - 3, W, 3, '#17141bbd');
  poly([[32, 2], [48, 2], [9, 63], [2, 65]], '#d6bca21a');
  poly([[49, 2], [53, 2], [13, 72], [11, 72]], '#ddc6ae15');
  poly([[219, 0], [231, 0], [160, 101], [149, 101]], '#ffeece19');
  rect(101, 0, 3, H, '#342e33');
  rect(104, 0, 1, H, '#a17f66');
  rect(201, 0, 3, H, '#342e33');
  rect(204, 0, 1, H, '#a17f66');
  rect(0, 71, W, 3, '#2c252b');
  rect(0, 71, W, 1, '#886653');
  return { darkness, horizon };
}
