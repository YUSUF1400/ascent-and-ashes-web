# Ascent & Ashes — استودیو HQ (PWA فارسی ۲۰۲۶)

**چطور امپراتوری‌ها اوج می‌گیرند — و چرا سقوط می‌کنند.**

وب‌اپ / PWA کامل، فارسی و راست‌به‌چپ (`dir="rtl" lang="fa"`) برای **Ascent & Ashes** (`@AscentAndAshes`) — شرکت رسانه‌ای ۳۲ ایجنتی کیس‌استادی‌های کسب‌وکار و فناوری برای یوتیوب و X. این اپ یک SPA استاتیک بدون وابستگی است که روی هر هاست استاتیک رایگان (GitHub Pages، Vercel، Cloudflare Pages) اجرا و روی اندروید، ویندوز، iOS و macOS نصب می‌شود.

> **نسخهٔ ۲۰۲۶ (فارسی):** ۷ تب فارسی — نمای کلی · ۳۲ ایجنت · پایپ‌لاین و QA-31 · نقشه ۹۰ روزه · قوانین و اتوماسیون · نقد درآمد · همگام‌سازی آسرا — به‌همراه **دروازهٔ ریسک ۴ سطحی** (خودکار ۱۲ · اطلاع‌رسانی ۱ · پیش‌نویس ۱۶ · قفل انسانی ۳)، **روبریک ۱۰۰ امتیازی QA-31** (۲۵/۲۲/۲۰/۱۸/۱۵، پایلوت #۱ و #۲ = ۱۰۰/۱۰۰)، **قفل هش SHA-256**، **حلقهٔ بازخورد بستهٔ ۴۸ ساعته** و **خوراک وضعیت زندهٔ `public/data/live-state.json`**.

> **پل دادهٔ زنده:** اپ در هر بار باز شدن `./data/live-state.json` را از گیت‌هاب می‌خواند (شبکه-اول) و KPIها، وضعیت اپیزودها، معماری ۲۰۲۶، اتوماسیون‌ها و لاگ‌ها را تازه می‌کند؛ اگر آفلاین باشد به نسخهٔ همراه `js/data.js` برمی‌گردد. کافی است آسرا همان فایل را در مخزن `YUSUF1400/ascent-and-ashes-web` به‌روز کند تا PWA زنده همان را نشان دهد.

> **اجرای مستقیم زنده** (رندر ویدیو، آپلود، نوشتن در Notion) در **مینی‌اپ Pickle «استودیو Ascent & Ashes»** انجام می‌شود؛ این اپ کابین برنامه‌ریزی، پیگیری و همگام‌سازی است (تب «همگام‌سازی آسرا»).

---

---

## 1. What’s inside (۷ تب فارسی)

| Tab | What it does |
| --- | --- |
| **Overview** | Hero + live KPIs (0/1,000 subscribers, 0/4,000 watch hours, 0/10M Shorts views, 0/25 Outlier-Sprint long-form, QA gate cleared), live launch countdowns for Pilot #01 long-form (29 Dec 2026 · 16:00 Tehran) and Short (20:30 Tehran) + Pilot #02 target, quick links (YouTube Studio, YouTube Channel, X, Notion HQ), computed “Today’s moves”, slate snapshot and org glance. KPIs are editable. |
| **Agents** | The full **32-agent org chart & directory** (6 departments, 4/5/5/8/6/4). Department filter chips, live search across names/roles/KPIs, “Leads only” and “Veto only” toggles. **QA-31 Guardrail — Inspector General** is highlighted with a Veto ribbon, its four authorities (حراست / تحقیق متقابل / ایرادگیری / حق وتو) and a dedicated wide card. Every agent card has a status pill (Active → Focus → Standby), full mandate/KPI/output details and a **Copy Asra command** button. |
| **Pipeline** | Interactive **Kanban + list** for the slate: Pilot #01 Magic AI (Scheduled), Pilot #02 Byju’s (Package Ready · Render Paused), Pilot #03 Rocket (Queued) and the idea backlog. Tick the six stages **Research → Script → QA-31 → Render → Upload → X Promo** per episode, change status, add/edit/delete episode ideas in a modal, and copy per-episode Asra commands (Render, QA-31 audit, Upload, X promo, Notion sync). |
| **Roadmap** | **90-day 2026 roadmap** (29 Dec 2026 → 28 Mar 2027, Day counter), **5 weekly pillars** tracker (3 long-form 10–14 min · 1–2 Shorts 25–35% · 50/50 trend + evergreen · growth craft · dual-platform push), a 13-week log (actuals vs targets), the 3 phases and the milestones (Early YPP 500 + 3,000 h, Full YPP 1,000 + 4,000 h / 10M Shorts views, 25-video Outlier Sprint). |
| **QA-31 Gate** | The **15-point YouTube policy & quality checklist** (YT-01 … YT-15, 13 blockers + 2 warnings) per episode: original thesis/anti-AI-slop, source depth, claims verified, zero-intro 30s hook, title/thumbnail contrast, no clickbait, synthetic disclosure, asset licensing, original narration, attribution & defamation, SEO, 3–5 hashtags, first-hour pinned comment, binge-loop end screen, freshness & safety. Any open blocker triggers **QA-31’s binding VETO**. |
| **Monetization** | YPP readiness tracker (auto from KPIs), the three hard rules, **$100 threshold + 21st–26th payment cycle**, **Path A trusted-contact AdSense** vs **Path B vetted MCN** checklists, **MCN candidate shortlist** (ZigZag Network, Afrak, MobixCube, Youber, JimaxAds) with decision + notes, pre-eligibility checklist and a Toman FX ledger. |
| **Asra Brain Sync** | The **Brain Connection / Sync Bridge**: one-click **Copy Command for Asra** buttons, `ascent-ashes-state.json` **export/import** with validation + preview, Copy State Brief / Copy State JSON, sync log, and an honest note explaining live execution in the Pickle Mini-App vs. this standalone PWA. |

**PWA:** valid `manifest.json` (192/512/maskable icons, shortcuts), app icons generated from the Ascent & Ashes logo, offline-first `sw.js` service worker (cache-first assets, network-first navigation, stale-while-revalidate), install button with `beforeinstallprompt` support, iOS home-screen meta tags, offline bar.

**Design:** dark editorial studio aesthetic — obsidian/midnight-navy gradients, ember orange `#FF5A2E`, gold `#F2B544`, bone white `#F5F1E8`, steel blue `#5B7C99`, signal red `#E23D3D`; bundled Barlow Condensed (headlines), Inter (body), IBM Plex Mono (data) — no external font/CDN calls, works fully offline; responsive down to 360 px.

---

## 2. Project structure

```
ascent-and-ashes-web/
├── public/                      # SOURCE — the site itself (no build step required)
│   ├── index.html               # app shell (hash router: #/overview … #/sync)
│   ├── css/styles.css           # editorial dark theme
│   ├── js/data.js               # generated from ../ascent-and-ashes-repo (32 agents, checks, seeds)
│   ├── js/app.js                # state, views, commands, export/import, PWA wiring
│   ├── manifest.json            # PWA manifest (relative ./ base)
│   ├── sw.js                    # service worker (cache name stamped at build)
│   └── assets/                  # logo, banner, thumbnails, icons, bundled fonts
├── dist/                        # BUILT — ready to upload / serve (generated by scripts/build.py)
├── scripts/
│   ├── build.py                 # public/ → dist/, stamps sw.js, validates manifest
│   └── generate_data.py         # rebuilds public/js/data.js from ascent-and-ashes-repo config
├── .github/workflows/deploy.yml # 1-click GitHub Pages deployment (build + deploy dist)
├── vercel.json                  # Vercel static config (build + headers)
├── package.json                 # optional npm shortcuts (no dependencies)
└── README.md
```

**Tech stack:** pure modern HTML5 + CSS3 + vanilla ES2017 JavaScript (no framework, no bundler, no npm install, no runtime dependencies). This is intentional: the brief allowed Vite + React *or* pure modern HTML/CSS/JS; the workspace has **no Node/npm**, and a zero-build static SPA produces the same self-contained `dist/` with relative `./` base, works on GitHub Pages project sub-paths, on any static server, offline, and never breaks from dependency drift.

---

## 3. Run locally (30 seconds)

```bash
cd ascent-and-ashes-web
python3 scripts/build.py                 # optional — dist/ is already built
python3 -m http.server 4173 --directory dist
# open http://localhost:4173
```

Any static server works (`npx serve dist`, `php -S`, Nginx, etc.). The app uses **hash routes** (`#/agents`, `#/pipeline`, …) so no rewrite rules are needed. Service workers require `http(s)` — on `file://` the app still runs, just without offline caching.

Regenerate the data file from the 32-agent codebase at any time:

```bash
python3 scripts/generate_data.py         # reads ../ascent-and-ashes-repo/config/*.json
python3 scripts/build.py
```

---

## 4. Deploy free — exact steps

### Option A — GitHub Pages (recommended, 1-click via Actions)

1. Create a new public repository on GitHub, e.g. **`ascent-and-ashes-web`** (Settings → nothing else needed).
2. Put this project at the repo root and push:
   ```bash
   cd ascent-and-ashes-web
   git init && git add . && git commit -m "Ascent & Ashes Studio HQ PWA"
   git branch -M main
   git remote add origin https://github.com/<you>/ascent-and-ashes-web.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. (The included workflow `.github/workflows/deploy.yml` runs `python3 scripts/build.py` and deploys `dist/` on every push to `main`.)
4. Wait ~1 minute for the “Deploy Studio HQ to GitHub Pages” workflow → your app is live at `https://<you>.github.io/ascent-and-ashes-web/`. All paths are relative (`./`), so project sub-paths work.
5. Optional: **Settings → Pages → Custom domain** later.

> The existing `YUSUF1400/ascent-and-ashes` repo holds the 32-agent Python codebase and the Pickle GitHub integration still cannot push to it (403 — repo not in the app’s installation). Keep the web app in a separate repo, or upload `dist/` contents into a folder/`docs/` of any repo you control.

### Option B — Vercel

1. Push the project to any GitHub repo (or `npm i -g vercel && vercel` from the folder).
2. On [vercel.com/new](https://vercel.com/new) → **Import** the repo.
3. Settings: Framework Preset **Other** · Build Command `python3 scripts/build.py` · Output Directory `dist` (already declared in `vercel.json`; headers for `sw.js`, `manifest.json` and immutable assets are included).
4. **Deploy** → live at `https://<project>.vercel.app`. Every push redeploys automatically. Free Hobby plan is enough (static hosting, no serverless functions).

### Option C — Cloudflare Pages

1. Push the project to GitHub/GitLab.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to Git** → pick the repo.
3. Build settings: Framework preset **None** · Build command `python3 scripts/build.py` · Build output directory `dist`.
4. **Save and Deploy** → live at `https://<project>.pages.dev`. (Or use “Direct Upload” and drag the `dist/` folder — no build needed.)

### Option D — anywhere else (static)

Upload the contents of `dist/` to Netlify Drop, Firebase Hosting, Surge, Render static sites, an S3 bucket, or any shared hosting. Relative paths mean it works in a subfolder too.

---

## 5. Install as an app (PWA)

- **Android (Chrome / Edge / Samsung Internet):** open the deployed site → the **Install app** button in the header (or browser menu → *Install app / Add to Home screen*).
- **Windows / macOS (Chrome / Edge):** click the install icon in the address bar or **Install app** in the header → the app opens in its own window, offline-ready.
- **iPhone / iPad (Safari):** Share → **Add to Home Screen** (the header button shows this hint on iOS).
- Update flow: `scripts/build.py` stamps a new cache version into `sw.js`; the browser fetches the new service worker and replaces the old cache.

---

## 6. State, persistence & Asra Brain Sync

Everything you change is saved immediately to `localStorage` (`ascent-ashes-state-v1`):

- KPIs, agent statuses, episodes (+ stages, QA gates), 13-week roadmap (actuals + pillars), payout trackers (hard rules, Path A/B, MCN decisions, preflight, FX ledger), sync log.

**Asra Brain Sync** is the honest bridge between this static PWA and Asra in Pickle chat:

1. **Copy command for Asra** — every episode, agent, QA gate and quick action has a button that copies a structured `# ASRA COMMAND` block (action, episode/agent context, stage state, QA gate, publish target, instruction, state stamp). Paste it into Pickle chat.
   - Quick actions in the Sync tab: `START_RENDER` (Pilot #02 Byju’s), `QA31_AUDIT_ALL`, `X_PROMO_UPDATE`, `SYNC_NOTION_HQ`, `WEEKLY_GROWTH_REPORT`, `REFRESH_IDEA_BACKLOG`, `AB_EXPERIMENT_REVIEW`, `DUAL_PLATFORM_BRIEF`, plus `MCN_DUE_DILIGENCE`.
   - Episodes: Render · QA-31 audit · Upload · X promo · Notion sync. Agents: `ASSIGN_AGENT`.
2. **State file `ascent-ashes-state.json`** — **Export** downloads the full snapshot (also *Copy State Brief* for a readable summary and *Copy JSON*). **Import** accepts a snapshot from Asra (file picker or drag & drop), validates it, shows a summary and applies only after you confirm. Import replaces local state; a reset-to-defaults button restores the seeded 29 Dec 2026 slate.
3. **Why not live?** A standalone static site cannot call Pickle’s internal backend APIs. **Live direct execution** (running agents, rendering, uploading, writing to Notion) runs inside the **Pickle Mini-App “Ascent & Ashes HQ”**, which is connected to the workspace backend. This app is the planning/tracking cockpit and syncs via clipboard commands and the JSON state file.

---

## 6.5. Live-state bridge (`public/data/live-state.json`)

- Written by `python3 scripts/generate_data.py` from `ascent-and-ashes-repo` (agents, governance, rubric, pilot packages, approval locks, 48h feedback, `.pipeline_history.json`) plus `scheduled-actions/`.
- Schema: `ascent-ashes.live-state/v1` — `kpis`, `today.schedule` (۱۶:۰۰ long-form · ۱۶:۱۵ X post · ۲۰:۳۰ Short, Tehran), `governance` (4-tier counts, rubric, rejection path, SHA-256 lock policy, feedback loop), `feedback`, `episodes` (status, score, qa map, lock, fact judge), `automations`, `logs`, `meta`.
- The PWA fetches `./data/live-state.json` on load with `cache: 'no-store'`; a new `generated_at` stamp is applied to KPIs + episodes (a reload with the same stamp keeps local edits in `localStorage`). The service worker serves it network-first and falls back to cache offline.
- Updating it on GitHub (`YUSUF1400/ascent-and-ashes-web` → `public/data/live-state.json` → commit to `main`) triggers the Pages workflow automatically; open the app again to see the new numbers.

## 7. Content sourced from the codebase

Generated by `scripts/generate_data.py` from `../ascent-and-ashes-repo`:

- `config/agents.json` — all 32 agents (id, name, role, department, stage, leads, KPIs, inputs/outputs, QA-31 `veto_power` + authorities).
- `config/pipeline.json` — 6 gated stages and 32 artefacts.
- `config/brand.json` — palette, growth rules, 2026 roadmap (3 long-form + 1–2 Shorts, 50/50 mix, 25-video outlier sprint, Early/Full YPP milestones), company-wide directive.
- `content/pilot-01|pilot-02` — QA 15/15 verdicts, fingerprints, publish targets, asset thumbnails.

The 15 QA checks follow `docs/policy-checklist.md` (YouTube inauthentic-content update, 15 Jul 2025). Payout logic follows `docs/payout-readiness.md` (readiness checklist, not legal/financial advice). MCN names (ZigZag Network, Afrak, MobixCube, Youber, JimaxAds) are candidate options from the project brief and are **not yet vetted** — the UI says so and provides a due-diligence command.

---

## 8. Verification

Tested end-to-end in headless Chromium (Playwright) at 1440×1000 and 390×844 (Android):

- All 7 tabs render, zero console errors, zero page errors, zero failed requests, zero horizontal overflow on desktop and mobile.
- Agents: 32 cards, search “guard” → 1 result, department filter (Script = 5), status cycle, clipboard command.
- Pipeline: 5 Kanban columns / 6 cards, stage toggle, list view, add + delete episode via modal.
- Roadmap: 5 pillars, 13 week pills, pillar toggle + week inputs persist.
- QA-31: unchecking YT-01 flips verdict to **VETO — RELEASE BLOCKED**; “Mark all 15 pass” → **CLEARED FOR PUBLISH**.
- Monetization: Path A select, checklist toggle, ledger row adds + totals.
- Sync: quick command copies to clipboard, export downloads `ascent-ashes-state.json` (9.9 KB), import previews + applies.
- Service worker registers; manifest + all icons/fonts load.
- Screenshots: `../downloads/web-app-desktop.png`, `../downloads/web-app-mobile.png`.

---

## 9. License

MIT — © Ascent & Ashes.
