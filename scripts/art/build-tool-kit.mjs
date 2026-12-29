// node scripts/art/build-tool-kit.mjs : copies what the tools site needs to draw a course's assets the way the app does
// (it deploys from tools/art-upload alone, so it can't import from src): the collectible drawings, the hole map math
// and the fonts they're lettered in. Run it after changing either source.
import fs from 'node:fs';
import ts from 'typescript';

const root = new URL('../../', import.meta.url);
const out = new URL('tools/art-upload/assets/', root);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const note = (from) => `// Copied from ${from} by scripts/art/build-tool-kit.mjs. Don't edit.\n`;

fs.writeFileSync(new URL('kit.js', out), note('src/components/collectibles/kit.js') + read('src/components/collectibles/kit.js'));
const holeMap = ts.transpileModule(read('src/domain/holeMap.ts'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } });
fs.writeFileSync(new URL('holemap.js', out), note('src/domain/holeMap.ts') + holeMap.outputText.replace(/\r\n/g, '\n'));
for (const [family, file] of [['playfair-display', '700Bold/PlayfairDisplay_700Bold'], ['playfair-display', '400Regular_Italic/PlayfairDisplay_400Regular_Italic'], ['inter', '700Bold/Inter_700Bold']]) {
  fs.copyFileSync(new URL(`node_modules/@expo-google-fonts/${family}/${file}.ttf`, root), new URL(`fonts/${file.split('/')[1]}.ttf`, out));
}
console.log('tools/art-upload/assets: kit.js, holemap.js, fonts');
