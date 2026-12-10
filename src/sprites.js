const cache = new Map();

function pixels(ctx) {
  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [index, [x, y]] of points.entries()) {
      if (index) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function frame(x, y, w, h, face, light, dark = '#191b21') {
    box(x, y, w, h, dark);
    box(x + 2, y + 2, w - 4, h - 4, face);
    box(x + 2, y + 2, w - 4, 2, light);
  }

  function bolts(x, y, w, h, color = '#d4c29a') {
    for (const [dx, dy] of [[0, 0], [w, 0], [0, h], [w, h]]) box(x + dx, y + dy, 2, 2, color);
  }

  return { box, polygon, frame, bolts };
}

function shippingBox({ box, polygon }, opened = false, progress = 1) {
  polygon([[9, 38], [45, 38], [58, 30], [56, 38], [45, 45], [11, 44]], '#120f13');
  polygon([[10, 17], [43, 17], [54, 11], [54, 35], [43, 43], [10, 43]], '#533826');
  box(11, 18, 31, 23, '#9b653e');
  polygon([[43, 18], [53, 12], [53, 34], [43, 41]], '#73492d');
  box(11, 19, 31, 3, '#bf8b56');
  box(14, 37, 24, 2, '#815233');
  box(15, 27, 12, 8, '#e1cba0');
  box(17, 29, 7, 1, '#6b5847');
  box(17, 32, 5, 1, '#6b5847');
  if (!opened) {
    polygon([[10, 17], [21, 10], [54, 10], [43, 17]], '#d3a06c');
    polygon([[24, 10], [32, 10], [23, 17], [15, 17]], '#f3d095');
    box(15, 17, 8, 8, '#ceaa72');
    box(37, 12, 10, 2, '#b07f54');
    return;
  }
  polygon([[10, 17], [21, 10], [54, 10], [43, 17]], '#281b18');
  const lift = Math.round(progress * 12);
  polygon([[11, 17], [21, 10], [13, Math.max(1, 9 - lift)], [1, 13]], '#bf8a53');
  polygon([[42, 17], [54, 10], [63, 10 - Math.floor(lift / 2)], [56, 20]], '#a67044');
  polygon([[21, 10], [54, 10], [51, Math.max(0, 9 - lift)], [25, Math.max(0, 9 - lift)]], '#d5a173');
  box(11, 17, 31, 2, '#e2ae76');
}

function board(p, options = {}) {
  const { box, frame, bolts, polygon } = p;
  const { face = '#38644e', trim = '#79a377', metal = '#d6ad67', kind = 'chip' } = options;
  frame(7, 11, 50, 27, face, trim);
  bolts(10, 14, 42, 19, metal);
  for (const x of [15, 20, 25, 30, 35, 40, 45]) {
    box(x, 37, 3, 5, metal);
    box(x, 39, 3, 2, '#876440');
  }
  if (kind === 'crystal') {
    polygon([[20, 29], [18, 23], [27, 11], [40, 10], [46, 18], [41, 30], [26, 34]], '#473562');
    polygon([[20, 24], [28, 12], [39, 11], [44, 18], [36, 24]], '#b580cf');
    polygon([[26, 33], [26, 24], [36, 23], [44, 18], [40, 29]], '#7a57b0');
    box(30, 15, 8, 2, '#efbcf1');
  } else {
    box(22, 17, 20, 15, '#1b252a');
    box(24, 18, 16, 11, metal);
    box(26, 20, 12, 7, '#554639');
    box(27, 21, 10, 2, trim);
    for (const y of [17, 23, 29]) {
      box(13, y, 9, 2, metal);
      box(42, y, 9, 2, metal);
    }
  }
  box(11, 34, 42, 1, '#1c332b');
}

function amplifier(p, industrial) {
  const { box, frame, bolts } = p;
  frame(7, 14, 51, 26, industrial ? '#4c625a' : '#6d6b70', '#b6ae9d');
  frame(12, 10, 35, 26, '#373941', '#9e987e');
  for (const x of [15, 21, 27, 33, 39]) {
    box(x, 8, 3, 25, industrial ? '#6d8971' : '#bbb1a1');
    box(x, 8, 1, 25, '#d5c7a9');
  }
  bolts(9, 36, 44, 0);
  box(48, 17, 7, 4, '#e19948');
  box(48, 24, 7, 5, '#ba5441');
  box(18, 39, 30, 3, '#64605b');
}

