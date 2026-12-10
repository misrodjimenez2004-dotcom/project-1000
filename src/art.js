export const WIDTH = 480;
export const HEIGHT = 392;

export function painter(ctx) {
  function rect(x, y, w, h, fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  }

  function poly(points, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function shade(x, y, w, h, top, bottom) {
    const gradient = ctx.createLinearGradient(x, y, x, y + h);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    rect(x, y, w, h, gradient);
  }

  function light(x, y, radius, color) {
    const glow = ctx.createRadialGradient(x, y, 1, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'transparent');
    rect(x - radius, y - radius, radius * 2, radius * 2, glow);
  }

  function fastener(x, y) {
    rect(x, y, 4, 4, '#110e0d');
    rect(x, y, 3, 1, '#786056');
    rect(x + 1, y + 2, 2, 1, '#57443a');
  }

  return { rect, poly, shade, light, fastener };
}

export function drawRoom(ctx) {
  const { rect, poly, shade, light, fastener } = painter(ctx);
  let seed = 89411;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  shade(0, 0, WIDTH, HEIGHT, '#120f10', '#292222');
  shade(72, 34, 336, 237, '#2c2322', '#211b1a');
  poly([[0, 0], [72, 34], [72, 269], [0, 335]], '#181617');
  poly([[480, 0], [408, 34], [408, 269], [480, 335]], '#211a19');
  poly([[0, 0], [480, 0], [408, 34], [72, 34]], '#211b1a');
  poly([[0, 335], [72, 269], [408, 269], [480, 335], [480, 392], [0, 392]], '#201a18');

  ctx.save();
  ctx.beginPath();
  ctx.rect(72, 34, 336, 235);
  ctx.clip();
  light(239, 50, 156, '#ac5c3756');
  light(239, 221, 130, '#9251342a');
  for (let y = 57; y < 267; y += 31) {
    rect(72, y, 336, 2, '#110e0d65');
    rect(72, y + 2, 336, 1, '#ad796122');
    for (let x = y % 2 ? 103 : 136; x < 408; x += 68) {
      rect(x, y + 3, 2, 28, '#140f0e66');
      rect(x + 2, y + 3, 1, 28, '#af7b5917');
    }
  }
  ctx.restore();
  rect(71, 34, 2, 235, '#0e0d0f');
  rect(407, 34, 2, 235, '#120e0f');
  rect(73, 34, 334, 2, '#4a352d');
  rect(73, 242, 334, 2, '#171211');
  rect(73, 244, 334, 1, '#5b4538');
  rect(73, 246, 334, 22, '#28201d');
  rect(73, 266, 334, 3, '#0f0e10');

  for (let i = 0; i < 9300; i++) {
    const x = Math.floor(random() * WIDTH);
    const y = Math.floor(random() * 302);
    rect(x, y, random() < .86 ? 1 : 3, 1, random() < .52 ? '#ccb19613' : '#09070a28');
  }

  // Conduit and junction box on the left wall.
  poly([[4, 21], [16, 26], [16, 268], [10, 291], [4, 293]], '#0b0c0d');
  poly([[6, 23], [10, 25], [10, 271], [6, 281]], '#383031');
  poly([[26, 66], [58, 78], [58, 205], [26, 219]], '#100e10');
  poly([[30, 70], [55, 80], [55, 202], [30, 213]], '#2d2626');
  poly([[33, 75], [51, 82], [51, 199], [33, 205]], '#1b1819');
  rect(37, 116, 9, 28, '#0f0e10');
  rect(39, 124, 5, 8, '#5d4c44');
  rect(39, 126, 5, 3, '#805e4a');
  fastener(34, 80);
  fastener(34, 196);
  rect(41, 155, 3, 3, '#794c35');
  light(42, 156, 9, '#b95e3740');
  rect(40, 155, 2, 2, '#bd773f');

  // Right wall vent and bolts.
  poly([[419, 86], [471, 63], [471, 218], [419, 194]], '#0c0c0e');
  poly([[422, 88], [467, 69], [467, 213], [422, 192]], '#392b29');
  poly([[426, 95], [463, 81], [463, 201], [426, 187]], '#151214');
  for (let strut = 0; strut < 11; strut++) {
    const y = 99 + strut * 8;
    const rise = Math.round((strut - 5) * 2.4);
    poly([[427, y], [462, y + rise], [462, y + rise + 3], [427, y + 3]], '#514039');
    poly([[427, y + 3], [462, y + rise + 3], [462, y + rise + 6], [427, y + 6]], '#0f0e10');
  }
  [[423, 88], [461, 74], [423, 185], [461, 203]].forEach(([x, y]) => fastener(x, y));

  // Wall mounting pipes.
  [[145, 111, 198], [329, 112, 197]].forEach(([x, y, h]) => {
    rect(x, y, 7, h - y, '#141011');
    rect(x + 1, y, 2, h - y, '#654b3d');
    rect(x + 4, y, 2, h - y, '#392b25');
    [y + 73, h - 6].forEach(collar => {
      rect(x - 1, collar, 9, 4, '#100d0e');
      rect(x, collar, 2, 3, '#75604c');
    });
  });

  // Overhead lamp and brackets.
  rect(202, 0, 76, 14, '#110e0f');
  rect(216, 12, 48, 23, '#211711');
  rect(222, 14, 2, 18, '#6b4b34');
  poly([[197, 36], [210, 27], [270, 27], [283, 36], [283, 52], [197, 52]], '#372823');
  rect(197, 37, 86, 13, '#140e0f');
  rect(202, 38, 76, 10, '#6c3e28');
  light(240, 46, 93, '#c06f3a31');
  rect(205, 42, 70, 5, '#d48046');
  rect(210, 43, 60, 2, '#ffd092');
  for (let x = 203; x < 281; x += 9) {
    rect(x, 37, 2, 13, '#251a18');
    rect(x + 2, 39, 1, 9, '#93613f');
  }
  rect(199, 50, 82, 2, '#6a432f');
  fastener(200, 33);
  fastener(276, 33);

  // Recessed wall instruments.
  function instrument(x, y, w, h, glass, glow) {
    rect(x - 4, y + 9, w + 8, h, '#0c0a0b70');
    rect(x, y, w, h, '#120e0e');
    shade(x + 2, y + 2, w - 4, h - 4, '#6d5142', '#322620');
    rect(x + 6, y + 6, w - 12, h - 12, '#221a17');
    rect(x + 8, y + 9, w - 16, h - 18, '#110e0e');
    rect(x + 10, y + 10, w - 20, h - 20, glass);
    light(x + w / 2, y + h / 2, h * .65, glow);
    rect(x + 10, y + h - 10, w - 20, 1, '#746054');
    [[x + 3, y + 3], [x + w - 7, y + 3], [x + 3, y + h - 7], [x + w - 7, y + h - 7]]
      .forEach(([a, b]) => fastener(a, b));
  }
  instrument(75, 62, 213, 61, '#260e0c', '#6b160d69');
  instrument(295, 67, 120, 44, '#111d13', '#294b264c');

  // The darker cutout behind the glass gives the recessed frame depth.
  rect(75, 132, 331, 116, '#0f0d10');
  shade(79, 125, 322, 119, '#9d7b59', '#30272a');
  rect(82, 129, 316, 110, '#302827');
  rect(85, 131, 310, 106, '#160f14');
  rect(84, 237, 312, 3, '#86674f');
  rect(80, 241, 322, 2, '#b18a65');
  rect(77, 245, 326, 2, '#46332c');
  [[80, 126], [396, 126], [80, 237], [396, 237]].forEach(([x, y]) => fastener(x, y));

  // Desk slab, face, and worn corners.
  poly([[0, 331], [99, 254], [381, 254], [480, 331], [480, 392], [0, 392]], '#09090b');
  poly([[0, 330], [102, 256], [378, 256], [480, 330], [480, 353], [0, 353]], '#4b3730');
  ctx.save();
  ctx.beginPath();
  [[0, 330], [102, 256], [378, 256], [480, 330], [480, 348], [0, 348]].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.clip();
  shade(0, 256, 480, 99, '#3f2e29', '#63493b');
  light(240, 312, 149, '#ad684434');
  for (let i = 0; i < 7200; i++) {
    rect(Math.floor(random() * WIDTH), 257 + Math.floor(random() * 93), random() < .91 ? 1 : 3, 1,
      random() < .45 ? '#ddad8125' : '#170f1042');
  }
  for (let i = 0; i < 45; i++) {
    const x = Math.floor(random() * WIDTH);
    const y = 269 + Math.floor(random() * 77);
    rect(x, y, Math.ceil(random() * 23), 1, '#e7ac7f20');
    rect(x + 1, y + 1, Math.ceil(random() * 12), 1, '#1c11124e');
  }
  ctx.restore();
  rect(0, 348, 480, 2, '#8d6950');
  rect(0, 351, 480, 4, '#1f1716');
  shade(0, 355, 480, 37, '#2b211e', '#130f11');
  rect(0, 360, 480, 1, '#4e3d34');
  rect(0, 371, 480, 3, '#140f10');
  [20, 96, 380, 456].forEach(x => fastener(x, 363));

  const vignette = ctx.createRadialGradient(240, 190, 149, 240, 190, 296);
  vignette.addColorStop(0, 'transparent');
  vignette.addColorStop(1, '#07090ad9');
  rect(0, 0, WIDTH, HEIGHT, vignette);
}

const SEGMENTS = {
  '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg',
  '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '$': 'acdfg'
};

export function drawDigits(ctx, value, x, y, scale, color, ghost, width) {
  const { rect, poly } = painter(ctx);
  ctx.save();
  ctx.translate(x - width / 2, y);
  ctx.scale(scale, scale);
  const strokes = {
    a: [[2, 0], [11, 0], [13, 2], [11, 4], [2, 4], [0, 2]],
    b: [[11, 5], [13, 3], [15, 5], [15, 11], [13, 13], [11, 11]],
    c: [[11, 16], [13, 14], [15, 16], [15, 22], [13, 24], [11, 22]],
    d: [[2, 23], [11, 23], [13, 25], [11, 27], [2, 27], [0, 25]],
    e: [[-2, 16], [0, 14], [2, 16], [2, 22], [0, 24], [-2, 22]],
    f: [[-2, 5], [0, 3], [2, 5], [2, 11], [0, 13], [-2, 11]],
    g: [[2, 11.5], [11, 11.5], [13, 13.5], [11, 15.5], [2, 15.5], [0, 13.5]]
  };
  for (const digit of value) {
    if (digit === '.' || digit === ',') {
      rect(1, 23, 4, 4, color);
      if (digit === ',') rect(0, 27, 3, 3, color);
      ctx.translate(9, 0);
      continue;
    }
    for (const [name, shape] of Object.entries(strokes)) poly(shape, SEGMENTS[digit]?.includes(name) ? color : ghost);
    if (digit === '$') rect(5, -2.5, 3, 32, color);
    ctx.translate(21, 0);
  }
  ctx.restore();
}

export function drawRoomExtensions() {
  const tile = document.createElement('canvas');
  tile.width = 480;
  tile.height = 240;
  const ctx = tile.getContext('2d');
  const { rect, shade, fastener } = painter(ctx);
  const result = {};
  for (const section of ['ceiling', 'desk']) {
    const ceiling = section === 'ceiling';
    shade(0, 0, 480, 240, ceiling ? '#0b0a0b' : '#151012', ceiling ? '#1b1617' : '#0b0a0b');
    for (let y = ceiling ? 23 : 17; y < 235; y += ceiling ? 55 : 51) {
      rect(0, y, 480, 3, '#0c0a0b');
      rect(0, y + 3, 480, 1, '#3c3029');
      [16, 464].forEach(x => fastener(x, y + 9));
    }
    for (let i = 0; i < 3500; i++) {
      const x = ((i * 1719809) ^ (i * 73)) % 480;
      const y = ((i * 70249) ^ (i * 491)) % 240;
      rect(x, y, 1, 1, i % 2 ? '#89725f18' : '#09070956');
    }
    if (ceiling) {
      rect(199, 206, 82, 34, '#100d0e');
      rect(207, 206, 66, 2, '#43332c');
      rect(207, 214, 2, 26, '#392925');
      rect(268, 214, 3, 26, '#0b0a0b');
    }
    const vignette = ctx.createLinearGradient(0, 0, 480, 0);
    vignette.addColorStop(0, '#08090acd');
    vignette.addColorStop(.32, 'transparent');
    vignette.addColorStop(.68, 'transparent');
    vignette.addColorStop(1, '#08090acd');
    rect(0, 0, 480, 240, vignette);
    result[section] = tile.toDataURL();
  }
  return result;
}
