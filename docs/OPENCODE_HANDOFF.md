# Recall — OpenCode Handoff

**Last updated:** 30 November 2026
**Repository:** `C:\Users\Anushka\Documents\Recall`
**Remote:** https://github.com/helloanushka/Recall.git (branch `main`)
**Purpose of this file:** let a new OpenCode account continue the same project without restarting it, losing context, or repeating finished work.

> Read this file completely, then verify it against the actual repository. Where this document and the code disagree, the code wins — and this document should be corrected.

---

## A. Product vision and requirements

### What Recall is

Recall is a private, personal memory journal for Android. A person writes down a moment, attaches up to five photographs, and tags the people, feelings and themes involved. Later they can browse the archive as a warm, editorial feed, search it, filter by person or feeling, and keep favourite moments close in a Saved collection.

The problem it solves: camera rolls and chat threads bury meaningful moments. Recall gives those moments a calm, deliberate home that feels like a keepsake book rather than a social network.

**Core principles**

- Private by default. Photos are not public. There is no public profile, follower graph or share link in V1.
- One account owns its own memories. No cross-account leakage.
- Calm, warm, editorial design — not a dashboard, not a feed optimised for engagement.
- Small and reliable beats large and half-finished. This is an interview demonstration, not a startup.

### V1 feature requirements

1. **Accounts** — register and sign in with email + password; persistent session on the device; sign out.
2. **Memories** — create, read, update and delete a memory with title, story, date and optional location.
3. **Photographs** — attach up to 5 photos per memory (JPEG, PNG, WebP, HEIC, HEIF; 10 MB each), stored privately, displayed via short-lived signed URLs; remove individual photos.
4. **People** — name the people in a memory; a People screen lists everyone with counts and cover photos; tap a person to see their memories.
5. **Feelings and tags** — free-form labels, split into `feeling` and `tag`; used for filtering in Explore.
6. **Home feed** — newest memories first, with a warm hero area and photo cards.
7. **Explore** — search by text and filter by person, feeling or tag.
8. **Saved** — bookmark a memory; a Saved tab shows only bookmarked memories.
9. **Profile** — account identity, archive statistics (memories, photographs, people, saved), sign out.
10. **Resurfacing / notifications** — gentle prompts that bring an older memory back. *Required by the brief; not implemented yet.*
11. **Offline behaviour** — at minimum a readable cached feed and a clear offline message. *Required by the brief; not implemented yet.*
12. **Share / export** — share a memory as an image or text, or export the archive. *Required by the brief; not implemented yet.*
13. **Settings** — a real settings surface (account, reminders, storage, sign out). *Required by the brief; not implemented yet.*
14. **UI redesign** — the editorial visual system described below, applied consistently.

### Design direction and visual language

Implemented in `mobile/src/theme/`:

- **Mood:** a linen-bound memory book. Warm, quiet, tactile, editorial.
- **Palette** (`theme/colors.ts`):
  - background `#FFFAF8` (warm paper), surface `#FFFFFF`
  - blush `#F5DDE5`, rose `#D99BB1`, rosewood `#A96F83`
  - lavender `#DCD8F0`, lilac `#B9ADD9`
  - text `#39313D`, textSecondary `#928794`, border `#F0E4E9`
- **Typography** (`theme/typography.ts`):
  - Display and headings: **Playfair Display SemiBold** (36/44 and 27/35)
  - Subheadings, body, buttons, captions: **DM Sans** (18/26, 15/23, 14, 12/18)
  - Loaded through `@expo-google-fonts/playfair-display` and `@expo-google-fonts/dm-sans` in `theme/useAppFonts.ts`.
- **Spacing** (`theme/spacing.ts`): 4 / 8 / 16 / 24 / 32 / 48, screen gutter 22.
- **Shape and depth:** generous rounded corners (cards ~22 px, thumbnails ~12–14 px), soft shadows, gradients used sparingly as photographic overlays, minimal chrome, no hard borders or neon accents.
- **Structure:** four bottom tabs — Home, Explore, Saved, Profile — with Feather icons and a restrained tab bar.

### V2 / V3 scope boundaries

The repository does not contain a separate V2/V3 specification, so treat these as explicit boundaries rather than promises:

- **V2 (only after V1 is complete and demo-ready):** scheduled resurfacing notifications, richer export (PDF/print-style album), optional biometric lock, tablet layout polish, direct-to-storage uploads.
- **V3 (not committed):** AI-assisted captions or semantic search, shared/collaborative albums, public share links, web client, multi-device conflict resolution.

**Explicitly excluded / avoid overengineering**

