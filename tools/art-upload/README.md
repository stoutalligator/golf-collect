# Course hero uploader

A passcode-protected page for adding course paintings. It does what `npm run art:upload` does, without needing the repo or the service-role key on the uploader's machine. Deployed as its own Vercel project.

- Page: `index.html` (served at the project root)
- `GET /api/courses`: courses and whether each has a hero (needs the passcode header)
- `POST /api/upload`: multipart form with `courseId`, optional `credit`, and `image` (needs the passcode header)
- Shared logic: `lib/hero.js` (same steps as `scripts/art/upload-hero.mjs`)

Phones pick up a new hero on their next launch. The app reads the `course_art` table, so no build or update is needed.

## One-time setup (Vercel)

1. In Vercel, **Add New → Project**, import this repo, and set **Root Directory** to `tools/art-upload`. Framework preset: *Other*. No build command or output directory is needed.
2. Under **Settings → Environment Variables**, add (Production):

   | Name | Value | Notes |
   |---|---|---|
   | `SUPABASE_URL` | the project URL (same as `EXPO_PUBLIC_SUPABASE_URL` in `.env`) | |
   | `SUPABASE_SERVICE_ROLE_KEY` | the service-role key from Supabase | Mark **Sensitive**. Never commit it. |
   | `UPLOAD_PASSCODE` | a shared passcode you choose | Share it privately with people who need access. |

3. Deploy. Open the project URL, enter the passcode, and upload a test image.

Changing the passcode: update `UPLOAD_PASSCODE` in Vercel and redeploy. Everyone already signed in keeps access until their tab closes.

## Limits and notes

- **Size:** Vercel caps request bodies at about 4.5 MB, so the page accepts images up to 4 MB. A 1290 × 860 painting is normally well under that.
- **Versions:** each upload becomes the next `heroes/<course>/v<n>.jpg`. Older public versions are removed. Originals and credits stay in the private `art-sources` bucket.
- **Repo record:** the CLI keeps `src/art/remote-art.json` in sync. This uploader doesn't write to the repo. The database row is the source of truth, and the app reads it at launch. Run `npm run art:upload` or `npm run art:sync` locally if you want the repo record updated.
- **Local development:** `npm install` in this folder, then `npx vercel dev` (after `vercel link` and pulling the env vars with `vercel env pull`).
