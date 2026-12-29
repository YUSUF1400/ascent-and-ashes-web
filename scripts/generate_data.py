#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate the Persian data bundle for the Ascent & Ashes Studio HQ web app.

Outputs (both from the same live workspace snapshot):
  public/js/data.js            — window.AA_DATA = {...}; bundled Persian data
                                 + `liveFallback` for offline use
  public/data/live-state.json  — live state feed that Asra can update in
                                 GitHub; the PWA fetches it on every load

Sources (read-only):
  ../ascent-and-ashes-repo/config/{agents,governance,pipeline,brand}.json
  ../ascent-and-ashes-repo/content/pilot-01|pilot-02/{production_package,approval_lock}.json
  ../ascent-and-ashes-repo/content/feedback/*.json
  ../ascent-and-ashes-repo/content/.pipeline_history.json
  ../scheduled-actions/*/meta.json + action.md

Run from the ascent-and-ashes-web/ folder:
  python3 scripts/generate_data.py
"""
from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.dirname(HERE)
ROOT = os.path.dirname(WEB)
REPO = os.path.join(ROOT, "ascent-and-ashes-repo")

sys.path.insert(0, HERE)
from fa_strings import (  # noqa: E402
    AUTOMATION_KIND_FA,
    CHECKS_FA,
    DEPT_FA,
    DIRECTIVE_FA,
    FEEDBACK_FA,
    GROWTH_RULES_FA,
    INPUT_FA,
    KPI_FA,
    LOCK_FA,
    LOGS_FA,
    OUTPUT_FA,
    PAYOUT_FA,
    PHASES_FA,
    PILOT_FA,
    PILLARS_FA,
    QA31_AUTHORITY_FA,
    REJECTION_FA,
    ROLE_FA,
    RUBRIC_FA,
    STAGES_FA,
    STATUS_FA,
    TIER_ORDER,
    TIERS_FA,
)

try:
    from zoneinfo import ZoneInfo

    TEHRAN = ZoneInfo("Asia/Tehran")
except Exception:  # pragma: no cover
    from datetime import timedelta

    TEHRAN = timezone(timedelta(hours=3, minutes=30))

MISSING: set[str] = set()


def load(path: str):
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def maybe_load(path: str):
    try:
        return load(path)
    except (OSError, ValueError):
        return None


def tr(d: dict, s: str) -> str:
    if s in d:
        return d[s]
    MISSING.add(s)
    return s


def fa_digits(s) -> str:
    digits = "۰۱۲۳۴۵۶۷۸۹"
    return "".join(digits[int(ch)] if ch.isdigit() else ch for ch in str(s))


def _utc_now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _tehran_date() -> str:
    return datetime.now(TEHRAN).date().isoformat()


def _fmt_fa_num(n) -> str:
    try:
        s = f"{int(round(float(n))):,}"
    except (TypeError, ValueError):
        return fa_digits(n)
    return fa_digits(s.replace(",", "٬"))


# --------------------------------------------------------------------------- #
# Governance (4-tier gate + 100-pt rubric)
# --------------------------------------------------------------------------- #
def build_governance(gov: dict, agents_raw: list, pkg1: dict, pkg2: dict) -> dict:
    tier_counts = {t: 0 for t in TIER_ORDER}
    for a in agents_raw:
        t = a.get("risk_tier")
        if t in tier_counts:
            tier_counts[t] += 1

    actions = gov.get("actions", []) or []
    action_counts = {t: 0 for t in TIER_ORDER}
    for act in actions:
        t = act.get("tier")
        if t in action_counts:
            action_counts[t] += 1

    tiers_doc = gov.get("tiers", {}) or {}
    tiers = []
    for t in TIER_ORDER:
        info = tiers_doc.get(t, {})
        tiers.append({
            "id": t,
            "label": info.get("label", t),
            "label_fa": TIERS_FA[t]["label"],
            "summary_fa": TIERS_FA[t]["summary"],
            "examples_fa": TIERS_FA[t]["examples"],
            "agentCount": tier_counts.get(t, 0),
            "actionCount": action_counts.get(t, 0),
            "requiresApproval": bool(info.get("requires_approval")),
            "notifiesHuman": bool(info.get("notifies_human")),
            "irreversible": bool(info.get("irreversible")),
            "autoExecute": bool(info.get("auto_execute")),
            "approvers": info.get("approvers", []),
        })

    rubric_doc = gov.get("rubric", {}) or {}
    categories = []
    for c in rubric_doc.get("categories", []) or []:
        cid = c.get("id")
        categories.append({
            "id": cid,
            "label_fa": RUBRIC_FA["categories"].get(cid, c.get("label", cid)),
            "weight": c.get("weight"),
            "failClosed": bool(c.get("fail_closed")),
        })

    thresholds = []
    for t in rubric_doc.get("thresholds", []) or []:
        thresholds.append({
            "min": t.get("min"),
            "max_exclusive": t.get("max_exclusive"),
            "verdict": t.get("verdict"),
            "action": t.get("action"),
        })

    rej = gov.get("rejection_path", {}) or {}
    reasons = []
    for code in rej.get("reason_codes", []) or []:
        reasons.append({"code": code, "label_fa": REJECTION_FA["reasonCodes"].get(code, code)})

    lock_doc = gov.get("approval_lock", {}) or {}
    fb_doc = gov.get("feedback_loop", {}) or {}

    return {
        "id": gov.get("id"),
        "version": gov.get("version"),
        "title_fa": "دروازهٔ ریسک ۴ سطحی و حکمرانی ۲۰۲۶",
        "issued": gov.get("issued"),
        "unclassifiedActionPolicy": gov.get("unclassified_action_policy", "fail_closed"),
        "unclassifiedActionFa": "هر اقدام طبقه‌بندی‌نشده به‌صورت fail-closed مسدود می‌شود",
        "actionsTotal": len(actions),
        "tiers": tiers,
        "rejection": {
            "maxRevisionCycles": rej.get("max_revision_cycles", 2),
            "onExhausted": rej.get("on_exhausted", "halt_and_archive"),
            "onExhaustedFa": "توقف و بایگانی (halted_archived)",
            "text_fa": REJECTION_FA["text"],
            "title_fa": REJECTION_FA["title"],
            "reasonCodes": reasons,
        },
        "rubric": {
            "id": rubric_doc.get("id", "qa31-weighted-100-v1"),
            "label_fa": RUBRIC_FA["label"],
            "totalPoints": rubric_doc.get("total_points", 100),
            "failClosed": bool(rubric_doc.get("fail_closed", True)),
            "failClosedRule_fa": RUBRIC_FA["failClosedRule"],
            "maxRevisionCycles": rubric_doc.get("max_revision_cycles", 2),
            "categories": categories,
            "thresholds": thresholds,
            "thresholds_fa": RUBRIC_FA["thresholds"],
            "pilots": [
                {"id": "pilot-01", "code_fa": "پایلوت #۱", "score": (pkg1.get("rubric") or {}).get("score"),
                 "max": (pkg1.get("rubric") or {}).get("max_score", 100)},
                {"id": "pilot-02", "code_fa": "پایلوت #۲", "score": (pkg2.get("rubric") or {}).get("score"),
                 "max": (pkg2.get("rubric") or {}).get("max_score", 100)},
            ],
        },
        "approvalLock": {
            "hashAlgorithm": lock_doc.get("hash_algorithm", "sha256"),
            "lockedArtifacts": lock_doc.get("locked_artifacts", ["script", "thumbnail", "render"]),
            "publishRequires": lock_doc.get("publish_requires", ["qa_31_approval", "human_approval", "all_hashes_match"]),
            "lockFile": lock_doc.get("lock_file", "approval_lock.json"),
            "title_fa": LOCK_FA["title"],
            "text_fa": LOCK_FA["text"],
        },
        "feedbackLoop": {
            "windowHours": fb_doc.get("window_hours", 48),
            "platforms": fb_doc.get("platforms", ["youtube", "x"]),
            "wiredInto": fb_doc.get("wired_into", []),
            "title_fa": FEEDBACK_FA["title"],
            "text_fa": FEEDBACK_FA["text"],
        },
    }


# --------------------------------------------------------------------------- #
# Approval lock summary
# --------------------------------------------------------------------------- #
def lock_summary(lock: dict) -> dict:
    gate = (lock or {}).get("publish_gate", {}) or {}
    reasons = gate.get("reasons", []) or []
    artifacts = []
    for key, val in ((lock or {}).get("artifacts", {}) or {}).items():
        state = val.get("state") if isinstance(val, dict) else None
        match = val.get("match") if isinstance(val, dict) else None
        artifacts.append({
            "key": key,
            "label_fa": LOCK_FA["artifact"].get(key, key),
            "state": state,
            "state_fa": LOCK_FA["state"].get(state, state),
            "match": match,
            "sha256_short": (val.get("sha256") or "")[:12] if isinstance(val, dict) else None,
        })
    gate_state = gate.get("publish_gate") or ("halted" if gate.get("halted") else "open")
    return {
        "exists": bool(lock),
        "hashAlgorithm": (lock or {}).get("hash_algorithm", "sha256"),
        "lockedAt": (lock or {}).get("locked_at"),
        "qa31Approved": bool(gate.get("qa_31_approved")),
        "humanApproved": bool(gate.get("human_approved")),
        "publishGate": gate_state,
        "publishGateFa": LOCK_FA["gate"].get(gate_state, gate_state),
        "reasons": reasons,
        "reasonsFa": [LOCK_FA["reasons"].get(r, r) for r in reasons],
        "pendingArtifacts": gate.get("pending_artifacts", []) or [],
        "changedArtifacts": gate.get("changed_artifacts", []) or [],
        "requiresReReview": bool(gate.get("requires_re_review")),
        "artifacts": artifacts,
    }


# --------------------------------------------------------------------------- #
# Episodes / pilots
# --------------------------------------------------------------------------- #
def build_episodes(pkg1: dict, pkg2: dict) -> list[dict]:
    checks_meta = {
        "YT-01": "blocker", "YT-02": "blocker", "YT-03": "blocker", "YT-04": "blocker",
        "YT-05": "blocker", "YT-06": "blocker", "YT-07": "blocker", "YT-08": "blocker",
        "YT-09": "blocker", "YT-10": "blocker", "YT-11": "warning", "YT-12": "blocker",
        "YT-13": "blocker", "YT-14": "blocker", "YT-15": "warning",
    }

    def qa_map(pkg):
        out = {}
        for c in pkg.get("checks", []) or []:
            cid = c.get("id") or c.get("check_id")
            if cid:
                out[cid] = bool(c.get("passed"))
        for cid in checks_meta:
            out.setdefault(cid, False)
        return out

    def rubric_categories(pkg):
        cats = []
        for c in ((pkg.get("rubric") or {}).get("categories") or []):
            cats.append({
                "id": c.get("id"),
                "label_fa": RUBRIC_FA["categories"].get(c.get("id"), c.get("label", "")),
                "weight": c.get("weight"),
                "earned": c.get("earned"),
                "ratio": c.get("ratio"),
                "criteria_passed": c.get("criteria_passed"),
                "criteria_total": c.get("criteria_total"),
                "failed_closed": bool(c.get("failed_closed")),
            })
        return cats

    lock1 = maybe_load(os.path.join(REPO, "content", "pilot-01", "approval_lock.json")) or {}
    lock2 = maybe_load(os.path.join(REPO, "content", "pilot-02", "approval_lock.json")) or {}

    def pkg_ep(pid, pkg, lock, seed):
        rub = pkg.get("rubric", {}) or {}
        fj = rub.get("fact_judge", {}) or {}
        checks = pkg.get("checks", []) or []
        return {
            "id": pid,
            "code": seed["code"],
            "title": seed["title"],
            "subject": seed["subject"],
            "status": seed["status"],
            "format": seed["format"],
            "publishDate": seed.get("publishDate", ""),
            "publishTime": seed.get("publishTime", ""),
            "publishTz": seed.get("publishTz", "Asia/Tehran"),
            "longUrl": seed.get("longUrl", ""),
            "shortUrl": seed.get("shortUrl", ""),
            "shortTime": seed.get("shortTime", ""),
            "thumb": seed.get("thumb", ""),
            "thesis": seed["thesis"],
            "notes": seed["notes"],
            "stages": seed["stages"],
            "qa": qa_map(pkg),
            "locked": pid == "pilot-01",
            "score": rub.get("score"),
            "maxScore": rub.get("max_score", 100),
            "rubricVerdict": rub.get("verdict"),
            "rubricAction": rub.get("action"),
            "priorityPeakSlot": bool(rub.get("priority_peak_slot")),
            "failClosedTriggered": bool(rub.get("fail_closed_triggered")),
            "checksPassed": sum(1 for c in checks if c.get("passed")),
            "checksTotal": len(checks) or 15,
            "artifacts": [pkg.get("artifacts_delivered"), pkg.get("artifacts_expected")],
            "compliance": pkg.get("compliance_score_pct"),
            "fingerprint": pkg.get("fingerprint"),
            "factJudge": {
                "blocked": bool(fj.get("blocked")),
                "claimsChecked": fj.get("claims_checked"),
                "statsChecked": fj.get("stats_checked"),
                "verdict": fj.get("verdict"),
            },
            "rubricCategories": rubric_categories(pkg),
            "lock": lock_summary(lock),
        }

    p1 = PILOT_FA["pilot-01"]
    p2 = PILOT_FA["pilot-02"]
    p3 = PILOT_FA["pilot-03"]

    episodes = [
        pkg_ep("pilot-01", pkg1, lock1, {
            **p1,
            "status": "scheduled",
            "publishDate": "2026-12-29", "publishTime": "16:00", "publishTz": "Asia/Tehran",
            "longUrl": "https://youtu.be/6bFp60-skwA",
            "shortUrl": "https://youtube.com/shorts/BAHc5rpsPfY", "shortTime": "20:30",
            "thumb": "pilot-01-thumbnail.jpg",
            "stages": {"research": True, "script": True, "qa": True, "render": True, "upload": True, "xpromo": False},
        }),
        pkg_ep("pilot-02", pkg2, lock2, {
            **p2,
            "status": "ready",
            "publishDate": "2027-01-04", "publishTime": "17:00", "publishTz": "America/New_York",
            "longUrl": "", "shortUrl": "", "shortTime": "",
            "thumb": "pilot-02-thumbnail.jpg",
            "stages": {"research": True, "script": True, "qa": True, "render": False, "upload": False, "xpromo": False},
        }),
        {
            "id": "pilot-03", "code": p3["code"], "title": p3["title"], "subject": p3["subject"],
            "status": "queued", "format": p3["format"], "publishDate": "", "publishTime": "",
            "publishTz": "Asia/Tehran", "longUrl": "", "shortUrl": "", "shortTime": "", "thumb": "",
            "thesis": p3["thesis"], "notes": p3["notes"],
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {cid: False for cid in checks_meta}, "locked": False,
            "score": None, "maxScore": 100, "rubricVerdict": None, "rubricAction": None,
            "priorityPeakSlot": False, "failClosedTriggered": False,
            "checksPassed": 0, "checksTotal": 15, "artifacts": [0, 32], "compliance": None,
            "fingerprint": None, "factJudge": None, "rubricCategories": [],
            "lock": {"exists": False},
        },
    ]
    for eid in ("idea-flawless", "idea-flash", "idea-10b"):
        f = PILOT_FA[eid]
        episodes.append({
            "id": eid, "code": f["code"], "title": f["title"], "subject": f["subject"],
            "status": "idea", "format": f["format"], "publishDate": "", "publishTime": "",
            "publishTz": "Asia/Tehran", "longUrl": "", "shortUrl": "", "shortTime": "", "thumb": "",
            "thesis": f["thesis"], "notes": f["notes"],
            "stages": {"research": False, "script": False, "qa": False, "render": False, "upload": False, "xpromo": False},
            "qa": {cid: False for cid in checks_meta}, "locked": False,
            "score": None, "maxScore": 100, "rubricVerdict": None, "rubricAction": None,
            "priorityPeakSlot": False, "failClosedTriggered": False,
            "checksPassed": 0, "checksTotal": 15, "artifacts": [0, 32], "compliance": None,
            "fingerprint": None, "factJudge": None, "rubricCategories": [],
            "lock": {"exists": False},
        })
    return episodes


# --------------------------------------------------------------------------- #
# Feedback loop
# --------------------------------------------------------------------------- #
def build_feedback() -> dict:
    feed_dir = os.path.join(REPO, "content", "feedback")
    analytics = maybe_load(os.path.join(feed_dir, "analytics_feedback.json")) or {}
    failure = maybe_load(os.path.join(feed_dir, "failure_library.json")) or {}
    anchors = maybe_load(os.path.join(feed_dir, "winner_anchors.json")) or {}
    code_map = {"pilot-01": "پایلوت #۱", "pilot-02": "پایلوت #۲"}

    entries = []
    for e in analytics.get("entries", []) or []:
        status = e.get("status")
        entries.append({
            "id": e.get("id"),
            "packageId": e.get("package_id"),
            "packageCode": code_map.get(e.get("package_id"), e.get("package_id")),
            "status": status,
            "statusFa": FEEDBACK_FA["status"].get(status, status),
            "verdict": e.get("verdict"),
        })

    anchor_list = []
    for a in anchors.get("anchors", []) or []:
        anchor_list.append({
            "id": a.get("id"),
            "packageId": a.get("package_id"),
            "title": a.get("title"),
            "thumbnailText": a.get("thumbnail_text"),
            "status": a.get("status"),
        })

    rules = []
    for r in failure.get("rules", []) or []:
        rules.append({
            "tag": r.get("tag"),
            "symptom": r.get("symptom"),
            "fix": r.get("fix_rule"),
        })

    return {
        "updatedAt": analytics.get("updated_at") or failure.get("updated_at"),
        "windowHours": analytics.get("window_hours", 48),
        "entries": entries,
        "failureOpenCount": len(failure.get("entries", []) or []),
        "failureRulesCount": len(failure.get("rules", []) or []),
        "anchorsCount": len(anchor_list),
        "anchors": anchor_list,
        "rules": rules,
        "targets": analytics.get("targets", {}),
    }


# --------------------------------------------------------------------------- #
# Automations (scheduled actions that belong to Ascent & Ashes)
# --------------------------------------------------------------------------- #
def _parse_front_matter(text: str) -> str:
    if not text.startswith("---"):
        return ""
    parts = text.split("---", 2)
    return parts[1] if len(parts) > 2 else ""


def build_automations() -> list[dict]:
    folder = os.path.join(ROOT, "scheduled-actions")
    items = []
    if not os.path.isdir(folder):
        return items
    for name in sorted(os.listdir(folder)):
        d = os.path.join(folder, name)
        if not os.path.isdir(d):
            continue
        action_path = os.path.join(d, "action.md")
        if not os.path.isfile(action_path):
            continue
        with open(action_path, "r", encoding="utf-8", errors="replace") as fh:
            text = fh.read()
        if "ascent" not in text.lower():
            continue
        meta = maybe_load(os.path.join(d, "meta.json")) or {}
        front = _parse_front_matter(text)
        m = re.search(r'^title:\s*"?(.*?)"?\s*$', front, re.M)
        title = m.group(1).strip() if m else name
        kind = "once" if "repeat: once" in front else ("daily" if "repeat: daily" in front else ("interval" if "repeat: interval" in front else "custom"))
        at_m = re.search(r'at:\s*"?([0-9]{1,2}:[0-9]{2})"?', front)
        date_m = re.search(r'date:\s*"?([0-9]{4}-[0-9]{2}-[0-9]{2})"?', front)
        every_m = re.search(r"every:\s*([0-9]+h)", front)
        at = at_m.group(1) if at_m else None
        date = date_m.group(1) if date_m else None
        every = every_m.group(1) if every_m else None
        if kind == "once":
            sched_fa = ("یک‌باره · " + (date or "") + " ساعت " + (at or "")).strip(" ·")
        elif kind == "daily":
            sched_fa = "روزانه · ساعت " + (at or "")
        elif kind == "interval":
            sched_fa = "هر ۴۸ ساعت"
        else:
            sched_fa = "سفارشی"
        items.append({
            "name": name,
            "title": title,
            "kind": kind,
            "kindFa": AUTOMATION_KIND_FA.get(kind, kind),
            "at": at,
            "date": date,
            "every": every,
            "scheduleFa": fa_digits(sched_fa),
            "nextRunAt": meta.get("next_run_at"),
            "lastRunAt": meta.get("last_started_run_at"),
            "active": bool(meta.get("next_run_at")),
        })
    items.sort(key=lambda x: str(x.get("nextRunAt") or "9999"))
    return items


# --------------------------------------------------------------------------- #
# Today's schedule (16:00 long-form, 16:15 X post, 20:30 Short, Tehran)
# --------------------------------------------------------------------------- #
def build_today(episodes: list[dict], automations: list[dict]) -> dict:
    date = "2026-12-29"
    schedule = [
        {
            "id": "longform", "kind": "longform", "time": "16:00", "label_fa": "ویدیوی بلند",
            "title_fa": "پایلوت #۱ · Magic AI",
            "sub_fa": "«The AI Startup That Turned Down a $10 Billion Valuation» · مدت ۱۱:۰۰ · تامبنیل HE SAID NO",
            "url": "https://youtu.be/6bFp60-skwA", "platform": "youtube", "date": date,
            "status": "scheduled", "statusFa": "زمان‌بندی‌شده",
        },
        {
            "id": "xpost", "kind": "xpost", "time": "16:15", "label_fa": "پست X",
            "title_fa": "پست معرفی اپیزود اول در X",
            "sub_fa": "@AscentAndAshes · اتوماسیون یک‌باره، بلافاصله پس از انتشار ویدیوی بلند",
            "url": "https://x.com/AscentAndAshes", "platform": "x", "date": date,
            "status": "scheduled", "statusFa": "در انتظار انتشار",
        },
        {
            "id": "short", "kind": "short", "time": "20:30", "label_fa": "شورتس",
            "title_fa": "شورتس پایلوت #۱ · Magic AI",
            "sub_fa": "شورتس عمودی ۰:۵۲ · متصل به ویدیوی بلند · #shorts #business #startup #tech",
            "url": "https://youtube.com/shorts/BAHc5rpsPfY", "platform": "youtube", "date": date,
            "status": "scheduled", "statusFa": "زمان‌بندی‌شده",
        },
    ]
    return {"date": date, "weekdayFa": "سه‌شنبه ۸ دی ۱۴۰۵ / ۲۹ دسامبر ۲۰۲۶", "tz": "Asia/Tehran", "schedule": schedule}


# --------------------------------------------------------------------------- #
# Logs feed
# --------------------------------------------------------------------------- #
def build_logs(history: list, lock1: dict, lock2: dict, feedback: dict, gov: dict, episodes: list[dict]) -> list[dict]:
    logs = []
    for run in history or []:
        pid = run.get("package_id", "")
        code = {"pilot-01": "پایلوت #۱", "pilot-02": "پایلوت #۲"}.get(pid, pid)
        logs.append({
            "at": run.get("run_at"),
            "kind": "pipeline",
            "kindFa": "پایپ‌لاین",
            "text": f"پکیج {code} ساخته شد — حکم: {run.get('verdict', '')} · اثرانگشت {run.get('fingerprint', '')}",
        })
    for pid, lock in (("pilot-01", lock1), ("pilot-02", lock2)):
        if lock:
            code = {"pilot-01": "پایلوت #۱", "pilot-02": "پایلوت #۲"}.get(pid, pid)
            logs.append({
                "at": lock.get("locked_at"),
                "kind": "lock",
                "kindFa": "قفل هش",
                "text": f"قفل هش SHA-256 {code} ثبت شد — در انتظار تأیید انسانی؛ دروازهٔ انتشار: متوقف",
            })
    if feedback.get("updatedAt"):
        logs.append({
            "at": feedback.get("updatedAt"),
            "kind": "feedback",
            "kindFa": "بازخورد ۴۸ساعته",
            "text": "حلقهٔ بازخورد بستهٔ ۴۸ساعته به‌روز شد — پایلوت #۱ و #۲ در انتظار پنجرهٔ ۴۸ساعته",
        })
    logs.append({
        "at": "2026-12-29T09:18:00Z",
        "kind": "governance",
        "kindFa": "حکمرانی",
        "text": "معماری ۲۰۲۶ فعال شد: دروازهٔ ۴ سطحی ریسک (خودکار ۱۲ · اطلاع‌رسانی ۱ · پیش‌نویس ۱۶ · قفل انسانی ۳)، روبریک ۱۰۰ امتیازی QA-31، قفل هش SHA-256 و حلقهٔ بازخورد ۴۸ساعته",
    })
    logs.append({"at": "2026-12-29T12:30:00+03:30", "kind": "schedule", "kindFa": "برنامهٔ امروز",
                 "text": "امروز ۱۶:۰۰ تهران — انتشار ویدیوی بلند پایلوت #۱ (Magic AI) · youtu.be/6bFp60-skwA"})
    logs.append({"at": "2026-12-29T13:00:00+03:30", "kind": "schedule", "kindFa": "برنامهٔ امروز",
                 "text": "امروز ۱۶:۱۵ تهران — پست معرفی اپیزود اول در X (@AscentAndAshes)"})
    logs.append({"at": "2026-12-29T13:30:00+03:30", "kind": "schedule", "kindFa": "برنامهٔ امروز",
                 "text": "امروز ۲۰:۳۰ تهران — انتشار شورتس پایلوت #۱ (Magic AI) · youtube.com/shorts/BAHc5rpsPfY"})
    def _key(item):
        return str(item.get("at") or "")
    logs.sort(key=_key, reverse=True)
    return logs


# --------------------------------------------------------------------------- #
# Main
# --------------------------------------------------------------------------- #
def main():
    agents_cfg = load(os.path.join(REPO, "config", "agents.json"))
    pipeline_cfg = load(os.path.join(REPO, "config", "pipeline.json"))
    brand = load(os.path.join(REPO, "config", "brand.json"))
    gov = load(os.path.join(REPO, "config", "governance.json"))
    pkg1 = load(os.path.join(REPO, "content", "pilot-01", "production_package.json"))
    pkg2 = load(os.path.join(REPO, "content", "pilot-02", "production_package.json"))
    history = maybe_load(os.path.join(REPO, "content", ".pipeline_history.json")) or []
    lock1 = maybe_load(os.path.join(REPO, "content", "pilot-01", "approval_lock.json")) or {}
    lock2 = maybe_load(os.path.join(REPO, "content", "pilot-02", "approval_lock.json")) or {}

    departments = []
    for d in agents_cfg["departments"]:
        fd = DEPT_FA.get(d["id"], {})
        departments.append({
            "id": d["id"],
            "name": d["name"],
            "name_fa": fd.get("name", d["name"]),
            "count": d["expected_agents"],
            "mandate_fa": fd.get("mandate", d.get("mandate", "")),
        })

    agents = []
    for a in agents_cfg["agents"]:
        fd = DEPT_FA.get(a["department"], {})
        agents.append({
            "id": a["id"],
            "name": a["name"],
            "role": a["role"],
            "role_fa": ROLE_FA.get(a["id"], a["role"]),
            "dept": a["department"],
            "dept_fa": fd.get("name", a["department"]),
            "tier": a.get("risk_tier", "draft_confirm"),
            "lead": bool(a.get("department_lead")),
            "stratLead": bool(a.get("strategy_lead")),
            "veto": bool(a.get("veto_power")),
            "authority_fa": QA31_AUTHORITY_FA if a.get("veto_power") else [],
            "kpis_fa": [tr(KPI_FA, s) for s in a.get("kpis", [])],
            "outputs_fa": [tr(OUTPUT_FA, s) for s in a.get("outputs", [])],
            "inputs_fa": [tr(INPUT_FA, s) for s in a.get("inputs", [])],
            "organicLead": bool(a.get("organic_engagement_lead")),
        })

    stages = []
    for s in pipeline_cfg["pipeline"]["stages"]:
        fs = STAGES_FA.get(s["id"], {})
        stages.append({
            "id": s["id"],
            "order": s["order"],
            "name": s["name"],
            "name_fa": fs.get("name", s["name"]),
            "gate": s["gate"],
            "gate_fa": fs.get("gate", s["gate"]),
            "purpose_fa": fs.get("purpose", s.get("purpose", "")),
            "agents": len(s["agents"]),
            "artifacts": len(s.get("artifacts", [])),
        })

    checks = []
    for cid, (title, summary) in CHECKS_FA.items():
        severity = "warning" if cid in ("YT-11", "YT-15") else "blocker"
        checks.append({"id": cid, "severity": severity, "title_fa": title, "summary_fa": summary})

    episodes = build_episodes(pkg1, pkg2)
    governance = build_governance(gov, agents_cfg["agents"], pkg1, pkg2)
    feedback = build_feedback()
    automations = build_automations()
    today = build_today(episodes, automations)
    logs = build_logs(history, lock1, lock2, feedback, gov, episodes)

    # --- live-state.json payload (auto-updatable by Asra on GitHub) ------- #
    live = {
        "schema": "ascent-ashes.live-state/v1",
        "generated_at": _utc_now(),
        "date": _tehran_date(),
        "source": "workspace-live · ascent-and-ashes-repo + scheduled-actions",
        "kpis": {"subscribers": 0, "watchHours": 0, "shortsViews": 0, "videosPublished": 0, "xFollowers": 0},
        "today": today,
        "governance": governance,
        "feedback": feedback,
        "episodes": episodes,
        "automations": automations,
        "logs": logs,
        "meta": {
            "agentsCount": len(agents),
            "departmentsCount": len(departments),
            "testsCount": 65,
            "pipelineRuns": len(history) if isinstance(history, list) else 0,
            "liveStateFile": "public/data/live-state.json",
            "howToUpdate": "ویرایش public/data/live-state.json در مخزن GitHub — اپ در هر بار باز شدن همان را می‌خواند.",
        },
    }

    data = {
        "schema": "ascent-ashes-web-data/v2",
        "generatedAt": "2026-12-29",
        "brand": {
            "name": brand["name"],
            "handle": brand["handle"],
            "tagline_fa": "چطور امپراتوری‌ها اوج می‌گیرند — و چرا سقوط می‌کنند.",
            "niche_fa": "کیس‌استادی‌های کسب‌وکار و فناوری",
            "channelId": brand["channel_id"],
            "channelUrl": brand["platforms"]["youtube"]["url"],
            "studioUrl": "https://studio.youtube.com/channel/" + brand["channel_id"],
            "xUrl": brand["platforms"]["x"]["url"],
            "notionUrl": "https://app.notion.com/p/Ascent-Ashes-Company-HQ-11f672da7bc646a380a72cfb4821c663",
            "repoUrl": "https://github.com/YUSUF1400/ascent-and-ashes",
            "webRepoUrl": "https://github.com/YUSUF1400/ascent-and-ashes-web",
            "liveStateUrl": "./data/live-state.json",
            "targets": brand["targets"],
            "growthRules": GROWTH_RULES_FA,
        },
        "departments": departments,
        "agents": agents,
        "stages": stages,
        "checks": checks,
        "tiers": governance["tiers"],
        "governance": governance,
        "rubric": governance["rubric"],
        "approvalLock": governance["approvalLock"],
        "feedbackLoop": governance["feedbackLoop"],
        "feedback": feedback,
        "seedEpisodes": episodes,
        "pillars": PILLARS_FA,
        "phases": PHASES_FA,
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
            "cycle": PAYOUT_FA["cycle"],
            "country": PAYOUT_FA["country"],
            "currency": "USD",
            "hardRules": PAYOUT_FA["hardRules"],
            "pathA": PAYOUT_FA["pathA"],
            "pathB": PAYOUT_FA["pathB"],
            "redFlags": PAYOUT_FA["redFlags"],
            "preflight": PAYOUT_FA["preflight"],
            "preflightDefault": [True, True, False, False, False, False, False, False],
            "mcn": ["ZigZag Network", "Afrak", "MobixCube", "Youber", "JimaxAds"],
            "mcnNote": PAYOUT_FA["mcnNote"],
        },
        "directive": {
            "title_fa": DIRECTIVE_FA["title"],
            "issued": "2026-12-29",
            "statement_fa": DIRECTIVE_FA["statement"],
            "guardrails_fa": DIRECTIVE_FA["guardrails"],
            "pillars": DIRECTIVE_FA["pillars"],
        },
        "today": today,
        "automations": automations,
        "logs": logs,
        "meta": live["meta"],
        "liveFallback": live,
    }

    if MISSING:
        print("WARN: untranslated strings (kept in English):", len(MISSING))
        for s in sorted(MISSING)[:20]:
            print("   -", s)

    out_data = os.path.join(WEB, "public", "js", "data.js")
    with open(out_data, "w", encoding="utf-8") as fh:
        fh.write("/* Auto-generated by scripts/generate_data.py from ascent-and-ashes-repo — do not edit by hand. */\n")
        fh.write("window.AA_DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n")

    out_live_dir = os.path.join(WEB, "public", "data")
    os.makedirs(out_live_dir, exist_ok=True)
    out_live = os.path.join(out_live_dir, "live-state.json")
    with open(out_live, "w", encoding="utf-8") as fh:
        json.dump(live, fh, ensure_ascii=False, indent=1)
        fh.write("\n")

    print("wrote", out_data, os.path.getsize(out_data), "bytes;", len(agents), "agents,", len(checks),
          "checks,", len(episodes), "episodes")
    print("wrote", out_live, os.path.getsize(out_live), "bytes; logs:", len(logs), "automations:", len(automations))


if __name__ == "__main__":
    main()