- No social graph, likes, comments, followers or public discovery.
- No microservices, message queues, Kubernetes, Redis or custom orchestration.
- No multi-tenant organisations, roles or admin console.
- No offline-first sync engine with conflict resolution in V1.
- No payments, analytics dashboards or A/B testing.
- No premature abstractions: one FastAPI app, one database, one storage provider.

### What must work in the final interview demonstration

A single uninterrupted run on a physical Android phone:

1. Sign in with the existing account.
2. Home feed loads three real memories from Neon, with the real photo rendering.
3. Open a memory, read its story, see people/feelings/tags.
4. Create a new memory with a real photo from the device.
5. Edit it, bookmark it, find it in Saved.
6. Search for it in Explore and filter by a person or feeling.
7. Open the People screen and drill into a person.
8. Delete the test memory.
9. Force-quit and reopen the app — the session is still valid.
10. Show a clear, honest offline state (once implemented).

The demo must never depend on mock data, seeded fake content or placeholder screens.

---

## B. Final technology stack

### Selected target architecture

| Layer | Choice | Why |
|---|---|---|
| Mobile | React Native + Expo (SDK 58) + TypeScript | One codebase, fast physical-device iteration through Expo Go, mature navigation and image picker, EAS builds a real APK. |
| Navigation | React Navigation 7 (bottom tabs + native stack) | Explicit, predictable, already integrated. Do not migrate to Expo Router. |
| API | Python + FastAPI | Typed request models, automatic docs, quick to extend, comfortable for a solo developer. |
| Database | Neon PostgreSQL (Singapore) | Managed Postgres with the same SQL as local development, free tier, pooled connections, easy backup/restore. |
| Object storage | Tigris (S3-compatible) — **selected, not yet integrated** | S3-compatible API, no egress fees, good fit for Render. AWS S3 remains the working provider until Tigris is verified. |
| Auth | Custom email/password with opaque bearer tokens | No third-party dependency, fully understood, already implemented and migrated. |
| Hosting | Render Free (web service) | Simple Git-based deploy, free tier sufficient for a demo; cold starts must be handled. |
| Android build | Expo EAS Build (APK, `preview` profile) | Builds without a local Android SDK; produces an installable APK. |
| Source control | Git + GitHub | Already in use. |

### Already implemented vs target-only

**Implemented now**

- Expo/React Native/TypeScript app with React Navigation.
- FastAPI backend with 15 routes, bearer auth, ownership scoping, S3 presigning.
- Neon Postgres restored from the local database and verified.
- AWS S3 private bucket integration: uploads proxied through the backend, reads via presigned URLs.
- Custom auth: scrypt password hashing, SHA-256 token hashes, sessions in Postgres.
- Local PostgreSQL 18.7 for development history (kept as a fallback, not deleted).

**Selected but not started**

- Tigris storage (no endpoint configuration or code support yet).
- Render deployment (no `render.yaml`, no `Dockerfile`, no environment set).
- EAS Android build (no `eas.json`, no Android package id).

**Deliberately not used**

- Expo Router, Prisma/SQLAlchemy, Firebase, Supabase Auth, Redux, GraphQL.

---

## C. Current implementation status

Statuses are deliberately conservative: code existing is not the same as verified.

### Screens

| Screen | File | Status | Notes |
|---|---|---|---|
| Sign in / create account | `screens/AuthScreen.tsx` | Implemented and verified | Real API calls; error and loading states; API-level 401 verified. |
| Home feed | `screens/MainScreens.tsx` (`HomeScreen`) | Implemented and verified | Loads `/memories`, pull-to-refresh, loading/error/empty states, hero + cards. |
| Memory detail | `screens/MemoryDetailScreen.tsx` | Implemented and verified | Re-fetches a single memory so presigned photo URLs are fresh. |
| Add memory | `screens/AddMemoryScreen.tsx` | Implemented and verified | Multi-photo picker (max 5), uploads via `/memories/with-photos`. |
| Edit memory | `screens/EditMemoryScreen.tsx` | Implemented and verified | Edit fields/labels, add/remove photos, delete memory. |
| Explore | `screens/ExploreScreen.tsx` | Implemented but not fully verified | Text search and person/feeling/tag filters. The database currently has **0 people and 0 tags**, so populated filter states are untested with real data. |
| Saved | `screens/SavedScreen.tsx` | Implemented but not fully verified | The database currently has **0 saved memories**, so the populated state is untested. |
| People | `screens/PeopleScreen.tsx` | Implemented but not fully verified | **0 people rows** in the database; only the empty state is proven. |
| Person memories | `screens/PersonMemoriesScreen.tsx` | Implemented but not fully verified | Same reason: no people data yet. |
| Profile | `screens/ProfileScreen.tsx` | Implemented and verified | Account card, stats, sign-out confirmation. |
| Settings | — | Not started | No settings screen. Sign out lives in Profile. |
| Notifications / resurfacing | — | Not started | `expo-notifications` is not installed and no resurfacing query exists. |

