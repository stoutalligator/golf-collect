// GET /api/maps — hole map coverage for every checked course (see lib/maps.js). Needs the x-passcode header.
import { allowMethod, requirePasscode, sendError } from '../lib/http.js';
import { mapCoverage } from '../lib/maps.js';
import { serviceClient } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'GET')) return;
  try {
    requirePasscode(req);
    const courses = await mapCoverage(serviceClient());
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ courses });
  } catch (e) {
    sendError(res, e);
  }
}
