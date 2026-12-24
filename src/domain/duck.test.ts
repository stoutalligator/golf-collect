import { describe, expect, it } from 'vitest';

import { clubId, duckColour, umbrellaLines } from './duck';

describe('the duck insert colour', () => {
  it('gives a club one colour across its courses', () => {
    expect(clubId('lake-of-isles-north', 'Lake of Isles (North Course)')).toBe('lake-of-isles');
    expect(clubId('lake-of-isles-south-course', 'Lake Of Isles (South Course)')).toBe('lake-of-isles');
    expect(clubId('granite-falls-golf-club-south', 'Granite Falls Golf Club - South')).toBe('granite-falls-golf-club');
    expect(clubId('keney-park', 'Keney Park Golf Course')).toBe('keney-park');
  });

  it('is fixed by the id, and Franconia keeps the original blue', () => {
    expect(duckColour('franconia-golf-course', 'Franconia Golf Course')).toBe('blue');
    expect(duckColour('keney-park', 'Keney Park Golf Course')).toBe('red');
    expect(duckColour('tpc-river-highlands', 'TPC River Highlands')).toBe('orange');
  });
});

describe('the name on the umbrella', () => {
  it('drops what a place is, and uses two lines or initials for long names', () => {
    expect(umbrellaLines('Keney Park Golf Course')).toEqual(['Keney Park']);
    expect(umbrellaLines('Country Club of Farmington')).toEqual(['Farmington']);
    expect(umbrellaLines('TPC River Highlands')).toEqual(['River', 'Highlands']);
    expect(umbrellaLines('Lake of Isles (North Course)')).toEqual(['Lake of', 'Isles']);
  });
});
