import { painter } from './art.js';
import { sprite } from './sprites.js';

const stages = [
  ['#5f5651', '#a2856a', '#403a3b'], ['#64635d', '#baa18a', '#353d40'],
  ['#536369', '#a2ada6', '#293338'], ['#4b5268', '#a69bb2', '#242633'],
  ['#655a76', '#c2a9b5', '#282837'], ['#626f76', '#dae0c5', '#293a40']
];
const colors = ['#bc7547','#bb9d6e','#95a49a','#c48d58','#e1d7c3','#a78157','#e6bd61','#87a68d',
  '#6cc6d3','#b993eb','#bbd56e','#f2bb9f','#f79e67','#79cede','#bd9bf1','#89c7c5',
  '#9484c0','#f6ce96','#8adbce','#bba7ff','#e9b48f','#f2ccfe','#f5b385','#b9e5e5'];
const mounts = [
  [0,28,'lead'],[172,34,'contact'],[11,51,'brace'],[165,24,'fin'],
  [26,12,'ram'],[163,29,'coil'],[5,32,'trace'],[160,45,'vents'],
  [0,16,'pipes'],[170,15,'chip'],[3,27,'cell'],[161,34,'rail'],
  [4,20,'ring'],[164,14,'chamber'],[0,42,'dual'],[162,43,'tower'],
  [8,12,'orb'],[165,21,'gimbal'],[0,55,'clock'],[164,51,'horn'],
  [4,17,'lattice'],[161,17,'loop'],[0,38,'split'],[166,33,'crown']
];

function steel(ctx, points, face, border) {
  const { poly, rect } = painter(ctx);
  poly(points, face);
  ctx.save();
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.clip();
  for (let row = 0; row < 82; row += 2) {
    for (let i = 0; i < 12; i++) {
      const x = (row * 19 + i * 41 + (row ^ (i * 71))) % 210;
      rect(x, row, i % 3 ? 1 : 5, 1, i % 4 ? '#e7d1ac16' : '#09081335');
    }
  }
  rect(0, Math.min(...points.map(([, y]) => y)) + 1, 210, 1, border);
  ctx.restore();
}

function module(ctx, index) {
  const [x, y, kind] = mounts[index];
  const color = colors[index];
  const { rect, poly, shade, fastener, light } = painter(ctx);
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lead' || kind === 'pipes') {
    for (let n = 0; n < 3; n++) {
      const k = n * 5;
      const path = [[2,k+1],[13,k+1],[20,k+9],[30,k+9],[35,k+4],[39,k+4],[34,k+13],[19,k+14],[11,k+5],[2,k+5]];
      poly(path, '#18141b');
      poly(path.map(([a,b]) => [a,b-1]), color);
      rect(3,k,10,1,'#f2c59c');
      rect(1,k,4,5,'#a39680');
    }
    ctx.restore();
    return;
  }

  poly([[1,5],[29,2],[40,8],[39,23],[30,28],[1,27]], '#201b21');
  shade(3,6,29,19,'#585557','#32323b');
  rect(4,6,26,2,'#94857a');
  rect(27,9,8,14,'#292a34');
  fastener(4,11);
  fastener(27,20);
  const ribs = ['fin','vents','rail','brace','ram','trace','horn'];
  if (ribs.includes(kind)) {
    const count = kind === 'ram' ? 2 : kind === 'horn' ? 3 : 5;
    for (let n = 0; n < count; n++) {
      rect(9 + n * (24 / count | 0), 7 + n % 2, 3 + Number(kind === 'ram') * 3, 13, color);
      rect(10 + n * (24 / count | 0), 8 + n % 2, 1, 10, '#f6debd66');
    }
  } else if (['coil','dual','split','loop','tower','chamber'].includes(kind)) {
    const count = kind === 'tower' ? 3 : 2;
    for (let n = 0; n < count; n++) {
      const left = 8 + n * 9;
      const up = kind === 'chamber' ? 1 : 5;
      shade(left,up,8,17,color,'#363348');
      for (let r = 0; r < 4; r++) rect(left - 1, up + 2 + r * 4, 10, 1, '#d4ba984e');
      rect(left + 1, up, 5, 2, '#e9ddc1');
    }
  } else if (['ring','orb','gimbal','clock','crown','cell'].includes(kind)) {
    poly([[10,6],[15,3],[24,3],[30,8],[30,19],[25,24],[15,24],[10,19]], color);
    poly([[13,8],[17,5],[23,5],[27,8],[28,17],[24,21],[16,21],[13,17]], '#283142');
    poly([[16,10],[21,7],[25,11],[25,16],[20,19],[15,15]], color);
    rect(18,10,4,2,'#fff1c4');
    if (index > 8) light(21,13,14,color + '44');
  } else {
    rect(11,7,17,13,color);
    rect(13,9,13,9,'#333743');
    for (let n = 0; n < 4; n++) {
      rect(8,8+n*3,4,1,color);
      rect(28,8+n*3,4,1,color);
    }
    rect(17,11,5,5,color);
    rect(18,12,2,2,'#fff0cb');
  }
  ctx.restore();
}