### Features

| Area | Status | Evidence / gaps |
|---|---|---|
| Memory CRUD | Implemented and verified | 3 real memories exist and were created/edited through the app. |
| Photo upload and display | Implemented and verified (pre-Neon) | 1 real photo row; backend upload + presigned read path. Must be re-verified on the phone against Neon. |
| People and tags | Implemented, not fully verified | Schema, API and UI exist; no real rows yet. |
| Saved | Implemented, not fully verified | `is_saved` column, partial index, PATCH route, Saved tab; no saved row yet. |
| Search | Implemented, not fully verified | Backend `q` filter; Explore also filters client-side. |
| Authentication | Implemented and verified | Register/login/logout/me; scrypt; opaque tokens; SecureStore on device. |
| Authorization / ownership | Implemented and verified by inspection + 401 tests | Every memory/person/tag query is scoped by `user_id`; detail routes return 404 for other users' rows. Multi-account isolation has **not** been tested with two real accounts. |
| Session persistence | Implemented and verified | Token stored in `expo-secure-store`; the migrated session row keeps the phone signed in. |
| UI redesign | Implemented but not fully verified | Theme system is applied across all existing screens; no recorded visual regression pass on device. |
| Loading states | Implemented | `ActivityIndicator` on every data screen. |
| Error states | Implemented | Inline error text plus retry/refresh; auth errors surfaced. |
| Empty states | Implemented | Home, Saved, Explore, People and Profile all have empty copy. |
| Offline cache | Not started | No `AsyncStorage`, no `NetInfo`, no cached feed. |
| Notifications / resurfacing | Not started | — |
| Share / export | Not started | No `Share` or export code. |
| Settings | Not started | — |
| Pagination | Not started | `/memories` returns the whole archive; acceptable at demo scale, note it in the README. |

### Backend routes (all implemented)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/health` | No | Liveness: `{"status":"healthy","project":"Recall"}` |
| GET | `/db-health` | No | Runs `SELECT 1` against Postgres. |
| POST | `/auth/register` | No | Create account; first account claims legacy `user_id IS NULL` rows. |
| POST | `/auth/login` | No | Verify password, create session, return token + user. |
| GET | `/auth/me` | Bearer | Current user. |
| POST | `/auth/logout` | Bearer | Delete the current session row. |
| POST | `/memories` | Bearer | Create memory (JSON, no photos). |
| POST | `/memories/with-photos` | Bearer | Create memory with multipart photos. |
| GET | `/memories` | Bearer | List own memories; optional `q`, `person_id`, `saved`. |
| GET | `/people` | Bearer | List own people with counts and cover photo. |
| GET | `/memories/{id}` | Bearer | One own memory with fresh presigned URLs. |
| PATCH | `/memories/{id}` | Bearer | Update fields, labels and `is_saved`. |
| POST | `/memories/{id}/photos` | Bearer | Add photos (max 5 total). |
| DELETE | `/memories/{id}/photos/{photo_id}` | Bearer | Remove one photo from S3 and the database. |
| DELETE | `/memories/{id}` | Bearer | Delete memory, photo rows and S3 objects. |

### Backend architecture

Single file, `backend/main.py` (~1,700 lines), deliberately:

- `db_config.py` is the only database configuration source. It loads `backend/.env` by absolute path with `override=True`, validates `DB_HOST/DB_PORT/DB_NAME/DB_USER/DB_PASSWORD`, and passes `sslmode` explicitly.
- `get_current_user` resolves `Authorization: Bearer <token>` by SHA-256 hashing the token and joining `auth_sessions` → `users`. No token expiry.
- Password hashing: `hashlib.scrypt`, N=2^14, r=8, p=1, 16-byte salt, 64-byte digest, stored as `scrypt$N$r$p$salt$digest`.
- Session tokens: `secrets.token_urlsafe(32)`; only the SHA-256 hash is stored.
- S3: `boto3.client("s3", region_name=AWS_REGION)`; private objects; GET URLs presigned for 900 seconds by default (`PRESIGNED_URL_EXPIRY_SECONDS`).
- Uploads are proxied through FastAPI (`UploadFile`), validated by content type and size, written with keys `memories/{memory_id}/{uuid}.{ext}`. Failed inserts trigger best-effort S3 cleanup.
- `/memories` uses one joined query plus two label queries to avoid N+1.
- CORS is currently `allow_origins=["*"]` (fine for development; tighten before a public deploy).
- All errors are caught, logged server-side, and returned as generic 4xx/5xx messages.

