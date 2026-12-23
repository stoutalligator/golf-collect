export type Rim = 'bronze' | 'silver' | 'gold' | 'diamond';
export type ItemType = 'marker' | 'pitch' | 'tag' | 'patch' | 'pin' | 'frame';
export const LOOKS: Record<ItemType, string[]>;
export function look(courseId: string, type: ItemType, looks: string[]): string;
export function draw(code: string, course: { id: string; course: { name: string; city: string; state: string } }, rim: Rim): string;
