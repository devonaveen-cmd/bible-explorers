# Bible Explorers

A year-long Sunday school web app for kids aged 8–12: weekly Bible
topics, stories, questions, mini-games, stars, attendance, and a
teacher dashboard. Static site (no build step) for **GitHub Pages**,
with **Supabase** (free tier) as the sync backend so students' phones
and the teacher's device stay in sync in real time.

Without Supabase keys it runs in **demo mode** on one device
(localStorage) — useful for trying it, not for a class.

## Files

| File | What it is |
|---|---|
| `index.html` | App shell |
| `styles.css` | Design (calm, scene-only, no animation) |
| `data.js` | **All topic content** — add weekly topics here |
| `config.js` | Supabase keys + demo teacher PIN |
| `store.js` | Data layer: Supabase sync or localStorage demo |
| `app.js` | Screens + games |
| `manifest.webmanifest`, `sw.js`, `icons/` | Installable PWA |
| `supabase/schema.sql` | Database tables, security, seed |

## Deploy: 1) GitHub Pages (hosting)

1. Create a GitHub repository, e.g. `bible-explorers` (public).
2. Upload/commit everything in this folder to the repo root
   (or put it in a `docs/` folder — root is simpler).
3. Repo → **Settings → Pages** → Source: *Deploy from a branch* →
   Branch: `main`, folder `/ (root)` → Save.
4. After a minute the app is live at
   `https://<your-username>.github.io/bible-explorers/`
5. Send that link to parents/kids with the install steps below.

Every later change (new topic in `data.js`, new keys in `config.js`)
deploys by committing and pushing; Pages updates automatically.
If kids see an old version, bump `CACHE` in `sw.js` (e.g. `v2`)
in the same commit — that forces phones to fetch the new shell.

## Deploy: 2) Supabase (sync, attendance, scores, alerts)

1. Go to supabase.com → create a free account → **New project**
   (any name/region; save the database password somewhere safe).
2. In the project: **SQL Editor → New query** → paste all of
   `supabase/schema.sql` → **Run**. This creates the tables,
   Row Level Security, Realtime, and seeds Seven Miracles
   (published) + Parables (draft).
3. **Authentication → Users → Add user**: create the teacher account
   (your email + a password). Then **Authentication → Providers →
   Email**: turn **off** “Allow new users to sign up”, so nobody else
   can create an account. (Any signed-in user = teacher.)
4. **Project Settings → API**: copy the **Project URL** and the
   **anon public** key into `config.js`:
   ```js
   SUPABASE_URL: "https://xxxx.supabase.co",
   SUPABASE_ANON_KEY: "eyJ...."
   ```
   The anon key is meant to be public in a static site; the RLS
   policies in `schema.sql` are what protect the data.
   **Never** put the `service_role` key in `config.js`.
5. Commit/push `config.js`. The badge at the top of the app changes
   from `demo` to `synced`.
6. Open the app → **Teacher** → sign in with the teacher email/password.

That's it. From then on:

- A student types their name once, taps **“I'm here today”** →
  attendance row syncs to the teacher dashboard.
- Finishing a story saves score/stars → a “finished” notification
  appears live in the teacher's **Finished stories** feed (and as a
  browser alert if the teacher allowed alerts and the tab is open).
- Teacher publishes a topic (e.g. Parables next week) → every
  student's app gets a **“New material is ready!”** alert live,
  and the topic unlocks on their Topic Map.

## Weekly routine (the next year)

Two ways to add a week:

**A. Full topic (recommended for real lessons)** — add a topic object
to `data.js` (copy an existing one: stories, portions, 3 questions,
one game each; game types: `quiz`, `unscramble`, `wordsearch`,
`fillblank`, `crossword`, `matching`, `sequence`), set
`published: false`, push. Then in the app's Teacher tab tap
**Publish & alert students** when ready. Publishing syncs through
Supabase, so no second deploy is needed to unlock it.

**B. Quick topic from the phone** — Teacher tab → *Add next week's
topic*: title, date, portion, one story + one question. It syncs
through Supabase (stored as JSON in `topics.content`) and can be
published immediately with the alert. Good for a simple week;
richer games still come from `data.js`.

Parables of Jesus (Prodigal Son, Good Samaritan, Sower, Lost Sheep)
is already in `data.js` as a **draft** — publish it from the Teacher
tab when that week comes.

## Install on kids' phones

Send the GitHub Pages link with:

> **Bible Explorers**
> 1. Open the link on your phone.
> 2. iPhone: Share → “Add to Home Screen”. Android: ⋮ → “Add to Home screen / Install app”.
> 3. Open it from the home screen, type your child's name (same name every week), tap “I'm here today”, and start the topic.
> No printing, no payment. Stars and progress save automatically.

## Notifications — what works, honestly

- **In-app alerts (bell icon)**: always work. Completions for the
  teacher, new-material alerts for students.
- **Live alerts while the app/tab is open**: work in Supabase mode
  via Realtime, plus the browser Notification API if the user tapped
  “Turn on alerts” and allowed permission.
- **True push when the app is fully closed** (like WhatsApp): this
  needs Web Push — a VAPID key pair, storing each device's push
  subscription, and a sender such as a Supabase Edge Function that
  fires on new `notifications` rows. The service worker already has
  the `push` handler ready. This is a deliberate next step, not
  included yet — it is **not** faked. Note iOS only supports Web Push
  for installed PWAs (16.4+) and each parent must allow it.

## Identity & safety notes

- Students use **name only, no password** — deliberate for ages 8–12.
  That means a child could type a classmate's name; the teacher
  roster + attendance view makes that visible. Don't store anything
  sensitive in the app beyond first names and scores.
- Anonymous database access is limited by RLS: read published
  topics, add a student, check in, save scores, read alerts.
  Only the signed-in teacher can publish topics or delete data.
- Demo-mode teacher PIN lives in `config.js` (`TEACHER_PIN`, default
  `2468`) — change it before sharing even a demo link. In Supabase
  mode the PIN is not used; teacher login is email + password.
- Free-tier Supabase pauses a project after ~1 week of no activity;
  opening the dashboard (or weekly class use) keeps it awake. If it
  pauses, one click in the dashboard restores it, data intact.

## Local test

```bash
cd bible-explorers
python3 -m http.server 8000
# open http://localhost:8000
```