export function drawMachine(ctx, level) {
  const { rect, poly, shade, light, fastener } = painter(ctx);
  const tier = level === 24 ? 5 : Math.floor(level / 5);
  const [face, edge, side] = stages[tier];
  ctx.save();
  ctx.translate(135, 255);
  poly([[0,70],[17,37],[183,32],[210,67],[205,90],[4,92]], '#160f15ba');
  const frame = tier === 5
    ? [[3,60],[17,35],[28,22],[62,14],[148,14],[181,22],[200,39],[207,60],[200,78],[174,82],[30,82],[10,77]]
    : tier >= 4
      ? [[5,59],[20,25],[47,17],[166,17],[190,27],[207,55],[204,77],[12,79]]
    : tier >= 2
      ? [[4,62],[29,24],[180,24],[207,62],[196,80],[14,81]]
      : [[10,64],[31,37],[177,37],[201,64],[191,80],[17,82]];
  poly(frame.map(([x, y]) => [x, y + 10]), side);
  poly(frame, edge);
  steel(ctx, frame.map(([x, y]) => [105 + (x - 105) * .94, 55 + (y - 55) * .86]), face, edge);
  shade(20, 77, 171, 8, '#6f5f52', side);
  rect(21,84,169,2,'#251d22');
  if (tier) {
    for (let i = 0; i < tier + 3; i++) {
      const x = 40 + i * 11;
      rect(x, 78, 8, 3, side);
      rect(x, 78, 8, 1, edge);
    }
    rect(137,78,38,5,'#201d25');
    for (let i = 0; i < tier; i++) rect(141 + i * 6,79,3,2,colors[Math.min(level - 1, i * 4)]);
  }
  for (const [x,y] of [[23,66],[181,65],[36,42],[169,41],[51,75],[156,75]]) fastener(x,y);
  // Later housings change silhouette as well as palette.
  if (tier === 2) {
    for (const x of [30, 150]) {
      poly([[x,47],[x+7,20],[x+23,16],[x+30,21],[x+26,51]], '#272932');
      poly([[x+3,44],[x+9,22],[x+23,18],[x+26,22],[x+24,46]], '#747d7a');
      for (let i = 0; i < 5; i++) rect(x+10+i,24+i*3,13,2,'#bab7a1');
    }
  } else if (tier === 3) {
    for (const x of [18, 160]) {
      poly([[x,53],[x+3,27],[x+12,19],[x+24,20],[x+29,29],[x+29,53]], '#30293b');
      shade(x+7,26,16,23,'#85739c','#483c56');
      rect(x+10,29,10,3,'#e1aed2');
      rect(x+9,43,12,2,'#a79aab');
      light(x+15,35,18,'#cc93db35');
    }
  } else if (tier >= 4) {
    poly([[25,54],[32,30],[52,11],[77,7],[139,7],[166,14],[184,32],[188,54],[176,57],[172,34],[158,22],[136,17],[75,17],[57,23],[42,36],[38,55]], tier === 5 ? '#a6beb6' : '#655a79');
    poly([[37,32],[53,15],[77,10],[137,10],[164,16],[180,32],[175,33],[160,21],[136,15],[75,15],[58,21],[43,35]], tier === 5 ? '#c8e1c2' : '#bdb0ca');
    for (const x of [49,65,143,157]) {
      rect(x,21,10,5,'#272b37');
      rect(x+2,22,6,2,tier === 5 ? '#a2ece4' : '#bca1e6');
    }
    if (tier === 5) {
      rect(84,6,44,8,'#3a4555');
      rect(89,8,34,3,'#b8e5cd');
      light(106,11,25,'#a4d8d343');
    }
  }

  const first = Math.max(0, level - 4);
  for (let index = first; index < level; index++) module(ctx, index);

  // Pressure collar, concentric bevels, clamp details and contact gap.
  poly([[42,56],[52,38],[76,29],[139,29],[157,36],[170,54],[166,66],[148,73],[62,73],[46,66]], '#232128');
  poly([[45,54],[56,38],[78,32],[138,32],[155,38],[166,53],[161,61],[148,67],[63,68],[49,62]], edge);
  poly([[51,54],[61,41],[80,34],[136,34],[150,40],[160,54],[155,60],[143,64],[67,64]], '#241d24');
  poly([[59,54],[68,43],[86,40],[134,40],[145,44],[153,54],[143,61],[69,61]], '#120f16');
  for (const [x,y] of [[53,49],[153,48],[57,62],[148,61]]) fastener(x,y);
  if (tier >= 3) light(105,53,48,colors[level - 1] + '20');
  ctx.restore();
}

