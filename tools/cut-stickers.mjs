// Cuts the tooth-mascot sticker sheet (docs/mascot/sticker-sheet.webp, 5×4 grid, transparent background)
// into one PNG per sticker. Each sticker's pieces (hearts, "?", sparkles) are kept with the nearest tooth.
// Usage:
//   magick docs/mascot/sticker-sheet.webp -depth 8 rgba:/tmp/sheet.rgba
//   node tools/cut-stickers.mjs /tmp/sheet.rgba <outdir> [bodyOnly]   # writes <outdir>/NN-name.rgba
//   for f in <outdir>/*.rgba; do magick -size WxH -depth 8 rgba:$f ${f%.rgba}.png; done   # sizes are printed
// bodyOnly keeps just the tooth (used for the favicon). Then make docs/mascot/embed/*.webp and run tools/embed-mascot.mjs.
import fs from 'fs';
const [,, rawPath, outDir, bodyOnly] = process.argv;
const W=1536,H=1024, buf=fs.readFileSync(rawPath);
const names=['proud','cheer','confused','shy','amazed','sleep','loveeyes','angry','puzzled','dizzy','peekwall','idea','content','cool','laptop','party','hug','peekedge','resting','wink'];
const ink=p=>buf[p*4+3]>8;
const lab=new Int32Array(W*H).fill(-1); const comps=[];
for(let p=0;p<W*H;p++){ if(!ink(p)||lab[p]>=0) continue;
  const id=comps.length, c={x0:1e9,y0:1e9,x1:-1,y1:-1,n:0,sx:0,sy:0}; comps.push(c);
  const st=[p]; lab[p]=id;
  while(st.length){const q=st.pop(),x=q%W,y=(q/W)|0; c.n++;c.sx+=x;c.sy+=y; if(x<c.x0)c.x0=x;if(x>c.x1)c.x1=x;if(y<c.y0)c.y0=y;if(y>c.y1)c.y1=y;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=W||ny>=H)continue;const r=ny*W+nx;if(lab[r]<0&&ink(r)){lab[r]=id;st.push(r);}}}
}
const grid=c=>{const cx=c.sx/c.n,cy=c.sy/c.n; return Math.min(3,Math.floor(cy/256))*5+Math.min(4,Math.floor(cx/307));};
const body=new Array(20).fill(-1); comps.forEach((c,i)=>{const g=grid(c); if(body[g]<0||comps[body[g]].n<c.n) body[g]=i;});
const dist=(c,b)=>{const cx=c.sx/c.n,cy=c.sy/c.n; const dx=Math.max(b.x0-cx,0,cx-b.x1), dy=Math.max(b.y0-cy,0,cy-b.y1); return Math.hypot(dx,dy);};
const owner=comps.map((c,i)=>{ if(c.n<20) return -1; let best=-1,bd=1e9; body.forEach((bi,g)=>{const d=dist(c,comps[bi]); if(d<bd){bd=d;best=g;}}); return best; });
for(let cell=0;cell<20;cell++){
  let x0=1e9,y0=1e9,x1=-1,y1=-1;
  comps.forEach((c,i)=>{if(owner[i]!==cell)return; x0=Math.min(x0,c.x0);y0=Math.min(y0,c.y0);x1=Math.max(x1,c.x1);y1=Math.max(y1,c.y1);});
  if(bodyOnly){const b=comps[body[cell]]; comps.forEach((c,i)=>{if(owner[i]!==cell||i===body[cell])return; const cx=c.sx/c.n,cy=c.sy/c.n; owner[i]=-2;}); x0=b.x0;y0=b.y0;x1=b.x1;y1=b.y1;}
  const w=x1-x0+1,h=y1-y0+1, out=Buffer.alloc(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x,p=(y0+y)*W+x0+x; buf.copy(out,k*4,p*4,p*4+4); const l=lab[p]; if(l>=0&&owner[l]!==cell) out[k*4+3]=0;}
  const base=`${outDir}/${String(cell+1).padStart(2,'0')}-${names[cell]}`;
  fs.writeFileSync(base+'.rgba',out); console.log(base, w+'x'+h);
}
