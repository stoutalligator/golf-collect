import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

describe('the tools site copies', () => {
  it('has the app’s current collectible drawings (node scripts/art/build-tool-kit.mjs)', () => {
    expect(read('../assets/kit.js').endsWith(read('../../../src/components/collectibles/kit.js'))).toBe(true);
  });
});
