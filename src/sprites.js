import { painter } from './art.js';
import { TICKETS } from './tickets.js';
import { money } from './currency.js';

const cache = new Map();
const W = 112;
const H = 88;
const ink = '#1c1921';
const steel = ['#b5a392', '#777a7e', '#454650', '#272733'];

function glass(p, x, y, w, h, tint = '#4c727c') {
  p.rect(x, y, w, h, '#222630');
  p.shade(x + 2, y + 2, w - 4, h - 4, tint, '#364250');
  p.rect(x + 3, y + 3, w - 6, 1, '#b2d5ce82');
  p.poly([[x+4,y+h-3],[x+12,y+3],[x+16,y+3],[x+8,y+h-3]], '#e2efdc37');
  p.poly([[x+10,y+h-3],[x+18,y+3],[x+19,y+3],[x+11,y+h-3]], '#e2efdc54');
  p.rect(x + 2, y + h - 2, w - 4, 1, '#a1aab552');
}

function bevel(p, x, y, w, h, tones = steel) {
  const [light, face, side, dark] = tones;
  p.rect(x, y, w, h, ink);
  p.rect(x + 1, y + 1, w - 2, h - 2, side);
  p.shade(x + 3, y + 3, w - 7, h - 7, face, side);
  p.rect(x + 2, y + 2, w - 5, 1, light);
  p.rect(x + 2, y + 3, 1, h - 6, light);
  p.rect(x + w - 3, y + 4, 2, h - 6, dark);
  p.rect(x + 3, y + h - 3, w - 5, 2, dark);
}

function ellipse(p, x, y, rx, ry, color) {
  for (let row = -ry; row <= ry; row++) {
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (row / ry) ** 2)));
    p.rect(x - half, y + row, half * 2 + 1, 1, color);
  }
}

function bolt(p, x, y) {
  p.rect(x, y, 5, 4, '#20212b');
  p.rect(x+1, y, 3, 1, '#e1ccaa');
  p.rect(x+1, y+2, 3, 1, '#939086');
}

function shadeTexture(p, x, y, w, h, seed, dark = '#1a192530', bright = '#fff1b82c') {
  for (let i = 0; i < w * h / 15; i++) {
    const a = ((i * 611 + seed * 13) ^ (i * 19 + seed * 11)) >>> 0;
    const b = ((i * 113 + seed * 31) ^ (i * 647)) >>> 0;
    p.rect(x + a % w, y + b % h, i % 8 ? 1 : 2, 1, i % 3 ? bright : dark);
  }
}

function box(p, open = 0) {
  const { poly, rect, shade } = p;
  ellipse(p, 56, 76, 48, 7, '#15131c9c');
  poly([[12,30],[36,16],[100,16],[100,62],[75,79],[12,77]], '#3c2b28');
  poly([[14,32],[75,32],[75,76],[14,74]], '#9a673f');
  shade(15,34,59,39,'#b88051','#916042');
  poly([[75,32],[98,18],[98,61],[75,76]], '#775137');
  rect(16,69,56,2,'#7c5238');
  shadeTexture(p,17,35,54,35,17);
  for (let i=0;i<9;i++) rect(17+i*6,71,3,1,'#b5825b');
  rect(26,44,25,16,'#dfd0a8');
  rect(28,46,19,2,'#866f57');
  rect(28,50,15,1,'#9a8a6f');
  for (let i=0;i<10;i++) rect(28+i*2,54,1+(i%3===0),4,'#665744');
  rect(63,61,7,4,'#bd9060');
  rect(65,58,3,8,'#bd9060');
  if (!open) {
    poly([[14,32],[37,17],[98,17],[75,32]], '#d5a16a');
    poly([[31,31],[52,17],[65,17],[44,31]], '#ead0a0');
    shade(31,32,13,8,'#dec286','#b18a59');
    rect(17,31,56,2,'#e7b782');
    rect(60,22,20,1,'#a77a51');
    shadeTexture(p,43,21,34,7,8);
  } else {
    const lift = 3 * open;
    poly([[14,32],[37,17],[98,17],[75,32]], '#302220');
    poly([[23,31],[42,21],[87,21],[73,31]], '#543a2c');
    poly([[14,32],[36,17],[23,14-lift],[2,25-lift/2]], '#aa724b');
    poly([[15,30],[33,17],[24,16-lift],[4,25-lift/2]], '#ba8058');
    poly([[37,17],[98,17],[92,15-lift],[44,15-lift]], '#c99364');
    poly([[75,32],[98,17],[110,20-lift/2],[100,34]], '#ae7549');
    rect(16,32,58,2,'#e6b48a');
  }
}

const font = {
  A:'EHHVHHH', B:'UHHUHHU', C:'FGGGGGF', D:'UHHHHHU', E:'VGGUGGV', F:'VGGUGGG',
  G:'FGGJHHF', H:'HHHVHHH', I:'E44444E', J:'72222IC', K:'HIKOKIH', L:'GGGGGGV',
  M:'HRLLHHH', N:'HPLJHHH', O:'EHHHHHE', P:'UHHUGGG', Q:'EHHHLID', R:'UHHUKIH',
  S:'FGGE11U', T:'V444444', U:'HHHHHHE', V:'HHHHHA4', W:'HHHLLAH', X:'HHA4AHH',
  Y:'HHA4444', Z:'V1248GV', '0':'EHJLPHE', '1':'4C4444E', '2':'EH1248V', '3':'U11E11U',
  '4':'26AIV22', '5':'VGGU11U', '6':'EGGUHHE', '7':'V124888', '8':'EHHEHHE',
  '9':'EHHF11E', '$':'4FK E5U4'.replace(' ',''), '.':'0000066', ',':'0000064'
};

