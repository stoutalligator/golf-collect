// Copied from src/components/collectibles/kit.js by scripts/art/build-tool-kit.mjs. Don't edit.
/* eslint-disable */
// Written by scripts/art/build-collectible-kit.mjs from the design lab (docs/brand/collectible-mocks). Don't edit.
const METAL={bronze:['#F3C9A2','#A9683A','#5E3517'],silver:['#FFFFFF','#A9B4BC','#56616A'],gold:['#FFF0B8','#C79F3C','#6E5210'],diamond:['#EFFCFF','#8CCBE4','#2F6E8C']};
let tier='gold',uid=0;
/* local flat coordinates */
const proj=(map)=>{const lat=map.holes[0].line[0][1],k=Math.cos(lat*Math.PI/180);return p=>[p[0]*k*120888,-p[1]*120888]};
const rot=(a)=>p=>[p[0]*Math.cos(a)-p[1]*Math.sin(a),p[0]*Math.sin(a)+p[1]*Math.cos(a)];
const fit=(pts,r)=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2;const R=Math.max(...pts.map(p=>Math.hypot(p[0]-cx,p[1]-cy)));const s=r/R;return p=>[60+(p[0]-cx)*s,60+(p[1]-cy)*s]};
const d=(pts,close)=>'M'+pts.map(p=>p[0].toFixed(1)+' '+p[1].toFixed(1)).join('L')+(close?'Z':'');
const len=h=>{const P=h.line;let t=0;for(let i=1;i<P.length;i++)t+=Math.hypot((P[i][0]-P[i-1][0])*.75,P[i][1]-P[i-1][1]);return t};
/* the most going on in the least space, so it fills the coin */
const score=h=>(h.water.length*8+h.bunkers.length+2)/(len(h)*1000+1.2);
const signature=m=>[...m.holes].sort((a,b)=>score(b)-score(a))[0];
/* ═════════ v2 kit. Light always comes from the top left. Only paths, gradients, clips and text. ═════════ */
const uidn=()=>'k'+(uid++);
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
const mix=(a,b,t)=>'#'+hex(a).map((v,i)=>Math.round(v+(hex(b)[i]-v)*t).toString(16).padStart(2,'0')).join('');
const lum=c=>{const [r,g,b]=hex(c);return Math.round(r*.3+g*.59+b*.11)};
const hash=x=>[...x.id].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7);
Object.assign(METAL,{pewter:['#F2F2EF','#BDBDB8','#85857F']});
/* locked = an unfinished blank: every colour goes through ink(), so no filter is needed */
let blank=false;
const ink=c=>{if(!blank)return c;const l=Math.round(lum(c)*.45+128).toString(16);return '#'+l+l+l};
const mt=k=>METAL[blank?'pewter':k];
/* ── colour: 24 enamels, dealt out in order within a state so neighbours differ, then 8 field patterns and 4 accents ── */
const HUES=['#1F5A45','#A03A2B','#24568A','#6B4A86','#B8791A','#17707A','#7A2342','#5A7429','#2B3A5E','#8F4A1E','#3A7FAA','#B4566C','#55382B','#4A4F9A','#8A7A22','#3B5560','#2A8C86','#234A33','#A8714A','#2F8558','#7A1F22','#5B7F92','#44702F','#C08F3A'];
const ACCENTS=['#E9C46A','#F1D9C0','#A9D3D6','#D9E2A8'];
const pal=x=>{const s=x.slot,c=HUES[(s*7+x.course.state.charCodeAt(0)*5+x.course.state.charCodeAt(1))%24],h=hash(x);
 return {c:ink(c),deep:ink(mix(c,'#000000',.42)),dark:ink(mix(c,'#000000',.66)),tint:ink(mix(c,'#ffffff',.22)),pale:ink(mix(c,'#ffffff',.52)),acc:ink(ACCENTS[h%4]),cream:ink('#FBF2DC'),field:h%8}};