### Database schema (9 tables)

| Table | Columns |
|---|---|
| `memories` | id, title, story, memory_date, location, created_at, updated_at, is_saved, user_id |
| `memory_photos` | id, memory_id → memories (cascade), s3_key (unique), file_name, content_type, sort_order, created_at |
| `people` | id, name, created_at, user_id |
| `memory_people` | memory_id, person_id (composite PK, both cascade) |
| `tags` | id, name, kind (`tag` or `feeling`, CHECK), created_at, user_id |
| `memory_tags` | memory_id, tag_id (composite PK, both cascade) |
| `users` | id, email, name, password_hash, created_at |
| `auth_sessions` | id, user_id → users (cascade), token_hash (unique), created_at |
| `schema_migrations` | filename (PK), applied_at |

Indexes include `users(lower(email))` unique, `auth_sessions(user_id)`, `memories(user_id, memory_date DESC, id DESC)`, partial `memories ... WHERE is_saved`, `people(user_id, lower(name))` unique, `tags(user_id, kind, lower(name))` unique, plus link-table indexes.

### Migration history (5 files, all applied)

1. `001_baseline_schema.sql` — memories + memory_photos.
2. `002_add_lookup_indexes.sql` — feed and photo indexes.
3. `003_add_people_and_tags.sql` — people, tags, link tables.
4. `004_add_saved_flag.sql` — `is_saved` + partial index.
5. `005_add_users_and_ownership.sql` — users, auth_sessions, per-user ownership, per-user unique indexes.

### Known bugs and unfinished requirements

1. **No token expiry or refresh.** Sessions live until logout; a stolen token is valid forever. Acceptable for a demo, must be stated honestly.
2. **scrypt instead of Argon2.** The brief mentions Argon2; scrypt is a legitimate password KDF but the difference should be acknowledged, or Argon2 adopted with a password rehash-on-login migration.
3. **First registration claims orphan rows.** `register` updates rows with `user_id IS NULL` to the new account. This was intentional for the local→account migration and is already resolved (all rows belong to user 5), but it is dangerous on a fresh public deployment. Remove or guard it before Render.
4. **No login rate limiting.** Add a simple throttle before public exposure.
5. **No pagination** on `/memories`.
6. **CORS `*`** in production.
7. **People/Saved/Explore populated states unverified** because the data set has no people, tags or saved rows.
8. **No Tigris support in code.** `get_s3_client()` passes only `region_name`; Tigris needs an `endpoint_url` (and likely path-style addressing) via new environment variables.
9. **Android app identity is still generic.** `app.json` uses name/slug `mobile`, has no `android.package`, no `versionCode`, no `eas.json`.
10. **No automated tests.** Verification so far is manual plus ad-hoc scripts (`test_s3.py`, `test_neon.py`).
11. **Two process trees can appear** when uvicorn `--reload` is used: a venv parent and a system-Python worker. This is normal for this machine, but always confirm a single listener on port 8000.
12. **Presigned URLs expire after 15 minutes**, so any long-lived cached feed would show broken images; the detail screen already re-fetches.
13. **S3 deletion is best-effort after the database commit.** If the S3 call fails, the row is gone but an orphaned object remains. Acceptable now; add a cleanup job if storage grows.
14. **No photo reordering.** `sort_order` exists and is honoured, but there is no drag-to-reorder control; order is upload order.
15. **No in-app camera capture.** Add and Edit only use `launchImageLibraryAsync` (gallery, multi-select). Add `launchCameraAsync` if the demo needs shooting a photo live.

---

## D. Database and infrastructure status

### Neon (active database)

- Provider: Neon, region **Singapore** (`ap-southeast-1`), PostgreSQL **18.7** (aarch64 Linux).
- Database: `neondb`; role: `neondb_owner`.
- **Pooled endpoint** (used by the app): host name ends in `-pooler...`. Keep this in `backend/.env` for normal traffic.
- **Direct endpoint** (used only for restore/migrations): the same host with `-pooler` removed. Verified reachable on 30 Nov 2026.
- `DB_SSLMODE=require` is set. Neon rejects unencrypted connections.
- Restore performed with `pg_restore --no-owner --no-privileges --single-transaction --exit-on-error` against the direct endpoint. Exit code 0.
- Verified after restore (local → Neon): 9 tables, all row counts, 5 migration filenames, user row (id 5), memory rows (ids 1–3, all `user_id = 5`), 51 constraints, 21 indexes, and all six sequence values identical. The pooled endpoint also returned 3 memories / 1 user / 1 photo.
- Last verified data: **1 user, 3 memories, 1 photo, 1 session, 0 people, 0 tags, 0 saved, 5 migrations**.

