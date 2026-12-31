import { useState } from 'react';

import { ActionSheet } from '@/components/ui';
import type { ReportReason } from '@/data/repository';
import type { Player } from '@/domain/types';
import { useAppData } from '@/state/app-data';

const REASONS: { reason: ReportReason; label: string }[] = [
  { reason: 'name_photo', label: 'Offensive name or photo' },
  { reason: 'harassment', label: 'Harassment or abuse' },
  { reason: 'spam', label: 'Spam or a fake account' },
  { reason: 'other', label: 'Something else' },
];

type Step = 'menu' | 'reasons' | 'sent' | 'block';

export interface SafetyTarget {
  player: Player;
  /** Set when the menu was opened from one of their comments. */
  commentId?: string;
}

/** Report or block a player (from their profile, a friend request or a comment). Open while `target` is set. */
export function SafetySheet({ target, onClose, onBlocked }: { target: SafetyTarget | null; onClose: () => void; onBlocked?: () => void }) {
  const data = useAppData();
  const [step, setStep] = useState<Step>('menu');
  const [error, setError] = useState<string>();
  if (!target) return null;
  const { player, commentId } = target;
  const first = player.name.split(' ')[0];

  const go = (next: Step) => { setError(undefined); setStep(next); };
  const close = () => { go('menu'); onClose(); };
  const attempt = async (run: () => Promise<void>) => {
    setError(undefined);
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const report = (reason: ReportReason) => attempt(async () => {
    await data.report({ playerId: player.id, commentId, reason });
    go('sent');
  });
  const block = () => attempt(async () => {
    await data.blockPlayer(player.id);
    close();
    onBlocked?.();
  });

  const sheet = {
    menu: {
      title: commentId ? 'Comment' : player.name,
      actions: [
        { label: commentId ? 'Report comment' : `Report ${first}`, onPress: () => go('reasons') },
        { label: `Block ${first}`, destructive: true, onPress: () => go('block') },
      ],
    },
    reasons: {
      title: commentId ? 'Report comment' : `Report ${first}`,
      body: 'What’s wrong? They won’t know it was you.',
      actions: REASONS.map((r) => ({ label: r.label, onPress: () => report(r.reason) })),
    },
    sent: {
      title: 'Report sent',
      body: `Thanks. We review reports within 24 hours. You can also block ${first}.`,
      actions: [{ label: `Block ${first}`, destructive: true, onPress: () => go('block') }],
    },
    block: {
      title: `Block ${first}?`,
      body: `You’ll stop being friends, and neither of you can find or add the other. ${first} isn’t told. You can unblock them in Settings.`,
      actions: [{ label: 'Block', destructive: true, onPress: block }],
    },
  }[step];

  return (
    <ActionSheet
      visible
      title={sheet.title}
      body={[error, 'body' in sheet ? sheet.body : undefined].filter(Boolean).join('\n\n') || undefined}
      actions={sheet.actions}
      onClose={close}
    />
  );
}