/* ── facts ── */
const holes=x=>x.course.holes.slice(0,18);
const parTotal=x=>holes(x).reduce((a,h)=>a+h.par,0);
/* 1 = hardest … 0 = easiest, by rank, so nine-hole cards work too */
const diff=x=>{const hs=holes(x),o=hs.map(h=>h.handicap).sort((a,b)=>a-b);return hs.map(h=>1-o.indexOf(h.handicap)/Math.max(1,hs.length-1))};
const hardest=x=>Math.max(0,diff(x).indexOf(1))+1;
const par5=x=>{const hs=holes(x),D=diff(x);let b=-1;hs.forEach((h,i)=>{if(h.par===5&&(b<0||D[i]<D[b]))b=i});return b+1||hardest(x)};
const par3=x=>{const hs=holes(x);const i=hs.findIndex(h=>h.par===3);return i<0?1:i+1};
const short=x=>x.course.name.replace(/\s*\(.*\)/,'').replace(/ (Golf )?(Course|Club|Links)$/,'').replace(/ (Golf( &| and)? )?Country Club$/,'').replace(/ Golf$/,'').replace(/&/g,'&amp;');
const initials=x=>short(x).replace(/\b(Golf|Course|Club|Country|The|At|Of|Island)\b|&amp;/g,'').trim().split(/\s+/).slice(0,3).map(w=>w[0]).join('').toUpperCase()||short(x)[0];
const town=x=>`${x.course.city}, ${x.course.state}`;
const coords=x=>`${Math.abs(x.course.lat).toFixed(2)}°${x.course.lat<0?'S':'N'}  ${Math.abs(x.course.lng).toFixed(2)}°${x.course.lng<0?'W':'E'}`;
/* ── type: rough glyph widths, so names can be sized and split without measuring ── */
const tw=(s,f)=>[...s.replace(/&amp;/g,'&')].reduce((a,c)=>a+(/[ .,'’·|]/.test(c)?.3:/[Iijl1f]/.test(c)?.36:/[MWmw&]/.test(c)?.95:/[A-Z]/.test(c)?.74:/[0-9]/.test(c)?.63:f==='Playfair Display'?.56:.6),0);
const sizeFor=(s,max,room,f,ls=0)=>Math.min(max,(room-ls*s.length)/tw(s,f));
const T=(x,y,size,fill,text,extra='',font='Inter')=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="${font}" font-weight="700" font-size="${+size.toFixed(2)}" fill="${fill}" ${extra}>${text}</text>`;
/* raised or cut lettering: a light copy and a dark copy either side of the text */
const T3=(x,y,size,fill,text,hi,lo,font,extra='')=>T(x-.5,y-.5,size,hi,text,extra,font)+T(x+.6,y+.7,size,lo,text,extra,font)+T(x,y,size,fill,text,extra,font);
/* one line if it stays big, otherwise the best two lines; centred on y */
function lines(text,max,room,font){
 const one=sizeFor(text,max,room,font),w=text.split(' ');let best=[[text],one];
 if(one<max*.8&&w.length>1){const L=w.slice(1).map((_,i)=>[w.slice(0,i+1).join(' '),w.slice(i+1).join(' ')]).sort((a,b)=>Math.max(...a.map(l=>tw(l,font)))-Math.max(...b.map(l=>tw(l,font))))[0],s=Math.min(max*.86,...L.map(l=>sizeFor(l,max,room,font)));if(s>one*1.1)best=[L,s]}
 return best;
}
const block=(cx,cy,text,max,room,fill,font,draw=(x,y,s,t)=>T(x,y,s,fill,t,'',font))=>{const [L,s]=lines(text,max,room,font);return L.map((l,i)=>draw(cx,cy+s*.36+(i-(L.length-1)/2)*s*1.05,s,l)).join('')};
const onArc=(id,size,fill,text,ls=.6)=>`<text font-family="Inter" font-weight="700" font-size="${+size.toFixed(2)}" fill="${fill}" letter-spacing="${ls}"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${text}</textPath></text>`;
/* arcs for lettering: over the top, and under the bottom reading left to right; a = half angle in degrees */
const arcTop=(id,cx,cy,r,a)=>{const t=a*Math.PI/180;return `<path id="${id}" d="M${cx-r*Math.sin(t)} ${cy-r*Math.cos(t)}A${r} ${r} 0 ${a>90?1:0} 1 ${cx+r*Math.sin(t)} ${cy-r*Math.cos(t)}"/>`};
const arcBot=(id,cx,cy,r,a)=>{const t=a*Math.PI/180;return `<path id="${id}" d="M${cx-r*Math.sin(t)} ${cy+r*Math.cos(t)}A${r} ${r} 0 ${a>90?1:0} 0 ${cx+r*Math.sin(t)} ${cy+r*Math.cos(t)}"/>`};
/* ── materials ── */
const SVG=(vb,defs,body)=>`<svg viewBox="${vb}"><defs>${defs}</defs>${body}</svg>`;
const clip=(u,shape)=>`<clipPath id="${u}">${shape}</clipPath>`;
const lin=(u,stops,v='x1="0" y1="0" x2="1" y2="1"')=>`<linearGradient id="${u}" ${v}>${stops.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}"${a==null?'':` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
const rad=(u,stops,v='cx=".35" cy=".28" r=".85"')=>`<radialGradient id="${u}" ${v}>${stops.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}"${a==null?'':` stop-opacity="${a}"`}/>`).join('')}</radialGradient>`;
const metal=(u,k)=>{const [a,b,c]=mt(k);return lin(u,[[0,a],[.22,b],[.4,a],[.58,b],[.8,mix(b,c,.45)],[1,mix(b,a,.5)]])};
const metalR=(u,k)=>{const [a,b,c]=mt(k);return lin(u,[[0,c],[.45,b],[.75,a],[1,b]])};
const enamel=(u,p)=>rad(u,[[0,mix(p.c,'#ffffff',.16)],[.5,p.c],[1,p.deep]]);
/* one path, many specks: leather and felt grain */
const GRAIN=(()=>{let s='',a=11;const r=()=>(a=(a*16807)%2147483647)/2147483647;for(let i=0;i<260;i++)s+=`M${(r()*150).toFixed(1)} ${(r()*180).toFixed(1)}h.1`;return s})();
const grain=(c,o)=>`<path d="${GRAIN}" stroke="${c}" stroke-width="1.100" stroke-linecap="round" opacity="${o}"/>`;
/* parallel threads across a w×h box at a slant */
const threads=(w,h,step,dx)=>{let s='';for(let i=-Math.abs(dx);i<w+Math.abs(dx);i+=step)s+=`M${i.toFixed(1)} 0l${dx} ${h}`;return s};
const TWILL=threads(122,142,2.6,70),SATIN=threads(122,142,1.9,-46);
/* ── field patterns under the art, in a 120 box ── */
const ray=(n,cx,cy,R)=>{let s='';for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=a+Math.PI/n;s+=`M${cx} ${cy}L${(cx+R*Math.cos(a)).toFixed(1)} ${(cy+R*Math.sin(a)).toFixed(1)}L${(cx+R*Math.cos(b)).toFixed(1)} ${(cy+R*Math.sin(b)).toFixed(1)}Z`}return s};
const FIELDS=[
 ()=>ray(12,60,60,110),
 ()=>'M60-20h90v170h-90z',
 ()=>'M-20 140L140-20V140Z',
 ()=>[-30,2,34,66,98].map(y=>`M-10 ${y+40}L60 ${y}L130 ${y+40}v14L60 ${y+14}L-10 ${y+54}Z`).join(''),
 ()=>[4,28,52,76,100].map(x=>`M${x}-10h12v160h-12z`).join(''),
 ()=>'M60-10h80v70h-80zM-20 60h80v90h-80z',
 ()=>ray(16,60,128,190),
 ()=>[6,30,54,78,102,126].map(y=>`M-10 ${y}h140v12h-140z`).join(''),
];
const field=(p,o=.5)=>`<path d="${FIELDS[p.field]()}" fill="${p.deep}" opacity="${o}"/>`;
/* engine turning (the engraved waves under real guilloché enamel); its lobes come from the par 3s and par 5s on the card */
function guilloche(x,cx,cy,r,c,o=.35){
 const hs=holes(x),k=5+hs.filter(h=>h.par===3).length+hs.filter(h=>h.par===5).length*2,D=diff(x),amp=.1+.12*D[0];let s='';
 for(const [m,ph] of [[1,0],[1,Math.PI],[.76,0],[.76,Math.PI],[.52,0],[.52,Math.PI]]){let q='M';for(let i=0;i<=k*8;i++){const a=i/(k*8)*2*Math.PI,R=r*m*(1-amp+amp*Math.sin(k*a+ph));q+=(i?'L':'')+(cx+R*Math.cos(a)).toFixed(1)+' '+(cy+R*Math.sin(a)).toFixed(1)}s+=q+'Z'}
 return `<path d="${s}" fill="none" stroke="${c}" stroke-width=".7" opacity="${o}"/>`;
}
/* ═════════ map art ═════════ */
const thin=(pts,e)=>{const o=[pts[0]];for(const p of pts)if(Math.hypot(p[0]-o[o.length-1][0],p[1]-o[o.length-1][1])>=e)o.push(p);return o.length>2?o:pts};
const segDist=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)};
const lineDist=(p,L)=>Math.min(...L.slice(1).map((b,i)=>segDist(p,L[i],b)));
/* shapes that really belong to this hole: the map also tags neighbours */
const own=(list,L,lim)=>list.filter(s=>s.filter(p=>lineDist(p,L)<lim).length>s.length*.6);
const box=(pts,cx,cy,w,h)=>{const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),e=Math.max(...ys),s=Math.min(w/(b-a),h/(e-c));const f=p=>[cx+(p[0]-(a+b)/2)*s,cy+(p[1]-(c+e)/2)*s];f.s=s;return f};
const holeNo=(x,n)=>x.map.holes.find(h=>h.number===n)||x.map.holes[0];
const G={rough:'#5F8F4B',roughD:'#3F6B35',fair:'#94BF67',green:'#C9E58F',sand:'#F3E3B2',sandD:'#A98848',water:'#5AA0C4',waterD:'#2C6A8F',wire:'#FFF3D2'};
const flagAt=(c,s=1,left)=>left?`<g transform="translate(${2*c[0]} 0) scale(-1 1)">${flagAt(c,s)}</g>`:`<path d="M${c[0]} ${c[1]}l${8*s} ${2.5*s}" stroke="#000" stroke-opacity=".28" stroke-width="${1.6*s}" stroke-linecap="round"/><path d="M${c[0]} ${c[1]}v${-16*s}" stroke="${ink('#FFFDF4')}" stroke-width="${1.5*s}" stroke-linecap="round"/><path d="M${c[0]} ${c[1]-16*s}l${11*s} ${3.700*s}l${-11*s} ${3.700*s}z" fill="${ink('#D9622B')}"/><path d="M${c[0]} ${c[1]-12.300*s}h${11*s}l${-11*s} ${3.700*s}z" fill="#000" opacity=".16"/><ellipse cx="${c[0]}" cy="${c[1]}" rx="${2*s}" ry="${1.100*s}" fill="${ink('#1c1a14')}"/>`;
const span=l=>l.length?Math.hypot(Math.max(...l.map(p=>p[0]))-Math.min(...l.map(p=>p[0])),Math.max(...l.map(p=>p[1]))-Math.min(...l.map(p=>p[1]))):0;
/* the hole for the coin: most of its own sand and water in the least space, and a fairway on the map */
const sig2=x=>{const P=proj(x.map),v=h=>{const L=h.line.map(P),o=(l,k)=>own(l.map(s=>s.map(P)),L,k).length;return (Math.min(2,h.water.length)*6+Math.min(8,o(h.bunkers,62))+2)/(len(h)*1000+1.2)*(.1+span(own(h.fairways.map(s=>s.map(P)),L,48).flat())/(len(h)*120888))};return [...x.map.holes].sort((a,b)=>v(b)-v(a))[0]};
/* one hole, tee at the bottom. o: {cx,cy,r} for round faces or {cx,cy,w,h} for windows, tilt, sew (thread instead of enamel) */
function hole2(x,h,o){
 const P=proj(x.map),L=h.line.map(P),t=L[0],g=P(h.greenCenter),turn=rot(-Math.PI/2-Math.atan2(g[1]-t[1],g[0]-t[0])+(o.tilt||0));
 const st=par=>par>330?1.3:1.12,wide=st(Math.hypot(g[0]-t[0],g[1]-t[1])),tl=rot(o.tilt||0),un=rot(-(o.tilt||0));
 const q=p=>{const a=un(turn(p));return tl([a[0]*wide,a[1]])}; // play line kept, width drawn a little generous, as yardage books do
 const F=own(h.fairways.map(s=>s.map(P)),L,48),B=own(h.bunkers.map(s=>s.map(P)),L,62),W=h.water.map(s=>s.map(P)),GR=(h.green||[]).map(P);
 const all=[...L,...GR,...F.flat()].map(q);
 const fitTo=all=>o.r?(()=>{const z=fit(all,o.r),b=z([0,0]),e=z([1,0]);const k=p=>{const v=z(p);return[v[0]-60+o.cx,v[1]-60+o.cy]};k.s=Math.hypot(e[0]-b[0],e[1]-b[1]);return k})():box(all,o.cx,o.cy,o.w,o.h);
 const s0=fitTo(all).s,top=q(g),f=fitTo([...all,[top[0],top[1]-15/s0],[top[0]+10/s0,top[1]-13/s0]]); // room for the pennant
 const m=s=>thin(s.map(p=>f(q(p))),.7),D=l=>l.map(s=>d(m(s),1)).join(''),line=d(m(L),0),w=Math.max(15,Math.min(24,58*f.s)),u=uidn(),c=f(q(g));
 const fw=D(F),bk=D(B),wt=D(W);
 const cor=(col,e)=>`<path d="${line}" fill="none" stroke="${col}" stroke-width="${w+e}" stroke-linecap="round" stroke-linejoin="round"/>`+(fw?`<path d="${fw}" fill="${col}" stroke="${col}" stroke-width="${8+e}" stroke-linejoin="round"/>`:'')+(GR.length?`<path d="${D([GR])}" fill="${col}" stroke="${col}" stroke-width="${11+e}" stroke-linejoin="round"/>`:'');
 return (fw?`<clipPath id="${u}"><path d="${fw}"/></clipPath>`:'')
 +`<g transform="translate(1.200 1.800)" opacity=".3">${cor('#000000',2.4)}</g>`+cor(ink(G.wire),2.4)+cor(ink(G.rough),0)
 +(wt?`<path d="${wt}" fill="${ink(G.water)}" stroke="${ink(G.wire)}" stroke-width="1.200" stroke-linejoin="round"/><path d="${wt}" fill="none" stroke="${ink(G.waterD)}" stroke-width="1" stroke-opacity=".5" transform="translate(.9 1)"/>`:'')
 +(fw?`<path d="${fw}" fill="${ink(G.roughD)}" transform="translate(.7 .9)"/><path d="${fw}" fill="${ink(G.fair)}"/><g clip-path="url(#${u})"><path d="${o.sew?SATIN:line}" fill="none" stroke="#fff" stroke-opacity="${o.sew?.32:.2}" stroke-width="${o.sew?.7:46}" ${o.sew?'':'stroke-dasharray="3.6 3.6"'}/></g>`:'')
 +(h.tees.length?`<path d="${D(own(h.tees.map(s=>s.map(P)),L,40))}" fill="${ink('#DDEBB8')}"/>`:'')
 +(bk?`<path d="${bk}" fill="${ink(G.sandD)}" stroke="${ink(G.sandD)}" stroke-width="1.100" transform="translate(-.35 -.45)"/><path d="${bk}" fill="${ink(G.sand)}"/>`:'')
 +(GR.length?`<path d="${D([GR])}" fill="${ink(G.roughD)}" stroke="${ink(G.roughD)}" stroke-width="2" transform="translate(.5 .8)"/><path d="${D([GR])}" fill="${ink(G.green)}" stroke="${ink('#F6FBDD')}" stroke-width=".9"/>`:`<circle cx="${c[0]}" cy="${c[1]}" r="5" fill="${ink(G.green)}"/>`)
 +flagAt(c,o.flag||1.05);
}
/* green close-up: contour lines in the course colour spread out from the green, so there is never an empty face */
const busy=(x,h)=>{const P=proj(x.map),g=P(h.greenCenter);return [...h.bunkers.map(s=>1),...h.water.map(s=>3)].reduce((a,v,i)=>{const s=[...h.bunkers,...h.water][i];return a+(s.some(p=>{const c=P(p);return Math.hypot(c[0]-g[0],c[1]-g[1])<38})?v:0)},0)};
const greenPick=x=>{const s=sig2(x).number,hs=holes(x);return [...x.map.holes].filter(h=>h.green&&h.number!==s&&h.number!==hardest(x)&&hs[h.number-1]?.par===3).sort((a,b)=>busy(x,b)-busy(x,a))[0]||x.map.holes[0]};
function green2(x,h,p,{cx,cy,r}){
 const P=proj(x.map),L=h.line.map(P),g=P(h.greenCenter),t=L[L.length-2],turn=rot(-Math.PI/2-Math.atan2(g[1]-t[1],g[0]-t[0])),q=s=>turn(P(s));
 const gr=(h.green||[h.greenCenter]).map(q),z=box(gr.length>2?gr:[[g[0]-12,g[1]-12],[g[0]+12,g[1]+12]],cx,cy,r*1.02,r*.92),m=s=>thin(s.map(a=>z(q(a))),.8),near=l=>l.filter(s=>m(s).some(a=>Math.hypot(a[0]-cx,a[1]-cy)<r*1.1)),D=l=>near(l).map(s=>d(m(s),1)).join('');
 const G0=d(m(h.green||[h.greenCenter]),1),fw=D(h.fairways),bk=D(h.bunkers),wt=D(h.water),u=uidn();
 const band=(w,c)=>`<path d="${G0}" fill="${c}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round"/>`;
 return `<clipPath id="${u}"><path d="${G0}"/></clipPath>`+band(r*1.75,mix(p.c,p.deep,.5))+band(r*1.720,p.c)+band(r*1.150,mix(p.c,p.pale,.75))+band(r*1.110,mix(p.c,p.tint,.7))
 +(wt?`<path d="${wt}" fill="${ink(G.water)}" stroke="${ink(G.wire)}" stroke-width="1.200"/><path d="${wt}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".8" transform="translate(${cx} ${cy}) scale(.93) translate(${-cx} ${-cy})"/>`:'')
 +(fw?`<path d="${fw}" fill="${ink(G.fair)}" stroke="${ink(G.wire)}" stroke-width="1"/>`:'')
 +band(r*.5,ink(G.wire))+band(r*.45,ink(G.rough))
 +(bk?`<path d="${bk}" fill="${ink(G.sandD)}" stroke="${ink(G.sandD)}" stroke-width="1.600" transform="translate(-.5 -.7)"/><path d="${bk}" fill="${ink(G.sand)}" stroke="${ink('#FFF8E0')}" stroke-width=".5"/>`:'')
 +`<path d="${G0}" fill="${ink(G.roughD)}" stroke="${ink(G.roughD)}" stroke-width="3" transform="translate(.7 1.100)"/><path d="${G0}" fill="${ink(G.green)}" stroke="${ink('#F6FBDD')}" stroke-width="1.200"/><g clip-path="url(#${u})"><path d="${threads(120,150,r*.26,30)}" stroke="#fff" stroke-opacity=".28" stroke-width="${r*.13}"/></g>`
 +flagAt([cx,cy+r*.12],r/24);
}
/* the whole course from its real fairways and greens, turned to fill the space it is given. One path per layer. */
function course2(x,cx,cy,w,h,c,o={}){
 const P=proj(x.map),H=x.map.holes,L=H.map(a=>a.line.map(P));let best=null;
 for(let i=0;i<18;i++){const r=rot(i*Math.PI/18),b=box(L.flat().map(r),cx,cy,w,h);if(!best||b.s>best.b.s*1.02)best={b,r,a:i*Math.PI/18}}
 const f=p=>best.b(best.r(p)),m=(s,e)=>thin(s.map(a=>f(P(a))),e),J=(k,e)=>H.flatMap(a=>k==='green'?(a.green?[a.green]:[]):a[k]).map(s=>m(s,e)).filter(s=>s.length>2&&s.some(p=>Math.abs(p[0]-cx)<w/2+6&&Math.abs(p[1]-cy)<h/2+6)).map(s=>d(s,1)).join('');
 const line=L.map(l=>d(thin(l.map(f),1),0)).join(''),wt=J('water',1.6),W=Math.max(4,Math.min(8,74*best.b.s)),ends=H.map(a=>f(P(a.greenCenter)));
 const S=(col,sw,op=1)=>`<path d="${line}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
 const svg=(o.flat?'':`<g transform="translate(.7 1)">${S('#000000',W+1.4,.3)}</g>`)+S(c.edge,W+1.5)+S(c.rough,W)+(wt?`<path d="${wt}" fill="${c.water}"/>`:'')+`<path d="${J('fairways',1.1)}" fill="${c.fair}"/>`+S(c.line,.8,.9)
 +`<path d="${ends.map(p=>`M${p[0].toFixed(1)} ${p[1].toFixed(1)}h.01`).join('')}" stroke="${c.edge}" stroke-width="${o.dot?o.dot+1.4:5}" stroke-linecap="round"/><path d="${ends.map(p=>`M${p[0].toFixed(1)} ${p[1].toFixed(1)}h.01`).join('')}" stroke="${c.green}" stroke-width="${o.dot||3.6}" stroke-linecap="round"/>`
 +(o.numbers?ends.map((p,i)=>T(p[0],p[1]+1.5,4.2,c.num,H[i].number)).join(''):'');
 return {svg,north:best.a*180/Math.PI};
}
/* ═════════ art for the courses with no map: all of it from the card, the name or the location ═════════ */
/* card star: one point per hole from 12 o'clock; longer = harder, colour = par. lit = a hole to pick out */
function star(x,cx,cy,r,c,lit){
 const hs=holes(x),D=diff(x),n=hs.length,g={3:['',''],4:['',''],5:['','']};let L='';
 hs.forEach((h,i)=>{const a=i*2*Math.PI/n-Math.PI/2,R=r*(.6+.4*D[i]),w=Math.PI/n,at=(q,b)=>`${(cx+q*Math.cos(b)).toFixed(1)} ${(cy+q*Math.sin(b)).toFixed(1)}`,k=g[Math.max(3,Math.min(5,h.par))];
  const A=`M${cx} ${cy}L${at(r*.52,a-w)}L${at(R,a)}Z`,B=`M${cx} ${cy}L${at(R,a)}L${at(r*.52,a+w)}Z`;if(i+1===lit)L=`<path d="${A}" fill="${ink('#F2A071')}"/><path d="${B}" fill="${ink('#D9622B')}"/>`;else{k[0]+=A;k[1]+=B}});
 return [3,4,5].map(p=>`<path d="${g[p][0]}" fill="${c[p]}"/><path d="${g[p][1]}" fill="${mix(c[p],'#000000',.26)}"/>`).join('')+L;
}
const starInk=p=>({3:p.acc,4:p.pale,5:p.cream});
/* card ring: a bar per hole round the edge of a coin; long bars are the hard holes */
const cardRing=(x,cx,cy,r,len,p)=>{const D=diff(x),hs=holes(x),n=hs.length;return [3,4,5].map(k=>`<path d="${hs.map((h,i)=>{if(h.par!==k)return'';const a=i*2*Math.PI/n-Math.PI/2,q=r-len*(.3+.7*D[i]);return `M${(cx+r*Math.cos(a)).toFixed(1)} ${(cy+r*Math.sin(a)).toFixed(1)}L${(cx+q*Math.cos(a)).toFixed(1)} ${(cy+q*Math.sin(a)).toFixed(1)}`}).join('')}" stroke="${starInk(p)[k]}" stroke-width="${n>9?3.4:5}" stroke-linecap="round"/>`).join('')};
/* card hills: each hole is a rise, as high as it is hard; the pennant stands on the hardest one */
function hills(x,X,Y,w,h,c,o={}){
 const D=diff(x),n=D.length,half=Math.ceil(n/2),H=hardest(x)-1,hs=holes(x);
 const A=n>9?[D.slice(0,half),D.slice(half)]:[D,hs.map(a=>(a.par-2.4)/3)],front=n>9&&H>=half?1:0;
 const pts=(v,lo,hi)=>v.map((q,i)=>[X+w*(i+.5)/v.length,Y+h-(lo+(hi-lo)*q)*h]);
 const curve=P=>{const E=[[X-4,P[0][1]+h*.06],...P,[X+w+4,P[P.length-1][1]+h*.06]];let s=`M${E[0][0]} ${E[0][1].toFixed(1)}`;for(let i=1;i<E.length;i++){const m=(E[i-1][0]+E[i][0])/2;s+=`C${m.toFixed(1)} ${E[i-1][1].toFixed(1)} ${m.toFixed(1)} ${E[i][1].toFixed(1)} ${E[i][0].toFixed(1)} ${E[i][1].toFixed(1)}`}return s};
 const far=curve(pts(A[1-front],.42,.76)),F=pts(A[front],.16,.52),near=curve(F),end=`L${X+w+4} ${Y+h+4}L${X-4} ${Y+h+4}Z`,pk=F[front?H-half:H],sx=X+w*(pk[0]>X+w/2?.24:.76);
 const u=uidn(),v=uidn();
 const hatch=o.engrave?[[far,u],[near,v]].map(([a,k])=>`<clipPath id="${k}"><path d="${a+end}"/></clipPath>`):'';
 return (o.engrave?hatch.join(''):`<circle cx="${sx}" cy="${Y+h*.27}" r="${h*.13}" fill="${c.sun}"/><path d="M${sx-h*.3} ${Y+h*.34}h${h*.34}M${sx-h*.02} ${Y+h*.4}h${h*.36}" stroke="${c.sky}" stroke-width="${h*.028}" stroke-linecap="round"/>`)
 +`<path d="${far+end}" fill="${c.far}"/>`+(o.engrave?`<g clip-path="url(#${u})"><path d="${engr(X,Y,w,h,2.1,-9)}" stroke="${c.ink}" stroke-width=".3" opacity=".75"/></g>`:`<path d="${far}" fill="none" stroke="${c.edge}" stroke-width="1"/>`)
 +`<path d="${near+end}" fill="${c.near}"/>`+(o.engrave?`<g clip-path="url(#${v})"><path d="${engr(X,Y,w,h,1.5,12)}" stroke="${c.ink}" stroke-width=".42"/></g><path d="${far}M0 0${near}" fill="none" stroke="${c.ink}" stroke-width=".8"/>`
  :`<path d="${near}" fill="none" stroke="${c.edge}" stroke-width="1.300"/>`+[.16,.3,.44].map((k,i)=>`<path d="${near}" fill="none" stroke="${c.edge}" stroke-opacity="${.34-i*.08}" stroke-width=".9" transform="translate(0 ${(h*k).toFixed(1)})"/>`).join(''))
 +flagAt(pk,o.flag||1,pk[0]>X+w*.8);
}
const engr=(X,Y,w,h,step,dx)=>{let s='';for(let i=X-14;i<X+w+14;i+=step)s+=`M${i.toFixed(1)} ${Y}l${dx} ${h+4}`;return s};
/* state chart: a dot wherever the state has courses, and this course flagged */
function chart(x,cx,cy,r,p){
 const s=r*1.5/100,f=q=>[(cx+(q[0]-50)*s),(cy+(q[1]-50)*s)],P=x.dots.map(f),a=f(x.at);
 const D=P.map(q=>`M${q[0].toFixed(1)} ${q[1].toFixed(1)}h.01`).join('');
 return `<path d="${D}" transform="translate(.5 .8)" stroke="${p.dark}" stroke-width="${6.200*s}" stroke-linecap="round" opacity=".6"/><path d="${D}" stroke="${p.pale}" stroke-width="${5.800*s}" stroke-linecap="round"/><circle cx="${a[0]}" cy="${a[1]}" r="${r*.15}" fill="${p.deep}" stroke="${p.cream}" stroke-width="1.200"/>`+flagAt(a,r/27);
}
/* ── name crest: only what the course's own name says ── */
const WORDS=[['pine',/\b(pines?|pinehurst|cedars?|firs?|spruce|evergreen|sequoia|redwoods?|timber\w*)\b/],['palm',/\b(palms?|palmetto)\b/],['oak',/\b(oaks?|maples?|elms?|hickory|walnut|willows?|woods?|forest|groves?|tree|trees|magnolia|dogwood|sycamore|birch|beech|cypress|orchards?|\w+wood)\b/],
 ['bird',/\b(eagles?|hawks?|falcons?|osprey|herons?|pelicans?|egret|gull|raven|swan|crane)\b/],['deer',/\b(deer|stag|elk|elks|buck|antlers?)\b/],['royal',/\b(royal|king|kings|queens?|crown|castle|regent)\b/],
 ['mtn',/\b(mountains?|mount|mt|peaks?|summit|sierra)\b/],['hill',/\b(hills?|highlands?|heights|ridge|knolls?|crest|dunes?|bluffs?|overlook)\b/],['valley',/\b(valley|glen|canyon|hollow|vale|dale)\b/],
 ['river',/\b(rivers?|creek|brook|stream|falls|riverside|riverview)\b/],['lake',/\b(lakes?|ponds?|lakeside|lakeview|lagoon|springs?|reservoir)\b/],['sea',/\b(bay|ocean|harbou?r|harbourside|beach|sea|shores?|islands?|isle|cove|coast|port|key|sound)\b/],['sun',/\b(sun|sunset|sunrise|desert|sunny\w*|mesa|vista)\b/],['wheat',/\b(prairie|meadows?|farms?|fields?|acres|plains|links)\b/],['park',/\b(park)\b/]];
const words=x=>{const n=short(x).toLowerCase();return WORDS.filter(w=>w[1].test(n)).map(w=>w[0])};
const pine=(x,y,h,a,b)=>{const t=(k,w)=>`${x} ${(y-h*k).toFixed(1)}`;const tier=(k0,k1,w,half)=>`M${t(k1)}L${half?x:(x-h*w).toFixed(1)} ${(y-h*k0).toFixed(1)}L${(x+h*w).toFixed(1)} ${(y-h*k0).toFixed(1)}Z`;return `<path d="M${x-h*.035} ${y}v${-h*.2}h${h*.07}v${h*.2}z" fill="${b}"/><path d="${tier(.14,.6,.27)}${tier(.38,.8,.21)}${tier(.6,1,.15)}" fill="${a}"/><path d="${tier(.14,.6,.27,1)}${tier(.38,.8,.21,1)}${tier(.6,1,.15,1)}" fill="${b}" opacity=".45"/>`};
const oak=(x,y,h,a,b)=>{const c=(dx,dy,r)=>`M${x+dx*h-r*h} ${y-dy*h}a${r*h} ${r*h} 0 1 0 ${2*r*h} 0a${r*h} ${r*h} 0 1 0 ${-2*r*h} 0`;return `<path d="M${x-h*.1} ${y}q${h*.06}-${h*.2} ${h*.04}-${h*.5}h${h*.12}q-${h*.02} ${h*.3} ${h*.04} ${h*.5}z" fill="${b}"/><path d="${c(-.27,.52,.18)}${c(.27,.52,.18)}${c(-.15,.74,.21)}${c(.16,.74,.21)}${c(0,.6,.22)}" fill="${b}"/><path d="${c(-.3,.55,.145)}${c(.21,.56,.15)}${c(-.17,.77,.17)}${c(.11,.79,.17)}${c(-.03,.63,.17)}" fill="${a}"/>`};
const palm=(x,y,h,a,b)=>{const X=x+h*.1,Y=y-h*.78,f=(dx,dy,k)=>`M${X} ${Y}Q${X+dx*h*.55} ${Y+dy*h-h*.18} ${X+dx*h} ${Y+dy*h+h*.08}Q${X+dx*h*.5} ${Y+dy*h+h*(.02+k)} ${X} ${Y}Z`;return `<path d="M${x-h*.05} ${y}Q${x} ${y-h*.4} ${X-h*.02} ${Y}h${h*.05}Q${x+h*.09} ${y-h*.4} ${x+h*.06} ${y}z" fill="${b}"/><path d="${f(-.42,.1,.02)}${f(.42,.1,.02)}${f(-.36,-.14,.06)}${f(.36,-.14,.06)}${f(-.26,.28,-.06)}${f(.26,.28,-.06)}" fill="${a}"/>`};
const rollPts=(v,hi,lo)=>v.map((q,i)=>[26+34*i,lo-(lo-hi)*q]);
const roll=(v,hi,lo,open)=>{const P=[[-8,lo],...rollPts(v,hi,lo),[128,lo]];return `<path d="M-8 ${lo}`+P.slice(1).map((b,i)=>{const a=P[i],m=(a[0]+b[0])/2;return `C${m} ${a[1].toFixed(1)} ${m} ${b[1].toFixed(1)} ${b[0]} ${b[1].toFixed(1)}`}).join('')+(open?'" ':'V122H-8Z" ')};
const rollTop=(v,hi,lo)=>rollPts(v,hi,lo).sort((a,b)=>a[1]-b[1])[0];
/* centred on 60,60 in a face of radius 44; callers clip it */
function crest(x,p){
 const W=words(x),has=k=>W.includes(k),a=p.cream,b=p.dark,edge=`stroke="${p.acc}" stroke-width="1.200"`;
 if(!W.length)return '';
 const land=mix(p.c,p.pale,.55),land2=mix(p.c,p.pale,.95),sea=ink('#4E93B5');let s='',base=80;const H9=diff(x),g6=H9.length/6,D3=[0,1,2,3,4,5].map(i=>{const v=H9.slice(Math.round(i*g6),Math.round((i+1)*g6));return v.reduce((q,r)=>q+r,0)/v.length}),lo=Math.min(...D3),hi=Math.max(...D3),N3=D3.map(v=>(v-lo)/(hi-lo||1)),sy=has('valley')?56:44+hash(x)%9,sx=has('valley')?60:42+hash(x)%37;
 if(has('sun')||has('valley')||(W.length===1&&(has('sea')||has('lake')||has('wheat')||has('hill'))))s+=`<path d="${ray(20,sx,sy,90)}" fill="${p.acc}" opacity=".22"/><circle cx="${sx}" cy="${sy}" r="${has('sun')?17:13}" fill="${p.acc}"/>`;
 if(has('mtn'))s+=`<path d="M4 92L36 40L52 62L70 28L116 92Z" fill="${land}" ${edge}/><path d="M36 40L46 92H60L52 62ZM70 28L74 92H116Z" fill="${p.deep}" opacity=".55"/><path d="M70 28L60.600 45.500L66 43L70 49L75 43L80 47ZM36 40L29 51.500L34 50L38 54L42.500 49Z" fill="${a}"/>`;
 if(has('valley'))s+=`<path d="M0 38Q30 44 60 88L60 110H0Z" fill="${land}" ${edge}/><path d="M120 38Q90 44 60 88L60 110H120Z" fill="${mix(land,p.deep,.35)}" ${edge}/>`;
 if(has('hill')||has('pine')||has('oak')||has('deer')||has('park')||has('wheat')){s+=`${has('hill')?roll(N3.slice(0,3),46,76):'<path d="M0 76Q34 62 74 78T124 78V120H0Z" '}fill="${land}" ${edge}/>`;if(has('hill'))s+=`${roll(N3.slice(3),68,88)}fill="${land2}" ${edge}/>`+[7,14,21].map(k=>`<g transform="translate(0 ${k})">${roll(N3.slice(3),68,88,1)}fill="none" stroke="${p.deep}" stroke-opacity=".3" stroke-width="1.200"/></g>`).join('');base=has('hill')?84:80}
 if(has('river'))s+=(has('hill')||has('mtn')||has('valley')?'':`<path d="M0 60Q40 48 64 58T124 54V120H0Z" fill="${land}" ${edge}/>`)+`<path d="M66 ${has('hill')?72:58}C40 70 88 76 62 86C44 93 34 98 30 110H92C88 98 104 92 92 82C82 74 58 70 70 ${has('hill')?72:58}Z" fill="${sea}" stroke="${a}" stroke-width="1.200"/><path d="M62 95q8-3 16 0M56 102q10-3 22 0" fill="none" stroke="${a}" stroke-width="1.300" stroke-linecap="round"/>`;
 if(has('lake')||has('sea')){const y=has('hill')||has('mtn')||has('valley')?86:70,wv=k=>{let q=`M-4 ${k}`;for(let i=0;i<9;i++)q+='q7-6 14 0';return q};s+=`<path d="${has('sea')?wv(y):`M0 ${y}H120`}V120H0Z" fill="${sea}" stroke="${a}" stroke-width="1.300"/>`;s+=has('sea')?`<path d="${wv(y+9)}${wv(y+18)}${wv(y+27)}" fill="none" stroke="${a}" stroke-width="1.300" opacity=".75"/>`:`<path d="M34 ${y+7}h52M42 ${y+13}h36M49 ${y+19}h24" stroke="${a}" stroke-width="1.600" stroke-linecap="round" opacity=".85"/>`;base=y+1;
  if(/\b(islands?|isle|key)\b/i.test(short(x)))s+=`<path d="M22 ${y+4}Q40 ${y-20} 62 ${y-18}T98 ${y+4}Q60 ${y+9} 22 ${y+4}Z" fill="${land2}" stroke="${a}" stroke-width="1.200"/>`+(has('bird')||has('pine')||has('oak')||has('palm')?'':flagAt([62,y-14],1.5)),base=y-10}
 if(has('wheat'))s+=[34,47,60,73,86].map((X,i)=>{const H=[30,38,44,38,30][i];return `<path d="M${X} 92v${-H}" stroke="${p.acc}" stroke-width="1.600"/><path d="${[0,1,2,3].map(j=>`M${X} ${92-H+4+j*6}q-6-1-6-7q6 1 6 7q6-1 6-7q-6 1-6 7`).join('')}" fill="${p.acc}"/>`}).join('');
 if(has('pine'))s+=pine(38,base+2,42,a,b)+pine(83,base+2,38,a,b)+pine(60,base+5,58,a,b);
 else if(has('palm'))s+=palm(42,base+4,44,a,b)+palm(70,base+4,58,a,b);
 else if(has('oak')||(has('park')&&W.length===1))s+=oak(60,base+4,60,a,b);
 if(has('bird'))s+=`<g transform="translate(60 ${W.length>1?44:58}) scale(${W.length>1?1:1.250})"><path d="M0 -3C-8-14-22-17-33-13C-27-11-25-9-24-6C-20-7-18-6-17-3C-13-4-10-2-8 2L-3 5L-6 14L0 11L6 14L3 5L8 2C10-2 13-4 17-3C18-6 20-7 24-6C25-9 27-11 33-13C22-17 8-14 0-3Z" fill="${a}" stroke="${b}" stroke-width=".8"/><path d="M0-3C8-14 22-17 33-13C18-13 9-7 3 5L6 14L0 11Z" fill="${b}" opacity=".3"/><circle cx="0" cy="-4.500" r="3.200" fill="${p.acc}"/></g>`;
 if(has('deer'))s+=`<g transform="translate(60 74)" fill="none" stroke="${a}" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"><path d="M-3 0C-6-10-26-10-23-34M-12-11C-14-18-13-24-10-30M-21-18C-27-20-31-24-32-30M3 0C6-10 26-10 23-34M12-11C14-18 13-24 10-30M21-18C27-20 31-24 32-30"/><path d="M-6 0L0 15L6 0Q0-5-6 0Z" fill="${a}"/></g>`;
 if(has('royal')&&W.length===1)s+=`<path d="M34 76L29 46L46 58L60 36L74 58L91 46L86 76Z" fill="${p.acc}" stroke="${b}" stroke-width="1"/><path d="M34 80h52v6h-52z" fill="${a}"/><circle cx="29" cy="44" r="3.500" fill="${a}"/><circle cx="60" cy="33" r="4" fill="${a}"/><circle cx="91" cy="44" r="3.500" fill="${a}"/>`;
 if(!/bird|deer|royal|pine|palm|oak|park|wheat/.test(W.join())&&!/\b(islands?|isle|key)\b/i.test(short(x)))s+=flagAt(has('hill')?rollTop(N3.slice(3),68,88):has('mtn')?[92,66]:has('valley')?[30,54]:has('river')?[38,56]:[60,70],1.5);
 return s;
}

let mapped=true;const M=x=>mapped&&x.map;
/* a course's marker before it has earned a tier */
METAL.base=['#FBF6EA','#D9CFB8','#8E8268'];
const ids=n=>Array.from({length:n},uidn);
const move=(s,x,y)=>`<g transform="translate(${x} ${y})">${s}</g>`;
/* lettering cut into metal, following an arc */
const cut=(id,size,hi,lo,text,ls)=>move(onArc(id,size,hi,text,ls),.25,.55)+onArc(id,size,lo,text,ls);
const mono=(x,cx,cy,size,p)=>{const s=initials(x),k=size*[1,1,.8,.6][s.length];return T3(cx,cy+k*.35,k,p.cream,s,p.pale,p.dark,'Playfair Display')};
/* a shine across the top left of any glossy face, clipped by the caller */
const gloss=(u)=>lin(u,[[0,'#ffffff',.5],[1,'#ffffff',.02]],'x1="0" y1="0" x2=".6" y2="1"');

/* ── ball marker: coin, rim = tier ── */
const rimText=(x,t,b)=>{const n=short(x).toUpperCase(),tn=town(x).toUpperCase();return [n,Math.min(9.4,sizeFor(n.replace('&AMP;','&amp;'),9.4,170,'Inter',.5)),tn,sizeFor(tn,7,92,'Inter',.8)]};
const coinBody=(x,face,faceFill,defs)=>{const [m,r,f,t,b,i,w]=ids(7),[a,k,c]=mt(tier),lt=mix(c,'#000000',.5),[n,s,tn,ts]=rimText(x);
 return SVG('0 0 120 120',defs+metal(m,tier)+metalR(r,tier)+gloss(w)+clip(f,'<circle cx="60" cy="60" r="42.500"/>')+arcTop(t,60,60,47.600,108)+arcBot(b,60,60,53.200,60)+rad(i,[[0,'#000000',0],[.82,'#000000',0],[1,'#000000',.45]],'cx=".53" cy=".54" r=".5"'),
 `<circle cx="60" cy="60" r="59.500" fill="${c}"/><circle cx="60" cy="60" r="58.200" fill="none" stroke="${a}" stroke-width="2.400" stroke-dasharray="1.300 1.300"/><circle cx="60" cy="60" r="57" fill="url(#${m})"/><circle cx="60" cy="60" r="56" fill="none" stroke="url(#${r})" stroke-width="1.600"/><circle cx="60" cy="60" r="44" fill="none" stroke="url(#${r})" stroke-width="3"/><g clip-path="url(#${f})"><circle cx="60" cy="60" r="43" fill="url(#${faceFill})"/>${face}<circle cx="60" cy="60" r="42.500" fill="url(#${i})"/><path d="M20 62A41 41 0 0 1 84 26A62 62 0 0 0 20 62Z" fill="url(#${w})"/></g>`
 +cut(t,s,a,lt,n.replace(/&AMP;/g,'&amp;'),.5)+cut(b,ts,a,lt,tn,.8))};
const marker=x=>{const e=uidn(),p=pal(x),c=crest(x,p);
 return coinBody(x,field(p,.42)+guilloche(x,60,60,43,p.pale,M(x)?.22:.34)+(M(x)?hole2(x,sig2(x),{cx:60,cy:60,r:37,tilt:.42}):c||cardRing(x,60,60,39,13,p)+mono(x,60,60,31,p)),e,enamel(e,p))};
/* the same coin with the whole course on it */
const courseInk=()=>({edge:ink(G.wire),rough:ink(G.rough),fair:ink(G.fair),line:ink(G.wire),green:ink(G.green),water:ink(G.water)});
const M2=x=>{const e=uidn(),p=pal(x),c=crest(x,p);
 return coinBody(x,field(p,.42)+guilloche(x,60,60,43,p.pale,M(x)?.22:.34)+(M(x)?course2(x,60,60,58,58,courseInk(),{dot:3.8}).svg:c||cardRing(x,60,60,39,13,p)+mono(x,60,60,31,p)),e,enamel(e,p))};

/* ── pitch marker: divot tool ── */
const fork='M27 4C22 12 21 32 21 56C21 66 13 76 13 95C13 122 34 142 60 142S107 122 107 95C107 76 99 66 99 56C99 32 98 12 93 4C89 12 87 34 85 45C83 53 73 56 60 56S37 53 35 45C33 34 31 12 27 4Z';
const tool=(x,k,defs,body)=>{const [m,r,f]=ids(3),[a,b,c]=mt(k);return SVG('0 0 120 146',defs+metal(m,k)+metalR(r,k)+clip(f,`<path d="${fork}"/>`),
 `<path d="${fork}" fill="url(#${m})" stroke="${c}" stroke-width="1.600" stroke-linejoin="round"/><g clip-path="url(#${f})"><path d="${threads(120,146,3.1,-6)}" stroke="#fff" stroke-width=".5" opacity=".28"/><path d="${fork}" fill="none" stroke="url(#${r})" stroke-width="6.500"/><path d="${fork}" fill="none" stroke="${a}" stroke-width="2.200"/></g><path d="M29 24q-2 16-2 32M91 24q2 16 2 32" stroke="${c}" stroke-opacity=".45" stroke-width="1.400" fill="none" stroke-linecap="round"/>`+body)};
const inlay=(e,f,r,k,face,w)=>`<circle cx="60" cy="96" r="34" fill="url(#${r})"/><g clip-path="url(#${f})"><circle cx="60" cy="96" r="32" fill="url(#${e})"/>${face}<path d="M31 98A30 30 0 0 1 78 71A46 46 0 0 0 31 98Z" fill="url(#${w})"/></g><circle cx="60" cy="96" r="32" fill="none" stroke="${mt(k)[2]}" stroke-width="1.200"/>`;
const P1=x=>{const [e,f,r,b,w]=ids(5),p=pal(x),n=short(x).toUpperCase().replace(/&AMP;/g,'&amp;'),lt=mix(mt('silver')[2],'#000000',.5);
 return tool(x,'silver',enamel(e,p)+metalR(r,'silver')+gloss(w)+clip(f,'<circle cx="60" cy="96" r="32"/>')+arcBot(b,60,96,42.300,95),
 inlay(e,f,r,'silver',M(x)?green2(x,greenPick(x),p,{cx:60,cy:96,r:32}):`<g transform="translate(0 36)">${field(p,.5)}</g>`+guilloche(x,60,96,34,p.pale,.3)+flagAt([49,104],1.7)+T3(74,109,30,p.cream,par3(x),p.pale,p.dark,'Playfair Display')+T(60,120,7,p.acc,'PAR '+holes(x)[par3(x)-1].par,'letter-spacing=".8"'),w)+cut(b,sizeFor(n,7.8,128,'Inter',.5),'#ffffff',lt,n,.5))};
const P2=x=>{const [e,f,r,b,w]=ids(5),p=pal(x),n=par3(x),nm=short(x).toUpperCase().replace(/&AMP;/g,'&amp;'),lt=mix(mt('gold')[2],'#000000',.4);
 return tool(x,'gold',enamel(e,p)+metalR(r,'gold')+gloss(w)+clip(f,'<circle cx="60" cy="96" r="32"/>')+arcBot(b,60,96,42.300,95),
 inlay(e,f,r,'gold',`<g transform="translate(0 36)">${field(p,.5)}</g>`+guilloche(x,60,96,34,p.pale,.3)+T3(60,107,37,p.cream,n,p.pale,p.dark,'Playfair Display')+T(60,120,8,p.acc,'BIRDIE','letter-spacing=".8"'),w)+cut(b,sizeFor(nm,7.8,128,'Inter',.5),mt('gold')[0],lt,nm,.5))};

/* ── bag tag ── */
const strap2=(c,y)=>{const a=ink(c),q=`M60 ${y}C26 ${y-6} 34 4 60 5s34 ${y-7} 0 ${y-5}`;return `<path d="${q}" fill="none" stroke="${mix(a,'#000000',.45)}" stroke-width="7" stroke-linecap="round"/><path d="${q}" fill="none" stroke="${a}" stroke-width="5" stroke-linecap="round"/><path d="${q}" fill="none" stroke="${mix(a,'#ffffff',.6)}" stroke-width=".9" stroke-dasharray="2.200 1.800"/>`};
const tagShape='M35 20h50q3 0 5 2l14 15q2 2 2 5v115q0 9-9 9H23q-9 0-9-9V42q0-3 2-5l14-15q2-2 5-2z';
const inner='M37 25h46q2 0 3.500 1.600L99.500 40.500q1.500 1.500 1.500 3.500v110q0 7-7 7H26q-7 0-7-7V44q0-2 1.500-3.500L33.500 26.600Q35 25 37 25z';
const G1=x=>{const [l,w,g,s]=ids(4),p=pal(x),[a,k,c]=mt('gold');
 const scene=M(x)?`<rect x="24" y="46" width="72" height="74" fill="${p.deep}"/>`+course2(x,60,83,60,62,{edge:p.dark,rough:p.tint,fair:p.pale,line:p.deep,green:p.acc,water:ink('#6FB1D0')},{dot:4}).svg
  :`<rect x="24" y="46" width="72" height="74" fill="${mix(p.c,p.pale,.75)}"/>`+hills(x,24,46,72,74,{sun:p.acc,sky:p.cream,far:mix(p.c,p.pale,.3),near:p.deep,edge:p.cream},{flag:1.2});
 return SVG('0 0 120 170',lin(l,[[0,mix(p.c,'#ffffff',.14)],[.5,p.c],[1,p.deep]])+metal(g,'gold')+clip(w,'<rect x="24" y="46" width="72" height="74" rx="7"/>')+clip(s,`<path d="${tagShape}"/>`),
 strap2('#7A4A22',34)+`<path d="${tagShape}" fill="${p.dark}" transform="translate(.6 1.400)"/><path d="${tagShape}" fill="url(#${l})"/><g clip-path="url(#${s})">${grain('#000000',.22)}${move(grain('#ffffff',.16),.7,.6)}<path d="${tagShape}" fill="none" stroke="${p.dark}" stroke-opacity=".6" stroke-width="2.600"/><path d="${tagShape}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="1" transform="translate(1.200 1.300)"/></g>
 <path d="${inner}" fill="none" stroke="${p.dark}" stroke-width="2.200" stroke-dasharray="4 2.200" transform="translate(.3 .8)"/><path d="${inner}" fill="none" stroke="${p.acc}" stroke-width="1.300" stroke-dasharray="3.800 2.400"/>
 <g clip-path="url(#${w})">${scene}<rect x="24" y="46" width="72" height="74" rx="7" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="5"/></g><rect x="24" y="46" width="72" height="74" rx="7" fill="none" stroke="url(#${g})" stroke-width="2.200"/>
 <circle cx="60" cy="34" r="7.500" fill="url(#${g})" stroke="${c}"/><circle cx="60" cy="34" r="4" fill="#1c1a14"/><path d="M53.500 35Q53 29 59 27.500" stroke="${a}" stroke-width="1.200" fill="none"/>`
 +strapFront(34)+block(60,134,short(x),13,76,p.cream,'Playfair Display',(X,Y,z,t)=>T3(X,Y,z,p.cream,t,p.tint,p.dark,'Playfair Display'))+T(60,154,sizeFor(town(x).toUpperCase(),7.2,70,'Inter',.4),p.acc,town(x).toUpperCase(),'letter-spacing=".4"'))};
/* the strap passes through the eyelet */
const strapFront=y=>`<path d="M60 ${y}V${y-9}" stroke="${ink('#4A2B12')}" stroke-width="6" stroke-linecap="round"/><path d="M60 ${y-1}V${y-9}" stroke="${ink('#7A4A22')}" stroke-width="4.200" stroke-linecap="round"/>`;
const G2=x=>{const [w,g,f]=ids(3),p=pal(x),hs=holes(x),n=hs.length,D=diff(x),dark=ink('#173D32'),paper=ink('#FBF6EC'),rows=n>9?[0,9]:[0],rh=n>9?33:50,top=n>9?70:78,cw=9.6;
 const fill={3:p.acc,4:paper,5:p.tint},txt={3:ink('#26221a'),4:dark,5:'#ffffff'};
 return SVG('0 0 120 170',gloss(w)+lin(g,[[0,mix(p.c,'#ffffff',.18)],[1,p.deep]])+clip(f,'<path d="M17 63V31q0-10 10-10h66q10 0 10 10v32z"/>'),
 strap2('#26313a',30)+`<rect x="14.600" y="19.400" width="92" height="148" rx="13" fill="${p.dark}"/><rect x="14" y="18" width="92" height="148" rx="13" fill="${p.c}"/><rect x="17" y="21" width="86" height="142" rx="10" fill="${paper}"/><g clip-path="url(#${f})"><path d="M16 20h88v43H16z" fill="url(#${g})"/><g transform="translate(16 20) scale(.733 .36)">${field(p,.45)}</g><path d="M16 63h88" stroke="${p.acc}" stroke-width="2"/></g><rect x="47" y="25" width="26" height="7.500" rx="3.700" fill="${p.dark}"/><path d="M48 31.500q12 1.600 24 0" stroke="#fff" stroke-opacity=".5" fill="none" stroke-width=".8"/>`
 +strapHook()+block(60,48,short(x),12.5,80,p.cream,'Playfair Display',(X,Y,z,t)=>T3(X,Y,z,p.cream,t,p.tint,p.dark,'Playfair Display'))
 +rows.map((o,r)=>{const y=top+r*rh;return hs.slice(o,o+9).map((h,i)=>{const X=60+(i-4)*cw,q=Math.max(3,Math.min(5,h.par)),bh=2+9*D[o+i];return `<rect x="${X-cw/2+.5}" y="${y}" width="${cw-1}" height="14" rx="1.600" fill="${fill[q]}" stroke="${dark}" stroke-opacity=".35" stroke-width=".6"/><rect x="${X-cw/2+1.600}" y="${y+27.500-bh}" width="${cw-3.200}" height="${bh}" rx=".8" fill="${o+i+1===hardest(x)?ink('#8A2F1C'):p.c}" opacity="${.45+.55*D[o+i]}"/>`+T(X,y+10.400,9.6,txt[q],h.par)}).join('')}).join('')
 +`<path d="M24 138.500h72" stroke="${ink('#B39556')}" stroke-width=".8"/>`+T(40,153,15,dark,parTotal(x),'','Playfair Display')+T(40,160,5.4,ink('#6A6E64'),'PAR')+(x.course.year?T(80,153,15,dark,x.course.year,'','Playfair Display')+T(80,160,5.4,ink('#6A6E64'),'OPENED'):T(80,153,15,dark,x.course.state,'','Playfair Display')+T(80,160,5.4,ink('#6A6E64'),`${n} HOLES`))
 +`<path d="M17 60V31q0-10 10-10h44Q34 34 17 90z" fill="url(#${w})" opacity=".55"/>`)};
const strapHook=()=>`<path d="M60 30V22" stroke="${ink('#10171b')}" stroke-width="6" stroke-linecap="round"/><path d="M60 29V22" stroke="${ink('#3b4a55')}" stroke-width="3.800" stroke-linecap="round"/>`;

/* ── patch: embroidered ── */
const shield='M12 14Q36 13 60 6Q84 13 108 14V76Q105 113 60 132Q15 113 12 76Z';
/* overlocked edge: thick cord, dark gaps between the wraps, a light line along the top of the cord */
const cord=(path,c)=>`<path d="${path}" fill="none" stroke="${mix(c,'#000000',.5)}" stroke-width="10.500" stroke-linejoin="round" transform="translate(.4 .9)"/><path d="${path}" fill="none" stroke="${c}" stroke-width="9.500" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="${mix(c,'#000000',.42)}" stroke-width="9.500" stroke-dasharray=".7 1.500"/><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.400" stroke-dasharray="1.500 .7" transform="translate(-1 -1.100)"/>`;
const sewn=(path,c,hi,w=1.7)=>`<path d="${path}" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="${w}" stroke-dasharray="4 1.800" transform="translate(.3 .8)"/><path d="${path}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="4 1.800"/>`;
const twill=(p)=>`<path d="${TWILL}" stroke="#000" stroke-opacity=".17" stroke-width=".9"/><path d="${TWILL}" stroke="#fff" stroke-opacity=".12" stroke-width=".6" transform="translate(1.100 0)"/>`;
const satin=o=>`<path d="${SATIN}" stroke="#fff" stroke-opacity="${o}" stroke-width=".6"/><path d="${SATIN}" stroke="#000" stroke-opacity="${o*.7}" stroke-width=".5" transform="translate(.9 0)"/>`;
const H1=x=>{const [s,w]=ids(2),p=pal(x),n=x.hole||par5(x),win='M20 42H100V76Q97 104 60 121Q23 104 20 76Z';
 const art=M(x)?hole2(x,holeNo(x,n),{cx:60,cy:71,w:70,h:52,tilt:.98,sew:1}):star(x,60,71,36,starInk(p),n);
 return SVG('0 0 120 140',clip(s,`<path d="${shield}"/>`)+clip(w,`<path d="${win}"/>`),
 `<path d="${shield}" fill="${p.deep}"/><g clip-path="url(#${s})"><path d="M0 0h120v41H0z" fill="${p.deep}"/><path d="M0 41h120v100H0z" fill="${p.c}"/>${`<g clip-path="url(#${w})">${field(p,.4)}</g>`}${twill()}<path d="M0 41h120" stroke="${p.acc}" stroke-width="2.600"/><path d="M0 41h120" stroke="#000" stroke-opacity=".3" stroke-width="2.600" stroke-dasharray=".6 1.200"/><g clip-path="url(#${w})">${art}${satin(.16)}</g></g>`
 +cord(shield,p.acc)+block(60,28.2,short(x).toUpperCase().replace(/&AMP;/g,'&amp;'),11.6,76,p.cream,'Inter',(X,Y,z,t)=>T(X+.4,Y+.8,z,p.dark,t)+T(X,Y,z,p.cream,t))
 +`<circle cx="60" cy="114" r="14.500" fill="#000" opacity=".3" transform="translate(.5 1.200)"/><circle cx="60" cy="114" r="14" fill="${p.acc}"/><circle cx="60" cy="114" r="13" fill="none" stroke="${mix(p.acc,'#000000',.4)}" stroke-width="2.600" stroke-dasharray=".7 1.300"/><circle cx="60" cy="114" r="11.300" fill="${p.deep}"/>`+T(60,119,15,p.cream,n,'','Playfair Display'))};
const ring2='M60 6a54 54 0 1 1-.01 0Z';
const H2=x=>{const [s,t,b]=ids(3),p=pal(x),n=short(x).toUpperCase().replace(/&AMP;/g,'&amp;'),c=crest(x,p),tn=town(x).toUpperCase();
 const face=M(x)?course2(x,60,60,53,53,{edge:p.dark,rough:mix(p.c,p.pale,.7),fair:p.cream,line:p.deep,green:p.acc,water:ink('#7DBBD6')},{dot:4}).svg:c?`<g transform="translate(60 60) scale(.79) translate(-60 -60)">${c}</g>`:guilloche(x,60,60,34,p.acc,.7)+`<circle cx="60" cy="60" r="21" fill="${p.deep}"/>`+mono(x,60,60,29,p);
 return SVG('0 0 120 120',clip(s,'<circle cx="60" cy="60" r="34"/>')+arcTop(t,60,60,39,112)+arcBot(b,60,60,45,60),
 `<circle cx="60" cy="60" r="55" fill="${p.deep}"/><circle cx="60" cy="60" r="35" fill="${p.c}"/><g clip-path="url(#${s})">${field(p,.45)}${twill()}${face}${satin(.13)}</g><circle cx="60" cy="60" r="35.200" fill="none" stroke="${p.acc}" stroke-width="2.200"/><circle cx="60" cy="60" r="35.200" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.200" stroke-dasharray=".6 1.200"/>`+cord(ring2,p.acc)
 +move(onArc(t,sizeFor(n,9.6,140,'Inter',.5),p.dark,n,.5),.3,.8)+onArc(t,sizeFor(n,9.6,140,'Inter',.5),p.cream,n,.5)+onArc(b,sizeFor(tn,6.6,84,'Inter',.6),p.acc,tn,.6))};

/* ── pin: enamel ── */
const flagP='M31 17Q52 8 73 18T114 17V84Q93 93 73 84T31 85Z';
const I1=x=>{const [g,r,e,f,s]=ids(5),p=pal(x),n=x.hole||hardest(x),[a,k,c]=mt('gold'),D=mix(p.c,p.pale,.34);
 const P=M(x)&&proj(x.map),h=M(x)&&holeNo(x,n),gr=h&&h.green&&h.green.map(P);let back;
 if(gr){const z=box(gr,73,44,64,58),q=d(thin(gr.map(z),1),1);back=[22,12,0].map((w,i)=>`<path d="${q}" fill="${mix(p.c,p.pale,[.12,.24,.42][i])}" stroke="${mix(p.c,p.pale,[.12,.24,.42][i])}" stroke-width="${w}" stroke-linejoin="round"/>`).join('')}
 else back=star(x,73,46,46,{3:mix(p.c,p.pale,.2),4:D,5:mix(p.c,p.pale,.5)});
 return SVG('0 0 122 150',metal(g,'gold')+metalR(r,'gold')+lin(e,[[0,'#ffffff',.3],[.22,'#ffffff',.02],[.42,'#000000',.24],[.62,'#ffffff',.16],[.82,'#000000',.12],[1,'#000000',.3]],'x1="0" y1="0" x2="1" y2=".12"')+lin(s,[[0,c],[.35,a],[.6,k],[1,c]],'x1="0" y1="0" x2="1" y2="0"')+clip(f,`<path d="${flagP}"/>`),
 `<ellipse cx="42" cy="139" rx="34" ry="8.500" fill="${c}"/><ellipse cx="42" cy="137" rx="34" ry="8.500" fill="url(#${g})"/><ellipse cx="42" cy="136.500" rx="30.500" ry="6.600" fill="${ink('#5F8F4B')}"/><ellipse cx="42" cy="136" rx="21" ry="4" fill="${ink('#B8DB80')}"/><ellipse cx="27.500" cy="136" rx="5.500" ry="1.900" fill="#1c1a14"/>
 <rect x="24" y="8" width="7" height="128.500" rx="3" fill="url(#${s})" stroke="${c}" stroke-width=".8"/><circle cx="27.500" cy="8.500" r="6.500" fill="url(#${g})" stroke="${c}"/><circle cx="25.500" cy="6.500" r="1.800" fill="#fff" opacity=".8"/>
 <path d="${flagP}" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round" transform="translate(.5 1)"/><path d="${flagP}" fill="${p.c}" stroke="url(#${g})" stroke-width="6.500" stroke-linejoin="round"/><g clip-path="url(#${f})">${back}<rect x="28" y="6" width="90" height="86" fill="url(#${e})"/></g><path d="${flagP}" fill="none" stroke="${c}" stroke-width=".9"/>`
 +(two=>T3(73,two?50:56,two?36:40,p.cream,n,'#ffffff',p.dark,'Playfair Display'))(lines(short(x).toUpperCase(),9.5,72,'Inter')[0].length>1)+move(block(73,70.5,short(x).toUpperCase().replace(/&AMP;/g,'&amp;'),9.5,72,p.cream,'Inter',(X,Y,z,t)=>T(X+.4,Y+.7,z,p.dark,t)+T(X,Y,z,p.cream,t)),0,0))};
const dia='M60 5Q65 5 69 9L111 51Q120 60 111 69L69 111Q60 120 51 111L9 69Q0 60 9 51L51 9Q55 5 60 5Z';
const I2=x=>{const [g,r,e,f,w]=ids(5),p=pal(x),n=x.hole||hardest(x),c=mt('gold')[2],h=M(x)&&holeNo(x,n);
 return SVG('-2 0 124 124',metal(g,'gold')+metalR(r,'gold')+enamel(e,p)+gloss(w)+clip(f,`<path d="${dia}"/>`),
 `<path d="${dia}" fill="${c}" stroke="${c}" stroke-width="5" transform="translate(.6 2)" stroke-linejoin="round"/><g clip-path="url(#${f})"><path d="${dia}" fill="url(#${e})"/>${h?green2(x,h,p,{cx:60,cy:50,r:42}):`<path d="${ray(16,60,54,90)}" fill="${p.deep}" opacity=".5"/>`+star(x,60,52,43,starInk(p),n)}<path d="M9 60L60 9L74 23Q30 34 22 73Z" fill="url(#${w})" opacity=".7"/></g>
 <path d="${dia}" fill="none" stroke="url(#${g})" stroke-width="6" stroke-linejoin="round"/><path d="${dia}" fill="none" stroke="url(#${r})" stroke-width="1.600" transform="translate(60 60) scale(.955) translate(-60 -60)"/>
 <circle cx="60.500" cy="99.200" r="16.500" fill="${c}"/><circle cx="60" cy="98" r="16" fill="url(#${g})"/><circle cx="60" cy="98" r="13" fill="${p.deep}" stroke="url(#${r})" stroke-width="1.400"/>`+T(60,103.600,16.500,p.cream,n,'','Playfair Display'))};

/* ── framed scorecard ── */
const scores=x=>holes(x).map((h,i)=>x.scores?x.scores[i]??null:null);
const sum=a=>a.reduce((p,q)=>p+q,0);
/* two ruled nines with Out and In; birdies circled, bogeys boxed */
const card2=(x,X0,y0,w,rh,c)=>{const hs=holes(x),sc=scores(x),cw=w/10;return (hs.length>9?[0,9]:[0]).map((o,r)=>{const y=y0+r*rh,H=hs.slice(o,o+9),S=sc.slice(o,o+9),at=i=>X0+cw*(i+.5);
 return `<rect x="${X0}" y="${y}" width="${w}" height="8" fill="${c.head}"/><path d="M${X0} ${y+8}h${w}M${X0} ${y+15.500}h${w}M${X0} ${y+28}h${w}${H.map((_,i)=>`M${X0+cw*(i+1)} ${y+8}v20`).join('')}" stroke="${c.rule}" stroke-width=".5"/>`
 +H.map((h,i)=>T(at(i),y+5.900,5.6,c.on,o+i+1)+T(at(i),y+13.800,5.6,c.mute,h.par)+(S[i]!=null&&S[i]<h.par?`<circle cx="${at(i)}" cy="${y+21.800}" r="5.200" fill="${c.gold}" fill-opacity=".45" stroke="${c.red}" stroke-width=".8"/>`:S[i]>h.par?`<rect x="${at(i)-4.300}" y="${y+17.600}" width="8.600" height="8.600" fill="none" stroke="${c.mute}" stroke-opacity=".55" stroke-width=".6"/>`:'')+T(at(i),y+25.400,11.5,c.ink,S[i]??'','','Caveat')).join('')
 +T(at(9),y+5.900,4.6,c.on,o?'IN':'OUT')+T(at(9),y+13.800,5.6,c.mute,sum(H.map(h=>h.par)))+T(at(9),y+25.400,11.5,c.ink,S.every(v=>v!=null)?sum(S):'','','Caveat')}).join('')};
const frame=(W,H,t,c,ids4)=>{const [a,b,k,e]=ids4,q=[[`M0 0H${W}L${W-t} ${t}H${t}Z`,a],[`M0 0V${H}L${t} ${H-t}V${t}Z`,b],[`M${W} 0V${H}L${W-t} ${H-t}V${t}Z`,k],[`M0 ${H}H${W}L${W-t} ${H-t}H${t}Z`,e]];
 return [lin(a,[[0,c[1]],[.35,c[0]],[.75,c[1]],[1,c[3]]],'x1="0" y1="0" x2="0" y2="1"')+lin(b,[[0,c[1]],[.35,c[0]],[.75,c[2]],[1,c[3]]],'x1="0" y1="0" x2="1" y2="0"')+lin(k,[[0,c[2]],[.3,c[1]],[.7,c[3]],[1,c[2]]],'x1="0" y1="0" x2="1" y2="0"')+lin(e,[[0,c[2]],[.3,c[1]],[.7,c[3]],[1,c[2]]],'x1="0" y1="0" x2="0" y2="1"'),
 q.map(([d,u])=>`<path d="${d}" fill="url(#${u})"/>`).join('')+`<path d="M0 0L${t} ${t}M${W} 0L${W-t} ${t}M0 ${H}L${t} ${H-t}M${W} ${H}L${W-t} ${H-t}" stroke="${c[3]}" stroke-width=".7"/>`]};
const WOOD=['#A87447','#7E4E29','#5E3719','#3A200D'],GREEN=['#3C6B58','#214C3E','#143529','#0A1F18'];
const woodGrain=(W,H,t,c)=>`<path d="${[2.5,4.6,7].map((y,i)=>`M4 ${y}q${W/4} ${1.6-i} ${W/2} 0t${W/2-8} 0M4 ${H-y}q${W/3} ${-1.4+i} ${W/2} 0t${W/2-8} 0M${y} 8q${1.500-i} ${H/4} 0 ${H/2}t0 ${H/2-16}M${W-y} 8q${-1.500+i} ${H/4} 0 ${H/2}t0 ${H/2-16}`).join('')}" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width=".6"/>`;
const cc=()=>({head:ink('#173D32'),on:ink('#FBF6EC'),rule:ink('#C9BD9F'),mute:ink('#6A6E64'),ink:ink('#23405E'),red:ink('#B8452F'),gold:ink('#E4C877')});
const glass=(u,x,y,w,h)=>`<path d="M${x} ${y}h${w*.62}L${x} ${y+h*.52}z" fill="url(#${u})" opacity=".3"/>`;
const inset=(x,y,w,h)=>`<path d="M${x} ${y+h}V${y}h${w}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="3"/><path d="M${x} ${y+h}V${y}h${w}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.200"/>`;
/* two-line names stay above the small line under them */
const titled=(n,y,dk,extra='')=>{const two=lines(n,14.5,106,'Playfair Display')[0].length>1;return block(75,two?y-.6:y,n,two?12:14.5,106,dk,'Playfair Display',(X,Y,z,t)=>T(X,Y,z,dk,t,extra,'Playfair Display'))};
const F1=x=>{const [a,b,c,d2,w,q,g]=ids(7),p=pal(x),C=cc(),n=short(x),nine=holes(x).length<10,W=150,H=184,pap=ink('#F8F0DC'),dk=ink('#2F2A20'),wood=WOOD.map(ink),[df,fr]=frame(W,H,10,wood,[a,b,c,d2]);
 const Y=nine?86:112,hh=nine?64:38;
 return SVG(`0 0 ${W} ${H}`,df+gloss(w)+metal(g,'gold')+clip(q,`<rect x="19" y="${Y}" width="112" height="${hh}"/>`),
 `${fr}${woodGrain(W,H,10,wood[3])}<rect x="10" y="10" width="130" height="164" fill="${p.c}"/>${inset(11,11,128,162)}<rect x="15" y="15" width="120" height="154" fill="url(#${g})"/><rect x="16.500" y="16.500" width="117" height="151" fill="${pap}"/>`
 +titled(n,27.5,dk,'font-style="italic"')+T(75,43.5,sizeFor(town(x).toUpperCase(),5.8,100,'Inter',.8),C.mute,town(x).toUpperCase(),'letter-spacing=".8"')
 +card2(x,19,48,112,31,C)+`<g clip-path="url(#${q})">${hills(x,19,Y,112,hh,{far:pap,near:pap,ink:dk,edge:dk},{engrave:1,flag:.95})}</g><path d="M19 ${Y+hh}h112" stroke="${dk}" stroke-width=".8"/>`
 +T(75,163,11.5,C.ink,x.best||'','','Caveat')+glass(w,15,15,120,154))};
const F2=x=>{const [a,b,c,d2,w,q]=ids(6),p=pal(x),C=cc(),n=short(x),nine=holes(x).length<10,W=150,H=224,pap=ink('#F2EAD6'),dk=ink('#2F3A31'),gr=GREEN.map(ink),[df,fr]=frame(W,H,10,gr,[a,b,c,d2]),hh=nine?122:92,m=M(x)&&course2(x,75,51+hh/2,104,hh-8,{edge:ink('#6B7A58'),rough:ink('#C9D3A4'),fair:ink('#8DB266'),line:ink('#FBF6EC'),green:ink('#2F5B3C'),water:ink('#7FB3CC'),num:'#ffffff'},{flat:1,dot:6.4,numbers:1});
 const first=(x.course.architect||'').split(/,| and | & /)[0].trim(),by=[first&&first.length<26?first:'',x.course.year||''].filter(Boolean).join(' · ').toUpperCase()||`PAR ${parTotal(x)}`;
 const y=52+hh+4;
 return SVG(`0 0 ${W} ${H}`,df+gloss(w)+clip(q,`<rect x="17" y="47" width="116" height="${hh+7}"/>`),
 `${fr}<rect x="10" y="10" width="130" height="204" fill="${ink('#D9C48A')}"/><rect x="11.500" y="11.500" width="127" height="201" fill="${pap}"/>${inset(11.500,11.500,127,201)}<rect x="16" y="16" width="118" height="192" fill="none" stroke="${ink('#B39556')}" stroke-width=".7"/>`
 +titled(n,27.5,dk)+T(75,43.5,sizeFor(by,5.6,90,'Inter',.7),C.mute,by,'letter-spacing=".7"')
 +(m?`<g clip-path="url(#${q})">${m.svg}</g><g transform="translate(127.500 41.500) rotate(${m.north})"><path d="M0-5L2.600 4L0 2.200L-2.600 4Z" fill="${dk}"/></g>`:star(x,75,51+hh/2,hh/2-1,{3:ink('#D9B45B'),4:ink('#8FAE72'),5:ink('#3F6B4A')},hardest(x))+`<circle cx="75" cy="${51+hh/2}" r="${hh*.17}" fill="${pap}" stroke="${dk}" stroke-width=".8"/>`+T(75,51+hh/2+hh*.03,hh*.17,dk,parTotal(x),'','Playfair Display')+T(75,51+hh/2+hh*.1,5,C.mute,'PAR'))
 +card2(x,19,y,112,31,C)+glass(w,11,11,127,201))};


const DRAWS={M:marker,M2,P1,G1,H1,H2,I1,I2,F1,F2};
const LOOKS={'ball-marker':['M','M2'],'pitch-marker':['P1'],'bag-tag':['G1'],patch:['H1','H2'],pin:['I1','I2'],'framed-scorecard':['F1','F2']};
/* one look per kind, picked from the course id, so a course never changes. The lab's type names seed the pick. */
const SEED={'ball-marker':'marker','pitch-marker':'pitch','bag-tag':'tag',patch:'patch',pin:'pin','framed-scorecard':'frame'};
const look=(id,kind)=>{const l=LOOKS[kind];return l[[...(id+SEED[kind])].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7)%l.length]};
// react-native-svg on iOS doesn't centre text on a path, so measure it and start where centred text would.
function centred(svg){
 const len={};
 for(const [,id,x1,y1,r,large,x2,y2] of svg.matchAll(/<path id="(\w+)" d="M([\d.-]+) ([\d.-]+)A([\d.-]+) [\d.-]+ 0 ([01]) [01] ([\d.-]+) ([\d.-]+)"\/>/g)){
  const a=2*Math.asin(Math.min(1,Math.hypot(x2-x1,y2-y1)/(2*r)));len[id]=r*(large==='1'?2*Math.PI-a:a)}
 return svg.replace(/(<text ([^>]*)><textPath href="#(\w+)") startOffset="50%" text-anchor="middle">([^<]*)</g,(m,open,attrs,id,text)=>{
  if(!len[id])return m;
  const size=+/font-size="([\d.]+)"/.exec(attrs)[1],ls=+(/letter-spacing="([\d.]+)"/.exec(attrs)?.[1]??0),n=text.replace(/&amp;/g,'&').length;
  return open+' startOffset="'+Math.max(0,(len[id]-tw(text,'Inter')*size-ls*(n-1))/2).toFixed(1)+'" text-anchor="start">'+text+'<'});
}
/* The app loads fonts by face name. It has no handwriting font, so Caveat and italics use the Playfair italic. */
const faces=svg=>svg.replace(/font-family="([^"]+)" font-weight="700"([^>]*)/g,(_,f,rest)=>{
 const italic=f==='Caveat'||rest.includes('font-style="italic"');
 return 'font-family="'+(italic?'PlayfairDisplay_400Regular_Italic':f==='Inter'?'Inter_700Bold':'PlayfairDisplay_700Bold')+'"'+rest.replace(' font-style="italic"','')});