function label(p, text, x, y, color, zoom = 1) {
  for (const [i, letter] of [...text].entries()) {
    const rows = font[letter];
    if (!rows) continue;
    for (const [row, bits] of [...rows].entries()) {
      for (let col = 0; col < 5; col++) {
        if (Number.parseInt(bits, 32) & (16 >> col)) p.rect(x + (i*6+col)*zoom, y+row*zoom, zoom, zoom, color);
      }
    }
  }
}

function sign(p, x, y, w, text, color = '#ead2a0', face = '#4a3841') {
  bevel(p, x, y, w, 13, [color,face,face,'#26262a']);
  label(p,text, x + Math.floor((w - text.length*6 + 1)/2), y+3, color);
}

function wheel(p, x, y, r) {
  ellipse(p,x,y,r,r,'#201c26');
  ellipse(p,x,y,r-2,r-2,'#393740');
  ellipse(p,x,y,r-5,r-5,'#85848a');
  ellipse(p,x-1,y-1,r-7,r-7,'#575865');
  p.rect(x-3,y-r+2,5,1,'#766a72');
}

function business(p, id) {
  const { poly, rect, shade } = p;
  ellipse(p, 56, 79, 49, 6, '#191623a0');
  if (id === 'lemonade') {
    poly([[13,70],[79,70],[103,59],[104,77],[19,81]],'#594737');
    rect(18,24,6,49,'#af7650');
    rect(82,24,6,49,'#966447');
    for(let y=55;y<77;y+=5) {
      rect(18,y,68,4,y%2 ? '#9a6948':'#ac7952');
      shadeTexture(p,20,y+1,63,2,y);
    }
    poly([[8,22],[22,9],[87,9],[101,22],[101,30],[8,30]],'#d1a548');
    for(let x=11;x<95;x+=14) {
      poly([[x,22],[x+11,10],[x+18,10],[x+8,22],[x+8,29],[x,29]],'#f5dc90');
    }
    rect(10,30,88,2,'#725435');
    sign(p,28,34,60,'LEMONADE','#f2d888','#5e5a39');
    poly([[13,58],[23,50],[86,50],[93,57],[92,61],[13,61]],'#b0865b');
    rect(14,58,77,2,'#e8b97a');
    for (const [x,y] of [[35,49],[40,47],[45,49],[48,50]]) {
      ellipse(p,x,y,3,2,'#c08939'); rect(x-1,y-1,2,1,'#ffe28a');
    }
    for (const x of [59,67,74]) {
      poly([[x,45],[x+6,45],[x+5,53],[x+1,53]],'#e6d5a8');
      rect(x+1,46,4,2,'#e7bf59');
    }
    bolt(p,22,65); bolt(p,80,65);
    return;
  }
  if (id === 'gumball') {
    ellipse(p,55,76,29,6,'#43323d');
    bevel(p,32,54,46,23,['#dc8e76','#b75552','#77343f','#422b39']);
    poly([[34,57],[37,51],[72,51],[77,57]],'#e68069');
    ellipse(p,56,31,30,27,'#292730');
    ellipse(p,55,30,27,24,'#709493');
    ellipse(p,55,30,24,21,'#527378');
    for (let i=0;i<35;i++) {
      const x=32+(i*29)%47, y=27+(i*13)%25;
      if (((x-55)/25)**2+((y-30)/22)**2>1) continue;
      const colors=['#e28665','#dba950','#d682a0','#8bc883','#bb9cd0','#89c1c5'];
      ellipse(p,x,y,4,3,'#353649');
      ellipse(p,x,y-1,3,3,colors[i%6]);
      rect(x-1,y-2,2,1,'#f7dfb2');
    }
    poly([[34,24],[39,15],[46,11],[47,13],[42,16],[37,25],[36,37],[34,34]],'#c6e4d2a4');
    bevel(p,40,4,30,6,['#f4a380','#b45453','#793846','#422b39']);
    bevel(p,48,58,17,13);
    rect(53,62,7,2,'#302a30'); rect(56,65,4,2,'#d8b68b');
    rect(37,75,37,2,'#a9554c');
    return;
  }
  if (id === 'vending') {
    poly([[26,9],[73,7],[87,14],[87,75],[72,82],[25,79]],'#3b444f');
    bevel(p,25,8,52,70,['#9ab5bd','#557581','#405461','#283743']);
    rect(77,16,8,56,'#2d3f4d');
    sign(p,29,12,43,'SNACKS','#aee2ce','#3c5a66');
    rect(30,28,31,37,'#232732');
    for(let row=0;row<4;row++) {
      const y=31+row*8;
      rect(31,y+5,29,2,'#819a99');
      for(let col=0;col<5;col++) {
        const x=32+col*5;
        rect(x,y,3,5,['#d18959','#a8c68c','#ce6e78','#9abdc8','#e2b474'][(row+col)%5]);
        rect(x,y+1,3,1,'#f5e2b8');
      }
    }
    poly([[33,28],[40,28],[34,61],[31,61]],'#bedfee3f');
    rect(63,34,9,5,'#a8ce99');
    for(let x=64;x<71;x+=3) for(let y=43;y<52;y+=3) rect(x,y,1,1,'#cec0a4');
    bevel(p,35,67,28,8,['#9eb0a7','#383b43','#272933','#23212b']);
    return;
  }
  if (id === 'truck') {
    poly([[6,57],[7,36],[17,24],[69,24],[76,29],[84,34],[93,35],[105,49],[108,64],[103,71],[9,71]],'#312b34');
    poly([[9,56],[10,36],[18,27],[68,27],[74,31],[85,38],[92,38],[102,50],[105,62],[101,67],[10,67]],'#bd7958');
    poly([[22,27],[69,27],[74,33],[18,33],[12,44],[11,36]],'#e4ad78');
    rect(11,62,92,3,'#654957');
    glass(p,76,38,18,16,'#6f8b8f');
    bevel(p,20,35,47,23,['#edc598','#916449','#3f4847','#37343a']);
    rect(23,40,39,12,'#393f43');
    rect(26,45,12,5,'#94908c'); rect(40,43,9,8,'#b58d60');
    for(let x=54;x<62;x+=3) rect(x,47,2,5,'#d9b276');
    rect(17,52,50,4,'#e5ac71');
    sign(p,23,24,39,'GRILL','#ffdfa9','#7d4b40');
    rect(96,54,9,4,'#f5d289');
    wheel(p,25,70,11); wheel(p,87,70,11);
    return;
  }
  if (id === 'laundry' || id === 'restaurant') {
    const laundry = id === 'laundry';
    const wall = laundry ? '#6b8c87' : '#a47662';
    poly([[10,76],[10,24],[23,14],[96,14],[101,20],[101,74],[86,81]],'#493d45');
    bevel(p,11,24,79,54,['#d7c0a1',wall,'#635b60','#38333d']);
    poly([[12,25],[22,15],[96,15],[88,25]], laundry ? '#8eb5a5' : '#ac6f5c');
    rect(92,24,7,49,'#665862');
    sign(p,17,26,67,laundry ? 'LAUNDRY':'DINER',laundry ? '#c1f4d2':'#f7cc8e',laundry ? '#405d6b':'#622e43');
    for(let x=17;x<80;x+=15) rect(x,40,9,2,laundry ? '#a4c1bd':'#e7a883');
    if (laundry) {
      for(let x=17;x<66;x+=16) {
        bevel(p,x,47,15,23,['#d0d2bc','#a0b9b6','#647e87','#3b4f5c']);
        ellipse(p,x+7,60,5,5,'#314e61');
        ellipse(p,x+7,59,3,3,'#7baab5'); rect(x+5,58,3,1,'#d1e3d1');
        rect(x+3,50,7,2,'#3f5264');
      }
    } else {
      poly([[12,42],[82,42],[91,50],[91,54],[10,54]],'#a55358');
      for(let x=14;x<83;x+=11) rect(x,49,6,5,'#eed6a6');
      for(const x of [16,42]) {
        glass(p,x,55,22,16,'#9a725e');
        rect(x+10,57,1,12,'#dcc29b');
        rect(x+4,62,13,2,'#d9af75');
      }
    }
    glass(p,70,50,14,26,laundry ? '#6ba2a4':'#94766d');
    rect(80,65,2,3,'#ead0a0');
    rect(10,76,80,3,'#b4a089');
    return;
  }
  if (id === 'factory') {
    poly([[10,78],[10,45],[30,33],[30,45],[50,33],[50,45],[70,33],[94,41],[96,75]],'#554b50');
    for (const [x,y] of [[76,10],[91,20]]) {
      shade(x,y,9,43,'#9b7969','#544852');
      rect(x-2,y-2,13,4,'#a78d78');
      rect(x+2,y+11,5,2,'#c69b79');
      rect(x-9,y-6,10,2,'#8e8e932a');
      rect(x-13,y-9,9,2,'#8e8e9344');
    }
    poly([[10,47],[30,35],[30,47],[50,35],[50,47],[70,35],[94,43],[94,74],[11,76]],'#7c6561');
    for(const x of [14,34,54]) {
      glass(p,x,50,16,8,'#926d48');
      rect(x+3,53,10,1,'#d6ac6f');
    }
    for(const x of [17,46]) {
      bevel(p,x,59,22,16,['#baa386','#62636a','#4c4952','#262632']);
      for(let y=63;y<74;y+=2) rect(x+3,y,16,1,'#9b8e81');
    }
    bevel(p,75,57,14,17);
    rect(76,70,12,2,'#bc9356'); rect(8,78,92,2,'#948071');
    shadeTexture(p,13,45,73,5,71);
    return;
  }
  // Corporation, an asymmetric glass tower with a raised lobby.
  poly([[17,80],[17,33],[37,24],[37,11],[70,4],[87,14],[87,68],[98,75],[94,82]],'#313d50');
  bevel(p,18,34,26,44,['#a2acaf','#5e7687','#48596d','#354357']);
  poly([[38,12],[69,6],[69,75],[38,78]],'#64808f');
  poly([[70,6],[85,15],[85,74],[70,76]],'#42586d');
  rect(68,10,2,60,'#a7b5b5');
  for(let y=17;y<69;y+=5) {
    for(let x=42;x<68;x+=6) {
      rect(x,y-(x-42)/10|0,4,3,(x+y)%9<3 ? '#d1b77d':'#92bfc1');
      rect(x,y+2-(x-42)/10|0,4,1,'#4a6b7e');
    }
    for(let x=74;x<83;x+=5) rect(x,y+1,3,2,(y+x)%8 ? '#73919f':'#d8c18c');
  }
  poly([[38,26],[67,18],[67,20],[38,32]],'#c0dad138');
  bevel(p,38,68,49,14,['#b3b8aa','#5c7783','#425a6e','#283649']);
  glass(p,54,70,19,10,'#598998');
  rect(15,82,81,2,'#88989b'); rect(55,3,2,9,'#c0b3a1');
}

