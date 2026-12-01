// Shared request helpers: the passcode gate, errors, and JSON responses.
import { createHash, timingSafeEqual } from 'node:crypto';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Compare digests so the check takes the same time whatever the guess's length.
const digest = (s) => createHash('sha256').update(String(s ?? '')).digest();

export function requirePasscode(req) {
  const expected = process.env.UPLOAD_PASSCODE;
  if (!expected) throw new HttpError(500, 'Server is missing UPLOAD_PASSCODE');
  const given = req.headers['x-passcode'];
  if (!given || !timingSafeEqual(digest(given), digest(expected))) {
    throw new HttpError(401, 'Wrong passcode');
  }
}

export function sendError(res, e) {
  const status = e instanceof HttpError ? e.status : 500;
  if (status === 500) console.error(e);
  res.status(status).json({ error: e instanceof HttpError ? e.message : 'Something went wrong on the server' });
}

export function allowMethod(req, res, method) {
  if (req.method === method) return true;
  res.setHeader('Allow', method);
  res.status(405).json({ error: `Use ${method}` });
  return false;
}
