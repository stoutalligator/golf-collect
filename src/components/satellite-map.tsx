/**
 * The satellite view of a hole is iOS only (Apple's maps, no key): see satellite-map.ios.tsx. Everywhere else (web
 * preview, Android) the drawn map (hole-map.tsx) is used and this draws nothing.
 */
import type { HoleMapProps } from '@/components/hole-map';

export const SATELLITE = false;

export function SatelliteMap(_props: HoleMapProps) {
  return null;
}
