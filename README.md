# SocialPro

AI social media planner for South African small businesses and agencies.
Desktop app for **macOS 13 Ventura+ (Intel and Apple Silicon)** and **Windows 10/11**, built with
**Tauri 2 + React + Vite + TypeScript + Tailwind**, with **Supabase** for login, database, storage and Edge Functions.

Designed by BT Design.

---

## What's inside

```
socialPRO/
├─ src/                    React app (all screens)
│  ├─ pages/               Dashboard, Ideas, Create, Calendar, Campaigns, Hashtags, Analytics, Brands, Settings, Admin, Login
│  ├─ components/          Sidebar, title bar, search (⌘/Ctrl+K), video insights, UI kit, logo
│  ├─ context/app.tsx      Auth, active brand, plan, theme, toasts
│  └─ lib/                 Supabase client, offline store + sync queue, AI calls, exports (CSV/PDF), desktop helpers
├─ shared/                 Types, platform rules and SA marketing moments – reuse these in the web and mobile apps
├─ src-tauri/              Desktop shell (Rust): window, deep links, notifications, updater, installers, icons
├─ supabase/
│  ├─ migrations/          Tables, Row Level Security, storage buckets, new-user demo brand
│  ├─ functions/           Edge Functions: ai, social-connect, social-callback, social-sync, billing-webhook, delete-account, send-invite
│  └─ cron.sql             Optional 6-hourly stats refresh
├─ brand/                  SocialPro logo + BT Design logo files
└─ .github/workflows/build-desktop.yml   Mac + Windows build with auto-update (see section 5)
```

**Security:** the desktop app only ever holds the public Supabase *anon* key. The AI key, social platform secrets and
social access tokens live in Supabase (secrets / a locked table that only Edge Functions can read). Every table has RLS on;
media is in private buckets; plan limits (brands, AI captions, Agency-only features) are enforced in the database and Edge Functions.

**Offline:** everything you've opened is cached on the computer. Edits made offline are queued and sent when you're back online.

---

## 1. Try it right now (demo mode, no setup)

You need **Node.js 20+** and **Rust** (you already have Rust on your Mac).

```bash
cd "~/Desktop/App By BT Design/socialPRO"
npm install
npm run app:dev        # opens the desktop app
```

With no `.env` file the app runs in **demo mode**: sample data for "Salt & Ember Café", sample AI answers. Click
"Explore the demo without signing in".

> Just want to look at it in a browser? `npm run dev` and open http://localhost:1420

### Extra setup per computer
- **macOS:** `xcode-select --install` (once).
- **Windows 10/11:** install the "Desktop development with C++" workload from Visual Studio Build Tools, and Rust from https://rustup.rs.
  WebView2 is already on Windows 11; the installer adds it on Windows 10 if missing.

---

## 2. Connect Supabase (go live)

1. Create a project at https://supabase.com (region: **Cape Town / af-south-1** if available, for POPIA and speed).
2. Install the CLI and link:
   ```bash
   npm i -g supabase
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push              # creates tables, RLS, storage, demo-brand trigger
   ```
3. Copy `.env.example` to `.env` and fill in **Project URL** and **anon public key** (Project Settings → API).
4. **Google login:** Supabase → Authentication → Providers → Google (add your Google OAuth client).
   Add `socialpro://auth-callback` to Authentication → URL Configuration → Redirect URLs.
5. **AI (free):** get a free Google Gemini key at aistudio.google.com (no card), then
   ```bash
   supabase secrets set GEMINI_API_KEY=...                # free tier; or ANTHROPIC_API_KEY=sk-ant-... (paid, used first unless AI_PROVIDER=gemini)
   supabase functions deploy ai
   supabase functions deploy send-invite
   supabase functions deploy delete-account
   ```
6. Make yourself admin (SQL editor): `update profiles set is_admin = true where id = (select id from auth.users where email = 'you@…');`

