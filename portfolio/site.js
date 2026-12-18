(function(){
"use strict";
// Liquid metal, rendered with a parametric surface, depth buffer and a studio reflection map.
// All geometry, light and motion are generated locally.
function glassScene(canvas) {
 const ctx=canvas.getContext('2d'), {PI,sin,cos,sqrt,min,max,abs,exp,floor}=Math,TAU=2*PI;
 const V=72,U=176,N=U*V;
 const points=new Float32Array(N*3),normals=new Float32Array(N*3);
 let width,height,buffer,pixels,depth,unit;
 const M=512,map=new Uint8ClampedArray(M*M*4);
 const gauss=(x,w)=>exp(-x*x/(w*w));
 // Equidistant mapping of the visible hemisphere keeps the edges smooth.
 for(let i=0;i<M;i++)for(let j=0;j<M;j++){
  const sx=(j-255.5)/255, sy=(i-255.5)/255,rr=sx*sx+sy*sy;
  const z=max(0,1-rr),k=sqrt(1+z),x=sx*k,y=sy*k;
  const u=2*x*z,v=2*y*z,w=2*z*z-1;
  const a=v+.26*u+.28*w-.11*u*u,b=.9*u-.47*v+.35*w;
  const q=.58*y+.66*x-.55*z;
  const violet=gauss(b-.47,.43)*(.44+.56*max(0,v))+.55*gauss(q-.42,.23);
  const blue=gauss(a+.26,.24)+gauss(a-.45,.18)*.8+gauss(b+.65,.2)*.69;
  const azure=gauss(a+.57,.29)*(.65-.33*u)+.57*gauss(b+.75,.19)+.52*gauss(q+.33,.13);
  const rim=gauss(z,.095),frost=gauss(a+.64,.11)*max(0,.57-.64*u);
  const white=gauss(a+.76,.046)*(.8-.15*u)+.55*gauss(a+.86,.025)+
   gauss(b-.81,.046)*max(0,.42+.56*v)+gauss(a-.49,.026)*max(0,.44+.49*u)+
   gauss(a-.4,.095)*gauss(b+.32,.45)+.87*gauss(q+.26,.025)*gauss(y-.33,.45)+
   1.2*gauss(w+.67,.09)*gauss(u+.13,.43)+gauss(w-.41,.07)*gauss(u+.65,.15)+
   .7*gauss(z-.08,.04);
  let offset=(i*M+j)*4;
  map[offset]=3+9*blue+103*violet+6*azure+71*frost+81*rim+240*white;
  map[offset+1]=7+34*blue+32*violet+94*azure+97*frost+128*rim+222*white;
  map[offset+2]=14+157*blue+173*violet+86*azure+55*frost+188*rim+188*white;
  map[offset+3]=255;
 }
 const texture=new Uint32Array(map.buffer);
 function resize(w){
  if(w===width)return;
  width=canvas.width=w;height=canvas.height=Math.round(w*.86);unit=width*.222;
  depth=new Float32Array(width*height);
  buffer=ctx.createImageData(width,height);pixels=new Uint32Array(buffer.data.buffer)
 }
 // Barycentric interpolation of surface normals in screen space
 function tri(A,B,C){
  const x=points[A],y=points[A+1],ax=points[B]-x,ay=points[B+1]-y,bx=points[C]-x,by=points[C+1]-y;
  const det=ax*by-bx*ay;
  if(det<=.001)return;
  const l=max(0,Math.ceil(x+min(0,ax,bx))),r=min(width-1,floor(x+max(0,ax,bx))),
    top=max(0,Math.ceil(y+min(0,ay,by))),bottom=min(height-1,floor(y+max(0,ay,by)));
  const dx=by/det,dy=-bx/det,ex=-ay/det,ey=ax/det;
  const z=points[A+2],za=points[B+2]-z,zb=points[C+2]-z;
  const p=normals[A],s=normals[A+1],p1=normals[B]-p,p2=normals[C]-p,s1=normals[B+1]-s,s2=normals[C+1]-s;
  for(let iy=top;iy<=bottom;iy++){
   let f=(l-x)*dx+(iy-y)*dy,g=(l-x)*ex+(iy-y)*ey,o=iy*width+l;
   for(let ix=l;ix<=r;ix++,f+=dx,g+=ex,o++){
    if(f<-.00001||g<-.00001||f+g>1.00001)continue;
    const d=z+f*za+g*zb;
    if(d<=depth[o])continue;
    depth[o]=d;
    pixels[o]=texture[(((s+f*s1+g*s2)|0)<<9)+((p+f*p1+g*p2)|0)];
   }
  }
 }
 function draw(t,mx=0,my=0,pulse=0,hitX=0,hitY=0,age=0,bloom=0,coil=0){
  depth.fill(-100000);pixels.fill(0);
  const rx=.60+.22*sin(t*.53)+.31*my,rz=-.57+.27*sin(t*.51)+.21*mx+.08*pulse,ry=-.25+.24*cos(t*.55)+.34*mx;
  const ca=cos(rx),sa=sin(rx),cb=cos(ry),sb=sin(ry),cc=cos(rz),sc=sin(rz);
  for(let i=0;i<U;i++){
   const u=TAU*i/U,cu=cos(u),su=sin(u);
   const base=1-bloom-coil;
   const radius=base*(1+.106*sin(3*u-t*.62)+.06*sin(2*u+.75*t))+bloom*(1.04+.31*cos(5*u+t*.69))+coil*.5;
   const middle=base*(.52*sin(2*u+.28*t+.1)+.08*cos(3*u-.63*t))+bloom*.17*sin(5*u+.69*t)+coil*.52*sin(3*u);
   const angle=1*u+.46*t+.56*sin(2*u+.39*t),cv=cos(angle),sv=sin(angle);
   const size=base*(.544+.099*cos(3*u-.46*t+.24)+.054*sin(5*u+.46*t))+bloom*(.35+.077*cos(5*u+.69*t))+coil*.32+.027*pulse*sin(4*u-6*age);
   for(let j=0;j<V;j++){
    const v=j*TAU/V;
    const swell=size*(1+.062*sin(3*v+2*u-t*.49)+.028*sin(5*v+4*u+t*.71));
    const h=cos(v)*swell*1.14,k=sin(v)*swell*.73;
    const side=h*cv-k*sv;

    const x=cu*radius+coil*.99*cos(2*u)+side*((1-coil)*cu+coil*cos(2*u)),
          y=su*(radius-coil)+coil*.99*sin(2*u)+side*((1-coil)*su+coil*sin(2*u)),
          z=middle+h*sv+k*cv;
    const a=ca*y-sa*z,b=sa*y+ca*z,q=x*cb+sb*b;
    let X=q*cc-a*sc,Y=q*sc+a*cc,Z=-sb*x+cb*b;
    if(pulse>0){
     const d=sqrt((X-hitX)**2+(Y-hitY)**2);
     Z+=pulse*.13*sin(9*d-10*age)*exp(-1.6*(d-age*1.62)**2);
    }
    const w=(i*V+j)*3;
    points[w]=width*.5+unit*(X+.087*mx);
    points[w+1]=height*.5+unit*(Y+.093*sin(t*.91)+.053*my);
    points[w+2]=unit*Z
   }
  }
  // Ease back very slightly as a tall fold nears the edge.
  let span=0;
  for(let a=1;a<N*3;a+=3)span=max(span,abs(points[a]-height*.5));
  const padding=max(0,2*span/height-.86);
  const fit=1/(1+3.4*padding*padding);
  if(fit<1)for(let a=0;a<N*3;a+=3){
   points[a]=width*.5+(points[a]-width*.5)*fit;
   points[a+1]=height*.5+(points[a+1]-height*.5)*fit;
   points[a+2]*=fit;
  }
  for(let i=0;i<N;i++){
   const a=i*3,b=((i+V)%N)*3,d=((i+N-V)%N)*3,
    p=i%V===0?a+V*3-3:a-3,q=i%V===V-1?a-V*3+3:a+3;
   const x=points[b]-points[d],y=points[b+1]-points[d+1],z=points[b+2]-points[d+2],
    X=points[q]-points[p],Y=points[q+1]-points[p+1],Z=points[q+2]-points[p+2];
   const nx=y*Z-z*Y,ny=z*X-x*Z,nz=x*Y-y*X;
   const len=sqrt(nx*nx+ny*ny+nz*nz)+1e-12;
   const f=254/sqrt(len*(len+abs(nz)));
   normals[a]=256+nx*f;normals[a+1]=256+ny*f
  }
  for(let i=0;i<N;i++){
   const a=i*3,b=((i+V)%N)*3,k=i%V===V-1?3-V*3:3;
   tri(a,b,b+k);tri(a,b+k,a+k)
  }
  function drop(x,y,r,phase){
   const spin=.87*t+phase;
   const pop=pulse*.12*cos(phase+age*6);
   const px=width*.5+unit*(x+.087*cos(spin)+mx*.108+pop);
   const py=height*.5+unit*(y+.149*sin(spin)+my*.125-pop);
   const R=unit*r*(1+.125*sin(spin*1.32)+pulse*.24);
   for(let row=max(0,Math.ceil(py-R));row<=min(height-1,py+R);row++){
    for(let col=max(0,Math.ceil(px-R));col<=min(width-1,px+R);col++){
     const a=(col-px)/R,b=(row-py)/R;let d=a*a+b*b;if(d>1)continue;
     let k=255/sqrt(1+sqrt(1-d));
     pixels[row*width+col]=texture[((256+a*k)|0)+512*((256+b*k)|0)]
    }
   }
  }
  drop(-1.52,-.99,.152,1.3);drop(-1.16,-1.27,.062,.8);
  drop(1.62,.91,.19,-.3);drop(1.82,.49,.054,2);
  drop(1.51,-1.16,.089,4);drop(-1.58,1.1,.083,.5);drop(-1.35,1.21,.031,1.3);
  ctx.putImageData(buffer,0,0)
 }
 return {draw,resize}
}


// Fine strands of refracted light. Their paths respond to scroll and pointer movement.
function artboard(canvas,paint){
 const ctx=canvas.getContext('2d');
 let w=0,h=0;
 return {
  resize(width,height,scale){
   w=width;h=height;
   canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
   if(w&&h)ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  },
  draw(time,mx=0,my=0,progress=0){
   if(!w||!h)return;
   ctx.clearRect(0,0,w,h);ctx.save();paint(ctx,w,h,time,mx,my,progress);ctx.restore()
  }
 }
}
function flare(c,x,y,size,rgb,strength=1){
 const a=c.globalAlpha;
 c.globalAlpha*=strength;
 const glow=c.createRadialGradient(x,y,0,x,y,size);
 glow.addColorStop(0,'rgba('+rgb+',.84)');glow.addColorStop(.17,'rgba('+rgb+',.35)');glow.addColorStop(1,'rgba('+rgb+',0)');
 c.fillStyle=glow;c.fillRect(x-size,y-size,size*2,size*2);c.globalAlpha=a
}
function current(c,w,h,t,mx,my,progress,footer=false){
 const {sin,cos,PI,abs,min,max}=Math;
 const mobile=w<=730,offset=footer?-.05:mobile?.26:0;
 const seed=n=>{const s=sin(n*257.39+352)*4275;return s-Math.floor(s)};
 const mood=c.createLinearGradient(0,0,w,0);
 mood.addColorStop(0,'#8673ff');mood.addColorStop(.3,'#568bff');mood.addColorStop(.49,'#69dcff');mood.addColorStop(.75,'#7074ff');mood.addColorStop(1,'#bb79ff');
 const drift=t*.81;
 const p=progress*.055;
 const amp=mobile?.64:1;
 function path(u){
  const a=.048*sin(drift+u*.77);
  const b=.06*cos(t*.67-u*2.6);
  if(footer)return [.68+u*.34+a,.27+u*.5+b+.11*my,.69+u*.22-a,.84+u*.1+b,1.03-u*.18+a,1.06-u*.24+b,.59+u*.44+a];
  return [
   .82+.16*u+a-p,
   .97+.29*u+b-.05*my,
   1.08-.20*u+a,
   .80+.073*u+b*.68+.04*my+offset*.51+p,
   .54+.39*u+a+offset*1.4+my*.056,
   .62+.16*u-b+offset+mx*.042,
   .21+.42*u+a*1.38+my*.072+offset*1.52
  ]
 }
 function curve(d){
  c.beginPath();c.moveTo(-2,h*d[0]);
  c.bezierCurveTo(.21*w,h*d[1],.39*w,h*d[2],.574*w,h*d[3]);
  c.bezierCurveTo(.79*w,h*d[4],.87*w,h*d[5],w+2,h*d[6])
 }
 c.globalCompositeOperation='lighter';
 c.strokeStyle=mood;
 // Sparse broad light and the fine strands tracing its surface.
 for(const [u,size,alpha] of [[.29,48,.012],[.18,24,.018],[.13,9,.026]]){
  curve(path(u));c.globalAlpha=alpha;c.lineWidth=size*amp;c.stroke()
 }
 const count=mobile?26:43;
 for(let i=0;i<count;i++){
  const u=i/(count-1);
  const ripple=.5+.5*cos(10*u-1.1*t);
  c.globalAlpha=(.043+.11*((1-u)**4)+.045*ripple)*(footer?.82:1);
  c.lineWidth=.75+.37*ripple;curve(path(u));c.stroke()
 }
 // Moving beads on the curves.
 const bez=(t,a,b,c,d)=>a*((1-t)**3)+b*3*t*((1-t)**2)+c*3*t*t*(1-t)+d*t*t*t;
 for(let i=0;i<21;i++){
  const u=seed(80+i),v=(seed(i+50)+t*(.046+.036*seed(i+1)))%1;
  const f=v<.5?v*2:v*2-1,j=v<.5?0:3,d=path(u);
  const x=w*(j===0?bez(f,0,.21,.39,.574):bez(f,.574,.79,.87,1)),y=h*bez(f,...d.slice(j,j+4));
  const strength=sin(PI*v)*(.52+.28*sin(1.4*t+i*3));
  c.globalAlpha=strength;
  if(i%3===0)flare(c,x,y,12,'111,185,255');
  c.fillStyle='#b9eaff';c.beginPath();c.arc(x,y,.74+.65*seed(i),0,PI*2);c.fill()
 }
 for(let i=0;i<(footer?36:114);i++){
  const layer=seed(i+20);
  const x=((seed(i+5)*w+8*layer*sin(.98*t+i)+mx*layer*14+w)%w);
  const y=(seed(318+i)*h-h*progress*.05*layer+my*layer*15-t*layer*3.7%h+2*h)%h;
  if(!footer&&(mobile?y<.57*h:x<.47*w&&y<.84*h))continue;
  c.globalAlpha=(.13+.41*(.5+.5*cos(t*1.9+i)))*(footer?.53:1);
  if(i%14===0)flare(c,x,y,6,'137,196,255');
  c.fillStyle=i%2?'#93a7ff':'#a4dbff';c.beginPath();c.arc(x,y,.35+layer*.93,0,PI*2);c.fill()
 }
}
// A stack of thin, light-catching pages. Every leaf pivots about the binding.
function pages(c,w,h,t,mx,my){
 const {sin,cos,PI,min,pow}=Math;
 const unit=min(w/292,h/172);
 c.translate(w*.47+mx*4,h*.52+4*sin(.99*t)+my*5);c.scale(unit,unit);
 c.globalCompositeOperation='lighter';
 flare(c,0,9,105,'50,83,225',.19);
 const edge=c.createLinearGradient(-105,0,105,0);
 edge.addColorStop(0,'#a285ff');edge.addColorStop(.49,'#5384ff');edge.addColorStop(1,'#6de7ff');
 c.strokeStyle=edge;c.lineCap='round';c.lineJoin='round';
 // Project the spine and the curved outer edge in oblique perspective.
 const tilt=.18*mx+.13*sin(t*.62);
 function leaf(theta,bend,y,alpha,cover){
  const sn=sin(theta),cs=cos(theta);
  function pt(s,f){
   const x=s*99*cs;
   const z=99*s*sn+(sin(PI*s)*bend);
   const v=2*f-1;
   return [x+25*v+z*tilt,y-z*.81+v*20+11*s*s+x*tilt*.16]
  }
  c.beginPath();c.moveTo(...pt(0,0));
  for(let i=1;i<=18;i++)c.lineTo(...pt(i/18,0));
  for(let i=18;i>=0;i--)c.lineTo(...pt(i/18,1));
  c.closePath();
  c.globalAlpha=alpha*(cover?.13:.055);c.fillStyle=edge;c.fill();
  c.globalAlpha=alpha;c.lineWidth=cover?1.4:.93;c.stroke()
 }
 for(let side of [0,1]){
  leaf(PI*side,8,38,.81,true);
  for(let i=0;i<7;i++){
   const a=.02+i*.031+.022*sin(.83*t+i*.49);
   leaf(side?PI-a:a,10+i*1.9,34-i*1.74,.27+i*.046,false);
  }
 }
 for(let i=0;i<4;i++){
  const r=(i*.25+t*.119)%1;
  const a=.22+(PI-.44)*r;
  leaf(a,14*cos(r*PI),23,.88*pow(sin(r*PI),.72),true)
 }
 for(let i=0;i<16;i++){
  const f=(i*.618+t*.13)%1,x=83*sin(37*i)+7*sin(i+t),y=19-f*101;
  c.globalAlpha=sin(PI*f)*.74;flare(c,x,y,i%3?2.5:5,'115,199,255')
 }
}


// A flexible ribbon of lights. Fibers run along the length of the strip,
// with a pair of pulse crests continuously traveling around the loop.
function createSkillArt(canvas) {
  const ctx = canvas.getContext('2d');
  const { sin, cos, PI } = Math;
  const lines = 18, steps = 112;
  const bins = Array.from({length: 8}, () => new Float32Array(lines * steps * 2));
  const count = new Uint16Array(bins.length);
  let grad, halo;
  function resize(width, height, dpr = 1) {
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const scale = Math.min(canvas.width / 335, canvas.height / 238);
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    grad = ctx.createLinearGradient(-100, -50, 90, 40);
    grad.addColorStop(0, '#70f6ff');
    grad.addColorStop(.47, '#638aff');
    grad.addColorStop(1, '#d08bff');
    halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, '#edfaff');
    halo.addColorStop(.08, '#9befffbb');
    halo.addColorStop(.32, '#43afff4a');
    halo.addColorStop(1, '#3055ff00');
  }
  function glow(x, y, radius, opacity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius, radius);
    ctx.globalAlpha = opacity;
    ctx.fillStyle = halo;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  function draw(t, mx = 0, my = 0) {
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.rotate(-.24 + .09 * sin(.4*t) + .06 * my);
    ctx.translate(mx * 4, my * 3);
    ctx.fillStyle = ctx.strokeStyle = grad;
    ctx.lineWidth = .55;
    count.fill(0);
    const phase = .38 * sin(.26*t) + .12 * mx;
    const lift = 7 + 8 * sin(.42*t) + 7 * my;
    for (let i = 0; i < lines; i++) {
      const v = i / (lines - 1) * 2 - 1;
      const edge = i === 0 || i === lines - 1;
      ctx.beginPath();
      for (let j = 0; j < steps; j++) {
        const u = PI * 2 * j / steps + .18 * t;
        const x = (106 + 22*v*cos(2*u + .58*t))*cos(u) + 7*sin(u + .22*t) + 7*v;
        const y = 49*sin(2*u + v*.54 + phase) + lift*sin(u) + 14*v*cos(u + .65*t) + 7*sin(u + t*.63);
        const z = .5 + .5 * sin(u + v*.3 + .32*t);
        if (j % 2 === 0) ctx.lineTo(x, y);
        const pulse = (.5 + .5 * cos(2*u + .6*v - t*1.4)) ** 9;
        const k = Math.floor(z * 4 + pulse * 3.99);
        bins[k][count[k]++] = x;
        bins[k][count[k]++] = y;
        if ((edge || i === 9) && (j + i*2) % 28 === 0) glow(x, y, 7 + pulse*7, .38 + pulse*.56);
        if (i === 9 && j % 14 === 0) glow(x, y, 37, .10 + pulse*.04);
      }
      ctx.closePath();
      ctx.globalAlpha = edge ? .46 : .20;
      ctx.stroke();
    }
    // Batch similarly lit points to avoid a separate draw call for every speck.
    for (let k = 0; k < bins.length; k++) {
      const size = .94 + k * .18, p = bins[k];
      ctx.globalAlpha = .37 + .089 * k;
      ctx.beginPath();
      for (let j = 0; j < count[k]; j += 2) ctx.rect(p[j] - size*.5, p[j+1] - size*.5, size, size);
      ctx.fill();
    }
    ctx.restore();
  }
  return {resize, draw};
}


// One scheduler for the visible illustrations and a single motion preference.
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const root=document.documentElement,nav=$('#nav'),menu=$('.menu'),glider=$('#glider');
const header=$('header'),progress=$('.reading'),links=all('nav a'),sections=links.map(a=>$(a.hash));
const hero=$('#overview'),liquid=$('#liquid'),motion=$('#motion'),toggle=$('#expand'),jobs=all('.jobs details');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const {min,max,sin,cos,PI,exp,abs}=Math;
const clamp=(v,low=0,high=1)=>max(low,min(v,high));
const ease='cubic-bezier(.18,.83,.22,1)';
const storedKey='aarush-portfolio.motion';
function getPause(){
 try{return reduce.matches||localStorage.getItem(storedKey)==='paused'}catch{return reduce.matches}
}
let paused=getPause(),pageProgress=0,scrollPhase=0,scrollTarget=0,scrollQueued=false;
const transitions=new Map(),effects=new Set();
function play(el,frames,duration=550,delay=0,easing=ease){
 if(paused||!el.animate)return null;
 const a=el.animate(frames,{duration,delay,easing,fill:'backwards'});
 effects.add(a);
 a.onfinish=a.oncancel=()=>effects.delete(a);
 return a
}
function enter(el,delay=0,y=22,duration=770){
 play(el,[{opacity:.1,translate:'0 '+y+'px'},{opacity:1,translate:'0 0'}],duration,delay)
}
function initEntrance(){
 if(paused)return;
 const items=all('.brand,nav a,.tools').filter(el=>el.closest('header'));
 items.forEach((el,i)=>enter(el,i*42,-10,540));
 if(hero.getBoundingClientRect().bottom<90)return;
 enter($('.loc'),0,-8);
 all('h1 span').forEach((el,i)=>play(el,[
  {opacity:.12,transform:'translateY(.30em) rotate(2deg) scale(.94)',filter:'blur(5px)'},
  {opacity:1,transform:'translateY(0) rotate(0) scale(1)',filter:'blur(0)'}
 ],850,65+i*92));
 enter($('.role'),145,17);enter($('.bio'),196,17);
 all('.actions .btn').forEach((el,i)=>enter(el,260+i*75,20));
 play(liquid,[{scale:.80,rotate:'-13deg',opacity:.35},{scale:1,rotate:'0deg',opacity:1}],1100)
}
// Anchor navigation stays native. The glider follows the active section.
function showMenu(open,keyboard=false){
 nav.classList.toggle('show',open);
 menu.setAttribute('aria-expanded',String(open));
 if(open&&keyboard)links[0].focus();
 if(open)links.forEach((el,i)=>enter(el,40*i,-6,300))
}
menu.addEventListener('click',e=>showMenu(!nav.classList.contains('show'),!e.detail));
document.addEventListener('click',e=>{if(!menu.contains(e.target)&&nav.classList.contains('show'))showMenu(false)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&nav.classList.contains('show')){showMenu(false);menu.focus()}
});
document.addEventListener('focusin',e=>{
 if(nav.classList.contains('show')&&!nav.contains(e.target)&&!menu.contains(e.target))showMenu(false)
});
function highlight(el=nav.querySelector('[aria-current]')||links[0]){
 if(!nav.clientWidth)return;
 glider.style.transform='translateX('+el.offsetLeft+'px)';
 glider.style.width=el.offsetWidth+'px'
}
links.forEach(link=>{

 link.onfocus=()=>highlight(link);
 link.onblur=()=>highlight()
});

