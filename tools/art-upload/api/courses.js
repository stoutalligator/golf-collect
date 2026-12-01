// GET /api/courses — every course and whether it has a hero yet. Needs the x-passcode header.
import { allowMethod, requirePasscode, sendError } from '../lib/http.js';
import { courseList } from '../lib/hero.js';
import { serviceClient } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'GET')) return;
  try {
    requirePasscode(req);
    const courses = await courseList(serviceClient());
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ courses });
  } catch (e) {
    sendError(res, e);
  }
}