function pixelProduct(id, p) {
  const { box, polygon, frame, bolts } = p;
  switch (id) {
    case 'packet':
      polygon([[13, 40], [14, 12], [49, 8], [53, 36]], '#674d3a');
      polygon([[10, 38], [13, 10], [47, 7], [50, 35]], '#d5b888');
      box(16, 14, 25, 4, '#a14d39');
      for (const y of [22, 26, 30]) box(16, y, 27 - (y % 4), 1, '#796748');
      break;
    case 'wire':
      for (const [y, face, edge] of [[14, '#bf6d43', '#f6b278'], [24, '#863d38', '#e26b58'], [32, '#946546', '#c3935e']]) {
        polygon([[8, y], [21, y], [31, y + 7], [42, y + 7], [48, y - 5], [53, y - 5], [48, y + 10], [32, y + 11], [20, y + 5], [8, y + 5]], face);
        box(6, y, 7, 5, '#cbbfa5');
        box(13, y, 9, 1, edge);
        box(48, y - 5, 8, 4, '#d1ad70');
      }
      break;
    case 'contact':
      frame(10, 32, 46, 9, '#765647', '#b98262');
      frame(16, 8, 13, 23, '#655d58', '#b7afa1');
      box(21, 15, 23, 4, '#c8ac77');
      box(38, 18, 6, 10, '#e9ce91');
      for (const y of [19, 22, 25, 28]) box(23 + y % 2 * 4, y, 9, 2, '#d3a56a');
      box(35, 28, 14, 4, '#a87846');
      bolts(13, 35, 36, 0);
      break;
    case 'reinforced':
      board(p);
      box(6, 11, 4, 27, '#a7aaa2');
      box(54, 11, 4, 27, '#a7aaa2');
      break;
    case 'amplifier':
      amplifier(p, false);
      break;
    case 'silver':
      frame(8, 10, 48, 29, '#4a646e', '#94b1bd');
      polygon([[15, 33], [15, 22], [23, 22], [23, 16], [35, 16], [35, 23], [47, 23], [47, 15], [50, 15], [50, 26], [32, 26], [32, 19], [26, 19], [26, 25], [18, 25], [18, 33]], '#dde4da');
      frame(22, 27, 21, 8, '#283e47', '#b1c5c3');
      bolts(11, 13, 40, 22);
      break;
    case 'booster':
      frame(7, 29, 50, 12, '#5b4e3e', '#ac9668');
      for (const x of [13, 34]) {
        frame(x, 12, 17, 22, '#87412d', '#f49e62');
        for (const y of [16, 20, 24, 28]) box(x + 1, y, 15, 2, '#d48852');
        box(x + 5, 8, 7, 5, '#ccc093');
      }
      break;
    case 'gold':
      frame(8, 12, 48, 25, '#695438', '#bf934f');
      frame(15, 15, 13, 15, '#b67f37', '#ffd781');
      frame(34, 15, 14, 15, '#a16e33', '#f4c87a');
      box(20, 20, 4, 7, '#f9db96');
      box(39, 20, 4, 7, '#f9db96');
      for (const x of [13, 21, 29, 37, 45]) box(x, 36, 5, 5, '#cda35f');
      bolts(10, 14, 42, 18);
      break;
    case 'industrial':
      amplifier(p, true);
      frame(46, 21, 13, 20, '#726244', '#c29f64');
      box(50, 29, 5, 3, '#e49544');
      break;
    case 'conductor':
      frame(9, 13, 47, 26, '#395c65', '#93bdc4');
      frame(16, 16, 31, 18, '#30525b', '#a8e2e2');
      frame(21, 19, 21, 12, '#23414c', '#6ac9dd');
      box(13, 32, 38, 3, '#15617a');
      bolts(12, 16, 39, 18);
      break;
    case 'quantum':
      board(p, { face: '#3d3c60', trim: '#9184bc', metal: '#cbb6e1', kind: 'crystal' });
      break;
    case 'cell':
      frame(16, 10, 34, 29, '#40704e', '#86ae6b');
      box(22, 5, 5, 6, '#a9b6a2');
      box(39, 5, 5, 6, '#a9b6a2');
      box(19, 17, 28, 13, '#9ec861');
      polygon([[35, 17], [27, 24], [32, 24], [29, 31], [39, 22], [33, 22]], '#314834');
      box(13, 36, 40, 5, '#a2ab7e');
      break;
    case 'ultimate':
      frame(6, 10, 52, 31, '#4b3c55', '#b696bb');
      frame(15, 15, 34, 19, '#363341', '#d7a764');
      frame(22, 18, 20, 13, '#a45864', '#ffc38a');
      for (const x of [12, 20, 28, 36, 44, 52]) box(x, 37, 3, 6, '#e5b879');
      bolts(9, 13, 43, 21, '#f2ca87');
      break;
  }
}