### Local PostgreSQL (kept, read-only since the migration)

- PostgreSQL **18.7 on Windows**, database `recall_db`, user `recall_app`.
- Same nine tables and the same data as Neon at migration time.
- **Do not delete it.** It is the offline fallback and the source of truth for the verified dump.

### Backup

- `C:\Users\Anushka\Documents\Recall\backups\recall_before_neon.dump`
- Custom-format dump, 23,485 bytes, created 2026-11-29 20:06:50, `pg_dump` 18.7, gzip.
- 72 TOC entries: 9 tables, 6 sequences, data, defaults, constraints, indexes, foreign keys. No `CREATE DATABASE`, no extensions, no ACLs.
- `backups/` is git-ignored. Do not modify or delete the dump.
- `backups/backend-env-local-backup.txt` holds the pre-Neon local `.env`. Git-ignored, secret.

### Object storage

- **AWS S3 is the working provider.** Bucket configured via `AWS_S3_BUCKET`; region via `AWS_REGION`; credentials via `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`. Bucket is private. One real object exists for the single photo row.
- **Tigris is selected but not implemented.** No endpoint, no credentials, no code path, no data migration. AWS must remain until Tigris uploads, reads, deletes and presigned URLs are all verified and the existing object is copied.

### Hosting and builds

- **Render:** not started. No `render.yaml`, no `Dockerfile`, no service, no environment variables set.
- **EAS / APK:** not started. No `eas.json`, no Android package id, no build profile. `app.json` still uses the template name/slug `mobile`.
- **Expo Go:** the current development path on the physical Android phone.

### Configuration changes made during the Neon migration

- `backend/.env` now points at Neon (pooled host, `neondb`, `neondb_owner`, port 5432, `DB_SSLMODE=require`). AWS settings unchanged.
- Added `backend/db_config.py` (single connection source, `sslmode` support).
- `backend/main.py` and `backend/migrate.py` now import `get_connection` from `db_config` instead of building their own connections.
- Added `backend/test_neon.py` (safe connection test; masks the host, redacts the password).
- `mobile/src/config.ts` now derives the backend host from Metro at runtime (see section E).
- `.gitignore` gained `backups/`.

**Secret handling:** `.env` is git-ignored; `backups/` is git-ignored. Never print, commit, screenshot or paste passwords, connection strings, AWS keys or presigned URLs. In this document only variable **names** appear.

---

## E. Development environment and exact commands

All commands are Windows PowerShell. Paths are absolute so they work from any directory.

### 1. Start the backend (correct way)

```powershell
cd C:\Users\Anushka\Documents\Recall\backend
.\.venv\Scripts\Activate.ps1
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

`--host 0.0.0.0` is mandatory: binding to `127.0.0.1` makes the API unreachable from the phone.

Leave this window open. The API docs are at `http://127.0.0.1:8000/docs`.

### 2. Stop a stale backend before restarting

```powershell
Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

Then confirm nothing is left:

```powershell
Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
```

An empty result means port 8000 is free.

### 3. Test the backend

Local:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-RestMethod http://127.0.0.1:8000/db-health
```

From the LAN address (what the phone uses):

```powershell
$ip = (Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' }).IPAddress
$ip
Invoke-RestMethod "http://${ip}:8000/health"
Invoke-RestMethod "http://${ip}:8000/db-health"
```

Expected: `status healthy` and `database connected` with `test_query = 1`.

### 4. Test the database connection safely

```powershell
cd C:\Users\Anushka\Documents\Recall\backend
.\.venv\Scripts\python.exe test_neon.py
```

The script masks the host and redacts the password. Never echo `.env`.

### 5. Start Expo

```powershell
cd C:\Users\Anushka\Documents\Recall\mobile
npx expo start -c
```

- Use **LAN** mode (the default), not tunnel. Tunnel hostnames cannot reach the laptop backend.
- Scan the QR code with Expo Go on the phone.
- Both devices must be on the **same Wi-Fi network**, and that network must allow device-to-device traffic (guest/AP-isolated Wi-Fi does not).
- Press `r` in the Expo terminal to reload the app after code changes.