const components = {
  wire:['cable','#d08852'], contact:['contact','#caa57c'], reinforced:['board','#74a78c'],
  amplifier:['sink','#bfc2bd'], silver:['traces','#b9d0db'], booster:['coils','#d07751'],
  gold:['contacts','#e4bb5c'], industrial:['heavy','#9bab8c'], conductor:['pipes','#72c8d0'],
  quantum:['crystal','#c49cde'], cell:['battery','#b5cf72'], ultimate:['control','#da9a8d'],
  fusion:['ring','#ff9c62'], plasma:['vessel','#78dfe1'], antimatter:['split','#bc93e5'],
  reactor:['turret','#7cd0c6'], dark:['core','#9d86ba'], singularity:['gimbal','#e6b787'],
  temporal:['clock','#97ddc9'], void:['horn','#ab8fe6'], reality:['grid','#e6a28e'],
  infinity:['loop','#e4adea'], omega:['omega','#e99c67'], final:['final','#bfdfd1']
};

function component(p, id) {
  const [shape, glow] = components[id];
  const { rect, poly, shade } = p;
  ellipse(p,57,75,42,5,'#15131db5');
  if (shape === 'cable' || shape === 'pipes') {
    for(let n=0;n<3;n++) {
      const y=16+n*14;
      const path=[[11,y],[35,y],[53,y+13],[73,y+13],[89,y-7],[100,y-7],[95,y+1],[77,y+23],[49,y+23],[32,y+7],[11,y+7]];
      poly(path,'#322632');
      poly(path.map(([x,y])=>[x,y-2]),n===1&&shape==='cable' ? '#a75548' : glow);
      rect(12,y-1,22,2,'#fff0bd75'); rect(50,y+13,19,1,'#fff0bd75');
      bevel(p,9,y-4,10,12);
      bevel(p,90,y-10,11,11,['#d0bb9d','#8b8c88','#666572','#35333d']);
      for(let i=0;i<6;i++) rect(22+i*2,y+1,1,2,'#24192159');
    }
    return;
  }
  if (shape === 'contact') {
    bevel(p,16,58,81,14,['#bc9985','#86695f','#5a4c52','#332d36']);
    bevel(p,28,17,17,44);
    bevel(p,67,44,15,18,['#edd0a2','#aa8364','#755b53','#3e3540']);
    poly([[33,22],[48,20],[77,31],[79,40],[67,39],[42,30],[33,31]],'#ccab86');
    for(let i=0;i<8;i++) rect(42+i%2*3,34+i*3,11,2,'#d6c2a7');
    rect(75,41,7,4,'#f5cf87');
    bolt(p,21,63); bolt(p,88,63);
    return;
  }
  if (['sink','heavy','horn'].includes(shape)) {
    const base = shape === 'horn' ? 17 : 21;
    bevel(p,base,26,76,43);
    for(let i=0;i<7;i++) {
      const x=base+7+i*9;
      poly([[x,25],[x+5,13-i%3*2],[x+10,15],[x+10,58],[x+4,63],[x,60]],'#414451');
      shade(x+2,24,4,35,glow,'#656772');
      rect(x+4,17,4,2,'#e5d2b0');
    }
    bevel(p,shape==='heavy'?67:25,50,29,18,['#d3ae7a','#7f745e','#4d5450','#322e36']);
    rect(shape==='heavy'?73:30,56,11,3,glow);
    return;
  }
  if (['board','traces','contacts','crystal','control','grid','clock'].includes(shape)) {
    const boardColor = shape==='traces'?'#586d81':shape==='contacts'?'#825e37':shape==='crystal'?'#595070':'#466e63';
    poly([[12,24],[82,14],[101,24],[101,62],[20,75],[12,65]],'#212a32');
    poly([[15,25],[82,16],[98,24],[98,59],[19,71],[15,63]],boardColor);
    rect(21,27,72,1,'#c0b69770');
    shadeTexture(p,24,28,61,26,37);
    for(let i=0;i<8;i++) {
      const x=23+i*8, y=58-(x-23)/7|0;
      rect(x,y,4,10,glow);
      rect(x,y+8,3,1,'#efddac');
      rect(x,32+i%3*4,2,17,'#cfba7c');
      rect(x,32+i%3*4,10,1,glow);
    }
    if (shape === 'crystal' || shape === 'grid') {
      poly([[42,49],[37,34],[53,18],[74,25],[80,39],[68,53]],'#43384f');
      poly([[41,34],[53,20],[67,25],[75,36],[58,41]],glow);
      poly([[43,39],[58,41],[74,36],[67,51],[51,53]],'#76618f');
      rect(53,27,9,3,'#f4d3da');
      if (shape === 'grid') for(let y=33;y<46;y+=3) rect(45,y,27,1,'#f4d1bf75');
    } else if (shape === 'clock') {
      ellipse(p,56,37,19,17,'#2c3843');
      ellipse(p,56,37,15,13,glow);
      ellipse(p,56,37,11,10,'#495762');
      rect(55,29,2,10,'#fff1c3'); rect(56,36,7,2,'#e6d09f');
    } else {
      bevel(p,shape==='contacts'?33:39,26,shape==='contacts'?42:34,26);
      rect(43,31,23,14,glow);
      rect(46,34,17,8,'#36434b');
      rect(48,36,10,2,'#e2f0c188');
      if(shape==='traces') rect(27,46,67,2,glow);
      if(shape==='control') bevel(p,74,30,17,19,['#dcad8d','#855a65','#594a62','#3a3444']);
    }
    bolt(p,18,29); bolt(p,89,25); bolt(p,85,54);
    return;
  }

  bevel(p,19,51,74,21,['#b6aa97','#646570','#464453','#27272f']);
  const count = ['split','loop','omega','coils'].includes(shape) ? 2 : shape === 'turret' ? 3 : 1;
  for (let index = 0; index < count; index++) {
    const x = 56 + (index - (count-1)/2) * (count === 3 ? 21 : 32);
    const y = 40 + (index % 2 ? 3 : 0);
    const radius = count === 1 ? 27 : count === 2 ? 16 : 11;
    if (['vessel','battery','coils','turret'].includes(shape)) {
      const w=radius*2-3;
      ellipse(p,x,y-20,w/2|0,6,'#393642');
      shade(x-w/2|0,y-20,w,38,'#7b7985',glow);
      shade(x-w/2+4|0,y-14,w-8,27,glow,'#465963');
      for(let i=0;i<4;i++) rect(x-w/2|0,y-16+i*9,w,2,'#ddd5b172');
      ellipse(p,x,y+18,w/2|0,5,'#4f4852');
      rect(x-3,y-26,6,5,'#cac4ac');
      rect(x-w/2+5|0,y-12,2,21,'#fff2cd70');
    } else {
      ellipse(p,x,y,radius+3,radius,'#262332');
      ellipse(p,x,y-1,radius+1,radius-2,'#8b858a');
      ellipse(p,x,y,radius-4,radius-4,'#3a3d51');
      ellipse(p,x,y,radius-7,radius-8,glow);
      ellipse(p,x+1,y+2,Math.max(3,radius-12),Math.max(3,radius-12),shape==='core'?'#171421':'#5a596e');
      if(shape==='gimbal'||shape==='omega'||shape==='final') {
        poly([[x-radius,y+8],[x-radius+1,y+3],[x+radius,y-12],[x+radius+2,y-9],[x+radius,y-5]],glow);
      }
      if(shape==='final') {
        ellipse(p,x,y-6,17,10,'#a12f3e');
        ellipse(p,x,y-8,15,8,'#f16556');
        rect(x-8,y-13,12,1,'#ffd095');
      } else rect(x-4,y-radius+9,9,2,'#ffefd5a3');
    }
    p.light(x,y,18,glow+'39');
  }
  bolt(p,23,62); bolt(p,83,62);
  for(let x=37;x<76;x+=7) rect(x,66,3,1,glow);
}

