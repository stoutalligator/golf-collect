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
/* coin: metal rim, lettering round it, content clipped to the face */
function coin(name,town,face,bg){
 const u='c'+(uid++),[a,b,c]=METAL[tier];
 const short=name.replace(/ (Golf )?(Course|Club)$/,'').replace(/ Golf( &| and)? Country Club$/,'').toUpperCase();
 const size=Math.min(8.4,150/short.length);
 return `<svg viewBox="0 0 120 120"><defs><linearGradient id="${u}m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".4" stop-color="${b}"/><stop offset=".62" stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient><clipPath id="${u}f"><circle cx="60" cy="60" r="44"/></clipPath><path id="${u}t" d="M11.500 60a48.500 48.500 0 0 1 97 0"/><path id="${u}b" d="M8.500 60a51.500 51.500 0 0 0 103 0"/></defs>
 <circle cx="60" cy="60" r="59" fill="url(#${u}m)"/><circle cx="60" cy="60" r="58" fill="none" stroke="${c}" stroke-width="1"/>
 <circle cx="60" cy="60" r="44" fill="${bg}"/><g clip-path="url(#${u}f)">${face}</g><circle cx="60" cy="60" r="44.500" fill="none" stroke="${c}" stroke-width="1.6"/>
 <text font-family="Inter" font-weight="700" font-size="${size}" fill="#1c1a14" letter-spacing=".6"><textPath href="#${u}t" startOffset="50%" text-anchor="middle">${short}</textPath></text>
 <text font-family="Inter" font-weight="700" font-size="6.200" fill="#1c1a14" letter-spacing="1"><textPath href="#${u}b" startOffset="50%" text-anchor="middle">${town.toUpperCase()}</textPath></text>
 <circle cx="9.500" cy="60" r="1.800" fill="#1c1a14"/><circle cx="110.500" cy="60" r="1.800" fill="#1c1a14"/></svg>`;
}
function holeArt(x,closeup,ground){
 const rough=ground?'#F4E3B8':'#5C8E4A';
 const P=proj(x.map),h=signature(x.map),t=P(h.line[0]),g=P(h.greenCenter);
 const turn=rot(-Math.PI/2-Math.atan2(g[1]-t[1],g[0]-t[0]));const q=p=>turn(P(p));
 const corridor=(list)=>list.map(s=>`<path d="${d(m0(s),1)}" fill="${rough}" stroke="${rough}" stroke-width="11" stroke-linejoin="round"/>`).join('');let m0;
 const all=closeup?[...(h.green||[h.greenCenter]),...h.bunkers.filter(b=>{const c=P(b[0]);return Math.hypot(c[0]-g[0],c[1]-g[1])<55}).flat()].map(q):[...h.line,...(h.green||[]),...h.fairways.flat()].map(q);
 const f=fit(all,closeup?30:39);const m=pts=>pts.map(p=>f(q(p)));m0=m;
 const poly=(list,fill,extra='')=>list.map(s=>`<path d="${d(m(s),1)}" fill="${fill}" ${extra}/>`).join('');
 return (closeup?'':`<path d="${d(m(h.line),0)}" fill="none" stroke="${rough}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>`+corridor(h.fairways))+poly(h.water,'#4E8FB0')+poly(h.fairways,'#7DAA5C')+(h.green?poly([h.green],'#A9D27F','stroke="#FBF6EC" stroke-width="1"'):'')+poly(h.bunkers,'#EAD9A6','stroke="#B89C5A" stroke-width=".5"')+(closeup?'':`<path d="${d(m(h.line),0)}" fill="none" stroke="#FBF6EC" stroke-width="1.100" stroke-dasharray="2 3" stroke-linecap="round"/>`+poly(h.tees,'#C5DDA5'))
 +(()=>{const c=f(q(h.greenCenter)),s=closeup?1.5:1;return `<path d="M${c[0]} ${c[1]}v${-14*s}" stroke="#FBF6EC" stroke-width="${1.2*s}"/><path d="M${c[0]} ${c[1]-14*s}l${9*s} ${3*s}-${9*s} ${3*s}z" fill="#D9622B"/><ellipse cx="${c[0]}" cy="${c[1]}" rx="${2*s}" ry="${1*s}" fill="#1c1a14"/>`})();
}
/* courses without a map: initials on an enamel colour of their own, and the scorecard as a ring */
const ENAMEL=['#1F5A45','#A5432F','#2A5C8E','#6B4A86','#B07A1E','#1E6E73','#7A2E45','#47602A','#33415C','#8A4B22'];
