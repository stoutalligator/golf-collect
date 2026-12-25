// The street a course is on, from OpenGolfAPI's one-line address ("120 Billings Rd, Somers, CT 06071, USA" →
// "Billings Rd"). Shown on the Signage Series card. Nothing is guessed: no street in the address, no street.
export function streetName(address, city) {
  const first = String(address ?? '').split(',')[0].trim();
  if (!first || first.toLowerCase() === String(city ?? '').trim().toLowerCase() || /^p\.?\s*o\.?\s*box/i.test(first)) return undefined;
  // Drop the house number, then any suite or box after the street.
  const street = first.replace(/^\d+[A-Za-z]?([-/]\d+)?\s+/, '').replace(/\s+(#|ste\b|suite\b|unit\b|p\.?\s*o\.?\s*box\b).*$/i, '').trim();
  return /[A-Za-z]{3}/.test(street) && street.length <= 40 && !/^\d{5}/.test(street) ? street : undefined;
}
