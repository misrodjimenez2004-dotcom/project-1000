import { painter } from './art.js';

const WIDTH = 640;
const HEIGHT = 480;

function hash(x, y) {
  return ((Math.imul(x + 127, 1957367) ^ Math.imul(y + 9, 1597334677)) >>> 0) % 1009;
}

export function drawTitle(canvas) {
  const ctx = canvas.getContext('2d');
  const { rect, poly, shade, light } = painter(ctx);
  const vx = 320, horizon = 280;
  shade(0,0,WIDTH,HEIGHT,'#090a0f','#1b1921');
  shade(174,122,292,159,'#242530','#403c44');
  poly([[0,0],[174,122],[174,280],[0,410]],'#1b1b25');
  poly([[640,0],[466,122],[466,280],[640,410]],'#191a24');
  poly([[0,0],[640,0],[466,122],[174,122]],'#11121b');
  poly([[0,410],[174,280],[466,280],[640,410],[640,480],[0,480]],'#26262d');
  ctx.save();
  ctx.beginPath();
  [[0,410],[174,280],[466,280],[640,410],[640,480],[0,480]].forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
  ctx.clip();
  shade(0,280,640,200,'#3b383e','#171722');
  for (let i=1;i<=12;i++) {
    const y = horizon + i*i*1.65;
    rect(0,y|0,640,i>8?2:1,'#0e1019ad');
    rect(0,(y|0)+2,640,1,'#96847f38');
  }
  for (let x=-480;x<=1120;x+=105) {
    const start= vx + (x-vx)*.12;
    poly([[start,279],[start+1,279],[x+4,480],[x,480]],'#171722');
    poly([[start+1,279],[start+2,279],[x+6,480],[x+4,480]],'#83747734');
  }
  for (let i=0;i<15000;i++) {
    const x=hash(i,1)%640, y=280+hash(i,2)%200;
    rect(x,y,1+i%5,1,i%3?'#c1afa016':'#0c0a1370');
  }
  ctx.restore();

  // A pair of ribbed side galleries vanishes toward the service wall.
  for (let row=0;row<2;row++) {
    ctx.save();
    if (row) { ctx.translate(WIDTH,0); ctx.scale(-1,1); }
    for (let i=0;i<6;i++) {
      const x=8+i*30, y=12+i*19, end=407-i*23, w=18-i*2;
      poly([[x-w,y-14],[x+w,y+14],[x+w,end-5],[x-w,end+13]],'#0c0e16');
      poly([[x,y],[x+w,y+14],[x+w,end-5],[x,end]],'#30303a');
      poly([[x,y],[x+3,y+3],[x+3,end],[x,end]],'#81707443');
      poly([[x+4,158+i*7],[x+w,160+i*7],[x+w,223],[x+4,222]],'#23252e');
      for (let q=0;q<14;q++) rect(x+4,164+i*7+q*3,Math.max(0,w-6),1,'#4d4c543c');
    }
    poly([[0,305],[43,304],[174,263],[175,268],[40,318],[0,322]],'#12141d');
    poly([[0,304],[43,303],[174,261],[175,263],[43,306],[0,308]],'#6d676957');
    poly([[0,338],[62,328],[174,275],[173,280],[62,338],[0,349]],'#13141b');
    ctx.restore();
  }

  // Segmented service panels, ceiling ribs and hanging spotlight.
  rect(175,124,290,3,'#60565a');
  for (let x=178;x<463;x+=48) {
    rect(x,131,2,144,'#191a23');
    rect(x+2,133,1,139,'#9d83764a');
    rect(x+6,148,35,2,'#2d2b35');
    for (let i=0;i<4;i++) rect(x+8+i*8,151,4,1,'#60585b');
    rect(x+6,260,36,2,'#252631');
  }
  for (const y of [20,38,57,80,105]) {
    const left = y * 1.44, right=WIDTH-left;
    poly([[left,y],[right,y],[right-8,y+6],[left+8,y+6]],'#24252e');
    poly([[left+8,y+6],[right-8,y+6],[right-10,y+8],[left+10,y+8]],'#0b0c14');
  }
  const beam=ctx.createLinearGradient(0,104,0,362);
  beam.addColorStop(0,'#d8c1a153');
  beam.addColorStop(.62,'#f1c99522');
  beam.addColorStop(1,'#efcba91b');
  poly([[304,111],[336,111],[407,352],[368,373],[270,373],[232,352]],beam);
  light(320,313,138,'#d9b79336');
  rect(314,57,12,41,'#171922');
  rect(316,66,2,25,'#5f5757');
  poly([[297,104],[308,94],[331,94],[343,104],[342,110],[297,110]],'#302b33');
  rect(298,108,43,5,'#897569');
  rect(306,109,27,2,'#e9c38d');
  light(320,111,39,'#ffdba649');

  // Distant pedestal and the only saturated color in the chamber.
  poly([[287,344],[350,344],[391,362],[358,370],[287,360],[270,352]],'#14131bc5');
  poly([[300,271],[340,271],[353,281],[347,344],[292,344],[286,282]],'#151720');
  poly([[299,282],[339,282],[340,339],[299,339]],'#555159');
  poly([[339,282],[352,280],[347,341],[340,339]],'#33333e');
  poly([[287,281],[301,271],[340,271],[353,281],[338,291],[300,291]],'#8a766b');
  rect(301,293,3,44,'#8d7c75');
  for (const y of [302,306,310,314,318,322]) rect(309,y,20,2,'#353642');
  rect(296,339,48,4,'#82756e');
  rect(302,277,36,4,'#3f3035');
  poly([[305,276],[308,268],[314,265],[327,265],[332,269],[335,276],[329,281],[311,281]],'#7e282b');
  poly([[305,275],[309,268],[315,266],[326,266],[332,269],[335,274],[330,277],[312,278]],'#d8493d');
  rect(313,267,13,2,'#ffac80');
  rect(315,279,12,1,'#f6624d');
  light(320,274,23,'#d439352e');
  for(let i=0;i<9600;i++) {
    const x=hash(i,7)%640,y=hash(i,73)%480;
    rect(x,y,1,1,i%2?'#d8c9b719':'#0708104a');
  }
  const vignette=ctx.createRadialGradient(320,258,121,320,258,393);
  vignette.addColorStop(0,'#06061000');
  vignette.addColorStop(1,'#05060ce8');
  rect(0,0,WIDTH,HEIGHT,vignette);
}