### 6. How the app finds the backend

`mobile/src/config.ts`:

1. Reads the Metro bundler URL from the `SourceCode` TurboModule (New Architecture) or `NativeModules.SourceCode` (legacy bridge), for example `http://192.168.1.9:8081/index.bundle`.
2. Uses that host with port `8000`.
3. Falls back to `FALLBACK_LAN_IP` (`192.168.1.9` as of 30 Nov 2026) when Metro's host is unavailable or is `localhost`/`127.0.0.1`.
4. `HOSTED_API_BASE_URL` is `null`; set it to the Render HTTPS URL after deployment and it takes priority.

This removes the need to hand-edit the IP whenever the router changes it. If the fallback is ever used and the laptop IP has changed, update `FALLBACK_LAN_IP`.

### 7. Firewall for port 8000

The current listener (`C:\Users\anushka\AppData\Local\Programs\Python\Python310\python.exe`, the venv's base interpreter) already has an inbound allow rule for the **Public** profile on TCP. Verified on 30 Nov 2026.

If a restart uses a different Python executable and the phone cannot connect, add a port rule from an **Administrator** PowerShell:

```powershell
New-NetFirewallRule -DisplayName "Recall API 8000" `
  -Direction Inbound -Protocol TCP -LocalPort 8000 `
  -Action Allow -Profile Private,Public
```

Optional: mark the Wi-Fi as Private (also Administrator):

```powershell
Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
```

### 8. Phone-side connectivity check

In Chrome on the phone, open:

```
http://<LAPTOP-LAN-IP>:8000/health
```

Expected JSON: `{"status":"healthy","project":"Recall"}`.

If this fails while the laptop can reach the same URL, the problem is the network/firewall, not the app. If it succeeds but the app fails, the app is still running an old bundle — reload Expo.

### 9. Run migrations safely

Only when a **new** `.sql` file has been added to `backend/migrations/`:

1. Switch `DB_HOST` in `backend/.env` to the **direct** Neon host (remove `-pooler`).
2. Run:

```powershell
cd C:\Users\Anushka\Documents\Recall\backend
.\.venv\Scripts\Activate.ps1
python migrate.py
```

3. Switch `DB_HOST` back to the pooled host.

`migrate.py` is filename-idempotent: applied files are recorded in `schema_migrations` and skipped. It does **not** need to be run after the restore — all five migrations are already recorded. Never run it against a database you have not inspected.

### 10. Build an Android APK (after configuration)

Not yet configured. The minimum work:

1. Set `expo.name` to `Recall`, `expo.slug` to `recall`, and add `expo.android.package` (for example `com.helloanushka.recall`) in `mobile/app.json`.
2. Create `mobile/eas.json` with a `preview` profile using `"distribution": "internal"` and `"buildType": "apk"`.
3. Install and log in: `npm install -g eas-cli` then `eas login`.
4. Build:

```powershell
cd C:\Users\Anushka\Documents\Recall\mobile
eas build -p android --profile preview
```

5. Point `HOSTED_API_BASE_URL` at the Render URL **before** building, because an APK cannot reach the laptop's LAN IP outside the home network.

### 11. Network requirements summary

- Phone and laptop on the same Wi-Fi, client isolation disabled.
- Backend on `0.0.0.0:8000`, firewall allowing inbound TCP 8000.
- Expo in LAN mode on port 8081.
- Never use `localhost`, `127.0.0.1` or `10.0.2.2` on a physical phone.
- Home networks often reassign IPs; the new `config.ts` handles this automatically, but a DHCP reservation for the laptop is still a good idea before a demo.

---

## F. Git and project history

- **Remote:** `https://github.com/helloanushka/Recall.git`
- **Branch:** `main`
- **Sync state:** `main` is **ahead of `origin/main` by 3 commits**; the last pushed commit is `80dc3b3`.
- **Working tree:** dirty. Nothing has been committed or pushed since `ffc1ec5`.

```
 M .gitignore
 M backend/main.py
 M backend/migrate.py
 M mobile/src/config.ts
?? backend/db_config.py
?? backend/test_neon.py
```

- `backups/` and `backend/.env` are ignored and untracked.

### Commit history

| Commit | Date | Summary |
|---|---|---|
| `ffc1ec5` | 2026-11-28 | Add accounts, secure sessions and per-user ownership |
| `aa68115` | 2026-11-27 | Add Saved, Explore, People browsing and Profile |
| `2e3602f` | 2026-11-27 | Complete photo pipeline and memory CRUD |
| `80dc3b3` | 2026-11-27 | Initial Recall project backup (last pushed) |
| `cbf5fdb` | 2026-11-23 | Build database-backed memory API |
| `4a00cd4` | 2026-11-23 | Add initial FastAPI health endpoint |
| `83e7e3f` | 2026-11-23 | Set up Recall project and FastAPI backend |

### Secret-handling precautions

- `.gitignore` contains `.venv/`, `__pycache__/`, `*.pyc`, `.env`, `backups/`, `node_modules/`, `.expo/`, `dist/`, `build/`.
- `backend/.env` holds the Neon password and AWS keys; it has never been committed.
- The dump and the pre-Neon `.env` backup live in `backups/` and are ignored.
- Before any push: `git status --short` must not list `.env`, `backups/` or credential files.

### What has and has not been pushed

- Pushed: commits up to `80dc3b3`.
- Not pushed: `2e3602f`, `aa68115`, `ffc1ec5`, plus all uncommitted work.
- Do **not** commit or push as part of reading this handover. The user decides when to commit.

---

## G. Outstanding work and recommended execution order

The order below reflects real dependencies: the phone must reach the API before anything else can be demonstrated; storage must be stable before deploying; deployment must exist before an APK is useful.

### 1. Fix and verify physical-device connectivity (partially done)

Done on 30 Nov 2026:

- Root cause identified: the laptop's Wi-Fi address changed from `192.168.1.4` to `192.168.1.9`, while `mobile/src/config.ts` still pointed at the old IP.
- `config.ts` now derives the host from Metro with a `192.168.1.9` fallback.
- Verified: old IP unreachable; new IP reachable; `/health` and `/db-health` healthy; `/auth/login` and `/memories` return 401 as expected; Metro serves a bundle containing the new logic and no `192.168.1.4`; TypeScript passes.

Remaining:

- The user must reload Expo Go on the phone and confirm sign-in and the three memories render.
- Confirm the phone browser can open `http://<LAN-IP>:8000/health`.
- If the laptop IP changes again, confirm the Metro-derived host is used (no code change needed).

### 2. Verify auth and all existing memories against Neon on the phone

- Sign in with the real account, confirm 3 memories and the real photo.
- Open each memory, confirm story/date/location.
- Force-quit and reopen to prove session persistence.
- Sign out and back in.
- Test a wrong password and confirm a clear error.

### 3. Complete and verify the Tigris migration (keep AWS until proven)

1. Add an `S3_ENDPOINT_URL` (name is a suggestion) and optional path-style flag to `db_config`/`main.py`; pass `endpoint_url` to `boto3.client`.
2. Create the Tigris bucket; set credentials as environment variables, never in code.
3. Upload a new photo through the app; confirm the object exists in Tigris and the presigned URL renders.
4. Copy the existing S3 object to Tigris and update `memory_photos.s3_key` only after the copy is verified.
5. Verify delete-photo and delete-memory remove the Tigris objects.
6. Only then remove AWS credentials. Keep the AWS bucket for at least one full demo cycle.

### 4. Prepare Render deployment

- Add `render.yaml` or a `Dockerfile`; Python 3.12+ image.
- Set every backend variable: `DB_HOST` (pooled), `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSLMODE=require`, `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_S3_BUCKET`, `PRESIGNED_URL_EXPIRY_SECONDS`.
- Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
- Remove/guard the "first account claims orphan rows" logic before the URL is public.
- Restrict CORS to the app's needs (React Native does not send an Origin, so `*` is acceptable, but do not expose an admin surface).
- Verify `/health` and `/db-health` on the Render URL.
- Expect cold starts (~30–60 s) on the free tier; the app should show a patient loading state.

### 5. Finish remaining V1 features

Suggested order by demo value:

1. Settings screen (account, reminder preferences, storage info, sign out) — required by the brief.
2. Resurfacing: a "memory from a year ago" card on Home, then optional local notifications via `expo-notifications`.
3. Share/export: `Share` API for text, and a rendered image/album export.
4. Offline: cache the last feed in AsyncStorage, show a clear offline banner, retry on reconnect.
5. Populate real people/tags/saved data so Explore, People and Saved are proven.
6. Token expiry + refresh (or at least a max session age).
7. Pagination if the archive grows.

### 6. Prepare the interview demo

- Rehearse the 10-step script in section A on the physical phone.
- Keep a local fallback: local Postgres + local backend + `FALLBACK_LAN_IP`, with the same account and data.
- Record a backup video of a successful full run, in case Wi-Fi or Render fails.
- Prepare one honest slide on limitations (no token expiry, no offline sync, free-tier cold starts).

### 7. Build and test the final APK

- Configure `app.json` identity and `eas.json`.
- Point `HOSTED_API_BASE_URL` at Render.
- Build the `preview` APK, install on a clean phone, and repeat the demo script.
- Verify HTTPS (no cleartext exception needed), photo upload over mobile data, and cold-start behaviour.

---

## H. Critical instructions for the next OpenCode account

1. **Do not restart the project from scratch.** Seven commits of real work exist; the database has real user data.
2. **Do not replace the selected stack** without a compelling, written technical reason. React Navigation stays; Expo Router is out of scope.
3. **Do not duplicate completed work.** Read section C, then verify in code before changing anything.
4. **Do not delete the local PostgreSQL database, `recall_db`, or `backups/recall_before_neon.dump`.** They are the fallback and the migration evidence.
5. **Never expose secrets.** Do not print `.env`, connection strings, passwords, AWS keys or presigned URLs. Do not commit `.env` or `backups/`.
6. **Do not delete the AWS S3 bucket** until Tigris uploads, reads, deletes and presigned URLs are verified, and the existing photo object is copied and confirmed.
7. **Do not run destructive database operations** (DROP, TRUNCATE, DELETE without a WHERE, restoring over a non-empty database, re-running migrations blindly) without explicit approval.
8. **Preserve working functionality.** The auth flow, ownership scoping and photo pipeline are load-bearing.
9. **Work in focused tasks.** State what you will change, change only that, verify with real commands, report the exact files changed, and stop.
10. **The user is a beginner.** Give exact Windows PowerShell commands, one step at a time, and explain what each result means. Avoid jargon without a short explanation.
11. **This is an interview demo, not a startup.** Prioritise polished functionality, reliability, minimal cost and demo readiness. Resist unnecessary architecture.
12. **Verify claims.** Do not say "fixed" or "verified" unless you ran the check. Distinguish what you tested from what the user must test on the phone.
13. **Keep Neon pooled for the app, direct for migrations.** Do not change credentials casually.
14. **Do not commit or push** unless the user explicitly asks.

---

## I. Handover prompt for the next account

Copy everything inside the block below into the new OpenCode account as the first message.

```text
You are continuing an existing project called Recall. Do not restart it and do not rebuild completed work.

FIRST: read `C:\Users\Anushka\Documents\Recall\docs\OPENCODE_HANDOFF.md` completely. It is the authoritative handover from the previous OpenCode account.

THEN: inspect the actual repository and reconcile the handover with the code. At minimum:
- `git -C C:\Users\Anushka\Documents\Recall status --short`
- `git -C C:\Users\Anushka\Documents\Recall log --oneline -10`
- `backend/main.py`, `backend/db_config.py`, `backend/migrate.py`, `backend/migrations/`
- `mobile/src/config.ts`, `mobile/App.tsx`, `mobile/src/screens/`, `mobile/src/api/`, `mobile/src/theme/`
- `mobile/package.json`, `mobile/app.json`

Report back, briefly and concretely:
1. The exact current state (what is implemented, what is uncommitted, what is unverified).
2. Any place where the handover disagrees with the code.
3. The single next unfinished task, and why it is next.

Then continue from that next task. Recommended order:
1. Confirm physical Android connectivity and sign-in against Neon.
2. Verify the three existing memories and the real photo on the device.
3. Complete and verify the Tigris storage migration while keeping AWS S3 as a fallback.
4. Prepare and verify the Render deployment.
5. Finish the remaining V1 features (settings, resurfacing, share/export, offline states).
6. Prepare the interview demo with a local fallback and a recorded video.
7. Build and test the final Android APK.

Hard rules:
- Do not start over, do not replace the chosen stack (React Native + Expo + TypeScript, FastAPI, Neon PostgreSQL, S3-compatible storage, React Navigation).
- Do not delete the local PostgreSQL database `recall_db`, the Neon database, or `backups/recall_before_neon.dump`.
- Never print, commit or expose secrets (`.env`, passwords, connection strings, AWS keys, presigned URLs).
- Do not delete the AWS S3 bucket until Tigris is fully verified and the existing photo is migrated.
- Do not run destructive database operations without explicit approval.
- Do not commit or push unless I ask.
- Work in focused tasks: explain the plan, make only the necessary changes, verify with real commands, report the exact files changed, and stop.
- I am a beginner: give exact Windows PowerShell commands and explain what each result means.
- Never claim something is fixed unless you tested it. Clearly separate what you verified from what I still need to test on my phone.

Start by reading the handover file and reporting the current state.
```
