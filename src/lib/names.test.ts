import { describe, expect, it } from 'vitest';

import { shortCourseName } from './names';

describe('shortCourseName', () => {
  it('drops the club wording', () => {
    expect(shortCourseName('Keney Park Golf Course')).toBe('Keney Park');
  });

  it('keeps which course it is at a club with more than one', () => {
    expect(shortCourseName('Lyman Orchards (Jones Course)')).toBe('Lyman Orchards · Jones');
    expect(shortCourseName('Lyman Orchards (Player Course)')).toBe('Lyman Orchards · Player');
  });
});