export function drawCap(ctx, down) {
  const { rect, poly, shade } = painter(ctx);
  const top = [[12,27],[21,17],[41,9],[92,9],[110,15],[120,26],[117,35],[104,43],[87,47],[44,47],[26,42],[16,35]];
  const offset = down ? 7 : 0;
  ctx.save();
  ctx.translate(0, offset);
  const bottom = top.map(([x,y]) => [x,y + (down ? 4 : 10)]);
  poly(bottom,'#36151c');
  poly([[12,27],[45,36],[104,33],[120,26],[120,38 - offset],[107,47 - offset],[87,53 - offset],[44,53 - offset],[25,48 - offset],[14,41 - offset]], '#792927');
  poly([[18,39 - offset],[33,46 - offset],[50,50 - offset],[86,50 - offset],[109,43 - offset],[116,39 - offset],[111,46 - offset],[89,54 - offset],[43,54 - offset],[24,48 - offset]], '#512027');
  poly(top,'#ff6548');
  const inside = [[17,27],[25,19],[44,12],[89,12],[106,17],[115,26],[111,34],[101,40],[86,44],[47,44],[29,39],[20,34]];
  poly(inside,'#d13d31');
  ctx.save();
  ctx.beginPath();
  inside.forEach(([x,y], i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.clip();
  shade(15,12,104,34,'#fa654f','#a4262b');
  for (let i = 0; i < 380; i++) {
    const x = 17 + (i * 23 + (i ^ 47)) % 99;
    const y = 12 + (i * 47 + (i ^ 13)) % 33;
    rect(x,y,i % 13 ? 1 : 3,1,i % 4 ? '#ffd8a81b' : '#41142028');
  }
  ctx.restore();
  rect(43,10,41,2,'#ffb38d');
  rect(34,13,12,1,'#ffcc9d');
  rect(22,19,8,1,'#ff9a74');
  rect(44,43,42,2,'#e25141');
  rect(54,49-offset,26,1,'#ad4637');
  ctx.restore();
}

export function drawSmallDeskObjects(ctx, packet, phoneLifted) {
  const { rect, poly, shade, light } = painter(ctx);
  if (!phoneLifted) {
    poly([[337,321],[357,278],[394,273],[411,307],[410,322],[354,333]],'#15111965');
    light(376,305,24,'#739dac16');
    ctx.save();
    // Affine projection of the same rectangular handset onto the desk plane.
    ctx.transform(.72, -.12, -.19, .49, 363, 280);
    const body = [[4,0],[46,0],[51,4],[52,9],[52,79],[49,86],[44,89],[6,89],[1,85],[0,79],[0,9],[2,4]];
    poly(body.map(([x,y]) => [x+2,y+5]), '#292730');
    poly(body, '#b6ada6');
    poly(body.map(([x,y]) => [1+x*.96,1+y*.975]), '#2c2e37');
    poly([[5,1],[47,1],[50,5],[51,17],[49,8],[46,3],[5,3],[2,7]],'#ebe0cd');
    poly([[5,5],[46,5],[49,9],[49,79],[45,84],[7,84],[3,79],[3,10]], '#151922');
    poly([[7,8],[44,8],[47,12],[47,77],[44,81],[8,81],[5,77],[5,12]], '#253944');
    poly([[6,48],[29,9],[40,9],[8,73],[6,72]],'#70909b28');
    poly([[19,79],[44,38],[46,40],[46,45],[25,80]],'#bcd1c627');
    rect(19,7,14,2,'#11151d');
    rect(23,8,6,1,'#86888e');
    rect(38,9,2,2,'#586c82');
    for (const [i,id] of ['buy-it','side-hustle','stocks'].entries()) {
      ctx.drawImage(sprite('app:'+id), 6+i*13, 29, 14, 12);
      rect(10+i*13,42,5,1,'#a8bbb7');
    }
    rect(19,75,15,2,'#b3bfc2');
    rect(51,20,2,14,'#d4c9b6');
    rect(0,30,2,8,'#c6b6ac');
    rect(42,86,4,1,'#776e72');
    ctx.restore();
  }
  if (packet) {
    poly([[51,325],[68,296],[125,294],[149,318],[147,325]],'#211920b9');
    for (let i=4;i>=0;i--) {
      poly([[57,319+i],[74,296+i],[126,295+i],[144,316+i]],i%2 ? '#857056' : '#b7a081');
    }
    poly([[57,318],[73,295],[125,294],[142,316]],'#d2b892');
    poly([[62,316],[76,297],[123,296],[136,314]],'#e4cba2');
    poly([[125,294],[132,303],[123,301]],'#f1d9a9');
    rect(80,300,33,3,'#9f5241');
    for (let i=0;i<4;i++) rect(77-i*3,306+i*2,37-i%2*7,1,'#796452');
    poly([[72,296],[64,313],[61,313],[70,297]],'#d0a274');
    rect(63,321,75,1,'#ead0a5');
  }
}
