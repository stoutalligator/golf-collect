import { PackReveal } from '@/components/pack-reveal';
import type { CardCourse } from '@/components/course-card';
import type { CardPackRecord } from '@/domain/cards';
import { useAppData } from '@/state/app-data';

/** Opening one of your own packs: its cards, how many of each you'll have, and marking it opened once both are seen. */
export function OpenPack({ pack, course, date, onRevealed }: {
  pack: CardPackRecord;
  course: CardCourse & { id: string };
  date: string;
  onRevealed?: () => void;
}) {
  const data = useAppData();
  const card = data.cards.find((c) => c.id === pack.cardId);
  const insert = data.cards.find((c) => c.id === pack.insertCardId);
  // Sealed packs aren't counted yet, so this one is added until it's opened.
  const sealed = !data.packs.find((p) => p.id === pack.id)?.openedAt;
  if (!card) return null;

  return (
    <PackReveal course={course} setId={pack.setId} variantId={card.variant} insertId={insert?.variant}
      copies={card.copies + (sealed ? 1 : 0)} insertCopies={insert ? insert.copies + (sealed ? 1 : 0) : 1} insertOne={insert?.printRun === 1}
      date={date} roundId={pack.roundId}
      onRevealed={() => { onRevealed?.(); void data.openPack(pack.id).catch(() => {}); }} />
  );
}
