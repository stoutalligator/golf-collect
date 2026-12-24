/**
 * Derived views over leagues, tournaments and scheduled rounds (hooks and helpers for the screens). The pure event view
 * builder lives in ./event-view.
 */
import { useMemo } from 'react';

import { afterSeasonEnd, inviteExpired } from '@/domain/competition';
import { roundOwner, type Round } from '@/domain/types';
import { todayISO } from '@/lib/format';

import { useAppData, type AppData } from './app-data';
import { buildEventView, type EventView } from './event-view';

export { buildEventView, type EventRoundView, type EventView, type MatchRow } from './event-view';

/** One event, fully derived. */
export function useEvent(eventId: string | undefined): EventView | undefined {
  const data = useAppData();
  return useMemo(() => {
    const event = data.events.find((e) => e.id === eventId);
    return event ? buildEventView(data, event) : undefined;
  }, [data, eventId]);
}

/** Lists for the Events screen and Home: invitations, your events, and upcoming event rounds. */
export function useEventLists() {
  const data = useAppData();
  return useMemo(() => {
    const mine = data.eventMembers.filter((m) => m.playerId === data.me.id);
    const statusOf = (id: string) => mine.find((m) => m.eventId === id)?.status;
    const active = data.events.filter((e) => statusOf(e.id) === 'joined' || e.organizerId === data.me.id);
    const today = todayISO();
    const invitations = data.events.filter((e) => statusOf(e.id) === 'invited'
      && !inviteExpired(e, data.eventRounds.filter((r) => r.eventId === e.id).map((r) => r.scheduledOn), today));
    const upcoming = data.eventRounds
      .filter((r) => {
        const event = active.find((e) => e.id === r.eventId);
        return !!event && r.scheduledOn >= today && !afterSeasonEnd(event, r.scheduledOn);
      })
      .sort((a, b) => a.scheduledOn.localeCompare(b.scheduledOn) || (a.teeTime ?? '').localeCompare(b.teeTime ?? ''))
      .map((r) => ({ round: r, event: data.events.find((e) => e.id === r.eventId)!, courseName: data.courseById(r.courseId)?.name ?? data.courseSummary(r.courseId)?.name ?? 'Course' }));
    return { invitations, active, upcoming };
  }, [data]);
}

/** Event rounds you could link a round at this course to (scheduled within a week either side of the day it's played). */
export function linkableEventRounds(data: AppData, courseId: string | undefined, playedOn: string = todayISO()) {
  if (!courseId) return [];
  const today = new Date(`${playedOn}T12:00:00`);
  const within = (iso: string) => Math.abs(new Date(`${iso}T12:00:00`).getTime() - today.getTime()) <= 7 * 864e5;
  const joined = new Set(data.eventMembers.filter((m) => m.playerId === data.me.id && m.status === 'joined').map((m) => m.eventId));
  return data.eventRounds
    .filter((r) => joined.has(r.eventId) && r.courseId === courseId && within(r.scheduledOn))
    .map((r) => ({ round: r, event: data.events.find((e) => e.id === r.eventId)! }))
    .filter((x) => x.event && !afterSeasonEnd(x.event, x.round.scheduledOn));
}

/**
 * Your round for a scheduled event round, if you have one: a card you own, or one someone else keeps that you're on
 * (a scramble team card, a friend scoring for the group). Drives "Start now" vs "Resume".
 */
export function myEventRound(data: AppData, eventRoundId: string): Round | undefined {
  const all = [...data.rounds, ...data.friendRounds].filter((r) => r.eventRoundId === eventRoundId);
  return all.find((r) => roundOwner(r) === data.me.id) ?? all.find((r) => r.playerIds.includes(data.me.id));
}

/** A group already playing (or that played) this event round on that day, so logging it joins that group. */
export function liveEventGroup(data: AppData, eventRoundId: string, date: string = todayISO()): Round | undefined {
  // Anyone's round for this scheduled round on that day (in progress first, then finished): joining it puts
  // everyone in one group instead of a separate round each. Scrambles are team cards and set up their own groups.
  const linked = [...data.friendRounds, ...data.rounds].filter((r) => r.eventRoundId === eventRoundId && r.date === date && r.format !== 'scramble');
  return linked.find((r) => r.status === 'active') ?? linked[0];
}

/** "Start now" on a scheduled round: tee off straight away (scrambles stop at team setup first). */
export const startEventRoundHref = (eventRoundId: string) => `/round/new?eventRound=${eventRoundId}&start=1` as const;