function storefront(p, wall, roof) {
  const { box, frame, polygon } = p;
  box(5, 41, 54, 4, '#212727');
  frame(9, 15, 46, 27, wall, '#dcc2a0');
  polygon([[9, 19], [14, 10], [50, 10], [55, 19], [55, 24], [9, 24]], roof);
  for (const x of [13, 23, 33, 43]) box(x, 19, 5, 5, '#e2c197');
  frame(14, 27, 19, 10, '#34545a', '#a1bec2');
  frame(38, 25, 12, 17, '#445659', '#9cafac');
  box(46, 34, 2, 2, '#dac386');
}

function pixelBusiness(id, p) {
  const { box, polygon, frame, bolts } = p;
  switch (id) {
    case 'lemonade':
      box(9, 40, 46, 4, '#252b27');
      box(15, 16, 3, 24, '#b6814e');
      box(47, 16, 3, 24, '#a56942');
      polygon([[10, 17], [17, 8], [46, 8], [54, 17], [54, 22], [10, 22]], '#d7a441');
      for (const x of [13, 24, 35, 46]) box(x, 17, 5, 5, '#f0d17e');
      frame(11, 32, 43, 9, '#926341', '#cf9a5c');
      frame(32, 23, 9, 9, '#f4cb55', '#ffeb95');
      box(20, 27, 6, 5, '#e6d194');
      box(21, 27, 4, 3, '#facc55');
      box(25, 34, 15, 4, '#b78d5c');
      break;
    case 'gumball':
      frame(21, 27, 22, 15, '#aa3639', '#e87561');
      box(16, 41, 32, 4, '#4e2a31');
      polygon([[22, 27], [17, 22], [17, 12], [22, 6], [42, 6], [47, 12], [47, 22], [42, 27]], '#497c7b');
      box(20, 11, 3, 11, '#95c7b0');
      for (const [x, y, c] of [[24, 19, '#e67a50'], [30, 20, '#efbd58'], [36, 18, '#d35c7a'], [40, 22, '#e49e62'], [33, 23, '#83bc70'], [25, 23, '#a28bc0']]) box(x, y, 5, 4, c);
      box(25, 5, 14, 3, '#d4584d');
      frame(27, 30, 10, 8, '#7c7770', '#bfc1a6');
      box(31, 33, 4, 2, '#3a3433');
      break;
    case 'vending':
      frame(16, 5, 34, 38, '#385a5d', '#73a2a0');
      frame(20, 9, 19, 24, '#21383c', '#8ab3ad');
      for (const y of [13, 20, 27]) {
        box(22, y, 3, 4, '#e97057');
        box(27, y, 3, 4, '#deb361');
        box(32, y, 3, 4, '#82b388');
      }
      box(41, 15, 5, 3, '#d9c38d');
      box(42, 20, 3, 6, '#819e89');
      box(23, 35, 20, 4, '#222c31');
      break;
    case 'truck':
      polygon([[4, 35], [4, 17], [40, 17], [47, 22], [55, 22], [61, 30], [61, 38], [4, 38]], '#27262d');
      polygon([[6, 19], [40, 19], [47, 24], [54, 24], [59, 31], [59, 36], [6, 36]], '#b57852');
      box(7, 18, 31, 3, '#e6ba7a');
      frame(12, 22, 24, 10, '#3d4d43', '#d3ac6a');
      box(10, 29, 28, 3, '#df945f');
      polygon([[45, 25], [53, 25], [57, 30], [45, 30]], '#7dabb2');
      for (const x of [12, 47]) {
        box(x, 34, 11, 9, '#222329');
        box(x + 3, 37, 5, 4, '#9b927a');
      }
      box(56, 33, 4, 2, '#f1c97d');
      break;
    case 'laundry':
      frame(7, 12, 50, 31, '#7e908c', '#b8c3b1');
      box(10, 15, 44, 5, '#69a690');
      box(16, 17, 30, 1, '#cfdfc4');
      for (const x of [12, 27, 42]) {
        frame(x, 24, 11, 16, '#b4bab1', '#e4d9bd');
        box(x + 2, 28, 7, 7, '#3c5861');
        box(x + 3, 30, 5, 3, '#82a9a5');
      }
      break;
    case 'restaurant':
      storefront(p, '#a47760', '#a0443e');
      frame(22, 5, 20, 9, '#6f3134', '#e7af75');
      box(26, 8, 12, 2, '#f8d397');
      box(17, 31, 12, 2, '#efb677');
      break;
    case 'factory':
      box(6, 40, 54, 5, '#2a2b2b');
      polygon([[9, 41], [9, 24], [22, 17], [22, 24], [35, 17], [35, 24], [48, 17], [55, 24], [55, 41]], '#675b56');
      box(46, 7, 5, 18, '#9a755c');
      box(54, 12, 5, 23, '#826650');
      box(45, 6, 7, 3, '#ba8c6b');
      box(43, 2, 9, 3, '#6b6660');
      for (const x of [13, 24, 35]) frame(x, 28, 8, 7, '#b18748', '#d5a75d');
      frame(46, 31, 7, 11, '#4c4c4a', '#92877b');
      break;
    case 'corporation':
      frame(15, 12, 13, 30, '#5c6f82', '#9ea9ae');
      frame(24, 5, 24, 37, '#526d7e', '#a5aba9');
      box(38, 6, 8, 35, '#374b61');
      box(32, 1, 2, 5, '#cba785');
      for (const y of [12, 18, 24, 30]) {
        box(28, y, 7, 3, '#8cc3ba');
        box(39, y, 5, 3, y === 24 ? '#d8bb77' : '#7299ae');
      }
      box(11, 42, 42, 4, '#2a303b');
      box(28, 36, 8, 6, '#263e4e');
      break;
  }
}