New users automatically get a 7-day Pro trial and the demo brand with a sample week of posts.

---

## 3. Connect social accounts (video stats + AI video ideas)

Customers click **Connect** on the Analytics page (or the bottom of the dashboard). Their browser opens the platform's own sign-in,
and the stats sync into SocialPro. Each platform must approve your app first — **start these early, reviews take 1–4 weeks**.

Redirect URL to register with every platform:
`https://<project-ref>.supabase.co/functions/v1/social-callback`

| Platform | Where to create the app | Permissions to request | Secrets |
|---|---|---|---|
| Instagram (Business/Creator accounts) | developers.facebook.com → app with "Instagram API with Instagram Login" | `instagram_business_basic`, `instagram_business_manage_insights` | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` |
| Facebook Pages | Same Meta app → Facebook Login | `pages_show_list`, `pages_read_engagement`, `read_insights` | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` |
| TikTok | developers.tiktok.com → Login Kit + Display API | `user.info.basic`, `video.list` | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` |
| YouTube Shorts | console.cloud.google.com → OAuth client (Web) + enable YouTube Data API v3 and YouTube Analytics API | `youtube.readonly`, `yt-analytics.readonly` | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET` |
| LinkedIn | Needs LinkedIn's Community Management API approval | — | shown as "coming soon" in the app |

```bash
supabase secrets set INSTAGRAM_APP_ID=... INSTAGRAM_APP_SECRET=... FACEBOOK_APP_ID=... FACEBOOK_APP_SECRET=... \
  TIKTOK_CLIENT_KEY=... TIKTOK_CLIENT_SECRET=... GOOGLE_OAUTH_CLIENT_ID=... GOOGLE_OAUTH_CLIENT_SECRET=... CRON_SECRET=$(openssl rand -hex 24)
supabase functions deploy social-connect
supabase functions deploy social-callback
supabase functions deploy social-sync
```
Then run `supabase/cron.sql` (fill in your project ref and CRON_SECRET) to refresh stats every 6 hours.

What each platform shares: Instagram and YouTube give views, likes, comments, shares, saves and watch time; YouTube also gives a
second-by-second retention curve and traffic sources; TikTok's public API gives views, likes, comments and shares only.
The app shows what's available and says so when a platform doesn't share something.

Platform APIs change often. If a metric stops coming through, check `supabase functions logs social-sync`
and the metric lists in `supabase/functions/_shared/social.ts`.

---

## Video editor

Cut, caption and resize videos inside SocialPro, then export an MP4 (Video editor in the menu).

- **Timeline:** videos and photos play in order; drag to reorder, drag edges to trim, **S** splits at the playhead, ⌘Z / ⇧⌘Z undo and redo, ⌘D duplicates, ⌫ deletes, Space plays, ←/→ step one frame (Shift: one second), +/− zoom.
- **Per clip:** speed (0.25×–3×), volume and mute, fill/fit framing, 8 colour filters, brightness/contrast/saturation, slow zoom on photos.
- **Transitions:** dissolve, dip to black, flash, slide, slide up, wipe, circle and zoom (click the ⇄ dot between two clips).
- **Text:** 8 styles (Bold, Boxed, Brand, Loud, Clean, Editorial, Note, Dark), colours, outline, box, size, alignment, pop/fade/rise animation; drag on the preview to position.
- **Captions:** auto captions from speech, import/export `.srt`, caption styles, words per line, position.
- **Audio:** music, voice-overs and sound effects with volume and fades; music is lowered automatically while your clips have sound.
- **Formats:** 9:16, 1:1, 4:5, 16:9 with blur/black/white/brand background behind “fit” clips; export 720p, 1080p or 4K at 24/30/60 fps, plus a cover image.

Projects are saved on the computer. Exports go to the Downloads folder. The export engine is ffmpeg 6.1 (static build from `eugeneware/ffmpeg-static`), downloaded and bundled by the GitHub build; nothing to install.

