# Guide: deploy to Render and Supabase

For someone who has never deployed. Total time: about 45 minutes. Cost: US$ 0 on free tiers.

Repository: `https://github.com/zee-dash-one/fibonaipe` (public).

**What each piece does**

| Piece | Role |
| :--- | :--- |
| GitHub | Holds the code. Render builds from it. GitHub Actions runs the checks and the cleanup. |
| Supabase | The Postgres database and the login (magic link and Google). |
| Render | Runs the app (`npm start`) and gives it a public `https://` address. |

Accounts, passwords and secrets are yours to create and type. Nothing in this repository contains them, and the repository is public, so never commit them.

## Checklist (fill as you go)

Keep a private note (a password manager, not a file in the repository) with these values:

| # | Value | Where it comes from | Where it goes |
| :-- | :--- | :--- | :--- |
| A | Project URL (`https://xxxx.supabase.co`) | Supabase, step 2 | Render `SUPABASE_URL` |
| B | anon key | Supabase, step 2 | Render `SUPABASE_ANON_KEY` |
| C | service_role key (secret) | Supabase, step 2 | Render `SUPABASE_SERVICE_ROLE_KEY` |
| D | Session pooler connection string | Supabase, step 2 | Render `DATABASE_URL` |
| E | Public address (`https://fibonaipe.onrender.com`) | Render, step 3 | Render `PUBLIC_APP_URL`, Supabase Site URL, GitHub secret `APP_URL` |
| F | `CRON_SECRET` | Render, generated | GitHub secret `CRON_SECRET` |

## Step 1. Code on GitHub

The code lives in the `zee-dash-one` organization. To push you need the GitHub CLI authorized with the `workflow` permission, because the repository contains workflows:

```powershell
gh auth refresh -h github.com -s workflow
```

It prints a code and opens a browser page. Paste the code there and approve. Then:

```powershell
git push -u origin main
```

Check `https://github.com/zee-dash-one/fibonaipe`: the files must be there. The Actions tab will start running `CI` (it runs `npm run verify`).

## Step 2. Database and login on Supabase

### 2.1 Create the project

1. Go to `supabase.com` and sign in (GitHub login is fine).
2. Click **New project**. Pick an organization.
3. Fill the form:
   - **Name:** `fibonaipe`.
   - **Database password:** click Generate, then **copy it into your private note now**. Supabase will not show it again.
   - **Region:** the one closest to your users (for Brazil, South America, São Paulo).
   - **Plan:** Free.
4. Click **Create new project** and wait about 2 minutes until the dashboard loads.

### 2.2 Copy the API values (A, B, C)

1. In the left menu, click the gear icon (**Project Settings**), then **API Keys** (older dashboards: **API**).
2. Copy the **Project URL** (value A).
3. Copy the **anon / public** key (value B). It is safe to expose, but the server needs it.
4. Copy the **service_role** key (value C). Treat it like a password: only Render may have it. Never put it in the browser, in the repository or in chat.

### 2.3 Copy the database connection string (D)

1. Click **Connect** (top bar of the project), or Project Settings, then **Database**.
2. Choose the **Session pooler** option (port **5432**).
3. Copy the URI. It looks like `postgres://postgres.xxxx:[YOUR-PASSWORD]@aws-0-REGION.pooler.supabase.com:5432/postgres`.
4. Replace `[YOUR-PASSWORD]` with the database password from step 2.1. If the password has special characters (`@`, `/`, `#`), they must be URL-encoded; the easiest fix is to reset the password to letters and numbers only (Project Settings, Database, Reset database password).

Why the session pooler: the direct address is IPv6-only on the free plan, and Render's free tier often cannot reach it. Do not use the transaction pooler (port 6543).

You do not create any table. The app creates them the first time it starts.

## Step 3. Create the app on Render

### 3.1 Decide the address (E)

Render gives each service `https://<service-name>.onrender.com`. The service is named `fibonaipe` in `render.yaml`, so the address will be `https://fibonaipe.onrender.com` if the name is free. If someone else holds the name, Render appends letters (for example `fibonaipe-x7k2.onrender.com`). You see the final address on the service page after the first deploy; if it differs, fix `PUBLIC_APP_URL` (3.3), the Supabase Site URL (step 4) and the GitHub secret `APP_URL` (step 5).

### 3.2 Create the Blueprint

1. Go to `render.com` and sign up with GitHub.
2. Click **New**, then **Blueprint**.
3. Connect GitHub if asked, and grant Render access to `zee-dash-one/fibonaipe`. For an organization, the GitHub page may say an owner must approve: ask an owner of `zee-dash-one` to approve the Render app, or pick only this repository.
4. Select `zee-dash-one/fibonaipe`, branch `main`. Render reads `render.yaml` and shows one web service, `fibonaipe`, free plan.
5. Render asks for the variables marked as manual. Fill them from your note:

| Variable | Value |
| :--- | :--- |
| `PUBLIC_APP_URL` | E, with `https://` and no trailing slash. |
| `DATABASE_URL` | D. |
| `SUPABASE_URL` | A. |
| `SUPABASE_ANON_KEY` | B. |
| `SUPABASE_SERVICE_ROLE_KEY` | C. |

`SESSION_SECRET` and `CRON_SECRET` are generated by Render; you do not type them.

6. Click **Apply** (or **Deploy Blueprint**). The first build takes 3 to 6 minutes. Open the **Logs** tab to follow it.

### 3.3 Fix anything that fails

| What you see in the log | Meaning | Fix |
| :--- | :--- | :--- |
| `Invalid production environment. Set: ...` | A variable is missing. The message names it. | Service, **Environment** tab, add it, then **Manual Deploy**. |
| Connection error, `ENOTFOUND` or timeout to the database | Wrong `DATABASE_URL` (direct address or wrong password). | Redo 2.3 using the session pooler and the right password. |
| `password authentication failed` | The password in `DATABASE_URL` is wrong. | Reset the database password in Supabase and update `DATABASE_URL`. |
| Build error | A real code problem. | Copy the log and send it to whoever maintains the code. |

### 3.4 Confirm it is alive

When the service shows **Live**, open `https://<your-address>/healthz`. A short success answer means the server is up and the database tables were created. Then open the address itself: the home page must load.

### 3.5 Copy the cron secret (F)

1. In the service, open **Environment**.
2. Find `CRON_SECRET`, click the eye icon to show it and copy it into your note.

## Step 4. Allow login in Supabase

Guests can already create rooms and vote without this step. Accounts, teams and "Criar sala" for a team need it.

1. In Supabase, left menu **Authentication**, then **URL Configuration**.
2. **Site URL:** paste E (your Render address).
3. **Redirect URLs:** click **Add URL** and enter `https://<your-address>/login` (replace with E). Save.
4. Magic link by e-mail works with no more setup. The free plan limits how many e-mails it sends per hour; for a small team that is enough.

### Optional: Google login

1. Go to `console.cloud.google.com`, create a project, then **APIs & Services**, **OAuth consent screen**, and fill the basics (app name, your e-mail).
2. **Credentials**, **Create credentials**, **OAuth client ID**, type **Web application**.
3. In Supabase, **Authentication**, **Sign In / Providers**, **Google**: copy the **Callback URL** shown there.
4. Back in Google, paste it under **Authorized redirect URIs** and create the client. Copy the Client ID and Client secret.
5. In Supabase, enable Google and paste the Client ID and Client secret. Save.

## Step 5. Schedule the cleanup on GitHub

Guest rooms expire after one hour. A workflow calls the server every 15 minutes to remove them.

1. Open `https://github.com/zee-dash-one/fibonaipe`, then **Settings**, **Secrets and variables**, **Actions**. (You need admin rights on the repository. If Settings is missing, ask an owner of `zee-dash-one`.)
2. Click **New repository secret** twice:
   - Name `APP_URL`, value E.
   - Name `CRON_SECRET`, value F.
3. Open the **Actions** tab, choose **Purge expired rooms**, click **Run workflow**. A green check means it worked. If the run reports missing secrets, add both as repository Actions secrets (environment secrets are not available to this workflow). A red X with `403` means `CRON_SECRET` differs from the one on Render; a connection error means `APP_URL` is wrong.

GitHub may delay scheduled runs by several minutes. That does not matter for a one-hour limit.

## Step 6. Test like a user

1. On your computer, open the site and create a room.
2. Open the invite link on your phone and join with another name.
3. Add a task, pick it in the dropdown, vote on both devices, reveal.
4. Open `/login`, ask for a magic link, open the e-mail on the same browser, sign in.
5. Create a team, click **Criar sala** on it and confirm the room is linked to the team.
6. On Render, **Manual Deploy**, **Restart service**, and confirm the room is still there.

## Free tier behavior

- **Render** sleeps the free service after about 15 minutes without traffic. The next visit can take up to a minute and the app shows "Reconectando / Acordando servidor...". Open the site a few minutes before a planning meeting. A paid plan removes the sleep.
- **Supabase** pauses free projects after a week without activity. Open the dashboard to resume.

## Updating

Push to `main`. Render redeploys by itself and GitHub Actions runs `npm run verify` (`.github/workflows/ci.yml`).

## If a secret leaks

The repository is public. If a key is ever committed or pasted somewhere public, rotate it at once: in Supabase (Project Settings, API, regenerate keys; Database, reset password) and in Render (new `SESSION_SECRET` and `CRON_SECRET`, then update the GitHub secret). Removing the commit does not undo the exposure.

## Other hosts

The `Dockerfile` builds an image that listens on `PORT` (default 8787) and needs `NODE_ENV=production`, `PERSISTENCE_DRIVER=postgres`, `AUTH_DRIVER=supabase`, `DATABASE_URL`, `PUBLIC_APP_URL`, `SESSION_SECRET`, `CRON_SECRET` and the three Supabase variables.
