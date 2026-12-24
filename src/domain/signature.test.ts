import { describe, expect, it } from 'vitest';

import { SIGNATURE_MAX, signatureName, writeSignature } from './signature';

describe('signatureName', () => {
  it.each([
    ['Franconia Golf Course', 'Franconia'],
    ['Keney Park Golf Course', 'Keney Park'],
    ['Twin Hills Country Club', 'Twin Hills'],
    ['Lyman Orchards (Jones Course)', 'Lyman Orchards'],
    ['Connecticut National Golf Club', 'Connecticut'],
    ['TPC River Highlands', 'River Highlands'],
    ['Wintonbury Hills Golf Course', 'Wintonbury'],
    ['H. Smith Richardson Golf Course', 'HSR'],
    ['Alling Memorial Golf Course', 'Alling'],
    ['The Orchards Golf Club', 'Orchards'],
  ])('%s signs as %s', (name, short) => expect(signatureName(name)).toBe(short));

  it('never runs past the limit', () => {
    expect(signatureName('Palmetto Dunes Robert Trent Jones Oceanfront Course').length).toBeLessThanOrEqual(SIGNATURE_MAX);
  });
});

describe('writeSignature', () => {
  it('writes letters in order, then the underline', () => {
    const { strokes, total } = writeSignature('Ab');
    // A (two strokes), b, underline.
    expect(strokes).toHaveLength(4);
    strokes.slice(1).forEach((s, i) => expect(s.at).toBeGreaterThanOrEqual(strokes[i].at + strokes[i].ms));
    expect(total).toBe(strokes[3].at + strokes[3].ms);
  });

  it('has every letter, so no name is left with gaps', () => {
    for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') expect(writeSignature(ch).strokes.length).toBeGreaterThan(1);
  });

  it('finishes a name quickly', () => {
    expect(writeSignature('Franconia').total).toBeLessThan(2200);
    expect(writeSignature('River Highlands').total).toBeLessThan(3200);
  });
});
