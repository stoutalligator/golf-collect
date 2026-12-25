/**
 * The Signage Series lettering: an alphabet of our own after US highway signs, drawn as pen strokes so a long name can
 * be set narrower without its stems thinning. Pure path data on the sign's 1755 × 896 grid: no font file, no React.
 */

/** Stroke width, at a cap height of 100, for a glyph's `s` path. */
export const SIGN_STROKE = 15.5;

/** One letter placed: `s` is stroked, `f` is filled, both under `transform`. */
export interface Ink { transform: string; s: string; f: string }

type Pt = number[];
type Side = 's' | 'o' | 'd' | 't';
/** Width, the shape of its two sides, its drawing at a width, and whether the width is fixed. */
type Glyph = [number, string, (w: number) => string[], number?];

const S=15.5,H=S/2,r1=(n: number)=>Math.round(n*10)/10;
const poly=(...p: Pt[])=>'M'+(p.reduce((n,q,i)=>{const o=p[(i+1)%p.length];return n+q[0]*o[1]-o[0]*q[1]},0)<0?p.reverse():p).map(q=>r1(q[0])+' '+r1(q[1])).join('L')+'Z',box=(x: number,y: number,w: number,h: number)=>poly([x,y],[x+w,y],[x+w,y+h],[x,y+h]);
const dia=(xa: number,ya: number,xb: number,yb: number,w: number)=>poly([xa,ya],[xa+w,ya],[xb+w,yb],[xb,yb]);
const ell=(cx: number,cy: number,rx: number,ry: number,a: number): Pt=>[cx+rx*Math.cos(a*Math.PI/180),cy+ry*Math.sin(a*Math.PI/180)];
const P=(t: string,...v: number[])=>{let i=0;return t.replace(/#/g,()=>String(r1(v[i++])))};
const ring=(a: number,b: number,t: number,u: number)=>{const x=(b-a)/2,y=Math.min(x*1.22,(u-t)/2);return P('M# #A# # 0 0 1 # #V#A# # 0 0 1 # #Z',a,t+y,x,y,b,t+y,u-y,x,y,a,u-y)};
/* an open round: C, c, G, e */
const open=(a: number,b: number,t: number,u: number,d1: number,d2: number)=>{const x=(b-a)/2,y=Math.min(x*1.22,(u-t)/2),c=a+x,p=ell(c,t+y,x,y,d1),q=ell(c,u-y,x,y,d2);return P('M# #A# # 0 0 0 # #V#A# # 0 0 0 # #',p[0],p[1],x,y,a,t+y,u-y,x,y,q[0],q[1])};
const arch=(a: number,b: number,t: number,u: number)=>{const x=(b-a)/2,y=x*1.18;return P('M# #A# # 0 0 1 # #V#',a,t+y,x,y,b,t+y,u)};
const ess=(w: number,t: number,u: number)=>{const a=H,b=w-H,x=(b-a)/2,c=w/2,h=u-t,y=h*.243,z=h*.257,p=ell(c,t+y,x-.4,y,-30),q=ell(c,u-z,x,z,148),k=h*.27;
 return P('M# #A# # 0 0 0 # #C# # # # # #A# # 0 0 1 # #',p[0],p[1],x-.4,y,a+.8,t+y,a+.8,t+y+k,b,u-z-k,b,u-z,x,z,q[0],q[1])};
const X=25,T=H-.8,B=100-H+.8,XT=X+H-.8,slant=(x: number,y=0)=>poly([x,y+4.5],[x+S,y],[x+S,100],[x,100]);
const bowl=(xr: number,t: number,u: number,rx: number)=>P('M# #H#A# # 0 0 1 # #H#',H,t,xr-rx,rx,(u-t)/2,xr-rx,u,H);
/* width, side classes (s straight, o round, d diagonal, t open), draw(w) => [strokes, fills] */
/** A ring too small to draw as a stroke: outer circle, with the hole wound the other way. */
const dot=(x: number,y: number)=>`M${x-19} ${y}a19 22 0 1 0 38 0a19 22 0 1 0 -38 0ZM${x-7} ${y}a7 9 0 1 1 14 0a7 9 0 1 1 -14 0Z`;
const G: Record<string, Glyph>={
A:[66,'dd',(w: number)=>['',dia(0,100,w/2-9,0,17)+dia(w-17,100,w/2-8,0,17)+box(w*.2,62,w*.6,14)]],
B:[58,'so',(w: number)=>[bowl(w-H-3.5,H,47.5,18)+bowl(w-H,47.5,100-H,20),box(0,0,S,100)]],
C:[57,'ot',(w: number)=>[open(H,w-H,T,B,-24,24),'']],
D:[59,'so',(w: number)=>[P('M# #H#A# # 0 0 1 # #V#A# # 0 0 1 # #H#',H,H,w*.44,w*.56-H,w*.56,w-H,H+w*.56,100-H-w*.56,w*.56-H,w*.56,w*.44,100-H,H),box(0,0,S,100)]],
E:[49,'st',(w: number)=>['',box(0,0,S,100)+box(0,0,w,14.8)+box(0,41.5,w*.88,14)+box(0,85.2,w,14.8)]],
F:[47,'st',(w: number)=>['',box(0,0,S,100)+box(0,0,w,14.8)+box(0,42.5,w*.86,14)]],
G:[59,'os',(w: number)=>{const a=H,b=w-H,x=(b-a)/2,y=x*1.22,p=ell(a+x,T+y,x,y,-14);return[P('M# #A# # 0 0 0 # #V#A# # 0 0 0 # #V#H#',p[0],p[1],x,y,a,T+y,B-y,x,y,b,B-y,57.5,w*.52),'']}],
H:[59,'ss',(w: number)=>['',box(0,0,S,100)+box(w-S,0,S,100)+box(0,41.5,w,14.5)]],
I:[S,'ss',()=>['',box(0,0,S,100)],1],
J:[48,'os',(w: number)=>{const x=(w-S)/2,y=x*1.22,q=ell(w/2,B-y,x,y,170);return[P('M# 0V#A# # 0 0 1 # #',w-H,B-y,x,y,q[0],q[1]),'']}],
K:[61,'sd',(w: number)=>{const e=(w-1-S)/73,at=(y: number)=>w-1-y*e;return['',box(0,0,S,100)+poly([S-1,53],[w-20,0],[w-1,0],[S-1,73])+poly([at(60)-2,57],[at(38),36],[w,100],[w-18.8,100])]}],
L:[47,'st',(w: number)=>['',box(0,0,S,100)+box(0,85.2,w,14.8)]],
M:[73,'ss',(w: number)=>['',box(0,0,S,100)+box(w-S,0,S,100)+dia(0,0,w/2-7.5,80,15.8)+dia(w-15.8,0,w/2-8.3,80,15.8)]],
N:[61,'ss',(w: number)=>['',box(0,0,S,100)+box(w-S,0,S,100)+dia(0,0,w-17,100,17)]],
O:[61,'oo',(w: number)=>[ring(H,w-H,T,B),'']],
P:[57,'so',(w: number)=>[bowl(w-H,H,55,20),box(0,0,S,100)]],
Q:[61,'oo',(w: number)=>[ring(H,w-H,T,B),poly([w*.5,72],[w*.5+16,66],[w+1,98],[w-11,106])]],
R:[59,'sd',(w: number)=>[bowl(w-H-1,H,51.5,20),box(0,0,S,100)+dia(w*.4,51,w-17.2,100,17.2)]],
S:[57,'oo',(w: number)=>[ess(w,T,B),'']],
T:[52,'tt',(w: number)=>['',box(0,0,w,14.8)+box(w/2-H,0,S,100)]],
U:[59,'ss',(w: number)=>{const x=w/2-H,y=x*1.22;return[P('M# 0V#A# # 0 0 0 # #V0',H,B-y,x,y,w-H,B-y),'']}],
V:[63,'dd',(w: number)=>['',dia(0,0,w/2-8.6,100,17)+dia(w-17,0,w/2-8.4,100,17)]],
W:[88,'dd',(w: number)=>['',dia(0,0,w*.27-8,100,16.4)+dia(w/2-8.2,0,w*.27-8.2,100,16.4)+dia(w/2-8.2,0,w*.73-8.2,100,16.4)+dia(w-16.4,0,w*.73-8.4,100,16.4)]],
X:[61,'dd',(w: number)=>['',dia(1,0,w-18,100,18)+dia(w-19,0,0,100,18)]],
Y:[61,'dd',(w: number)=>['',box(w/2-H,55,S,45)+dia(0,0,w/2-H,62,17)+dia(w-17,0,w/2-9.2,62,17)]],
Z:[53,'tt',(w: number)=>['',box(0,0,w,14.8)+box(0,85.2,w,14.8)+dia(w-18.5,12,0,88,18.5)]],
a:[48,'os',(w: number)=>{const a=H,b=w-H,x=(b-a)/2,y=x*1.15,p=ell(a+x,XT+y,x-.5,y,193);return[P('M# #A# # 0 0 1 # #V100M# 62H#A# # 0 0 0 # #C# # # # # #',p[0],p[1],x-.5,y,b,XT+y,b,a+15,15,(B-62)/2,a+15,B,b-9,B,b,B-6,b,B-15),'']}],
b:[48,'so',(w: number)=>[ring(H,w-H,XT,B),slant(0)]],
c:[45,'ot',(w: number)=>[open(H,w-H,XT,B,-20,20),'']],
d:[48,'os',(w: number)=>[ring(H,w-H,XT,B),slant(w-S)]],
e:[48,'oo',(w: number)=>{const a=H,b=w-H,x=(b-a)/2,y=x*1.22,q=ell(a+x,B-y,x,y,24);return[P('M# 62H#V#A# # 0 0 0 # #V#A# # 0 0 0 # #',a,b,XT+y,x,y,a,XT+y,B-y,x,y,q[0],q[1]),'']}],
f:[34,'tt',(w: number)=>[P('M# #H#A13 14 0 0 0 # #V100',w,H,8+H+13,8+H,H+14),box(0,X,w-1,13.6)]],
g:[48,'os',(w: number)=>[ring(H,w-H,XT,B)+P('M# #V#C# # # # # #',w-H,X,97,w-H,111,w-15,118.5,w*.4,121),'']],
h:[46,'ss',(w: number)=>[arch(H,w-H,XT,100),slant(0)]],
i:[S,'ss',()=>['',box(0,X,S,75)+'M-1.3 7.5a9.05 9.05 0 1 0 18.1 0a9.05 9.05 0 1 0 -18.1 0Z'],1],
j:[S+7,'ts',(w: number)=>[P('M# 25V106Q# 120 0 120',w-H,w-H),P('M# 7.5a9.05 9.05 0 1 0 18.1 0a9.05 9.05 0 1 0 -18.1 0Z',w-H-9.05)],1],
k:[48,'sd',(w: number)=>{const e=(w-1-S)/55;const at=(y: number)=>w-1-(y-X)*e;return['',slant(0)+poly([S-1,62],[w-19.5,X],[w-1,X],[S-1,81])+poly([at(72)-1,68],[at(54),52],[w,100],[w-18.5,100])]}],
l:[S,'ss',()=>['',slant(0)],1],
m:[75,'ss',(w: number)=>[arch(H,w/2,XT,100)+arch(w/2,w-H,XT,100),box(0,X,S,75)]],
n:[46,'ss',(w: number)=>[arch(H,w-H,XT,100),box(0,X,S,75)]],
o:[49,'oo',(w: number)=>[ring(H,w-H,XT,B),'']],
p:[48,'so',(w: number)=>[ring(H,w-H,XT,B),box(0,X,S,102)]],
q:[48,'os',(w: number)=>[ring(H,w-H,XT,B),box(w-S,X,S,102)]],
r:[33,'st',(w: number)=>[P('M# 52C# 38 # # # #',H,H,w*.52,XT+.6,w,XT+.6),box(0,X,S,75)]],
s:[45.5,'oo',(w: number)=>[ess(w,XT,B),'']],
t:[35,'tt',(w: number)=>[P('M# 14V#A12 13 0 0 0 # #H#',8+H,B-13,8+H+12,B,w),box(0,X,w,13.6)+poly([8,9.5],[8+S,5],[8+S,30],[8,30])]],
u:[46,'ss',(w: number)=>{const x=w/2-H,y=x*1.18;return[P('M# 25V#A# # 0 0 0 # #',H,B-y,x,y,w-H,B-y),box(w-S,X,S,75)]}],
v:[50,'dd',(w: number)=>['',dia(0,X,w/2-8.4,100,16.6)+dia(w-16.6,X,w/2-8.2,100,16.6)]],
w:[72,'dd',(w: number)=>['',dia(0,X,w*.27-7.8,100,15.8)+dia(w/2-7.9,X,w*.27-7.9,100,15.8)+dia(w/2-7.9,X,w*.73-7.9,100,15.8)+dia(w-15.8,X,w*.73-8,100,15.8)]],
x:[50,'dd',(w: number)=>['',dia(1,X,w-18,100,17.5)+dia(w-18.5,X,0,100,17.5)]],
y:[50,'dd',(w: number)=>['',dia(0,X,w/2-8.4,100,16.6)+dia(w-16.6,X,w*.13,127,16.6)]],
z:[43,'tt',(w: number)=>['',box(0,X,w,13.8)+box(0,86.2,w,13.8)+dia(w-18,37,0,88,18)]],
0:[58,'oo',(w: number)=>[ring(H,w-H,T,B),'']],
1:[27,'ts',(w: number)=>['',box(w-S,0,S,100)+poly([0,18],[w-S+1,0],[w-S+1,17],[0,31])],1],
2:[55,'tt',(w: number)=>[P('M# 32A# 24 0 0 1 # 32C# 52 # 66 # 92',H,w/2-H,w-H,w-H,H+3,H+2),box(0,85.2,w,14.8)]],
3:[55,'to',(w: number)=>[P('M# 28A# 20 0 1 1 # 47.5H#H#A# 22 0 1 1 # 72',H+1,w/2-H-1,w/2,w*.36,w/2,w/2-H,H),'']],
4:[60,'dt',(w: number)=>['',box(w-26,0,S,100)+box(0,63,w,14)+dia(w-26,0,0,66,16.5)]],
5:[56,'to',(w: number)=>[P('M# #H#V48C# 38 # 38 # 38A# 27 0 1 1 # 78',w-3,H,H+2,H+6,w*.4,w/2,w/2-H,H),'']],
6:[57,'oo',(w: number)=>[ring(H,w-H,40,B)+P('M# 66C# 36 # 18 # 4',H,H,w*.36,w*.66),'']],
7:[53,'tt',(w: number)=>['',box(0,0,w,14.8)+dia(w-17,10,w*.2,100,17)]],
8:[57,'oo',(w: number)=>[ring(H+2.5,w-H-2.5,T,47)+ring(H,w-H,47,B),'']],
9:[57,'oo',(w: number)=>[ring(H,w-H,T,60)+P('M# 34C# 64 # 82 # 96',w-H,w-H,w*.64,w*.34),'']],
'&':[64,'od',(w: number)=>[P('M# 98L# 36C# 14 # 8 # 8C# 8 # 14 # 26C# 46 # 48 # 72C# 86 # 93 # 93C# 93 # 78 # 54',w-6,17,12,17,29,41,43,43,43,H,H,H,15,27,40,w-14,w-8),'']],
'.':[17,'ss',()=>['',box(0,83,17,17)],1],',':[17,'ss',()=>['',poly([1,83],[17,83],[17,101],[8,116],[0,116],[4,100],[1,100])],1],
"'":[15,'ss',()=>['',poly([0,0],[15,0],[12,32],[3,32])],1],'-':[34,'ss',(w: number)=>['',box(0,50,w,14.5)]],'/':[42,'dd',(w: number)=>['',dia(w-15,-4,0,104,15)]],
'%':[78,'od',()=>['',dot(19,22)+dot(59,78)+dia(52,0,12,100,14)]],
' ':[29,'dd',()=>['','']]};
const BEAR={s:8.9,o:3.6,d:.8,t:2.4},TIGHT=/T[aceorsuy]|[VWY][aeo]|P[a.,]|L[TVY]|r[acdegoq]|[ry][.,]|f[aeo]|kc?e/;
/* One line: total width and each letter's place, in units of a 100 cap height. */
function set(text: string,m=1,track=0){const out: { x: number; s: string; f: string }[]=[];let x=0,prev='';
 for(let ch of text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\u2018\u2019]/g,"'")){const g: Glyph | undefined=G[ch];if(!g)continue;const w=g[3]?g[0]:g[0]*m,l=g[1][0] as Side,r=g[1][1] as Side;
  if(prev)x+=BEAR[l]*Math.sqrt(m)+track-(TIGHT.test(prev+ch)?6:0);const[s,f]=g[2](w);out.push({x,s,f});x+=w+BEAR[r]*Math.sqrt(m);prev=ch}
 const last=G[prev];return{w:last?x-BEAR[last[1][1] as Side]*Math.sqrt(m):0,out}}

