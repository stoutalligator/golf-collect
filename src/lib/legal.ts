/**
 * Privacy policy and terms of service, shown in Settings. Written to match what the app actually does; if a feature
 * changes what we collect or who sees it (analytics, ads, new sharing), update the policy in the same change.
 * The app's name comes from app.json (it will be rebranded), never hard-coded here.
 */
import Constants from 'expo-constants';

export const appName = (): string => Constants.expoConfig?.name ?? 'This app';

/** Who runs the app and how to reach them. Shown at the end of both documents. */
export const LEGAL = {
  updated: 'December 30, 2026',
  /** Contact for privacy questions and data requests. */
  contact: '',
  /** State whose law governs the terms. */
  governingLaw: 'the State of Connecticut',
};

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

/** Course names appear throughout the app and on what you collect: say what that does and doesn't mean. */
export const notAffiliated = (name = appName()): string =>
  `${name} isn’t affiliated with, sponsored by or endorsed by any golf course. Course names are used to identify where you played, and they remain their owners’.`;

export function privacyPolicy(name = appName()): LegalSection[] {
  return [
    {
      heading: 'The short version',
      paragraphs: [
        `${name} keeps the golf you log: your rounds, scores, friends and what you collect. It's shown to you and to the people you play golf with in the app. We don't sell your data, show ads, or use third-party analytics or tracking.`,
      ],
    },
    {
      heading: 'What we collect',
      paragraphs: [
        'Account: your email address and a password (stored only as a secure hash by our sign-in provider).',
        'Profile: your name, username, home course and, if you add them, a tagline and a profile photo.',
        'Golf: the rounds you log or schedule, or that others log with you (course, tees, date and time, your time zone, hole scores and any stats you enter, such as putts, fairways and greens), side matches, the leagues and events you join or run, your saved courses, friends and friend requests, and the comments and reactions you post.',
        'Collection: the cards, packs, collectibles and badges you earn from your rounds.',
        'Also: whether you have Premium, any course corrections you send us, the players you block, and any reports you make about a player or comment (with a copy of what was reported).',
        'Notifications: if you turn notifications on, a push token for your phone so we can send friend requests, invites, comments and tee-time reminders.',
      ],
    },
    {
      heading: 'What we don’t collect',
      paragraphs: [
        'Location: if you allow it, the app uses your phone’s location only on the phone, to sort courses near you and show distances on hole maps. It isn’t sent to us or stored.',
        'Photos: the app only sees the one photo you choose for your profile.',
        'We don’t collect contacts, advertising identifiers, or browsing activity, and we don’t track you across other apps or websites.',
      ],
    },
    {
      heading: 'Who can see it',
      paragraphs: [
        'Anyone signed in can see your profile (name, username, tagline, photo, home course and state, whether you have Premium, and what you’ve chosen to showcase) and can find you by username to send a friend request.',
        'Your friends can see your rounds, comments, reactions and the cards you’ve opened. People you play with (tagged on a round, or in the same group, league or event) can see the rounds you share with them.',
        'Profile photos are stored so the app can show them in feeds and on scorecards; anyone with a photo’s web address can view it.',
        'Scrambles and rounds you’re tagged on appear for everyone on that card.',
        'If you block someone, they can no longer find or contact you and you don’t see each other’s comments or reactions. Names still show on scorecards and leagues you already share. They aren’t told, and reports are only seen by us.',
      ],
    },
    {
      heading: 'Services we use',
      paragraphs: [
        'Supabase hosts our database, sign-in and file storage (in the United States). Expo and Apple deliver push notifications and app updates. They process data only to provide those services to us.',
        'Course information (names, locations, scorecards and hole maps) is public data from OpenStreetMap, OpenGolfAPI and courses’ own scorecards and websites. The app reads it from our own database; nothing about you is sent to them.',
      ],
    },
    {
      heading: 'Keeping and deleting your data',
      paragraphs: [
        'We keep your data while you have an account. You can delete a round at any time, which also removes what you earned from it. Settings → Delete rounds or account permanently removes your account, profile, photo, rounds, collection, friendships, comments, reactions, and any leagues or events you organize (for all their members). A report made about you or by you may be kept, without a link to your account.',
        'You can turn location and notifications off at any time in your iPhone’s Settings.',
        'If friends logged rounds you were tagged on, their rounds keep the scores they entered for you, without a link to your account.',
      ],
    },
    {
      heading: 'Children',
      paragraphs: [`${name} isn’t meant for children under 13, and we don’t knowingly collect their data.`],
    },
    {
      heading: 'Changes',
      paragraphs: ['If we change this policy, we’ll update the date below and, for significant changes, tell you in the app.'],
    },
  ];
}

