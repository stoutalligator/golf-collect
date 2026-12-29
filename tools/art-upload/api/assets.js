// GET /api/assets?id=<course-id> — everything downloadable for one course (see lib/assets.js). Needs x-passcode.
import { courseAssets } from '../lib/assets.js';
import { allowMethod, HttpError, requirePasscode, sendError } from '../lib/http.js';
import { serviceClient } from '../lib/supabase.js';

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'GET')) return;
  try {
    requirePasscode(req);
    const id = new URL(req.url, 'http://localhost').searchParams.get('id');
    if (!id) throw new HttpError(400, 'Which course?');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(await courseAssets(serviceClient(), id));
  } catch (e) {
    sendError(res, e);
  }
}