/* A street name: the direction in front and the kind of street behind are set small, centred on the capitals. */
const KIND=/^(rd|st|ave?|ln|dr|blvd|hwy|tpke|pike|pkwy|ct|cir|pl|ter|way|trl|rte|ext|sq|xing|loop)\.?$/i,DIR=/^(n|s|e|w|ne|nw|se|sw)$/i,SMALL=.61,GAP=37;
function parts(name: string){const w=name.trim().split(/\s+/);let a=0,b=w.length;if(w.length>2&&DIR.test(w[0]))a=1;while(b>a+1&&(DIR.test(w[b-1])||KIND.test(w[b-1])))b--;
 return{pre:w.slice(0,a).join(' '),main:w.slice(a,b),post:w.slice(b).join(' ')}}
/* lay one row: returns width at cap 100 and a painter */
function row(pre: string,main: string,post: string,m: number){const seg=([[pre,1],[main,0],[post,1]] as [string,number][]).filter(s=>s[0]).map(([t,sm])=>{const l=set(t,sm?Math.min(1,m*1.04):m);return{l,sm,w:l.w*(sm?SMALL:1)}});
 const w=seg.reduce((n,s)=>n+s.w,0)+GAP*(.4+.6*m)*(seg.length-1);
 return{w,draw(x: number,y: number,cap: number): Ink[]{const s: Ink[]=[];for(const g of seg){const c=g.sm?cap*SMALL:cap;s.push(...ink(g.l,x,y+(cap-c)/2,c));x+=(g.w+GAP*(.4+.6*m))*cap/100}return s}}}