function indicate(){
 scrollQueued=false;
 const menuHeight=header.offsetHeight;
 const pos=window.scrollY,span=Math.max(1,root.scrollHeight-innerHeight);
 pageProgress=clamp(pos/span);
 scrollTarget=clamp(pos/max(1,hero.offsetHeight));
 const cutoff=max(menuHeight+26,Math.min(230,innerHeight*.30));
 let i=0;
 sections.forEach((section,j)=>{if(section.getBoundingClientRect().top<=cutoff)i=j});
 if(pos>=span-2)i=links.length-1;
 if(pos>65)header.classList.add('scrolled');
 else if(pos<15)header.classList.remove('scrolled');
 progress.style.transform='scaleX('+pageProgress+')';
 if(!links[i].hasAttribute('aria-current')){
  links.forEach((link,j)=>{if(i===j)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
  highlight(links[i])
 }
}
function requestIndicator(){if(!scrollQueued){scrollQueued=true;requestAnimationFrame(indicate)}}
window.addEventListener('scroll',requestIndicator,{passive:true});
window.addEventListener('resize',()=>{if(innerWidth>850)showMenu(false);requestIndicator();highlight()});
document.fonts.ready.then(()=>{highlight();requestIndicator()});
new ResizeObserver(requestIndicator).observe(document.body);
indicate();highlight();

// Only animate disclosures whose end state changed. Resizing or pausing always
// settles to the requested end state without losing any text.
const goal=el=>transitions.get(el)?.open??el.open;
function updateToggle(){toggle.textContent=jobs.every(goal)?'Collapse all':'Expand all'}
function finishJob(job){
 const record=transitions.get(job);
 if(!record)return;
 transitions.delete(job);record.anim.cancel();
 job.style.overflow='';job.classList.remove('animating');job.open=record.open;
 updateToggle();requestIndicator()
}
function reveal(job,open){
 if(open===goal(job))return;
 const start=job.getBoundingClientRect().height;
 finishJob(job);job.open=open;
 const end=job.getBoundingClientRect().height;
 if(paused||start===end||!job.animate){updateToggle();requestIndicator();return}
 job.open=true;
 // Keep the timeline and icon outside the clipping region.
 const list=job.querySelector('ul');
 const listHeight=list.getBoundingClientRect().height;
 const minHeight=job.getBoundingClientRect().height-listHeight;
 const duration=clamp(260+Math.abs(start-end)*.43,295,470);
 const pad=getComputedStyle(list).paddingBottom;
 const anim=list.animate([{height:Math.max(0,start-minHeight)+'px',opacity:open?.25:1,paddingBottom:open?'0px':pad},{height:(open?listHeight:0)+'px',opacity:open?1:0,paddingBottom:open?pad:'0px'}],{duration,easing:ease});
 job.classList.add('animating');transitions.set(job,{anim,open});
 anim.onfinish=()=>{if(transitions.get(job)?.anim===anim)finishJob(job)};
 if(open)Array.from(list.children).forEach((el,i)=>enter(el,24+i*43,7,340));
 updateToggle()
}
jobs.forEach(job=>{
 const summary=job.querySelector('summary');
 summary.onclick=e=>{e.preventDefault();reveal(job,!goal(job))};
 job.addEventListener('toggle',updateToggle);

});
toggle.hidden=false;
toggle.onclick=()=>{const open=!jobs.every(goal);jobs.forEach(job=>reveal(job,open))};
let printState=[];
window.addEventListener('beforeprint',()=>{
 jobs.forEach(finishJob);printState=jobs.map(job=>job.open);jobs.forEach(job=>job.open=true)
});
window.addEventListener('afterprint',()=>{jobs.forEach((job,i)=>{if(i<printState.length)job.open=printState[i]});printState=[];updateToggle()});
const copy=$('#copyEmail'),message=$('#feedback'),email=$('#email');
let feedbackId;
copy.hidden=false;
copy.onclick=async()=>{
 let ok=false;
 try{await navigator.clipboard.writeText(email.textContent);ok=true}
 catch{
  const r=document.createRange();r.selectNodeContents(email);
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(r)
 }
 copy.classList.toggle('copied',ok);message.textContent=ok?'Copied!':'Email selected';
 enter(message,0,-3,260);
 clearTimeout(feedbackId);feedbackId=setTimeout(()=>{message.textContent='';copy.classList.remove('copied')},2400)
};

// Visible scenes share a clock. Each canvas has its own
// pixel budget, clocks and visibility flag.
let frame=0,last=0,quality=1.55,avg=0,hitX=0,hitY=0,age=9;

const mesh=glassScene(liquid);
const shapes=['Liquid ring','Star bloom','Trefoil knot'];
let selected=0,bloom=0,coil=0;
function settleShape(){bloom=Number(selected===1);coil=Number(selected===2)}
function morphShape(){
 selected=(selected+1)%shapes.length;
 $('#shape-name').textContent=shapes[selected];
 $('#art').title=shapes[selected]+' · Change shape';
 hitX=hitY=0;age=0;
 if(paused){settleShape();age=10;paint(surfaces[0])}
 else play($('#morph svg'),[{transform:'rotate(0)'},{transform:'rotate(180deg)'}],660);
}
$('#art').onclick=$('#morph').onclick=morphShape;
all('.tone').forEach(btn=>btn.onclick=()=>{
 all('.tone').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 hero.style.setProperty('--hue',btn.dataset.hue+'deg');
 if(!paused)play(liquid,[{scale:1},{scale:1.045},{scale:1}],480)
});
const surfaces=[
 {el:liquid,art:mesh,fps:60,phase:7.98},
 {el:$('#tide'),art:artboard($('#tide'),current),fps:32,phase:5},
 {el:$('#skill-art'),art:createSkillArt($('#skill-art')),fps:32,phase:2.5},
 {el:$('#pages'),art:artboard($('#pages'),pages),fps:32,phase:2},
 {el:$('#sea'),art:artboard($('#sea'),(c,w,h,t,x,y,p)=>current(c,w,h,t,x,y,p,true)),fps:32,phase:6}
];
function paint(s){
 const t=s.phase;
 if(s.el===liquid){
  const pulse=age<3?min(1,age*10)*exp(-age*1.31):0;
  mesh.draw(t+scrollPhase*.86,0,-scrollPhase*.31,pulse,hitX,hitY,age,bloom,coil)
 }else s.art.draw(t,0,0,scrollPhase)
}
function sizeSurface(s){
 const w=s.el.clientWidth,h=s.el.clientHeight;
 if(!w||!h)return;
 if(s.el===liquid)mesh.resize(max(340,min(1080,Math.round(w*quality))));
 else {
  const scale=s.el===surfaces[1].el||s.el===surfaces[4].el?min(1.5,2240/w):2;
  s.art.resize(w,h,min(max(devicePixelRatio,1),scale))
 }
 paint(s)
}
function startLoop(){
 if(!frame&&!paused&&!document.hidden&&(surfaces.some(s=>s.visible)))frame=requestAnimationFrame(loop)
}
function loop(now){
 frame=0;
 if(paused||document.hidden)return;
 const dt=last?clamp((now-last)/1000,0,.065):.016;
 last=now;

 scrollPhase+=(scrollTarget-scrollPhase)*(1-exp(-dt*5.5));

 for(const s of surfaces){
  if(!s.visible)continue;
  s.phase+=dt*(s.el===liquid?.72:1);
  if(s.el===liquid){
   age+=dt;
   const f=1-exp(-dt*5.6);
   bloom+=(Number(selected===1)-bloom)*f;
   coil+=(Number(selected===2)-coil)*f;
  }
  if(now-s.last<1000/s.fps-1.6)continue;
  s.last=now;
  const start=performance.now();paint(s);
  if(s.el===liquid){
   avg=avg*.95+(performance.now()-start)*.05;
   if(avg>15&&quality>1.03){
    quality=max(1,quality-.23);avg=0;sizeSurface(s)
   }else if(avg>16)s.fps=32
  }
 }
 startLoop()
}
const visible=new IntersectionObserver(entries=>{
 for(const entry of entries){
  const s=surfaces.find(s=>s.el===entry.target);
  s.visible=entry.isIntersecting;
  if(s.visible)s.last=-100;
 }
 startLoop()
});
const resizer=new ResizeObserver(entries=>{
 for(const e of entries)sizeSurface(surfaces.find(s=>s.el===e.target))
});
surfaces.forEach(s=>{
 s.visible=false;s.last=-100;
 sizeSurface(s);resizer.observe(s.el);visible.observe(s.el)
});
document.addEventListener('visibilitychange',()=>{last=0;startLoop()});


document.addEventListener('pointerdown',e=>{
 if(paused||e.button!==0||e.target.closest('#motion')||!document.body.animate)return;
 if(!e.target.closest('a,button,summary,canvas,.section-title,article,dl'))return;
 const big=e.target===liquid;
 for(let i=0;i<=(big?9:4);i++){
  const node=document.createElement('i');
  node.setAttribute('aria-hidden','true');node.className='splash'+(i?' dot':'');
  const d=i?2:12.5;
  node.style.left=(e.clientX-d)+'px';node.style.top=(e.clientY-d)+'px';
  document.body.append(node);
  const angle=i*2.4,rad=(big?67:23)*(1+.42*cos(i*4));
  const anim=play(node,[{opacity:.82,transform:'scale(.7)'},{opacity:0,transform:i?'translate('+rad*cos(angle)+'px,'+rad*sin(angle)+'px) scale(.25)':'scale('+(big?6.5:3)+')'}],big?840:630);
  anim.finished.then(()=>node.remove(),()=>node.remove())
 }
},{passive:true});
function setPause(next){
 paused=next;
 root.classList.toggle('still',paused);root.classList.toggle('allow-motion',!paused);
 motion.title=paused?'Play animation':'Pause animation';motion.setAttribute('aria-label',motion.title);
 if(paused){
  cancelAnimationFrame(frame);frame=0;
  for(const anim of effects)anim.cancel();
  effects.clear();jobs.forEach(finishJob);
  age=10;settleShape();paint(surfaces[0]);
 }else{last=0;startLoop()}
}
motion.hidden=false;
motion.onclick=()=>{
 setPause(!paused);
 try{localStorage.setItem(storedKey,paused?'paused':'playing')}catch{}
};
reduce.addEventListener('change',()=>setPause(getPause()));
setPause(paused);
initEntrance();
const entries=new IntersectionObserver(list=>{
 let order=0;
 for(const entry of list){
  const target=entry.target;
  if(entry.isIntersecting){
   if(target.dataset.seen==='1')continue;
   target.dataset.seen='1';
   if(paused||entry.boundingClientRect.top<60)continue;
   const delay=min(165,order*55);
   if(target.matches('details,dl div,article')){
    play(target,[{opacity:.18,translate:'0 19px'},{opacity:1,translate:'0 0'}],660,delay);
    const graphic=target.querySelector('svg');
    if(graphic)play(graphic,[{scale:.45,rotate:'-29deg'},{scale:1.09,rotate:'5deg'},{scale:1,rotate:'0deg'}],770,delay)
   }else enter(target,delay);
   order++
  }else if(entry.boundingClientRect.top>=innerHeight-20)target.dataset.seen='0'
 }
},{threshold:0});
all('.sectionhead,.jobs details,.section-title,h2:not(.section-title h2,.sectionhead h2),dl div,article,#contact p,#contact .reach,#contact .social,footer .brand,footer .loc').forEach(el=>entries.observe(el));


})();