**Auto captions** use Whisper speech-to-text through a Supabase function, free via Groq (console.groq.com):
```bash
supabase secrets set GROQ_API_KEY=gsk_...              # or OPENAI_API_KEY=sk-... (paid)
supabase functions deploy transcribe
```

---

## 4. Payments (switched off for now)

Plans: **Starter R99** (1 brand, 30 AI captions), **Pro R249** (3 brands, unlimited captions, campaigns, analytics),
**Agency R399** (10 brands, client PDF reports, team members). 7-day free trial.

When ready:
- **Paystack:** `supabase secrets set PAYSTACK_SECRET_KEY=sk_live_...`; webhook URL `…/functions/v1/billing-webhook?provider=paystack`;
  put `{ user_id, tier }` in the subscription metadata at checkout.
- **PayFast:** `supabase secrets set PAYFAST_PASSPHRASE=...` (and `PAYFAST_SANDBOX=true` while testing); notify URL
  `…/functions/v1/billing-webhook?provider=payfast`; send `custom_str1=user_id`, `custom_str2=tier`.
- `supabase functions deploy billing-webhook`, then turn on the `payments` flag in the Admin screen.

---

## 5. Build installers

### Mac (on your Mac)
```bash
npm run app:build                      # .app + .dmg for this Mac's chip
npm run app:build:mac-universal        # one .dmg for Intel + Apple Silicon
#   rustup target add aarch64-apple-darwin x86_64-apple-darwin   (first time)
```
Output: `src-tauri/target/**/bundle/dmg/SocialPro_0.1.0_*.dmg`

### Windows (on a Windows PC, or let GitHub build it)
```powershell
npm install
npm run app:build
```
Output: `src-tauri\target\release\bundle\nsis\SocialPro_0.1.0_x64-setup.exe` and `...\msi\SocialPro_0.1.0_x64_en-US.msi`

### Releases and auto-update (recommended)
Same setup as Holdbay and LeadNest:
1. GitHub → **socialpro-desktop → Actions → Build SocialPro desktop → Run workflow**, type the new version (e.g. `0.1.2`), **Run workflow**.
2. About 15–20 minutes later, GitHub → **Releases** has a draft with the Mac `.dmg` and the Windows `.exe` / `.msi`.
3. **Edit → Publish release.** Installed copies of SocialPro update themselves on their next launch.

Secrets: `TAURI_SIGNING_PRIVATE_KEY` (the update key, already added). Optional: `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` (without them the app is built in demo mode). The Apple signing lines are commented out
in `.github/workflows/build-desktop.yml` until you have an Apple Developer account.

Without Apple notarisation, Mac users right-click → Open the first time. Without a Windows code-signing certificate,
Windows shows "More info → Run anyway".

---

## 6. Sharing the backend with a web or mobile app later

Everything business-related lives in Supabase, so a web app (e.g. Next.js on Netlify) or a mobile app (Expo / React Native)
just needs the same `VITE_SUPABASE_URL` + anon key, the types in `shared/`, and calls to the same Edge Functions
(`ai`, `social-connect`, …). RLS rules apply the same way everywhere.

Phase 2 (publishing posts straight to platforms) is prepared: `direct_publish` feature flag, the `posts` table already stores
platform, time, caption and media, and the social tokens are stored server-side. Publishing needs extra platform
permissions (e.g. `instagram_business_content_publish`, TikTok Content Posting API) and their app reviews.

---

## Keyboard shortcuts
- **⌘/Ctrl + N** – new post
- **⌘/Ctrl + K** – search posts, ideas and hashtags, or jump to a page

## Privacy (POPIA)
Settings → Privacy & data: privacy policy, terms, and **Delete my account** (removes the account, brands, posts, media and
social connections). Publish your privacy policy and terms at the URLs in `src/pages/Settings.tsx` before launch.
