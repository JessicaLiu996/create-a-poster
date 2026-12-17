#!/usr/bin/env node
'use strict';
// Local layout for approved copy and already selected, prepared photos.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname,'..');
const runtime = path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
function dependency(name) {
  try { return require(name); } catch {
    try { return require(path.join(runtime,name)); }
    catch { throw Error('Missing dependency '+name+'. Install the dependencies in the skill directory.'); }
  }
}
function check(ok,msg) { if(!ok) throw Error(msg); }
const [planFile,outFile]=process.argv.slice(2);
if (!planFile || !outFile || !/\.png$/i.test(outFile)) {
  console.error('node poster.cjs <layout.json> <new-output.png>'); process.exit(2);
}
const sharp=dependency('sharp');
const {createCanvas,loadImage,GlobalFonts}=dependency('@napi-rs/canvas');
const W=1080,H=1440,S=2, sheet=createCanvas(W*S,H*S), ctx=sheet.getContext('2d');
ctx.scale(S,S);ctx.imageSmoothingQuality='high';
const finite=Number.isFinite;
const radians=a=>(a??0)*Math.PI/180;
function file(name){
  check(typeof name==='string' && name.length && !/^[a-z]+:\/\//i.test(name),'Expected a local image path');
  return name.startsWith('@/') ? path.resolve(root,'assets',name.slice(2)) :
    path.resolve(path.dirname(path.resolve(planFile)),name);
}
async function readPhoto(name){
  const src=file(name);
  check(fs.statSync(src).isFile(),'Missing file '+name);
  try {
    return await sharp(src).rotate().toColourspace('srgb').png().toBuffer();
  } catch(e) {
    if (!/\.hei[cf]$/i.test(src)) throw e;
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),'poster-photo-'));
    const png=path.join(dir,'converted.png');
    try {
      try {
        execFileSync('magick',[src+'[0]','-auto-orient','-colorspace','sRGB','-strip',png],{stdio:'pipe'});
      } catch (magickError) {
        if(process.platform!=='darwin')throw magickError;
        execFileSync('/usr/bin/sips',['-s','format','png',src,'--out',png],{stdio:'pipe'});
      }
      return await sharp(png).rotate().toColourspace('srgb').png().toBuffer();
    } finally {fs.rmSync(dir,{recursive:true,force:true});}
  }
}
function pose(layer,w,h){
  const {x,y,angle=0}=layer;
  check([x,y,angle,w,h].every(finite) && w>0 && h>0,'Invalid position, angle, or dimensions');
  const a=radians(angle),c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
  const dx=(w*c+h*s)/2,dy=(w*s+h*c)/2;
  const outside=x-dx<-.01 || y-dy<-.01 || x+dx>W+.01 || y+dy>H+.01;
  check(!outside || (layer.bleed===true && ['image','sticker'].includes(layer.kind)),
    'Layer outside the canvas. Move it or reduce its size to keep the full image.');
  ctx.translate(x,y);ctx.rotate(a);
}
function shadow(c){
  c.shadowColor='rgba(43,27,12,0.22)';c.shadowBlur=7*S;c.shadowOffsetX=2*S;c.shadowOffsetY=5*S;
}
async function picture(l){
  const {w,h,kind}=l;
  check([w,h].every(v=>finite(v)&&v>0),'Specify positive width and height limits');
  const png=await readPhoto(l.src), meta=await sharp(png).metadata();
  let pad=kind==='frame'?(l.edge??12):kind==='sticker'?(l.edge??9):0;
  const bottom=kind==='frame'?pad*1.65:pad;
  check(finite(pad) && pad>=0 && w>2*pad && h>pad+bottom,'Invalid border or insufficient space for it');
  const scale=Math.min((w-2*pad)/meta.width,(h-pad-bottom)/meta.height);
  const dw=meta.width*scale,dh=meta.height*scale,bw=dw+pad*2,bh=dh+pad+bottom;
  const print=await loadImage(await sharp(png).resize({width:Math.max(1,Math.round(dw*S)),withoutEnlargement:true}).png().toBuffer());
  pose(l,bw,bh);
  const paper=l.paper??'#fffaf1';
  const x=-dw/2,y=-bh/2+pad;
  if(kind==='frame'){
    ctx.save();shadow(ctx);ctx.fillStyle=paper;ctx.fillRect(-bw/2,-bh/2,bw,bh);ctx.restore();
  }
  if(kind==='sticker'){
    check(meta.hasAlpha && (await sharp(png).stats()).channels[3]?.min<64,
      'Sticker requires a transparent cutout. Use frame for an opaque photo.');
    const ink=createCanvas(Math.ceil(bw*S)+4,Math.ceil(bh*S)+4),g=ink.getContext('2d');
    const n=Math.max(32,Math.ceil(2*Math.PI*pad*S/2));
    g.drawImage(print,pad*S+2,pad*S+2,dw*S,dh*S);
    for(let j=0;j<n;j++){
      const a=j*2*Math.PI/n;
      g.drawImage(print,2+pad*S*(1+Math.cos(a)),2+pad*S*(1+Math.sin(a)),dw*S,dh*S);
    }
    g.globalCompositeOperation='source-in';g.fillStyle=paper;g.fillRect(0,0,ink.width,ink.height);
    ctx.save();shadow(ctx);ctx.drawImage(ink,-bw/2-2/S,-bh/2-2/S,ink.width/S,ink.height/S);ctx.restore();
  }
  ctx.drawImage(print,x,y,dw,dh);
  if(kind==='frame' && l.tape){
    check(pad>=6,'Tape requires an edge of at least 6 units');
    ctx.fillStyle=l.tape;ctx.fillRect(-bw*.16,-bh/2,bw*.32,pad*.81);
  }
  return {kind,source:[meta.width,meta.height],placed:[dw,dh],sourceFraction:1};
}
function words(l){
  const {text,size,w,leading=size*1.38,align='left',color='#142d44'}=l;
  check(typeof text==='string' && text.trim() && [size,w,leading].every(v=>finite(v)&&v>0)
    && ['left','center','right'].includes(align),'Check text, font size, width, leading, and alignment');
  const lines=text.split(/\r?\n/), wave=l.wave===true;
  const h=size*1.2+(lines.length-1)*leading;
  pose(l,w+4,h+(wave?size*.49:0));
  ctx.font=size+'px "PosterInk", "Apple Color Emoji", "PingFang SC", sans-serif';
  ctx.fillStyle=color;ctx.textBaseline='middle';ctx.textAlign=align;
  const anchor=align==='left'?-w/2:align==='right'?w/2:0;
  let last=0;
  for(const [i,line] of lines.entries()){
    last=ctx.measureText(line).width;
    check(last<=w+.05,'Adjust the line break or layout. Text exceeds its width on line '+(i+1));
    ctx.fillText(line,anchor,(i-(lines.length-1)/2)*leading-(wave?size*.1:0));
  }
  if(wave && last){
    const start=anchor-(align==='left'?0:align==='center'?last/2:last);
    ctx.beginPath();ctx.strokeStyle=l.accent||color;ctx.lineWidth=size*.059;
    for(let i=0;i<=144;i++)ctx.lineTo(start+last*i/144,h/2+Math.sin(i*Math.PI/12)*size*.04);
    ctx.stroke();
  }
  return {kind:l.kind,lines:lines.length};
}
// Solve the inverse perspective projection at each destination pixel.
function solve(rows){
  for(let i=0;i<8;i++){
    let p=i;
    for(let j=i+1;j<8;j++)if(Math.abs(rows[j][i])>Math.abs(rows[p][i]))p=j;
    [rows[i],rows[p]]=[rows[p],rows[i]];
    const v=rows[i][i];check(Math.abs(v)>1e-10,'Degenerate screen projection');
    rows[i]=rows[i].map(k=>k/v);
    for(let j=0;j<8;j++)if(j!==i){
      const f=rows[j][i];rows[j]=rows[j].map((k,q)=>k-f*rows[i][q]);
    }
  }
  return rows.map(r=>r[8]);
}
async function screen(l){
  const q=l.corners;
  check(Array.isArray(q)&&q.length===4&&q.every(p=>Array.isArray(p)&&p.length===2&&p.every(finite)&&
    p[0]>=0&&p[1]>=0&&p[0]<=W&&p[1]<=H),'Use four on-canvas corners ordered clockwise from top left');
  const rows=[];
  for(let i=0;i<4;i++){
    const [x,y]=q[i],[X,Y]=q[(i+1)%4],[A,B]=q[(i+2)%4];
    check((X-x)*(B-y)-(Y-y)*(A-x)>0,'Screen corners must form a convex clockwise quadrilateral');
    const u=(i===1||i===2)?1:0,v=i>1?1:0;
    rows.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);
  }
  const [a,b,c,d,e,f,g,h]=solve(rows);
  const xs=q.map(p=>p[0]*S),ys=q.map(p=>p[1]*S);
  const L=Math.floor(Math.min(...xs)),T=Math.floor(Math.min(...ys)),
        w=Math.ceil(Math.max(...xs))-L,k=Math.ceil(Math.max(...ys))-T;
  const ratio=l.screenRatio;
  check(finite(ratio)&&ratio>.15&&ratio<8,'Specify a valid screenRatio for the physical display');
  const png=await readPhoto(l.src);
  const {data,info}=await sharp(png).resize({width:Math.min(4500,Math.max(w,Math.ceil(k*ratio))),
    height:Math.min(4500,Math.max(k,Math.ceil(w/ratio))),fit:'inside',withoutEnlargement:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const r=info.width/info.height,fitW=Math.min(1,r/ratio),fitH=Math.min(1,ratio/r);
  const canvas=createCanvas(w,k),p=canvas.getContext('2d'),im=p.createImageData(w,k);
  for(let j=0;j<k;j++)for(let i=0;i<w;i++){
    const x=(L+i+.5)/S,y=(T+j+.5)/S,z=g*x+h*y+1;
    let u=(a*x+b*y+c)/z,v=(d*x+e*y+f)/z;
    if(u<0||u>1||v<0||v>1)continue;
    u=(u-.5)/fitW+.5;v=(v-.5)/fitH+.5;
    const to=4*(j*w+i);
    if(u<0||u>1||v<0||v>1){im.data[to+3]=255;continue;}
    const dx=Math.min(info.width-1,u*info.width),dy=Math.min(info.height-1,v*info.height);
    const src=4*(Math.floor(dy)*info.width+Math.floor(dx));
    for(let m=0;m<4;m++)im.data[to+m]=data[src+m];
  }
  p.putImageData(im,0,0);ctx.drawImage(canvas,L/S,T/S,w/S,k/S);
  return {kind:'screen',sourceFraction:1};
}
async function main(){
  const plan=JSON.parse(fs.readFileSync(planFile,'utf8'));
  check(plan.confirmed===true,'Layout and copy need approval before rendering');
  check(!fs.existsSync(outFile),'Output already exists. Choose a new file name.');
  check(Array.isArray(plan.layers)&&plan.layers.length,'Provide at least one layer');
  check(GlobalFonts.registerFromPath(path.join(root,'assets/fonts/MaShanZheng-Regular.ttf'),'PosterInk'),'Cannot load the Ma Shan Zheng font');
  ctx.fillStyle=plan.paper||'#fbf1de';ctx.fillRect(0,0,W,H);
  const results=[];
  for(const [i,l] of plan.layers.entries()){
    ctx.save();try{
      check(l && typeof l==='object','Invalid layer');
      if(['frame','image','sticker'].includes(l.kind))results.push(await picture(l));
      else if(l.kind==='text')results.push(words(l));
      else if(l.kind==='screen')results.push(await screen(l));
      else throw Error('Unsupported layer type '+l.kind);
    }catch(e){throw Error('Layer '+(i+1)+' · '+e.message);}
    finally{ctx.restore();}
  }
  const bytes=await sharp(sheet.toBuffer('image/png')).toColourspace('srgb').png().toBuffer();
  fs.writeFileSync(outFile,bytes,{flag:'wx'});
  console.log(JSON.stringify({size:[W*S,H*S],layers:results},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