/* The street name on the 1755 x 896 card. Full size; then the narrower alphabet; then a little smaller; then two rows. */
export function signName(name: string,cx=877,cy=440): { rows: 1 | 2; ink: Ink[] }{const p=parts(name),main=p.main.join(' '),max=1392;
 for(let m=1.06;m>=.795;m-=.02){const r=row(p.pre,main,p.post,m);if(r.w*2.96<=max)return{rows:1,ink:r.draw(cx-r.w*1.48,cy-148,296)}}
 const r=row(p.pre,main,p.post,.8),cap=max/r.w*100;
 if(cap>=236||p.main.length<2)return{rows:1,ink:r.draw(cx-max/2,cy-cap/2,cap)};
 let best={w:Infinity,i:1};for(let i=1;i<p.main.length;i++){const a=row(p.pre,p.main.slice(0,i).join(' '),'',1),b=row('',p.main.slice(i).join(' '),p.post,1),w=Math.max(a.w,b.w);if(w<best.w)best={w,i}}
 for(let m=1.06;;m-=.02){const a=row(p.pre,p.main.slice(0,best.i).join(' '),'',m),b=row('',p.main.slice(best.i).join(' '),p.post,m),w=Math.max(a.w,b.w),c=Math.min(172,1240/w*100);
  if(c>=172||m<=.8){const g=c*.33;return{rows:2,ink:[...a.draw(cx-a.w*c/200,cy-c-g/2,c),...b.draw(cx-b.w*c/200,cy+g/2,c)]}}}}

