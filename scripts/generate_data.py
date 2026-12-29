#!/usr/bin/env python3
"""Generate public/js/data.js for the Ascent & Ashes Studio HQ web app.

Sources (read-only):
  ../ascent-and-ashes-repo/config/agents.json
  ../ascent-and-ashes-repo/config/pipeline.json
  ../ascent-and-ashes-repo/config/brand.json
  ../ascent-and-ashes-repo/content/pilot-01|pilot-02/production_package.json

Run from the ascent-and-ashes-web/ folder:
  python3 scripts/generate_data.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HERE)
ROOT = os.path.dirname(WEB)
REPO = os.path.join(ROOT, "ascent-and-ashes-repo")


def load(path):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def short_role(role: str) -> str:
    return role


def main():
    agents_cfg = load(os.path.join(REPO, "config", "agents.json"))
    pipeline_cfg = load(os.path.join(REPO, "config", "pipeline.json"))
    brand = load(os.path.join(REPO, "config", "brand.json"))
    pkg1 = load(os.path.join(REPO, "content", "pilot-01", "production_package.json"))
    pkg2 = load(os.path.join(REPO, "content", "pilot-02", "production_package.json"))

    departments = []
    for d in agents_cfg["departments"]:
        departments.append({
            "id": d["id"],
            "name": d["name"],
            "count": d["expected_agents"],
            "mandate": d["mandate"],
        })

    agents = []
    for a in agents_cfg["agents"]:
        agents.append({
            "id": a["id"],
            "name": a["name"],
            "role": a["role"],
            "dept": a["department"],
            "stage": a["stage"],
            "lead": bool(a.get("department_lead")),
            "stratLead": bool(a.get("strategy_lead")),
            "veto": bool(a.get("veto_power")),
            "authority": a.get("authority", []),
            "kpis": a.get("kpis", []),
            "inputs": a.get("inputs", []),
            "outputs": a.get("outputs", []),
            "organicLead": bool(a.get("organic_engagement_lead")),
        })

    stages = []
    for s in pipeline_cfg["pipeline"]["stages"]:
        stages.append({
            "id": s["id"],
            "order": s["order"],
            "name": s["name"],
            "gate": s["gate"],
            "purpose": s["purpose"],
            "agents": s["agents"],
            "artifacts": len(s.get("artifacts", [])),
        })

    checks = [
        {"id": "YT-01", "severity": "blocker", "title": "Original thesis & non-template evidence",
         "summary": "Thesis & original insight ≥ 80 chars, originality ≥ 7.0, ≥ 3 non-template elements, fingerprint not reused from an earlier episode. Anti-AI-slop: no interchangeable template."},
        {"id": "YT-02", "severity": "blocker", "title": "Source depth",
         "summary": "≥ 5 sources, ≥ 2 primary, unique IDs and valid http(s) URLs with title, publisher and date."},
        {"id": "YT-03", "severity": "blocker", "title": "Claims verified",
         "summary": "≥ 5 claims in the ledger, each tied to a source; every non-verified claim is attributed on screen."},
        {"id": "YT-04", "severity": "blocker", "title": "Zero-intro 30-second hook",
         "summary": "Starts at 0s, ends ≤ 30s, 55–110 words, no banned intro phrase, stakes number in the first sentence, open loop paid off later."},
        {"id": "YT-05", "severity": "blocker", "title": "Title + thumbnail contrast rule",
         "summary": "≥ 3 titles of 25–70 chars; thumbnail text 2–4 words, ≤ 22 chars, shares no significant word with any title."},
        {"id": "YT-06", "severity": "blocker", "title": "No clickbait / promise–payoff",
         "summary": "Promise matches payoff, cold-open hook type, no hype words in titles, no shock-only framing."},
        {"id": "YT-07", "severity": "blocker", "title": "Synthetic content disclosure",
         "summary": "Any AI-generated visual or voice is disclosed in the description line AND the Studio altered/synthetic checkbox is flagged."},
        {"id": "YT-08", "severity": "blocker", "title": "Asset licensing",
         "summary": "≥ 3 assets, every licence in the allowed set, music is owned/licensed/CC (never fair use), ≤ 3 fair-use clips each with a written basis."},
        {"id": "YT-09", "severity": "blocker", "title": "Original narration & analysis",
         "summary": "Long-form ≥ 1,200 words (Short ≥ 80), original narration ratio ≥ 90%, named analysis framework, citations in the description."},
        {"id": "YT-10", "severity": "blocker", "title": "Attribution & defamation",
         "summary": "Disputed or sensitive claims are attributed, allegations use hedging language, company response recorded, defamation review passed."},
        {"id": "YT-11", "severity": "warning", "title": "SEO metadata",
         "summary": "Description 700–5,000 chars, 8–20 tags, ≥ 5 chapters starting at 00:00, primary keyword in description and a title, “Sources” section present."},
        {"id": "YT-12", "severity": "blocker", "title": "Hashtag rules",
         "summary": "3–5 description hashtags as the exact last line; 3–5 lowercase Shorts hashtags including #shorts."},
        {"id": "YT-13", "severity": "blocker", "title": "First-hour pinned discussion question",
         "summary": "≥ 8 words, contains “?”, no links or promotion, pinned within the first hour of publishing."},
        {"id": "YT-14", "severity": "blocker", "title": "Binge-loop end screen",
         "summary": "Next video set and ≠ self, next title set, spoken CTA names the next case study, card inside the last 10–30 seconds."},
        {"id": "YT-15", "severity": "warning", "title": "Freshness & safety",
         "summary": "Topic 0–120 days old, community-guidelines review passed, fact-check status passed, no policy red flags."},
    ]

    seed_checks1 = {c["id"]: bool(next((x for x in pkg1.get("checks", []) if (x.get("id") or x.get("check_id")) == c["id"]), {}).get("passed", True)) for c in checks}
    seed_checks2 = {c["id"]: bool(next((x for x in pkg2.get("checks", []) if (x.get("id") or x.get("check_id")) == c["id"]), {}).get("passed", True)) for c in checks}

    seed_episodes = [
        {
            "id": "pilot-01",
            "code": "Pilot #01",
            "title": "The AI Startup That Turned Down a $10 Billion Valuation",
            "subject": "Magic AI",
            "status": "scheduled",
            "format": "Long-form 11:00 + Short 0:52",
            "publishDate": "2026-12-29",
            "publishTime": "16:00",
            "publishTz": "Asia/Tehran",
            "longUrl": "https://youtu.be/6bFp60-skwA",
            "shortUrl": "https://youtube.com/shorts/BAHc5rpsPfY",
            "shortTime": "20:30",
            "thumb": "pilot-01-thumbnail.jpg",
            "thesis": "Magic's refusal of a $10B headline valuation is a repricing: once alignment became a board-level risk, the scarce asset stopped being raw capability and became evidence that a system does what it is told.",
            "notes": "Scheduled 29 Dec 2026 · 16:00 Tehran (long-form) and 20:30 Tehran (Short). QA-31 15/15 · 100% compliance · fingerprint 560e013fa9c84a3e.",
            "stages": {"research": True, "script": True, "qa": True, "render": True, "upload": True, "xpromo": False},
            "qa": seed_checks1,
            "locked": True,
        },
        {
            "id": "pilot-02",
            "code": "Pilot #02",
            "title": "From $22 Billion to Zero: Byju's Collapse & the 2026 Jail Sentence",
            "subject": "Byju's",
            "status": "ready",
            "format": "Long-form 12:00 + 2 Shorts",
            "publishDate": "2027-01-04",
            "publishTime": "17:00",
            "publishTz": "America/New_York",
            "longUrl": "",
            "shortUrl": "",
            "shortTime": "",
            "thumb": "pilot-02-thumbnail.jpg",
            "thesis": "Byju's sold the future to pay for today: advance fees booked as revenue, revenue priced at $22B, debt spent on a $2.5B acquisition spree — until the paperwork stopped arriving.",
            "notes": "Package Ready · Render Paused (render after Pilot #1 is reviewed). QA-31 15/15 · 32/32 artefacts · fingerprint f349ceb79569a22d.",
            "stages": {"research": True, "script": True, "qa": True, "render": False, "upload": False, "xpromo": False},
            "qa": seed_checks2,
            "locked": False,
        },
        {
            "id": "pilot-03",
            "code": "Pilot #03",
            "title": "The Vibe-Coding Startup That Ran Out of Runway",
            "subject": "Rocket (DhiWise)",
            "status": "queued",
            "format": "Long-form 10–12 min + 1 Short",
            "publishDate": "",
            "publishTime": "",
            "publishTz": "Asia/Tehran",
            "longUrl": "",
            "shortUrl": "",
            "shortTime": "",
            "thumb": "",
            "thesis": "When the model labs ship their own coding tools, the wrapper's revenue is a number decided by someone else: a $500M ask, a $60M ARR claim, and an EY diligence report that put the real number in the single-digit millions.",
            "notes": "Queued · binge-loop target from Pilot #2. Sources: Fortune (12 Dec 2026), TechCrunch (29 Nov 2026), The Ken (14 Dec 2026), Moneycontrol (Nov 2026). Revenue-inflation claims disputed — attribute and record Rocket's response.",
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {c["id"]: False for c in checks},
            "locked": False,
        },
        {
            "id": "idea-flawless",
            "code": "Idea · A",
            "title": "The $100 Million Hollywood AI That Closed in October",
            "subject": "Flawless AI",
            "status": "idea",
            "format": "Long-form documentary",
            "publishDate": "",
            "publishTime": "",
            "publishTz": "Asia/Tehran",
            "longUrl": "",
            "shortUrl": "",
            "shortTime": "",
            "thumb": "",
            "thesis": "A company can be right about the technology — endorsed by SAG-AFTRA, feted by Time — and still die on unit economics: $1.9M in sales against $12.2M of losses in H1 2026.",
            "notes": "Researching. Source: Deadline (22 Dec 2026). Board-fight allegations contested by ACG — attribute and include ACG's response.",
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {c["id"]: False for c in checks},
            "locked": False,
        },
        {
            "id": "idea-flash",
            "code": "Idea · B",
            "title": "India's Agentic-Commerce Bet: Flash AI Shuts Down",
            "subject": "Flash AI",
            "status": "idea",
            "format": "Long-form 8–9 min",
            "publishDate": "",
            "publishTime": "",
            "publishTz": "Asia/Tehran",
            "longUrl": "",
            "shortUrl": "",
            "shortTime": "",
            "thumb": "",
            "thesis": "Being right about where a market is heading isn't the same as building a business that lasts long enough to get there. Thirteen million users, 100M+ orders — and shut down in December 2026.",
            "notes": "Researching. Source: Inc42 (21 Dec 2026) + founder's LinkedIn post. No allegation of wrongdoing.",
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {c["id"]: False for c in checks},
            "locked": False,
        },
        {
            "id": "idea-10b",
            "code": "Idea · C",
            "title": "What a $10 Billion Valuation Actually Is (Not a Check)",
            "subject": "Evergreen explainer",
            "status": "idea",
            "format": "Long-form 8–10 min",
            "publishDate": "",
            "publishTime": "",
            "publishTz": "Asia/Tehran",
            "longUrl": "",
            "shortUrl": "",
            "shortTime": "",
            "thumb": "",
            "thesis": "A headline valuation is a price on a future, not money in the bank. The difference between a $10B offer, raise and valuation decides what a founder actually gave up.",
            "notes": "Queued evergreen explainer — smart-analysis counterweight to the news pieces; ties directly to Pilot #1.",
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {c["id"]: False for c in checks},
            "locked": False,
        },
    ]

    pillars = [
        {"id": "p1", "name": "Long-form cadence", "target": "3 long-form · 10–14 min",
         "desc": "Publish 3 long-form documentaries every week (10–14 minutes each) — the core engine for watch hours."},
        {"id": "p2", "name": "Shorts funnel", "target": "1–2 Shorts · 25–35% of uploads",
         "desc": "Cut 1–2 Shorts from every episode. Keep Shorts at 25–35% of total uploads so they feed long-form without hurting its reach."},
        {"id": "p3", "name": "50 / 50 content mix", "target": "50% trend · 50% evergreen",
         "desc": "Half hot trending business/tech news (like Magic AI), half evergreen search topics (“Why [Brand] Failed” / “How [Giant] Makes Money”)."},
        {"id": "p4", "name": "Growth craft on every upload", "target": "5 rules · every video",
         "desc": "30s zero-intro hook · title/thumbnail contrast · 3–5 end-of-description hashtags · binge-loop end screen · pinned question in the first hour."},
        {"id": "p5", "name": "Dual-platform push", "target": "YouTube + X every day",
         "desc": "Every agent grows BOTH YouTube and X: promo posts per release + organic, value-adding replies (max 8/day/platform, 100% unique, QA-31 audited)."},
    ]

    phases = [
        {"id": "foundation", "days": "Days 1–30", "name": "Foundation & Launch",
         "points": ["Publish Pilot #1 (Magic AI) and run the 72h A/B experiment: thumbnails T-A/T-B/T-C × 3 titles.",
                    "Render and publish Pilot #2 (Byju's) and Pilot #3 (Rocket) — one binge-loop chain.",
                    "Hit 10–12 long-form videos; lock the 3 long-form + 1–2 Shorts weekly cadence."]},
        {"id": "momentum", "days": "Days 31–60", "name": "Volume & Signal",
         "points": ["Push the 25-Video Outlier Sprint past its midpoint with 50/50 trend + evergreen slate.",
                    "Add es / de / fr / pt-BR subtitles and a second thumbnail layout family test.",
                    "Weekly idea backlog review (≥ 5 scored open ideas) with MGT-01 & MGT-03."]},
        {"id": "outlier", "days": "Days 61–90", "name": "Outlier & Monetization",
         "points": ["Reach 25+ long-form videos inside the 60–90 day Outlier window.",
                    "Add sponsor integrations with “Includes paid promotion” disclosure and community polls.",
                    "Complete YPP paperwork: Path A trusted contact or Path B vetted MCN, 2FA, $100 AdSense threshold."]},
    ]

    data = {
        "brand": {
            "name": brand["name"],
            "handle": brand["handle"],
            "tagline": brand["tagline"],
            "niche": brand["niche"],
            "channelId": brand["channel_id"],
            "channelUrl": brand["platforms"]["youtube"]["url"],
            "studioUrl": "https://studio.youtube.com/channel/" + brand["channel_id"],
            "xUrl": brand["platforms"]["x"]["url"],
            "notionUrl": "https://app.notion.com/p/Ascent-Ashes-Company-HQ-11f672da7bc646a380a72cfb4821c663",
            "repoUrl": "https://github.com/YUSUF1400/ascent-and-ashes",
            "palette": brand["palette"],
            "targets": brand["targets"],
            "growth": brand["growth_rules"],
        },
        "departments": departments,
        "agents": agents,
        "stages": stages,
        "checks": checks,
        "seedEpisodes": seed_episodes,
        "pillars": pillars,
        "phases": phases,
        "roadmap": {
            "weekly": brand["growth_roadmap_2026"]["weekly_cadence"],
            "longFormPerWeek": 3,
            "shortsPerWeek": [1, 2],
            "mix": brand["growth_roadmap_2026"]["content_mix"],
            "sprint": brand["growth_roadmap_2026"]["outlier_sprint_25"],
            "milestones": brand["growth_roadmap_2026"]["milestones"],
            "start": "2026-12-29",
            "days": 90,
            "weeks": 13,
        },
        "payout": {
            "thresholdUsd": 100,
            "cycle": "21st–26th",
            "country": "United States",
            "currency": "USD",
            "hardRules": [
                {"id": "hr1", "text": "Never open or sign in to AdSense with an Iran IP, address, phone number or bank account. Always access from the channel's US country setup."},
                {"id": "hr2", "text": "Never buy views, subscribers or watch hours — and never let a partner do it. Fake traffic kills YPP permanently."},
                {"id": "hr3", "text": "Keep 2FA on (authenticator + offline backup codes) and keep 0 copyright / community strikes."},
            ],
            "pathA": [
                "Written agreement: payout share, tax handling, monthly statement, exit plan (who controls the AdSense login, backup codes).",
                "Trusted contact completes Google identity + address verification in their own country (no VPN tricks).",
                "Contact enables 2FA + recovery; recovery codes shared securely with the channel owner.",
                "Once YPP is approved, link the AdSense publisher ID in YouTube Studio → Earn.",
                "$100 payment threshold checked; choose bank transfer / wire where available.",
                "Monthly: export the AdSense statement → convert → record the Toman amount + FX rate in the ledger.",
            ],
            "pathB": [
                "Legal company name, country, registration number — verified on the local company registry.",
                "Written contract: revenue share %, payment schedule (monthly / net 30), minimum payout, notice period, termination, channel & content ownership.",
                "No login credentials shared; link only via YouTube's official AdSense / MCN flow.",
                "Explicit clause: no buying of views/subs/watch hours, no content changes without approval, no Content ID claims on our content.",
                "References from at least two other creators + payout proofs seen.",
                "Test with one payout cycle before committing the channel long-term.",
            ],
            "redFlags": [
                "Asks for your Google password or to move channel ownership",
                "Promises “guaranteed YPP”",
                "Pays only in crypto / no contract",
                "Insists on changing the channel's country",
            ],
            "preflight": [
                "Channel country of residence = United States (set 29 Dec 2026)",
                "Studio currency = USD",
                "Google Account 2-Step Verification ON + backup codes stored offline",
                "Recovery email / phone on the Google account set and current",
                "Channel About, links and contact email consistent (English, US spelling)",
                "Weekly KPI tracking: subscribers · watch hours · Shorts views · copyright strikes (0) · community strikes (0)",
                "Shortlist Path A contact candidates / Path B MCN candidates (no contact yet)",
                "QA-31 check-policy 100% pass on the last 3 uploads before applying",
            ],
            "preflightDefault": [True, True, False, False, False, False, False, False],
            "mcn": ["ZigZag Network", "Afrak", "MobixCube", "Youber", "JimaxAds"],
            "mcnNote": "Candidate MCN / payout intermediaries named in the project brief. None has been vetted by Ascent & Ashes yet — run the due-diligence checklist (and a registry check) before any contact or contract.",
        },
        "directive": {
            "title": "Company-Wide Directive: Dual YouTube + X Growth & Organic Engagement",
            "issued": "2026-12-29",
            "statement": "All 32 agents are jointly responsible for the growth of BOTH YouTube (@AscentAndAshes) AND X (@AscentAndAshes), continuous research & brainstorming, and organic engagement/commenting under relevant posts for promotion.",
            "guardrails": ["Max 8 organic replies/day/platform", "100% unique, value-adding replies", "No link-dropping — mention @AscentAndAshes by name", "No bots, pods, automation or bought engagement", "QA-31 audits the daily engagement log with binding veto"],
        },
        "pkgSummary": {
            "pilot-01": {"verdict": pkg1.get("verdict"), "compliance": pkg1.get("compliance_score_pct"), "fingerprint": pkg1.get("fingerprint"), "artifacts": [pkg1.get("artifacts_delivered"), pkg1.get("artifacts_expected")]},
            "pilot-02": {"verdict": pkg2.get("verdict"), "compliance": pkg2.get("compliance_score_pct"), "fingerprint": pkg2.get("fingerprint"), "artifacts": [pkg2.get("artifacts_delivered"), pkg2.get("artifacts_expected")]},
        },
        "generatedAt": "2026-12-29",
    }

    out = os.path.join(WEB, "public", "js", "data.js")
    with open(out, "w", encoding="utf-8") as fh:
        fh.write("/* Auto-generated by scripts/generate_data.py from ascent-and-ashes-repo — do not edit by hand. */\n")
        fh.write("window.AA_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")
    print("wrote", out, os.path.getsize(out), "bytes;", len(agents), "agents,", len(checks), "checks,", len(seed_episodes), "seed episodes")


if __name__ == "__main__":
    main()