export function drawTicketSymbol(ctx, index, x, y, size, color = '#30282c') {
  const p = painter(ctx);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/32,size/32);
  const { rect, poly, shade } = p;
  if (index === 0) {
    ellipse(p,17,17,13,13,color); ellipse(p,15,15,12,12,'#b47a4d');
    ellipse(p,15,15,10,10,'#e0a76a'); ellipse(p,15,15,8,8,'#ba784b');
    rect(13,7,4,16,'#f5cd89'); rect(10,11,13,2,'#f5cd89'); rect(10,18,12,2,'#f5cd89');
    rect(7,8,4,2,'#ffe5a2'); rect(23,15,2,5,'#9e573d');
  } else if (index === 1) {
    for (const [x,y] of [[10,10],[21,10],[10,20],[21,20]]) {
      ellipse(p,x,y,7,7,color); ellipse(p,x,y-1,6,5,'#5e9b65'); rect(x-2,y-4,4,2,'#a9cb7d');
    }
    poly([[14,16],[19,18],[17,29],[11,31],[11,27]], '#365340');
    rect(14,24,2,5,'#93bc79');
  } else if (index === 2) {
    poly([[4,24],[8,20],[9,10],[12,6],[20,6],[24,10],[25,19],[29,24],[25,27],[8,27]],color);
    poly([[8,22],[11,19],[12,10],[15,7],[20,7],[23,11],[23,19],[27,23]],'#b67747');
    shade(12,10,9,11,'#f3c77b','#ca8752');
    rect(6,23,22,3,'#e6ad68'); rect(13,4,6,3,'#e8aa6a'); rect(14,26,6,4,'#9b5e46');
  } else if (index === 3) {
    poly([[16,2],[29,2],[22,12],[29,12],[10,31],[12,20],[4,20]],color);
    poly([[17,4],[25,4],[18,14],[25,14],[13,27],[15,18],[8,18]],'#e1a758');
    poly([[17,4],[21,4],[13,16],[18,16],[14,24],[16,17],[10,17]],'#ffe18b');
  } else if (index === 4) {
    poly([[5,6],[27,6],[31,13],[16,29],[1,13]],color);
    poly([[7,8],[15,8],[12,13],[4,13]],'#d2ece2');
    poly([[17,8],[25,8],[28,13],[20,13]],'#83aaa8');
    poly([[4,14],[11,14],[16,26]],'#5f929d');
    poly([[13,14],[19,14],[16,24]],'#badce0');
    poly([[21,14],[28,14],[17,26]],'#7992b3');
  } else {
    poly([[2,5],[8,9],[12,15],[16,3],[21,15],[28,8],[31,5],[28,27],[5,27]],color);
    poly([[5,9],[12,19],[16,8],[21,19],[28,12],[26,24],[7,24]],'#db9a64');
    poly([[6,12],[10,21],[24,21],[25,23],[7,23]],'#f8d38b');
    rect(7,24,19,2,'#e5b777'); rect(14,17,4,4,'#af555d'); rect(15,17,2,1,'#f3a09c');
  }
  ctx.restore();
}

