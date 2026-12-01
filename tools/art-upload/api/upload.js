// POST /api/upload — multipart form: field `courseId`, optional `credit`, file `image`. Needs the x-passcode header.
import Busboy from 'busboy';
import { ACCEPTED, uploadHero } from '../lib/hero.js';
import { HttpError, allowMethod, requirePasscode, sendError } from '../lib/http.js';
import { serviceClient } from '../lib/supabase.js';

// Vercel functions accept request bodies up to about 4.5 MB, so this is the practical ceiling.
const MAX_BYTES = 4 * 1024 * 1024;

function readForm(req) {
  return new Promise((resolve, reject) => {
    const fields = {};
    let image = null;
    let tooBig = false;
    const bb = Busboy({ headers: req.headers, limits: { fileSize: MAX_BYTES, files: 1, fields: 10 } });

    bb.on('field', (name, value) => {
      fields[name] = value;
    });
    bb.on('file', (name, stream, info) => {
      if (name !== 'image') {
        stream.resume();
        return;
      }
      const chunks = [];
      image = { mimeType: info.mimeType, chunks };
      stream.on('data', (d) => chunks.push(d));
      stream.on('limit', () => {
        tooBig = true;
      });
    });
    bb.on('error', reject);
    bb.on('close', () => {
      if (tooBig) return reject(new HttpError(413, 'Image is over 4 MB. Resize it (the hero is 1290 × 860) and try again.'));
      resolve({
        fields,
        image: image && { mimeType: image.mimeType, buffer: Buffer.concat(image.chunks) },
      });
    });
    req.pipe(bb);
  });
}

export default async function handler(req, res) {
  if (!allowMethod(req, res, 'POST')) return;
  try {
    requirePasscode(req);
    const { fields, image } = await readForm(req);

    const courseId = (fields.courseId || '').trim();
    if (!courseId) throw new HttpError(400, 'Choose a course');
    if (!image?.buffer?.length) throw new HttpError(400, 'Choose an image');
    if (!ACCEPTED[image.mimeType]) throw new HttpError(400, 'Use a JPEG, PNG or WebP image');

    const credit = (fields.credit || '').trim() || undefined;
    const result = await uploadHero(serviceClient(), { courseId, ...image, credit });
    res.status(200).json(result);
  } catch (e) {
    sendError(res, e);
  }
}
