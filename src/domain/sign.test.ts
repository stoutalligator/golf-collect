import { describe, expect, it } from 'vitest';

import { signName } from './sign-lettering';
import { SIGN_COLOURS, signColour, signStreet } from './sign';

describe('the street sign', () => {
  it('writes the street as a sign does, and falls back to the course', () => {
    expect(signStreet('Billings Road', 'Cedar Knob Golf Course')).toBe('Billings Rd');
    expect(signStreet('S Grand St', 'Airways Golf Course')).toBe('S Grand St');
    expect(signStreet(undefined, 'Race Brook Country Club')).toBe('Race Brook');
  });

  it("gives a club's nines one colour", () => {
    const red = signColour('blue-fox-run-golf-club-red-nine', 'Blue Fox Run Golf Club (Red Nine)');
    expect(SIGN_COLOURS).toContain(red);
    expect(signColour('blue-fox-run-golf-club-blue-nine', 'Blue Fox Run Golf Club (Blue Nine)')).toBe(red);
  });

  it('keeps short names on one row and splits very long ones', () => {
    expect(signName('Billings Rd').rows).toBe(1);
    expect(signName('Old Farmington Turnpike Rd').rows).toBe(2);
    for (const { transform, s, f } of signName("O'Brien's 5th-Hole 25% Way").ink) expect(`${transform}${s}${f}`).not.toMatch(/NaN|undefined/);
  });
});
