// Service-role client. Only ever used on the server (this Vercel project); the key never reaches the page.
import { createClient } from '@supabase/supabase-js';
import { HttpError } from './http.js';

let client;

export function serviceClient() {
  if (client) return client;
  const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(500, 'Server is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

/** Unwraps a Supabase response, throwing with what was being done when it failed. */
export function must(res, what) {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
}

/** Reads every row of a query, a page at a time (PostgREST caps each response at 1000 rows by default). */
export async function fetchAll(makeQuery, what) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = must(await makeQuery().range(from, from + 999), what);
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