const ink=(line: ReturnType<typeof set>,x: number,y: number,cap: number): Ink[]=>line.out.filter(o=>o.s||o.f).map(o=>({transform:`translate(${r1(x+o.x*cap/100)} ${r1(y)}) scale(${(cap/100).toFixed(4)})`,s:o.s,f:o.f}));

/** Capitals centred on (cx, cy), closed up and then shrunk to stay inside `max`. */
export function signCaps(text: string,cx: number,cy: number,cap: number,max: number,track=10): Ink[]{let m=1,l=set(text.toUpperCase(),m,track);while(l.w*cap/100>max&&m>.8){m-=.03;l=set(text.toUpperCase(),m,track)}if(l.w*cap/100>max)cap=max/l.w*100;return ink(l,cx-l.w*cap/200,cy-cap/2,cap)}
/** Capitals letter-spaced to exactly `width`. */
export function signSpan(text: string,cx: number,cy: number,cap: number,width: number): Ink[]{const a=set(text.toUpperCase(),1.04,0),l=set(text.toUpperCase(),1.04,(width*100/cap-a.w)/(text.length-1));return ink(l,cx-width/2,cy-cap/2,cap)}
/** As written, centred, shrunk to stay inside `max`. */
export function signText(text: string,cx: number,cy: number,cap: number,max: number,track=4): Ink[]{const l=set(text,1,track);if(l.w*cap/100>max)cap=max/l.w*100;return ink(l,cx-l.w*cap/200,cy-cap/2,cap)}
