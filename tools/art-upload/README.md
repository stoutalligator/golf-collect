# Greens Keeper tools (course heroes, hole maps and tester imports)

A passcode-protected page for the team, deployed as its own Vercel project. Four tabs:

- **Course heroes:** add course paintings. It does what `npm run art:upload` does, without needing the repo or the service-role key on the uploader's machine. Phones pick up a new hero on their next launch (the app reads the `course_art` table), so no build or update is needed.
- **18Birdies import (testers):** a tester downloads their `18Birdies_archive.json` from 18Birdies, enters their Greens Keeper email and a date range, matches each 18Birdies club to a course (and optionally a tee), and the rounds are added to their account. The file is read in the browser and only the chosen rounds (date, course, tee, strokes per hole) are sent. Rounds are private and tagged `import_source = '18birdies'`, so re-importing the same rounds adds nothing new and a **Remove my imported rounds** button undoes it. Needs migration `20261201000200_round_imports.sql`. Rounds that aren't 9 or 18 holes, or have a blank hole, are skipped; strokes are the only stat imported. Without a tee a round counts for stats and collectibles but not the handicap index.
- **Hole maps:** coverage by state, and every course with whether it has a hole map, why not, how many players have played it, and an **Edit in OpenStreetMap** link. How to map a course: [docs/mapping-courses.md](../../docs/mapping-courses.md).
- **Course assets:** search a course and download what the app has for it: the painting (sized, thumbnail and original upload), the course map, each hole map and the collectibles, one at a time (PNG or SVG) or as one zip. Maps and collectibles are drawn in the browser by copies of the app's code; after changing `src/components/collectibles/kit.js` or `src/domain/holeMap.ts`, run `node scripts/art/build-tool-kit.mjs`. A change to how `src/components/hole-map.tsx` draws has to be made in `assets/course-assets.js` too. Trading cards aren't included.

| Path | What |
|---|---|
| `index.html` | The page (served at the project root) |
| `GET /api/courses` | Courses and whether each has a hero |
| `POST /api/upload` | Multipart form with `courseId`, optional `credit`, and `image` |
| `POST /api/import18` | JSON `{ action: 'account' \| 'courses' \| 'import' \| 'undo', … }` for the 18Birdies tab (`api/import18.js`, shared logic in `lib/birdies.js`, tested in `lib/birdies.test.js`) |
| `GET /api/assets?id=` | One course's scorecard facts, painting links and hole map link (`lib/assets.js`) |
| `GET /api/maps` | Hole map coverage: `_status.json` from the `hole-maps` bucket (published by `scripts/courses/build-hole-maps.mjs --upload`), course locations, and play counts (test accounts left out) |

The Course heroes tab links to `assets/course-hero-from-photo.md` for download: a copy of [docs/brand/course-hero-from-photo.md](../../docs/brand/course-hero-from-photo.md) (the instructions you give an image model with a photo). After editing the original, copy it here again (`cp docs/brand/course-hero-from-photo.md tools/art-upload/assets/`).

Every API route needs the passcode in the `x-passcode` header. Shared logic is in `lib/` (`hero.js` follows `scripts/art/upload-hero.mjs`).

The map coverage updates whenever the map build runs with `--upload`; nothing to deploy.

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
