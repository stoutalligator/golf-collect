// Give or take away Premium by hand (testers, promos) until payments exist (docs/plan/premium.md, phase 2).
//
//   npm run db:premium -- <email> on|off [--source tester|promo] [--days 30]
//   npm run db:premium -- --list
//
// Writes public.entitlements with the service-role key; a trigger keeps profiles.is_premium (the mark after names) in step.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');
const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (res, what) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
};

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

async function usersById() {
  const map = new Map();
  for (let page = 1; ; page++) {
    const { data: { users } } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    for (const u of users) map.set(u.id, u.email);
    if (users.length < 1000) break;
  }
  return map;
}

if (args.includes('--list')) {
  const rows = must(await db.from('entitlements').select('profile_id, premium, source, expires_at').order('updated_at'), 'entitlements');
  const emails = await usersById();
  for (const r of rows) console.log(`${r.premium ? 'Premium' : 'free   '}  ${emails.get(r.profile_id) ?? r.profile_id}  (${r.source}${r.expires_at ? `, until ${r.expires_at.slice(0, 10)}` : ''})`);
  if (!rows.length) console.log('Nobody has an entitlement row yet.');
  process.exit(0);
}

const [email, state] = args;
if (!email || !['on', 'off'].includes(state)) {
  console.error('Usage: npm run db:premium -- <email> on|off [--source tester|promo] [--days 30]   |   --list');
  process.exit(1);
}
const emails = await usersById();
const id = [...emails].find(([, e]) => e?.toLowerCase() === email.toLowerCase())?.[0];
if (!id) {
  console.error(`No account with the email ${email}`);
  process.exit(1);
}
const days = opt('--days') ? Number(opt('--days')) : null;
must(await db.from('entitlements').upsert({
  profile_id: id,
  premium: state === 'on',
  source: opt('--source') ?? 'tester',
  expires_at: days ? new Date(Date.now() + days * 86400000).toISOString() : null,
  updated_at: new Date().toISOString(),
}), 'entitlements');
const profile = must(await db.from('profiles').select('is_premium').eq('id', id).single(), 'profile');
console.log(`${email}: Premium ${state}${days ? ` for ${days} days` : ''} (profile mark: ${profile.is_premium ? 'shown' : 'hidden'})`);
