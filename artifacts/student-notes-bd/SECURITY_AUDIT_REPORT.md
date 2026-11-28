# Student Notes BD — Audit Report (2026-11-26)

## What was and was NOT run
| Item | Status |
|---|---|
| Semgrep scan | **NOT RUN** — no internet in the audit sandbox, `pip install semgrep` failed. Config added; run locally. |
| Playwright tests | **NOT RUN** — app dependencies could not be installed (no internet), so the web build never started. Tests written; run locally. |
| Manual code review (grep + reading) | Done: `context/`, `app/` auth screens, `constants/`, `backend/` (PHP), `api-server/`, `snbd_supabase_schema.sql` |
| Syntax-only TypeScript check of edited files | Done (no syntax errors; full type-check needs `npm install`) |
| Supabase SQL executed on Postgres | **NOT RUN** |

## Findings (manual review — not Semgrep output)
| # | Severity | Where | Issue | Status |
|---|---|---|---|---|
| 1 | Medium | `api-server/src/routes/dashboard.ts` | Admin key compared with `!==` (timing attack) | **Fixed** (timingSafeEqual) |
| 2 | Medium | `api-server` dashboard | Admin key is sent in the URL query string (ends up in logs/history) | Open — changing it breaks the dashboard JS; use a header later |
| 3 | High if deployed | `backend/config.php` | Hard-coded `API_BASIC_PASS`, placeholder `JWT_SECRET`, DB `root` with empty password, `CORS: *` | Open — legacy PHP, not used by the app now. Do not deploy it; remove folder when ready |
| 4 | Low | `utils/crypto.ts` | `APP_SECRET` is hard-coded in the bundle (only protects web-fallback storage; native uses SecureStore) | Open — not a real secret, cannot be fixed client-side |
| 5 | Low | `api-server/src/app.ts` | `cors()` allows every origin | Open — legacy Express |
| 6 | Info | PHP `get_notes.php` etc. | SQL uses prepared statements; the one interpolated `$where` is built from fixed fragments | OK, no injection found |
| 7 | Info | Express dashboard | User text is HTML-escaped (`escHtml`); no XSS found | OK |
| 8 | Info | Supabase schema (new) | No rate limit on `register`; 5-fail login lock can be used to lock someone out; anyone with the publishable key can upload ≤2 MB images to `snbd-avatars` | Open — accepted trade-offs, see notes |
| 9 | Info | npm audit (user's output) | 26 vulnerabilities, mostly dev/build tooling (esbuild, zod) | Open — `npm audit fix --force` NOT recommended (breaks zod v4) |

## Bugs
No runtime/UI bugs were *confirmed*, because the app was never run here. Earlier in this session real build bugs were found and fixed: Play Console warnings (R8, orientation, target SDK), Metro/CMake errors on Windows.

## How to run the real audit
    cd artifacts/student-notes-bd
    pip install semgrep            # or: docker run --rm -v "%cd%:/src" semgrep/semgrep semgrep scan ...
    npm run audit:semgrep
    npx expo install react-native-web react-dom @expo/metro-runtime
    npm install
    npm run test:e2e:install
    npm run test:e2e
Playwright tests mock all Supabase calls, so they never touch your real database.
