// node build-preview.mjs : feeds the in-app collectibles trial (src/app/collectibles-preview.tsx) from the v2 mock, so
// the phone draws exactly what the lab draws. The drawing code goes into collectible-kit.js as it is. The only part that
// needs a course's map (hole2, green2, course2) is run here for each of 30 courses and recorded; the phone replays it.
// Temporary, like the screen.
import fs from 'node:fs';
import zlib from 'node:zlib';
const root = new URL('../../../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read(f));
const mock = 'docs/brand/collectible-mocks/';
const base = read(mock + 'shared.js').split('/* coin:')[0];
const shared = read(mock + 'shared-v2.js');
const tpl = read(mock + 'template-v2.html');
const calls = /\b(hole2|green2|course2|sig2|greenPick|holeNo|proj)\(/g;
const types = tpl.slice(tpl.indexOf('const ids='), tpl.indexOf('/* ── page ── */')).replace(calls, '$1_(');
// Everything both sides share. `MAP` answers the map calls: real geometry here, the recording on the phone.
const body = `${base}${shared}
let mapped=true;const M=x=>mapped&&x.map;
const {hole2_,green2_,course2_,sig2_,greenPick_,holeNo_,proj_}=MAP({hole2,green2,course2,sig2,greenPick,holeNo,proj});
${types}
const DRAWS={M:marker,M2,P1,G1,H1,H2,I1,I2,F1,F2};
/** The lab's rule: each course gets one look per type, picked from its id. */
const look=(id,type,looks)=>looks[[...(id+type)].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7)%looks.length];
const LOOKS={marker:['M','M2'],pitch:['P1'],tag:['G1'],patch:['H1','H2'],pin:['I1','I2'],frame:['F1','F2']};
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
return {look,LOOKS,draw:(code,x,rim)=>{tier=rim;blank=false;return faces(centred(DRAWS[code](x)))},seed:n=>{uid=n}};
`;

// The source lists some shapes twice, wound opposite ways, which would cancel out when joined in one path.
const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
const area = (s) => s.reduce((a, p, i) => { const q = s[(i + 1) % s.length]; return a + (p[0] - s[0][0]) * (q[1] - s[0][1]) - (q[0] - s[0][0]) * (p[1] - s[0][1]); }, 0);
const rings = (list) => [...new Map(round(list).map((s) => (area(s) < 0 ? [...s].reverse() : s)).map((s) => [s.map(String).sort()[0] + s.length + Math.round(area(s) * 1e9), s])).values()];
const clean = (map) => ({ holes: map.holes.map((h) => ({ number: h.number, line: round(h.line), green: h.green && round(h.green), greenCenter: round(h.greenCenter), tees: round(h.tees), fairways: rings(h.fairways), bunkers: rings(h.bunkers), water: rings(h.water) })) });

const env = Object.fromEntries(read('.env').split('\n').filter((l) => l.startsWith('EXPO_PUBLIC_SUPABASE_URL=')).map((l) => l.split('=')));
const maps = json('src/data/hole-maps/maps.json');
const list = (j) => (Array.isArray(j) ? j : (j.courses ?? Object.values(j)));
const states = {};
const state = (s) => (states[s] ??= list(json(`data/courses/${s}.json`)).sort((a, b) => (a.id < b.id ? -1 : 1)));
const ct = state('ct').filter((c) => c.holes.length === 18);
const named = [['ct', 'shennecossett'], ['ct', 'keney-park'], ['ct', 'gillette-ridge'], ['ct', 'wintonbury-hills'], ['ct', 'tpc-river-highlands'], ['ca', 'torrey-pines-north-course'], ['sc', 'kiawah-island-club-river-course'], ['or', 'bandon-trails']]
  .map(([s, id]) => state(s).find((c) => c.id === id)).filter(Boolean);
const chosen = [...new Map([...named, ...ct.filter((c) => maps[c.id]).slice(0, 17), ...ct.filter((c) => !maps[c.id]).slice(0, 30)].map((c) => [c.id, c])).values()].slice(0, 30);

// Recording: run the real map functions and keep what they returned, per course and look.
let current;
const record = (real) => {
  const keep = (name) => (...a) => { const r = real[name](...a); current.push(r); return r; };
  return { hole2_: keep('hole2'), green2_: keep('green2'), course2_: keep('course2'), sig2_: real.sig2, greenPick_: real.greenPick, holeNo_: real.holeNo, proj_: real.proj };
};
const tools = new Function('MAP', body)(record);
const geo = new Function(`${base}${shared}\nreturn {proj,holeNo,hardest};`)();

const out = [];
const bytes = [];
let n = 0;
for (const c of chosen) {
  const x = {
    id: c.id, slot: state(c.state.toLowerCase()).findIndex((s) => s.id === c.id),
    course: { name: c.name, city: c.city, state: c.state, architect: c.architect, year: c.yearOpened, holes: c.holes.map((h) => ({ par: h.par, handicap: h.handicap })) },
  };
  let map;
  if (maps[c.id]) {
    const res = await fetch(`${env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/hole-maps/${maps[c.id]}`);
    if (!res.ok) throw new Error(`${c.id}: HTTP ${res.status}`);
    map = clean(await res.json());
    // The flagstick pin draws the hardest hole's green itself: keep that outline, projected.
    const green = geo.holeNo({ ...x, map }, geo.hardest(x)).green?.map(geo.proj(map));
    if (green) x.green = green.map((q) => [Math.round((q[0] - green[0][0]) * 10) / 10, Math.round((q[1] - green[0][1]) * 10) / 10]);
    x.calls = {};
  }
  for (const [type, looks] of Object.entries(tools.LOOKS)) {
    const code = tools.look(x.id, type, looks);
    current = [];
    tools.seed(1000 * (100 + n++));
    const svg = tools.draw(code, map ? { ...x, map } : x, 'gold');
    if (/undefined|NaN/.test(svg)) throw new Error(`${c.id} ${code}: bad drawing`);
    if (map) x.calls[code] = current;
  }
  if (map) bytes.push(zlib.gzipSync(JSON.stringify([x.calls, x.green])).length);
  out.push(x);
}
out.sort((a, b) => a.course.name.localeCompare(b.course.name));
fs.writeFileSync(new URL('src/data/preview/collectible-art.json', root), JSON.stringify(out));
fs.writeFileSync(new URL('src/components/preview/collectible-kit.js', root), `/* eslint-disable */
// Written by docs/brand/collectible-mocks/build-preview.mjs from the v2 mock. Don't edit; temporary.
let queue=[],green;
const next=()=>queue.shift();
const replay=()=>({hole2_:next,green2_:next,course2_:next,sig2_:()=>null,greenPick_:()=>null,holeNo_:()=>({green}),proj_:()=>p=>p});
const make=(MAP)=>{
${body}};
const kit=make(replay);
export const LOOKS=kit.LOOKS,look=kit.look;
/** One collectible as SVG text. \`x\` is a row of collectible-art.json. */
export function draw(code,x,rim){queue=x.calls?[...(x.calls[code]||[])]:[];green=x.green;return kit.draw(code,{...x,map:x.calls?true:undefined},rim)}
`);
// The phone's copy must draw every item too.
const phone = await import('data:text/javascript,' + encodeURIComponent(fs.readFileSync(new URL('src/components/preview/collectible-kit.js', root), 'utf8')));
for (const x of out) for (const [type, looks] of Object.entries(phone.LOOKS)) {
  const svg = phone.draw(phone.look(x.id, type, looks), x, 'silver');
  if (/undefined|NaN|\[object/.test(svg)) throw new Error(`phone ${x.id} ${type}: bad drawing`);
}
const kb = (v) => (v / 1024).toFixed(1);
bytes.sort((a, b) => a - b);
console.log(`${out.length} courses, ${bytes.length} with maps; all six items drew. Art per course, compressed: ${kb(bytes[bytes.length >> 1])} KB median, ${kb(bytes.at(-1))} KB max.`);
console.log('files', kb(fs.statSync(new URL('src/data/preview/collectible-art.json', root)).size), 'KB art,', kb(fs.statSync(new URL('src/components/preview/collectible-kit.js', root)).size), 'KB code');
