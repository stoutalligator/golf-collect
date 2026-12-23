/* eslint-disable */
// Written by docs/brand/collectible-mocks/build-preview.mjs from the v2 mock. Don't edit; temporary.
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
 return coinBody(x,field(p,.42)+guilloche(x,60,60,43,p.pale,x.art?.22:.34)+(x.art?x.art:c||cardRing(x,60,60,39,13,p)+mono(x,60,60,31,p)),e,enamel(e,p))};
/* struck: the same coin with no enamel, everything raised in the tier metal */
const M2=x=>{const g=uidn(),[a,k,c]=mt(tier),lt=mix(c,'#000000',.35);
 return coinBody(x,guilloche(x,60,60,43,lt,.3)+(x.route?x.route.replace(/@(\w+)@/g,(_,n)=>({edge:lt,rough:mix(k,a,.5),fair:a,line:c,green:'#ffffff',water:mix(k,c,.8)})[n])
  :star(x,60,60,40,{3:a,4:mix(k,a,.4),5:'#ffffff'})+`<circle cx="60" cy="60" r="16.500" fill="${mix(k,c,.75)}" stroke="${a}" stroke-width="1.400"/>`+mono(x,60,60,18,{cream:a,pale:'#ffffff',dark:lt})),g,rad(g,[[0,mix(k,a,.35)],[.5,mix(k,c,.25)],[1,mix(k,c,.85)]]))};


const FONTS={Inter:'Inter_700Bold','Playfair Display':'PlayfairDisplay_700Bold'};
// uid is never reset: on web, gradient and clip ids are shared by the whole page.
/** The coin as SVG text. `x` is a row of marker-art.json. */
export function markerSvg(x,rim){tier=rim;blank=false;// Each course gets the hole or the whole course, picked by its id (the lab's rule).
const struck=[...(x.id+'marker')].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7)%2;
return (struck?M2:marker)(x).replace(/font-family="([^"]+)" font-weight="700"/g,(_,f)=>'font-family="'+FONTS[f]+'"')}
