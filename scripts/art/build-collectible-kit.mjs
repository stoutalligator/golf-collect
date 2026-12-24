// node scripts/art/build-collectible-kit.mjs : writes src/components/collectibles/kit.js, the drawings of every course
// collectible, from the design lab in docs/brand/collectible-mocks (change a design there, then run this). The lab draws
// made-up scores and a fixed date; the swaps below put the player's in.
import fs from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const mock = 'docs/brand/collectible-mocks/';
const base = read(mock + 'shared.js').split('/* coin:')[0];
const shared = read(mock + 'shared-v2.js');
const tpl = read(mock + 'template-v2.html');
let types = tpl.slice(tpl.indexOf('const ids='), tpl.indexOf('/* ── page ── */'));

const swap = (from, to) => {
  if (!types.includes(from)) throw new Error(`the lab changed; not found: ${from}`);
  types = types.replace(from, () => to);
};
// A piece earned on a named hole draws that hole, not the one the lab picks.
swap('n=par5(x),win=', 'n=x.hole||par5(x),win=');
swap('const I1=x=>{const [g,r,e,f,s]=ids(5),p=pal(x),n=hardest(x),', 'const I1=x=>{const [g,r,e,f,s]=ids(5),p=pal(x),n=x.hole||hardest(x),');
swap('const I2=x=>{const [g,r,e,f,w]=ids(5),p=pal(x),n=hardest(x),', 'const I2=x=>{const [g,r,e,f,w]=ids(5),p=pal(x),n=x.hole||hardest(x),');
swap('const scores=x=>holes(x).map((h,i)=>h.par+[0,1,0,-1,1,0,2,0,1][(hash(x)+i*5)%9]);', 'const scores=x=>holes(x).map((h,i)=>x.scores?x.scores[i]??null:null);');
swap('(S[i]<h.par?', '(S[i]!=null&&S[i]<h.par?');
swap("y+25.400,11.5,c.ink,S[i],'','Caveat')", "y+25.400,11.5,c.ink,S[i]??'','','Caveat')");
swap('y+25.400,11.5,c.ink,sum(S),', "y+25.400,11.5,c.ink,S.every(v=>v!=null)?sum(S):'',");
swap('tot=sum(scores(x)),', '');
swap('`Best ${tot} · Dec 2026`', "x.best||''");

const out = `/* eslint-disable */
// Written by scripts/art/build-collectible-kit.mjs from the design lab (docs/brand/collectible-mocks). Don't edit.
${base}${shared}
let mapped=true;const M=x=>mapped&&x.map;
/* a course's marker before it has earned a tier */
METAL.base=['#FBF6EA','#D9CFB8','#8E8268'];
${types}
const DRAWS={M:marker,M2,P1,G1,H1,H2,I1,I2,F1,F2};
const LOOKS={'ball-marker':['M','M2'],'pitch-marker':['P1'],'bag-tag':['G1'],patch:['H1','H2'],pin:['I1','I2'],'framed-scorecard':['F1','F2']};
/* one look per kind, picked from the course id, so a course never changes. The lab's type names seed the pick. */
const SEED={'ball-marker':'marker','pitch-marker':'pitch','bag-tag':'tag',patch:'patch',pin:'pin','framed-scorecard':'frame'};
const look=(id,kind)=>{const l=LOOKS[kind];return l[[...(id+SEED[kind])].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7)%l.length]};
// react-native-svg on iOS doesn't centre text on a path, so measure it and start where centred text would.
function centred(svg){
 const len={};
 for(const [,id,x1,y1,r,large,x2,y2] of svg.matchAll(/<path id="(\\w+)" d="M([\\d.-]+) ([\\d.-]+)A([\\d.-]+) [\\d.-]+ 0 ([01]) [01] ([\\d.-]+) ([\\d.-]+)"\\/>/g)){
  const a=2*Math.asin(Math.min(1,Math.hypot(x2-x1,y2-y1)/(2*r)));len[id]=r*(large==='1'?2*Math.PI-a:a)}
 return svg.replace(/(<text ([^>]*)><textPath href="#(\\w+)") startOffset="50%" text-anchor="middle">([^<]*)</g,(m,open,attrs,id,text)=>{
  if(!len[id])return m;
  const size=+/font-size="([\\d.]+)"/.exec(attrs)[1],ls=+(/letter-spacing="([\\d.]+)"/.exec(attrs)?.[1]??0),n=text.replace(/&amp;/g,'&').length;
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
const BAD=/NaN|undefined|Infinity|\\[object/;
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
`;
fs.writeFileSync(new URL('src/components/collectibles/kit.js', root), out);
console.log('kit.js', (out.length / 1024).toFixed(1), 'KB');