export function termsOfService(name = appName()): LegalSection[] {
  return [
    {
      heading: 'Using the app',
      paragraphs: [
        `These terms apply when you use ${name}. By creating an account or using the app, you agree to them. You must be at least 13 to use it.`,
      ],
    },
    {
      heading: 'Your account',
      paragraphs: [
        'Give accurate details, keep your password to yourself, and tell us if you think someone else is using your account. You’re responsible for what happens under your account.',
        'You can delete your account at any time in Settings → Delete rounds or account.',
      ],
    },
    {
      heading: 'Your content',
      paragraphs: [
        'Your rounds, scores, comments and photo stay yours. You give us permission to store them and show them to you and to the people you share them with in the app, only as needed to run it.',
        'Only post what you have the right to share. When you log a round with friends, enter their scores honestly.',
      ],
    },
    {
      heading: 'Fair play',
      paragraphs: [
        'There’s no tolerance for abusive or objectionable content or behavior. Don’t harass or impersonate anyone, post anything unlawful, hateful, sexual or abusive (in names, photos, taglines, league names or comments), try to access other people’s accounts or data, or copy, scrape or disrupt the service.',
        'You can report a player or a comment, and block a player. We review reports within 24 hours and may remove content or suspend accounts that break these rules. Some words are blocked automatically.',
      ],
    },
    {
      heading: 'Course data and handicaps',
      paragraphs: [
        'Course information and hole maps come from OpenStreetMap, directly and via OpenGolfAPI (© OpenStreetMap contributors, Open Database License 1.0), and from courses’ own scorecards and websites, with our own checks. It may be incomplete or out of date; the course’s own scorecard is the authority. Distances on hole maps are approximate.',
        'Handicaps, stats and side-match results in the app are estimates for fun and practice. They aren’t an official handicap index.',
        notAffiliated(name),
      ],
    },
    {
      heading: 'Cards, collectibles and badges',
      paragraphs: [
        'Cards, packs, collectibles and badges are earned by playing and logging rounds. They aren’t sold. What’s in a pack is decided by chance, and each card shows how rare it is.',
        'Play and log rounds honestly. If a round is deleted or wasn’t really played, what it earned can be removed.',
        'Cards, collectibles, badges and the app’s artwork are for use in the app. They have no cash value and can’t be sold or transferred.',
      ],
    },
    {
      heading: 'Premium',
      paragraphs: [
        `Premium is an optional paid plan, monthly or yearly, that lets you start extras such as side matches, leagues and tournaments, and adds more stats and collectibles. Joining and playing what someone else set up is free. What Premium includes may change.`,
        'While Premium is in preview, nothing is charged and no card is asked for. A plan lasts for the period you pick, doesn’t renew by itself, and you can cancel it in the app, which ends it right away. We may change or end the preview.',
        'When paid subscriptions start, you’ll buy them through the App Store, with the price and length shown before you buy. Payment is charged to your Apple Account when you confirm. A subscription renews automatically for the same length, at the price then in effect, unless you cancel at least 24 hours before the current period ends. You can manage or cancel it in your Apple Account settings, and you keep Premium until the period you paid for ends. Refunds are handled by Apple under its terms.',
        'Deleting the app or your account doesn’t cancel an App Store subscription, so cancel it first.',
        'When Premium ends, Premium features are locked again. Framed Scorecards you’ve already earned stay, but no longer update.',
      ],
    },
    {
      heading: 'The service',
      paragraphs: [
        `${name} is provided as is. We work to keep it running and your data safe, but we can’t promise it will always be available or error-free, and we may change or stop features.`,
        'To the extent the law allows, we aren’t liable for indirect or consequential losses, or for lost data, arising from your use of the app.',
      ],
    },
    {
      heading: 'Changes',
      paragraphs: ['We may update these terms. If the changes are significant, we’ll tell you in the app; continuing to use it means you accept them.'],
    },
  ];
}