function icon(p, id) {
  const { box, frame, polygon } = p;
  const themes = {
    'buy-it': ['#82462a', '#eea253'],
    'side-hustle': ['#345c46', '#8bb87b'],
    stocks: ['#304d73', '#7cafdc']
  };
  const [color, edge] = themes[id];
  frame(8, 1, 48, 46, color, edge);
  box(10, 42, 44, 3, '#1e2027');
  if (id === 'buy-it') shippingBox(p);
  else if (id === 'side-hustle') storefront(p, '#61886b', '#56936c');
  else {
    for (const y of [13, 22, 31]) box(16, y, 32, 1, '#4b7095');
    for (const x of [18, 27, 36, 45]) box(x, 10, 1, 25, '#4b7095');
    box(15, 35, 35, 2, '#a9cbe0');
    box(15, 10, 2, 25, '#a9cbe0');
    polygon([[18, 31], [25, 23], [30, 26], [37, 16], [41, 18], [46, 10], [49, 12], [42, 23], [38, 21], [31, 31], [26, 28], [21, 34]], '#a2e0ee');
    box(43, 10, 7, 2, '#a2e0ee');
    box(48, 10, 2, 7, '#a2e0ee');
  }
}

export function sprite(id) {
  if (cache.has(id)) return cache.get(id);
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 48;
  const p = pixels(canvas.getContext('2d'));
  if (id.startsWith('app:')) icon(p, id.slice(4));
  else if (id.startsWith('business:')) pixelBusiness(id.slice(9), p);
  else if (id.startsWith('parcel:')) {
    const frame = Number(id.slice(7));
    shippingBox(p, frame > 0, frame / 4);
  } else pixelProduct(id, p);
  cache.set(id, canvas);
  return canvas;
}

export function spriteImage(id, className = '') {
  const image = document.createElement('img');
  image.src = sprite(id).toDataURL();
  image.alt = '';
  image.draggable = false;
  image.className = className;
  return image;
}
