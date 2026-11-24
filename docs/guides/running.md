# Guide: running Fibonaipe locally and in production

Short, step-by-step companion to [operations](../specs/operations.md), which holds the reference tables.

## Requirements

- Node 24 or later (`.nvmrc` says 24) and npm 10 or later.
- No native addons and no Docker are needed to run locally.
- Production only: a Postgres database (Supabase or Neon free tier) and a host that runs a Node process.

## Part 1. Run locally

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite serves the UI and the API at the same address.

What you get with no configuration:

- **Storage:** SQLite in the file `apps/web/data/local.sqlite`, created on first run. Rooms survive a restart. Delete the file to start clean. It is git-ignored.
- **Login:** a fake login at `http://localhost:5173/dev/login` (also offered on `/login`). No Google or Supabase account is needed.
- **Realtime:** the client polls the server every 2 to 3 seconds.

### Try a room with several people on one machine

The session cookie `fib_session` is shared by every tab of the same browser profile, so tabs are not separate people. Use separate cookie contexts, for example a normal Chrome window, a Chrome incognito window and an Edge InPrivate window, all on `localhost:5173`.

1. In the first window, create a room and copy the invite link.
2. Open the link in the other windows and join with different nicknames.
3. Add tasks, pick one in the task dropdown, vote in each window and check that others only show a face-down card until the host presses "Revelar".

### Check the project

```powershell
npm run verify
```

This runs lint, typecheck, boundary and i18n checks, the unit tests with coverage, the build and the bundle budget. The E2E step prints "skipped" until Playwright is added.

## Part 2. Production

The production server is one Node process. It serves `/api/*`, `/healthz` and the built client (with a fallback to `index.html` for routes such as `/r/ABCD2345` and `/teams`). On start it applies pending Postgres migrations by itself.

### Step 1. Create the database

1. Create a Postgres project on Supabase or Neon.
2. Copy the connection string. Keep `sslmode=require`.

### Step 2. Prepare the environment variables

Generate the secrets (run each once, keep the output):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Use it for `SESSION_SECRET` and again, with a new value, for `CRON_SECRET`.

| Variable | Value |
| :--- | :--- |
| `NODE_ENV` | `production` |
| `PORT` | The port your host expects. |
| `PUBLIC_APP_URL` | The exact public origin, for example `https://fibonaipe.example.com`. Mutating requests must come from this origin, so a wrong value makes every vote fail. |
| `PERSISTENCE_DRIVER` | `postgres` |
| `DATABASE_URL` | The Postgres connection string. |
| `SESSION_SECRET` | Generated above. |
| `CRON_SECRET` | Generated above. |
| `AUTH_DRIVER` | `supabase` |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | From the Supabase project settings (API). |
| `SUPERADMIN_EMAILS` | Optional. Comma-separated emails. |

> **Required.** In production the server refuses to start unless `SESSION_SECRET`, `CRON_SECRET`, `PUBLIC_APP_URL`, `PERSISTENCE_DRIVER=postgres` and `DATABASE_URL` are set, and the error names what is missing.

`AUTH_DRIVER=dev-fake` is ignored when `NODE_ENV=production`, so the fake login never exists in production.

### Step 3. Configure login (Supabase)

1. In Supabase, open Authentication, then URL configuration.
2. Set the site URL to your `PUBLIC_APP_URL` and add `PUBLIC_APP_URL/login` to the allowed redirect URLs. Magic links and Google both return to `/login`.
3. For Google login, create an OAuth client in Google Cloud and enable the Google provider in Supabase with its client id and secret.

Without Supabase configured, guests can still create and join rooms, but accounts and teams are not available.

### Step 4. Build and start

```powershell
npm ci
npm run build
npm start
```

`npm start` reads the `.env` at the repository root when it exists (variables already set in the environment win). On a host, set the variables in its dashboard instead of using a file.

### Step 5. Check it works

```powershell
curl https://YOUR-HOST/healthz
```

Then open the site, create a room, join from a phone and vote. Stop the process and start it again to confirm the room survives (it is in Postgres).

### Step 6. Schedule the cleanup

Guest rooms expire after one hour. Call the purge endpoint every 15 minutes from any scheduler (GitHub Actions, the host's cron, a free cron service):

```powershell
curl -X POST https://YOUR-HOST/api/internal/cron/purge-expired-rooms -H "x-cron-secret: YOUR_CRON_SECRET"
```

## Where to host

The repository is ready for **Render** (web service) plus **Supabase** (Postgres and login). Both have free tiers. Step-by-step: [deploy to Render and Supabase](deploy-render-supabase.md).

Any other host that runs `npm ci && npm run build` and then `npm start` also works (Railway, Fly.io, a VPS), and there is a `Dockerfile` for container hosts.

Free tiers may sleep the process. The first request after a sleep is slow and the app shows "Reconectando / Acordando servidor...". That is expected; a vote you made stays queued and is sent when the server answers.

## Troubleshooting

| Symptom | Likely cause |
| :--- | :--- |
| Every vote or action fails with a red banner | `PUBLIC_APP_URL` does not match the address in the browser. |
| Login link returns to the wrong page | The redirect URL is missing from the Supabase allow-list. |
| Rooms vanish after a restart | `PERSISTENCE_DRIVER` is not `postgres` (the default is in-memory). |
| Two tabs behave like one person | They share a cookie. Use another browser profile. |
| Port already in use locally | Another dev server holds 5173. `npm run dev` uses `--strictPort` and will not pick another. |