function guilloche(p, x, y, w, h, accent, scheme) {
  for (let row=1;row<h;row++) {
    for (let col=1;col<w;col++) {
      const wave = Math.sin(col * .11 + scheme) + Math.sin(row * .24 + col * .045);
      if (Math.abs(wave) < .10) p.rect(x+col,y+row,1,1,accent);
    }
  }
}

function ticket(p, ctx, index) {
  const design = TICKETS[index];
  const { color, accent } = design;
  const { rect, poly, shade, light } = p;
  const w=192,h=116;
  const darkness=['#242f31','#162a27','#3a271f','#1f214a','#44253d','#24272a'][index];
  poly([[2,7],[189,7],[191,111],[4,115]],'#211a24');
  rect(3,3,186,108,accent);
  rect(5,5,182,104,darkness);
  shade(7,7,178,100,color,darkness);
  guilloche(p,8,8,175,97,accent+'2f',index*2);
  rect(8,7,176,1,accent);
  rect(8,106,176,1,accent);
  for (let i=0;i<21;i++) {
    rect(10+i*8,9,3,1,accent+'a0');
    rect(10+i*8,104,3,1,accent+'a0');
  }
  const names=[['LUCKY','PENNY'],['CASH','GRAB'],['GOLD','RUSH'],['HIGH','VOLTAGE'],['JACKPOT','FEVER'],['DOOMSDAY','MILLIONS']];
  const [first,last]=names[index];
  const scale = 2;
  for(const [i,word] of [first,last].entries()) {
    label(p,word,14,17+i*17,'#171722',scale);
    label(p,word,13,15+i*17,i ? '#fff0c7':accent,scale);
  }

  if (index === 0) {
    // Copper coins sit in an engraved rosette.
    for (let i=0;i<12;i++) {
      const t=i*Math.PI/6;
      ellipse(p,147+Math.round(Math.cos(t)*24),37+Math.round(Math.sin(t)*21),5,3,accent+'75');
    }
    drawTicketSymbol(ctx,0,126,15,43, '#432e2d');
    drawTicketSymbol(ctx,0,154,38,24, '#432e2d');
  } else if (index === 1) {
    for (let i=0;i<4;i++) {
      const y=40-i*7;
      poly([[112,y+12],[138,y],[176,y+3],[153,y+16]],'#23372d');
      poly([[113,y+9],[138,y-2],[172,y+2],[151,y+12]],i%2?'#95aa73':'#b6b881');
      poly([[120,y+8],[139,y],[164,y+3],[150,y+9]],'#4b735c');
      rect(137,y+3,11,3,'#d2c58e');
    }
    rect(124,49,40,2,'#decc96');
  } else if (index === 2) {
    poly([[109,42],[116,23],[130,16],[165,16],[175,23],[172,48],[154,57],[111,54]],'#51332b');
    poly([[113,33],[121,22],[164,21],[169,27],[166,38],[113,40]],'#937146');
    bevel(p,116,33,50,19,['#e1b675','#a27744','#715438','#4b3b31']);
    rect(124,36,32,4,'#ddb45f'); rect(137,39,8,9,'#c39b58');
    for (const [x,y] of [[122,23],[145,26],[154,19],[169,46],[113,47]]) {
      poly([[x,y],[x+6,y-3],[x+11,y+1],[x+7,y+5],[x+1,y+4]],'#f0c365');
      rect(x+3,y,4,1,'#fff3b3');
    }
  } else if (index === 3) {
    bevel(p,130,16,33,37,['#8fb6d1','#6184ac','#394e79','#30334b']);
    for(const x of [134,146,156]) {
      rect(x,21,5,24,'#7b9cc2');
      for(let y=23;y<46;y+=5) rect(x-1,y,8,2,'#d2c58d');
    }
    drawTicketSymbol(ctx,3,145,10,40,'#29284e');
    poly([[111,39],[120,31],[128,36],[140,22],[131,40],[122,36]],'#badad9');
  } else if (index === 4) {
    light(144,34,42,'#f89a6a66');
    bevel(p,118,25,56,26,['#db9d71','#762b4e','#512b49','#42243e']);
    for(const x of [124,139,154]) bevel(p,x,31,12,14,['#edbb78','#caa07b','#63324d','#3d263b']);
    label(p,'777',125,34,'#4a243e');
    drawTicketSymbol(ctx,5,128,8,30,'#3d2344');
    rect(168,37,11,3,'#e09579');
  } else {
    for (let i=0;i<7;i++) {
      const x=112+i*10;
      const y=46-(i*7%19);
      poly([[x,y],[x+7,y-2],[x+9,54],[x,54]],i%2?'#364235':'#4d6548');
      rect(x+2,y+4,2,2,'#d9a55d');
    }
    ellipse(p,150,28,18,18,'#ca714c');
    ellipse(p,150,29,13,13,'#3d453a');
    poly([[147,12],[153,12],[152,26],[148,26]],'#cbd777');
    poly([[134,34],[146,29],[150,34],[145,40]],'#cbd777');
    poly([[154,30],[166,36],[157,41],[151,34]],'#cbd777');
    ellipse(p,150,30,4,4,'#e3d886');
  }

  rect(12,58,168,2,accent+'99');
  label(p,money(design.price),13,64,accent);
  const prize='TOP '+money(design.max);
  label(p,prize,179-prize.length*6,64,'#fff0c7');
  for(let row=0;row<2;row++) for(let col=0;col<3;col++) {
    const x=29+col*48,y=77+row*12;
    bevel(p,x,y,39,10,['#dce3db','#bfcac2','#8f9797','#646f75']);
    shadeTexture(p,x+3,y+2,31,5,index+col);
  }
}