/* The map source lists some shapes twice, wound opposite ways, which would cancel out when joined in one path. */
const area=s=>s.reduce((a,p,i)=>{const q=s[(i+1)%s.length];return a+(p[0]-s[0][0])*(q[1]-s[0][1])-(q[0]-s[0][0])*(p[1]-s[0][1])},0);
const rings=list=>[...new Map((list||[]).filter(s=>s.length>2).map(s=>area(s)<0?[...s].reverse():s).map(s=>[s.map(String).sort()[0]+s.length+Math.round(area(s)*1e9),s])).values()];
const cleaned=new WeakMap();
const clean=map=>{let c=cleaned.get(map);if(!c){c={holes:map.holes.filter(h=>h.line&&h.line.length>1&&h.greenCenter).map(h=>({number:h.number,line:h.line,green:h.green,greenCenter:h.greenCenter,tees:h.tees||[],fairways:rings(h.fairways),bunkers:rings(h.bunkers),water:rings(h.water)}))};cleaned.set(map,c)}return c};
const BAD=/NaN|undefined|Infinity|\[object/;
/**
 * One collectible as SVG text. With no map, or one too thin to draw from, the course gets its card and name art.
 * course: {name, city, state, architect?, year?, holes:[{par, handicap}]}
 */
export function draw(kind,id,course,{map,rim='base',locked=false,scores,best,hole}={}){
 const x={id,course,scores,best,hole};x.slot=hash(x);
 const paint=m=>{tier=rim;blank=locked;return faces(centred(DRAWS[look(id,kind)]({...x,map:m})))};
 if(map){try{const m=clean(map);if(m.holes.length){const svg=paint(m);if(!BAD.test(svg))return svg}}catch(e){}}
 return paint(undefined);
}