function company(p, ticker) {
  const { rect, poly, shade, light } = p;
  const palettes={EVE:['#bcdba2','#6e9a72','#344f47','#202f35'],
    TTN:['#e1be8c','#9b7c59','#69554a','#37313a'], NUK:['#d4df87','#8d9e63','#465747','#343947'],
    BLK:['#c1afe2','#8377a7','#4d4e6d','#2b3148']};
  const colors=palettes[ticker];
  bevel(p,12,7,88,75,colors);
  shadeTexture(p,16,12,79,64,21);
  if (ticker==='EVE') {
    poly([[16,63],[32,52],[49,61],[65,51],[96,63],[96,72],[17,72]],'#394d46');
    for (const [x,y,scale] of [[43,27,1],[70,35,.72]]) {
      poly([[x-1,y],[x+2,y],[x+4,y+37*scale],[x-2,y+37*scale]],'#c3d1b0');
      poly([[x,y],[x-10*scale,y-12*scale],[x-8*scale,y-14*scale],[x+2,y-2]],'#dbdfbb');
      poly([[x,y],[x+17*scale,y-4*scale],[x+18*scale,y-1],[x+2,y+3]],'#dce2bf');
      poly([[x,y],[x-5*scale,y+17*scale],[x-8*scale,y+16*scale],[x-3,y+1]],'#afc9a6');
      rect(x-2,y-2,5,4,'#edf0c8');
    }
  } else if(ticker==='TTN') {
    poly([[23,29],[42,19],[86,19],[72,29],[72,59],[86,63],[70,72],[23,72],[39,61],[39,35]],'#4d4242');
    poly([[23,29],[42,19],[86,19],[72,29],[28,33]],'#d3ae7e');
    rect(42,30,21,31,'#806b58'); rect(43,32,3,28,'#e0c191');
    poly([[23,70],[39,59],[72,59],[86,64],[70,73],[24,74]],'#b29774');
    bolt(p,44,34); bolt(p,54,47); bolt(p,49,58);
  } else if(ticker==='NUK') {
    for (const x of [29,53]) {
      poly([[x,27],[x+16,27],[x+13,42],[x+19,64],[x-3,67],[x+2,44]],'#526256');
      poly([[x+1,28],[x+9,28],[x+7,43],[x+1,61],[x-2,62],[x+2,43]],'#b4bd8e');
      rect(x+1,25,15,3,'#d6d7a3');
    }
    light(76,46,28,'#c9e67b4f');
    ellipse(p,77,46,13,13,'#32483d'); ellipse(p,77,46,10,10,'#b8cc76');
    for (let i=0;i<3;i++) {
      const x=77+Math.round(Math.cos(i*2.094)*5), y=46+Math.round(Math.sin(i*2.094)*5);
      ellipse(p,x,y,3,3,'#4b654d');
    }
  } else {
    for(const [x,y,w,h] of [[33,39,18,28],[47,19,19,48],[64,31,15,37]]) {
      bevel(p,x,y,w,h,['#cbb7e6','#8780ad','#565675','#393c55']);
      for(let r=y+6;r<y+h-5;r+=5) rect(x+4,r,w-9,2,r%4 ? '#9c9cca':'#dcc1df');
    }
    poly([[23,60],[50,52],[68,58],[90,49],[90,52],[68,62],[51,56],[23,63]],'#d5b3dd');
    light(56,42,31,'#a789db46');
  }
  sign(p,37,66,38,ticker,colors[0],colors[2]);
}

function foil(p) {
  const { rect, poly, shade } = p;
  ellipse(p,55,78,36,5,'#1b16249f');
  poly([[24,9],[82,8],[91,18],[85,72],[79,79],[20,73],[17,16]],'#272336');
  poly([[23,12],[81,11],[87,19],[81,71],[77,76],[23,71],[20,17]],'#a29ab6');
  shade(26,17,53,53,'#524b72','#33334c');
  poly([[29,17],[57,16],[34,67],[25,70]],'#7b7394');
  poly([[56,17],[60,17],[35,69],[33,69]],'#e1c8d963');
  poly([[77,17],[80,18],[73,69],[65,70]],'#89799d');
  for(let x=23;x<81;x+=3) { rect(x,13,1,5,'#d2c0cf'); rect(x,71,1,3,'#c6b3cb'); }
  label(p,'SEALED',34,37,'#d5c4de');
  rect(34,48,38,1,'#b6a9c6');
  rect(38,51,28,1,'#b6a9c6');
}

function icon(ctx, p, name) {
  const palette = { 'buy-it':['#f3bd7a','#b47d46','#6d3e32','#3f2c32'],
    'side-hustle':['#c2dca1','#73996d','#3d664f','#333d40'],
    stocks:['#c3dcf0','#6c96bb','#3e6487','#303e59'] }[name];
  bevel(p,16,4,80,80,palette);
  shadeTexture(p,20,11,72,64,19,'#151b2332','#e5e1c02d');
  if (name==='buy-it') {
    ctx.save(); ctx.translate(22,10); ctx.scale(.61,.76); box(p); ctx.restore();
  } else if (name==='side-hustle') {
    ctx.save(); ctx.translate(22,19); ctx.scale(.62,.65); business(p,'restaurant'); ctx.restore();
    p.rect(32,76,42,1,'#b9d4a6');
  } else {
    glass(p,26,15,60,54,'#375b82');
    for(let y=23;y<66;y+=8) p.rect(30,y,52,1,'#6c9fbd73');
    for(let x=34;x<84;x+=8) p.rect(x,20,1,43,'#6c9fbd68');
    p.rect(30,61,49,2,'#a0bac7');
    p.rect(26,73,18,2,'#b8d3e0');
    p.rect(47,73,8,2,'#79adca');
    p.rect(65,73,15,2,'#698cae');
    p.rect(82,72,4,3,'#b6ecc9');
    p.poly([[31,57],[41,45],[47,49],[55,35],[63,39],[73,23],[79,25],[65,46],[56,42],[48,55],[42,51],[34,61]],'#a5eff0');
    p.rect(68,22,11,2,'#e1fbeb');
    p.rect(77,22,2,9,'#e1fbeb');
    for(const [x,y] of [[41,45],[55,35],[73,23]]) p.rect(x,y,3,3,'#e0fbec');
  }
  p.rect(21,7,68,1,palette[0]);
  p.rect(20,76,70,2,'#161b2599');
}

export function sprite(id) {
  if (cache.has(id)) return cache.get(id);
  const canvas = document.createElement('canvas');
  canvas.width=id.startsWith('ticket:') ? 192 : W;
  canvas.height=id.startsWith('ticket:') ? 116 : H;
  const ctx=canvas.getContext('2d');
  const p=painter(ctx);
  if (id.startsWith('app:')) icon(ctx,p,id.slice(4));
  else if (id.startsWith('business:')) business(p,id.slice(9));
  else if (id.startsWith('parcel:')) box(p,Number(id.slice(7)));
  else if (id.startsWith('ticket:')) ticket(p,ctx,Number(id.slice(7)));
  else if (id.startsWith('company:')) company(p,id.slice(8));
  else if (id==='foil') foil(p);
  else if (id==='packet') {
    p.poly([[13,68],[21,16],[81,8],[104,57],[97,75],[20,79]],'#46343b');
    p.poly([[15,70],[23,14],[82,8],[99,61],[95,73]],'#a18a70');
    p.poly([[17,67],[25,12],[80,7],[96,61]],'#dbc5a0');
    p.poly([[20,65],[28,15],[78,10],[91,58]],'#ebd4aa');
    p.poly([[80,7],[84,20],[75,16]],'#f5e2b8');
    p.rect(34,23,36,5,'#a65348');
    for(let i=0;i<8;i++) p.rect(31+(i%3)*2,33+i*3,45-i%4*7,1,'#806957');
    p.rect(20,69,74,1,'#e6c899');
    shadeTexture(p,25,28,50,28,91);
  } else component(p,id);
  cache.set(id,canvas);
  return canvas;
}

const imageURLs = new Map();

export function spriteImage(id, className = '') {
  const img = document.createElement('img');
  if (!imageURLs.has(id)) imageURLs.set(id, sprite(id).toDataURL());
  img.src=imageURLs.get(id);
  img.alt='';
  img.draggable=false;
  img.className=className;
  return img;
}
