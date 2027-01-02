/* ==========================================================================
   Ascent & Ashes — استودیو HQ · app.js  (نسخهٔ فارسی ۲۰۲۶ · RTL)
   SPA استاتیک بدون وابستگی · وضعیت محلی localStorage · پل دادهٔ زنده
   data/live-state.json · خروجی/ورودی JSON
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.AA_DATA;
  var STORAGE_KEY = 'ascent-ashes-state-v2';
  var STATE_FILE = 'ascent-ashes-state.json';
  var APP_VERSION = '2.0.0';

  /* ------------------------------------------------------------------ utils */
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function fa(s) {
    return String(s == null ? '' : s).replace(/\d/g, function (d) { return FA_DIGITS[Number(d)]; });
  }
  function num(n) {
    var v = Number(n || 0);
    try { return v.toLocaleString('fa-IR'); } catch (e) { return fa(v.toLocaleString('en-US')); }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pct(v, t) { if (!t) return 0; return Math.max(0, Math.min(100, (Number(v || 0) / t) * 100)); }
  function uid(prefix) { return prefix + '-' + Math.random().toString(36).slice(2, 8); }
  function nowIso() { return new Date().toISOString(); }
  function faTime(t) { return t ? fa(t) : '—'; }

  function todayIso() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date()); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso + 'T12:00:00Z');
      if (isNaN(d.getTime())) return fa(iso);
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
    } catch (e) { return fa(iso); }
  }
  function fmtDateShort(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso + 'T12:00:00Z');
      if (isNaN(d.getTime())) return fa(iso);
      return new Intl.DateTimeFormat('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d);
    } catch (e) { return fa(iso); }
  }
  function shortTime(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return fa(iso);
      return new Intl.DateTimeFormat('fa-IR', {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran'
      }).format(d);
    } catch (e) { return fa(String(iso).slice(0, 16).replace('T', ' ')); }
  }
  function addDaysIso(iso, days) {
    var d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  function mergeDeep(base, extra) {
    if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
    if (base === null || typeof base !== 'object') return extra === undefined ? base : extra;
    var out = {};
    Object.keys(base).forEach(function (k) { out[k] = base[k]; });
    if (extra && typeof extra === 'object') {
      Object.keys(extra).forEach(function (k) {
        out[k] = (k in base) ? mergeDeep(base[k], extra[k]) : extra[k];
      });
    }
    return out;
  }

  /* ------------------------------------------------------------------ data maps */
  var DEPTS = {};
  DATA.departments.forEach(function (d) { DEPTS[d.id] = d; });
  var AGENTS_BY_ID = {};
  DATA.agents.forEach(function (a) { AGENTS_BY_ID[a.id] = a; });
  var CHECKS_BY_ID = {};
  DATA.checks.forEach(function (c) { CHECKS_BY_ID[c.id] = c; });

  var STAGES = [
    { id: 'research', label: 'تحقیق' },
    { id: 'script', label: 'اسکریپت' },
    { id: 'qa', label: 'QA-31' },
    { id: 'render', label: 'رندر' },
    { id: 'upload', label: 'آپلود' },
    { id: 'xpromo', label: 'تبلیغ X' }
  ];

  var STATUS = {
    scheduled: { label: 'زمان‌بندی‌شده', color: 'green' },
    ready: { label: 'پکیج آماده', color: 'gold' },
    queued: { label: 'در صف', color: 'ember' },
    idea: { label: 'ایده', color: 'muted' },
    published: { label: 'منتشرشده', color: 'violet' }
  };
  var KANBAN_COLS = ['scheduled', 'ready', 'queued', 'idea', 'published'];

  var TIER_COLOR = { autonomous: 'green', notify: 'steel', draft_confirm: 'gold', mandatory_human: 'red' };
  var TIER_LABEL = { autonomous: 'خودکار', notify: 'اطلاع‌رسانی', draft_confirm: 'پیش‌نویس', mandatory_human: 'قفل انسانی' };
  function rebuildTierLabels() {
    (DATA.tiers || []).forEach(function (t) { TIER_LABEL[t.id] = t.label_fa || TIER_LABEL[t.id]; });
  }
  rebuildTierLabels();

  var TZ_OFFSET = { 'Asia/Tehran': '+03:30', 'America/New_York': '-05:00', 'UTC': '+00:00' };
  var TZ_LABEL = { 'Asia/Tehran': 'تهران', 'America/New_York': 'ET', 'UTC': 'UTC' };

  function toUtcMs(dateStr, timeStr, tz) {
    if (!dateStr || !timeStr) return null;
    var off = TZ_OFFSET[tz] || '+00:00';
    if (tz === 'America/New_York') {
      var m = parseInt(dateStr.slice(5, 7), 10);
      off = (m >= 3 && m <= 10) ? '-04:00' : '-05:00';
    }
    var t = new Date(dateStr + 'T' + (timeStr.length === 5 ? timeStr : '00:00') + ':00' + off);
    var ms = t.getTime();
    return isNaN(ms) ? null : ms;
  }

  /* ------------------------------------------------------------------ icons */
  var ICON = {
    overview: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/></svg>',
    agents: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.5 3-5.5 6.2-5.5s5.7 2 6.2 5.5"/><circle cx="17.2" cy="9" r="2.4"/><path d="M16.5 14.6c2.6.2 4.3 1.9 4.7 4.6"/></svg>',
    pipeline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="5" height="16" rx="1.4"/><rect x="9.5" y="4" width="5" height="11" rx="1.4"/><rect x="16" y="4" width="5" height="7" rx="1.4"/></svg>',
    roadmap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18l6-7 4 4 7-9"/><path d="M15 6h5v5"/></svg>',
    qa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.6-3.2 7.7-8 9-4.8-1.3-8-4.4-8-9V6l8-3z"/><path d="M8.5 12.2l2.4 2.4 4.6-4.8"/></svg>',
    monetization: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.8 8.8c-.6-.9-1.6-1.4-2.9-1.4-1.8 0-3 .9-3 2.2 0 1.4 1.2 1.9 3 2.4 1.8.5 3 1 3 2.4 0 1.3-1.2 2.2-3 2.2-1.4 0-2.5-.5-3.1-1.5M12 5.6v1.8M12 16.6v1.8"/></svg>',
    sync: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11a4 4 0 014 4v1M9 4L6 7l3 3M20 17H9a4 4 0 01-4-4v-1m12 10l3-3-3-3"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 4.5v15l13-7.5z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 3h3.2l-7 8 8.2 10h-6.4l-5-6.1L4.7 21H1.5l7.5-8.6L1.2 3h6.6l4.5 5.6L17.5 3zm-1.1 16h1.8L7.4 4.9H5.5L16.4 19z"/></svg>',
    notion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8.5h8M8 12h8M8 15.5h5"/></svg>',
    studio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2l4.6 2.8L10 14.8z" fill="currentColor" stroke="none"/></svg>',
    youtube: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.2" y="5.5" width="19.6" height="13" rx="4"/><path d="M10 9.2l4.6 2.8L10 14.8z" fill="currentColor" stroke="none"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 19h16"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V5m0 0l-4 4m4-4l4 4M4 19h16"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 10-2.3 6.3M20 5v6h-6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>'
  };

  /* ------------------------------------------------------------------ state */
  function defaultState() {
    var episodes = clone(DATA.seedEpisodes).map(function (ep) {
      ep.qa = ep.qa || {};
      DATA.checks.forEach(function (c) { if (typeof ep.qa[c.id] !== 'boolean') ep.qa[c.id] = false; });
      ep.stages = ep.stages || {};
      STAGES.forEach(function (s) { if (typeof ep.stages[s.id] !== 'boolean') ep.stages[s.id] = false; });
      return ep;
    });
    return {
      version: 2,
      app: 'ascent-and-ashes-web',
      savedAt: nowIso(),
      kpis: { subscribers: 0, watchHours: 0, shortsViews: 0, videosPublished: 0, xFollowers: 0 },
      agents: {},
      episodes: episodes,
      weeks: {},
      payout: {
        chosenPath: '',
        adsenseLinked: false,
        hardRules: {},
        pathA: {},
        pathB: {},
        mcn: {},
        mcnNotes: {},
        preflight: DATA.payout.preflightDefault.slice(),
        ledger: []
      },
      sync: { lastExportAt: null, lastImportAt: null, lastCommandAt: null, log: [] },
      ui: { pipelineView: 'kanban', roadmapWeek: 1, qaEpisode: 'pilot-01' },
      live: { stamp: '', source: 'fallback', fetchedAt: null }
    };
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      var merged = mergeDeep(base, parsed);
      if (!Array.isArray(merged.episodes) || !merged.episodes.length) merged.episodes = base.episodes;
      merged.episodes.forEach(function (ep) {
        ep.qa = ep.qa || {};
        DATA.checks.forEach(function (c) { if (typeof ep.qa[c.id] !== 'boolean') ep.qa[c.id] = false; });
        ep.stages = ep.stages || {};
        STAGES.forEach(function (s) { if (typeof ep.stages[s.id] !== 'boolean') ep.stages[s.id] = false; });
      });
      return merged;
    } catch (e) {
      console.warn('State load failed, using defaults', e);
      return base;
    }
  }

  var state = loadState();

  // transient UI (not persisted)
  var ui = {
    agentSearch: '',
    agentDept: 'all',
    agentTier: 'all',
    agentLeadsOnly: false,
    agentVetoOnly: false,
    kpiEdit: false,
    pendingImport: null,
    pendingConfirm: null,
    editingId: null,
    modalDeleteArmed: false,
    route: 'overview'
  };

  function save() {
    state.savedAt = nowIso();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { toast('ذخیره‌سازی محلی ممکن نشد: ' + e.message, true); }
  }
  function commit(rerender) { save(); if (rerender !== false) render(); }

  /* ------------------------------------------------------------------ live-state bridge */
  var LIVE = {
    source: 'fallback',   // 'network' | 'fallback'
    fetchedAt: null,
    data: DATA.liveFallback || null,
    error: null
  };

  function applyLivePayload(payload, source) {
    if (!payload || typeof payload !== 'object') return false;
    LIVE.data = payload;
    LIVE.source = source;
    LIVE.fetchedAt = nowIso();
    LIVE.error = null;

    if (payload.governance) {
      DATA.governance = payload.governance;
      if (Array.isArray(payload.governance.tiers)) DATA.tiers = payload.governance.tiers;
      if (payload.governance.rubric) DATA.rubric = payload.governance.rubric;
      if (payload.governance.approvalLock) DATA.approvalLock = payload.governance.approvalLock;
      if (payload.governance.feedbackLoop) DATA.feedbackLoop = payload.governance.feedbackLoop;
      rebuildTierLabels();
    }
    if (payload.feedback) DATA.feedback = payload.feedback;
    if (payload.today) DATA.today = payload.today;
    if (payload.automations) DATA.automations = payload.automations;
    if (payload.logs) DATA.logs = payload.logs;

    var stamp = String(payload.generated_at || '');
    var alreadyApplied = state.live && state.live.stamp === stamp && stamp !== '';
    // on boot the bundled fallback only refreshes metadata; it never overwrites local state when a live stamp already exists
    var keepLocalState = source === 'fallback' && state.live && state.live.stamp;
    if (!alreadyApplied && !keepLocalState) {
      if (payload.kpis && typeof payload.kpis === 'object') {
        Object.keys(state.kpis).forEach(function (k) {
          if (typeof payload.kpis[k] === 'number') state.kpis[k] = payload.kpis[k];
        });
      }
      if (Array.isArray(payload.episodes)) {
        payload.episodes.forEach(function (liveEp) {
          var ep = getEp(liveEp.id);
          if (!ep) return;
          ['title', 'subject', 'status', 'format', 'publishDate', 'publishTime', 'publishTz', 'longUrl', 'shortUrl',
            'shortTime', 'thumb', 'thesis', 'notes', 'score', 'maxScore', 'rubricVerdict', 'rubricAction',
            'priorityPeakSlot', 'failClosedTriggered', 'checksPassed', 'checksTotal', 'artifacts', 'compliance',
            'fingerprint', 'factJudge', 'rubricCategories', 'lock'].forEach(function (k) {
            if (liveEp[k] !== undefined) ep[k] = clone(liveEp[k]);
          });
          if (liveEp.qa && typeof liveEp.qa === 'object') {
            DATA.checks.forEach(function (c) { if (typeof liveEp.qa[c.id] === 'boolean') ep.qa[c.id] = liveEp.qa[c.id]; });
          }
          if (liveEp.stages && typeof liveEp.stages === 'object') {
            STAGES.forEach(function (s) { if (typeof liveEp.stages[s.id] === 'boolean') ep.stages[s.id] = liveEp.stages[s.id]; });
          }
          if (typeof liveEp.locked === 'boolean') ep.locked = liveEp.locked;
        });
      }
      state.live = {
        stamp: stamp,
        source: source,
        fetchedAt: nowIso()
      };
      save();
    } else {
      if (state.live) {
        state.live.source = source;
        state.live.fetchedAt = nowIso();
      }
    }
    return true;
  }

  function updateSourcePill() {
    var pill = document.getElementById('source-pill');
    var txt = document.getElementById('source-text');
    if (!pill || !txt) return;
    pill.classList.remove('warn', 'bad', 'live');
    if (LIVE.source === 'network') {
      txt.textContent = 'دادهٔ زنده';
      pill.classList.add('live');
      pill.title = 'دریافت‌شده از data/live-state.json · ' + shortTime(LIVE.fetchedAt);
    } else if (LIVE.error) {
      txt.textContent = 'آفلاین · نسخهٔ داخلی';
      pill.classList.add('warn');
      pill.title = 'دریافت live-state.json ممکن نشد؛ نسخهٔ همراه data.js نمایش داده می‌شود. ' + LIVE.error;
    } else {
      txt.textContent = 'نسخهٔ داخلی data.js';
      pill.classList.add('warn');
      pill.title = 'نسخهٔ همراه اپ (پیش از همگام‌سازی زنده)';
    }
  }

  function refreshLive(manual) {
    var url = (DATA.brand && DATA.brand.liveStateUrl) || './data/live-state.json';
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return fetch(url + sep + 'ts=' + Date.now(), { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (payload) {
        if (!payload || typeof payload !== 'object') throw new Error('payload نامعتبر');
        applyLivePayload(payload, 'network');
        updateSourcePill();
        if (ui.route) render();
        if (manual) toast('دادهٔ زنده از data/live-state.json به‌روزرسانی شد');
        return true;
      })
      .catch(function (err) {
        LIVE.error = (err && err.message) ? err.message : String(err);
        if (!LIVE.data && DATA.liveFallback) LIVE.data = DATA.liveFallback;
        updateSourcePill();
        if (manual) toast('دریافت دادهٔ زنده ممکن نشد — نسخهٔ داخلی data.js نمایش داده می‌شود', true);
        return false;
      });
  }

  /* ------------------------------------------------------------------ helpers */
  function getDeptName(id) {
    var d = DEPTS[id];
    return d ? (d.name_fa || d.name) : id;
  }
  function getEp(id) { return state.episodes.filter(function (e) { return e.id === id; })[0]; }
  function stageCount(ep) { return STAGES.filter(function (s) { return ep.stages && ep.stages[s.id]; }).length; }
  function qaVerdict(ep) {
    var pass = 0, blockers = [], warnings = [];
    DATA.checks.forEach(function (c) {
      var ok = !!(ep.qa && ep.qa[c.id]);
      if (ok) pass++;
      else if (c.severity === 'blocker') blockers.push(c.id);
      else warnings.push(c.id);
    });
    var verdict = blockers.length ? 'veto' : (warnings.length ? 'warn' : 'pass');
    return { pass: pass, total: DATA.checks.length, blockers: blockers, warnings: warnings, verdict: verdict };
  }
  function qaChip(ep, small) {
    var q = qaVerdict(ep);
    var cls = q.verdict === 'pass' ? 'chip-green' : q.verdict === 'warn' ? 'chip-gold' : 'chip-red';
    var label = q.verdict === 'pass' ? 'QA ۱۵/۱۵ قبول' : q.verdict === 'warn' ? ('QA ' + fa(q.pass) + '/۱۵ · هشدار') : ('وتوی QA · ' + fa(q.blockers.length) + ' مسدودکننده');
    return '<span class="chip ' + cls + '">' + esc(label) + '</span>';
  }
  function statusChip(status) {
    var m = STATUS[status] || STATUS.idea;
    return '<span class="chip chip-' + m.color + '">' + esc(m.label) + '</span>';
  }
  function tierChip(tier) {
    var color = TIER_COLOR[tier] || 'muted';
    return '<span class="chip chip-' + color + '">' + esc(TIER_LABEL[tier] || tier) + '</span>';
  }
  function agentStatus(id) { return (state.agents && state.agents[id]) || 'active'; }
  function weekData(w) {
    var k = String(w);
    if (!state.weeks[k]) state.weeks[k] = { longform: 0, shorts: 0, subs: 0, hours: 0, pillars: {} };
    if (!state.weeks[k].pillars) state.weeks[k].pillars = {};
    return state.weeks[k];
  }
  function weekDates(w) {
    var start = addDaysIso(DATA.roadmap.start, (w - 1) * 7);
    var end = addDaysIso(start, 6);
    var lastDay = addDaysIso(DATA.roadmap.start, DATA.roadmap.days - 1);
    if (end > lastDay) end = lastDay;
    return { start: start, end: end };
  }
  function dayOfSprint() {
    var start = new Date(DATA.roadmap.start + 'T00:00:00+03:30').getTime();
    var d = Math.floor((Date.now() - start) / 86400000) + 1;
    return Math.max(1, Math.min(DATA.roadmap.days, d));
  }
  function currentWeek() {
    var w = Math.ceil(dayOfSprint() / 7);
    return Math.max(1, Math.min(DATA.roadmap.weeks, w));
  }
  function thumbStyle(ep) {
    if (!ep.thumb) return '';
    var u = ep.thumb;
    if (/^https?:\/\//.test(u) || u.indexOf('./') === 0 || u.indexOf('assets/') === 0) {
      u = /^https?:\/\//.test(u) ? u : './' + u.replace(/^\.\//, '');
    } else {
      u = './assets/' + u;
    }
    return 'background-image:url(\'' + u.replace(/'/g, '%27') + '\')';
  }
  function publishLabel(ep) {
    if (!ep.publishDate) return 'بدون تاریخ انتشار';
    return fmtDate(ep.publishDate) + (ep.publishTime ? ' · ' + fa(ep.publishTime) + ' ' + (TZ_LABEL[ep.publishTz] || ep.publishTz || '') : '');
  }
  function countdownText(ms) {
    var diff = ms - Date.now();
    if (diff <= 0) return { passed: true, text: 'زمان رسید — در استودیو بررسی کنید', soon: false, live: true };
    var s = Math.floor(diff / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    var txt = d > 0
      ? fa(d) + ' روز و ' + fa(String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0')) + ' مانده'
      : fa(String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0')) + ' مانده';
    return { passed: false, text: txt, soon: diff < 3600000, live: false };
  }
  function countdownBlock(ms, id) {
    var c = countdownText(ms);
    return '<div class="countdown' + (c.passed ? ' is-passed' : c.soon ? ' is-soon' : '') + '" data-cd-ms="' + ms + '" id="' + id + '">' + esc(c.text) + '</div>';
  }

  /* ------------------------------------------------------------------ toast */
  function toast(msg, isErr) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast' + (isErr ? ' err' : '');
    el.innerHTML = '<span class="ticon">' + (isErr ? '!' : '✓') + '</span><span>' + esc(msg) + '</span>';
    root.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () {
      el.classList.remove('show');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 300);
    }, isErr ? 4200 : 2600);
  }

  /* ------------------------------------------------------------------ clipboard */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function logSync(kind, label) {
    if (!state.sync) state.sync = { log: [] };
    if (!Array.isArray(state.sync.log)) state.sync.log = [];
    state.sync.log.unshift({ at: nowIso(), kind: kind, label: label });
    state.sync.log = state.sync.log.slice(0, 24);
  }

  /* ------------------------------------------------------------------ command builder (همگام‌سازی آسرا) */
  function stateStamp() {
    return 'ascent-ashes-web state v' + state.version + ' · ذخیره ' + shortTime(state.savedAt);
  }
  function stageLine(ep) {
    return STAGES.map(function (s) { return s.label + (ep.stages[s.id] ? ' ✓' : ' ○'); }).join(' · ');
  }
  function packagePath(ep) {
    return ep.id.indexOf('pilot') === 0 ? 'content/' + ep.id : 'بستهٔ جدید → content/' + ep.id;
  }
  function epBrief(ep) { return ep.code + ' — ' + ep.title; }

  function episodeCommand(kind, ep) {
    var q = qaVerdict(ep);
    var head = ['# دستور آسرا · استودیو Ascent & Ashes', ''];
    var lines = [];
    if (kind === 'render') {
      lines = [
        'ACTION: START_RENDER',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'PACKAGE: ' + packagePath(ep),
        'STAGES: ' + stageLine(ep),
        'QA-31 GATE: ' + q.pass + '/15' + (q.blockers.length ? ' · BLOCKED (' + q.blockers.join(', ') + ')' : ' · PASS'),
        'PUBLISH TARGET: ' + (ep.publishDate ? publishLabel(ep) : 'تعیین نشده'),
        'درخواست: این اپیزود را از پکیج تولیدش با پایپ‌لاین ۶ مرحله‌ای رندر کن. QA-31 باید تا پیش از آپلود ۱۵/۱۵ بماند. مسیر خروجی‌ها را گزارش بده، سپس Notion HQ و JSON پایپ‌لاین و data/live-state.json را به‌روز کن.'
      ];
    } else if (kind === 'qa') {
      lines = [
        'ACTION: QA31_AUDIT',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'CURRENT GATE: ' + q.pass + '/15',
        'PENDING CHECKS: ' + ((q.blockers.concat(q.warnings)).join(', ') || 'ندارد'),
        'درخواست: بازرسی ۱۵ چک سیاست و کیفیت یوتیوب (YT-01 … YT-15) و روبریک ۱۰۰ امتیازی را روی این اپیزود اجرا کن. هر مسدودکننده وتوی انتشار است. نتیجهٔ هر چک را با اصلاح دقیق ناموفق‌ها برگردان، سپس دروازهٔ QA را در ascent-ashes-state.json و Notion به‌روز کن.'
      ];
    } else if (kind === 'upload') {
      lines = [
        'ACTION: SCHEDULE_UPLOAD',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'PUBLISH TARGET: ' + (ep.publishDate ? publishLabel(ep) : 'تعیین نشده'),
        'LONG-FORM URL: ' + (ep.longUrl || '—'),
        'SHORT URL: ' + (ep.shortUrl || '—'),
        'درخواست: این اپیزود را در YouTube Studio زمان‌بندی/آپلود کن: تیتر + توضیحات + ۳–۵ هشتگ در خط آخر، تامبنیل، تیک افشای محتوای مصنوعی، سؤال بحث سنجاق‌شدهٔ ساعت اول و صفحهٔ پایان حلقهٔ تماشا. تأیید کن چه چیزی ذخیره شده و لینک‌های زنده را برگردان.'
      ];
    } else if (kind === 'xpromo') {
      lines = [
        'ACTION: X_PROMO_PACK',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'LONG-FORM URL: ' + (ep.longUrl || '—'),
        'SHORT URL: ' + (ep.shortUrl || '—'),
        'درخواست: بستهٔ تبلیغ X این اپیزود را آماده کن: ۱ پست اصلی + ترد ۳ پستی + ۵ هدف پاسخ ارگانیک ارزش‌افزا (حداکثر ۸ در روز برای هر پلتفرم، ۱۰۰٪ یکتا، لینک فقط وقتی پرسیده شد، ذکر نام @AscentAndAshes، افشای وابستگی، پاسخ تبلیغی کمتر از ۱ در ۵). پیش از انتشار به QA-31 بده و ثبت کن.'
      ];
    } else if (kind === 'notion') {
      lines = [
        'ACTION: SYNC_NOTION_HQ',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'STATUS: ' + (STATUS[ep.status] ? STATUS[ep.status].label : ep.status),
        'STAGES: ' + stageLine(ep),
        'QA-31: ' + q.pass + '/15',
        'درخواست: این اپیزود را با Notion HQ همگام کن — صفحهٔ Company HQ، دیتابیس Content Pipeline و (اگر QA یا پرداخت تغییر کرد) صفحهٔ Monetization. URL صفحات به‌روزشده را گزارش بده.'
      ];
    }
    return head.concat(lines, ['STATE: ' + stateStamp()]).join('\n');
  }

  function shortlist() {
    return state.episodes.filter(function (e) { return e.status !== 'idea'; });
  }

  function quickCommand(key) {
    var head = ['# دستور آسرا · استودیو Ascent & Ashes', ''];
    var lines = [];
    if (key === 'start_render') {
      var ep = state.episodes.filter(function (e) { return e.status !== 'published' && e.status !== 'idea' && e.stages && e.stages.script && !e.stages.render; })[0]
        || state.episodes.filter(function (e) { return e.status !== 'published' && e.status !== 'idea'; })[0]
        || state.episodes[0];
      return episodeCommand('render', ep);
    }
    if (key === 'qa_audit') {
      lines.push('ACTION: QA31_AUDIT_ALL');
      shortlist().forEach(function (e) {
        var q = qaVerdict(e);
        lines.push('EPISODE: ' + e.code + ' [' + e.status + '] · QA ' + q.pass + '/15' + (q.blockers.length ? ' · BLOCKERS ' + q.blockers.join(',') : '') + (q.warnings.length ? ' · WARN ' + q.warnings.join(',') : ''));
      });
      lines.push('درخواست: همهٔ اپیزودهای فعال را با ۱۵ چک سیاست یوتیوب (YT-01 … YT-15) و روبریک ۱۰۰ امتیازی QA-31 بازرسی کن. مسدودکننده‌ها و اصلاح دقیق هر کدام را اول بیاور؛ روی هر انتشار با مسدودکنندهٔ باز، وتوی الزام‌آور QA-31 را اعمال کن. دروازه‌های QA را در ascent-ashes-state.json، data/live-state.json و Notion به‌روز کن.');
    } else if (key === 'x_promo') {
      lines.push('ACTION: X_PROMO_UPDATE');
      shortlist().forEach(function (e) {
        lines.push('EPISODE: ' + e.code + ' [' + e.status + '] · ' + e.title + ' · ' + (e.longUrl || 'هنوز لینک ندارد'));
      });
      lines.push('درخواست: تبلیغ X را برای همهٔ اپیزودهای زمان‌بندی‌شده به‌روز کن: پست اصلی + ترد، به‌همراه ۵ هدف پاسخ ارگانیک که ارزش واقعی اضافه می‌کنند (حداکثر ۸ در روز برای هر پلتفرم، ۱۰۰٪ یکتا، لینک فقط وقتی پرسیده شد، ذکر @AscentAndAshes، افشای وابستگی). QA-31 پیش از هر انتشار لاگ تعامل را بازبینی می‌کند.');
    } else if (key === 'notion_sync') {
      var qaPassCount = state.episodes.filter(function (e) { return qaVerdict(e).verdict === 'pass'; }).length;
      lines.push('ACTION: SYNC_NOTION_HQ');
      lines.push('KPIS: ' + num(state.kpis.subscribers) + '/۱٬۰۰۰ سابسکرایبر · ' + num(state.kpis.watchHours) + '/۴٬۰۰۰ ساعت تماشا · ' + num(state.kpis.shortsViews) + ' بازدید شورتس (۹۰ روز) · ' + num(state.kpis.videosPublished) + '/۲۵ ویدیوی بلند · ' + num(state.kpis.xFollowers) + ' فالوور X');
      state.episodes.forEach(function (e) { lines.push('EPISODE: ' + e.code + ' · ' + e.title + ' · ' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + ' · مراحل ' + fa(stageCount(e)) + '/۶ · QA ' + qaVerdict(e).pass + '/۱۵'); });
      lines.push('ROADMAP: روز ' + fa(dayOfSprint()) + '/۹۰ · هفتهٔ ' + fa(currentWeek()) + ' از ۱۳ · ' + fa(qaPassCount) + ' اپیزود قبول‌شده در QA');
      lines.push('درخواست: Notion HQ را با این وضعیت همگام کن — صفحهٔ Company HQ، دیتابیس AI Agents، دیتابیس Content Pipeline و صفحهٔ Monetization & Payout. وضعیت‌ها، KPIها و نتایج QA را به‌روز کن و URL صفحات را گزارش بده.');
    } else if (key === 'weekly_report') {
      var w = currentWeek(), wd = weekData(w), wdates = weekDates(w);
      var pillarsDone = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
      lines.push('ACTION: WEEKLY_GROWTH_REPORT');
      lines.push('WEEK: ' + fa(w) + ' از ۱۳ (' + fmtDateShort(wdates.start) + ' – ' + fmtDateShort(wdates.end) + ') · روز ' + fa(dayOfSprint()) + ' از ۹۰');
      lines.push('ACTUALS: ویدیوی بلند ' + fa(wd.longform || 0) + '/۳ · شورتس ' + fa(wd.shorts || 0) + '/۲ · ستون‌ها ' + fa(pillarsDone) + '/۵ · سابسکرایبر جدید ' + fa(wd.subs || 0) + ' · ساعت تماشا ' + fa(wd.hours || 0));
      lines.push('KPIS: ' + num(state.kpis.subscribers) + '/۱٬۰۰۰ سابسکرایبر · ' + num(state.kpis.watchHours) + '/۴٬۰۰۰ ساعت · ' + num(state.kpis.shortsViews) + ' بازدید شورتس · ' + num(state.kpis.videosPublished) + '/۲۵ ویدیوی بلند');
      lines.push('درخواست: گزارش رشد هفتگی یوتیوب + X را بنویس: چه چیزی این هفته منتشر شد، اعداد در برابر اهداف (CTR ≥ ۶٪، نگهداشت ۳۰ ثانیه ≥ ۷۰٪، AVD ≥ ۴۵٪)، کدام ستون‌های هفتگی جاماندند، دسترسی و تعامل X، و ۳ اقدام با بیشترین اهرم برای هفتهٔ بعد.');
    } else if (key === 'idea_backlog') {
      lines.push('ACTION: REFRESH_IDEA_BACKLOG');
      state.episodes.filter(function (e) { return e.status === 'idea' || e.status === 'queued'; }).forEach(function (e) { lines.push('OPEN IDEA: ' + e.title + ' · ' + (e.subject || '') + ' · ' + (STATUS[e.status] ? STATUS[e.status].label : e.status)); });
      lines.push('REQUIREMENT: حداقل ۵ ایدهٔ باز امتیازدهی‌شده · ترکیب ۵۰/۵۰ ترند + همیشه‌سبز · هر سرپرست دپارتمان هفته‌ای یک ایده می‌دهد.');
      lines.push('درخواست: بانک ایدهٔ CTR بالا (content/ideas/backlog.md) را تازه کن. هر ایده را بر تقاضا، پتانسیل CTR، اصالت و عمق منبع امتیاز بده؛ ۳ اسلات بعدی را پیشنهاد بده و Notion را به‌روز کن.');
    } else if (key === 'ab_review') {
      lines.push('ACTION: AB_EXPERIMENT_REVIEW');
      lines.push('EXPERIMENT: پایلوت #۱ — استارتاپ هوش مصنوعی که ارزش‌گذاری ۱۰ میلیارد دلاری را رد کرد · تامبنیل T-A «HE SAID NO» در برابر T-B / T-C × ۳ تیتر · پنجرهٔ ۷۲ ساعته');
      lines.push('TARGETS: CTR ≥ ۶٪ · نگهداشت ۳۰ ثانیه ≥ ۷۰٪ · AVD ≥ ۴۵٪');
      lines.push('درخواست: نتایج A/B ۷۲ساعتهٔ پایلوت #۱ را در YouTube Studio بررسی کن، نسخه‌ها را با اهداف بسنج، تامبنیل + تیتر برنده را پیشنهاد بده (یا ادامهٔ آزمایش)، و نتیجه را در Notion و بلوک آزمایش‌ها ثبت کن.');
    } else if (key === 'directive') {
      lines.push('ACTION: DUAL_PLATFORM_DIRECTIVE_BRIEF');
      lines.push('DIRECTIVE: dual-platform-growth-2026-12-29 — ' + DATA.directive.statement_fa);
      lines.push('GUARDRAILS: ' + DATA.directive.guardrails_fa.join(' · '));
      lines.push('درخواست: هر ۳۲ ایجنت را با فرمان سراسری شرکت توجیه کن: هر تحویلی باید بگوید چطور هر دو پلتفرم یوتیوب (@AscentAndAshes) و X (@AscentAndAshes) را رشد می‌دهد. برای هر دپارتمان یک برنامهٔ یک‌خطی برگردان، بانک ایدهٔ هفتگی (≥ ۵ ایدهٔ امتیازدهی‌شده) و مرزهای تعامل ارگانیک را تأیید کن.');
    } else if (key === 'mcn_due_diligence') {
      lines.push('ACTION: MCN_DUE_DILIGENCE');
      var picked = [];
      Object.keys(state.payout.mcn || {}).forEach(function (n) { if (state.payout.mcn[n] === 'shortlist' || state.payout.mcn[n] === 'contacted') picked.push(n + (state.payout.mcnNotes && state.payout.mcnNotes[n] ? ' (' + state.payout.mcnNotes[n] + ')' : '')); });
      lines.push('OPTIONS: ' + (picked.length ? picked.join(' ; ') : DATA.payout.mcn.join(', ')));
      lines.push('CURRENT PATH: ' + (state.payout.chosenPath || 'تعیین‌نشده') + ' · فرد مورد اعتماد AdSense (مسیر A) در برابر MCN بازرسی‌شده (مسیر B)');
      lines.push('درخواست: MCN / واسطه‌های پرداخت فهرست‌شده را تحقیق و بازرسی کن: شخصیت حقوقی و استعلام ثبتی، مالکیت، سهم درآمد (صنعت ۱۰–۳۰٪)، زمان‌بندی و حداقل پرداخت، معرفی سازندگان دیگر، تجربهٔ پرداخت به سازندگان ایرانی، پرچم‌های قرمز. مقایسهٔ ریسک‌امتیازی با مسیر A بساز. هنوز با کسی تماس نگیر و چیزی امضا نکن.');
    }
    return head.concat(lines, ['STATE: ' + stateStamp()]).join('\n');
  }

  function agentCommand(agentId) {
    var a = AGENTS_BY_ID[agentId];
    if (!a) return '';
    var lines = [
      '# دستور آسرا · استودیو Ascent & Ashes', '',
      'ACTION: ASSIGN_AGENT',
      'AGENT: ' + a.id + ' ' + a.name + ' — ' + a.role_fa,
      'DEPARTMENT: ' + getDeptName(a.dept) + (a.lead ? ' · سرپرست دپارتمان' : '') + (a.veto ? ' · بازرس کل · حق وتوی الزام‌آور' : ''),
      'TIER: ' + (TIER_LABEL[a.tier] || a.tier),
      'STATUS: ' + agentStatus(a.id),
      'KPI FOCUS: ' + a.kpis_fa.slice(0, 3).join(' · ')
    ];
    shortlist().slice(0, 4).forEach(function (e) {
      lines.push('SLATE: ' + e.code + ' — ' + e.subject + ' [' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + ' · مراحل ' + fa(stageCount(e)) + '/۶ · QA ' + qaVerdict(e).pass + '/۱۵]');
    });
    lines.push('درخواست: به ' + a.id + ' ' + a.name + ' کار مشخص بعدی‌اش را برای این اسلیت بده. تحویلی باید بگوید چطور هر دو پلتفرم یوتیوب (@AscentAndAshes) و X (@AscentAndAshes) را رشد می‌دهد. تحویلی را برگردان، در پایپ‌لاین/Notion ثبت کن و پیش از هر انتشار از QA-31 عبور بده.');
    lines.push('STATE: ' + stateStamp());
    return lines.join('\n');
  }

  function stateBrief() {
    var lines = [
      '# خلاصهٔ وضعیت ASCENT & ASHES — از استودیو HQ (PWA)',
      'تولید: ' + nowIso() + ' · ذخیرهٔ وضعیت: ' + (state.savedAt || '—'),
      '',
      'KPI: ' + num(state.kpis.subscribers) + '/۱٬۰۰۰ سابسکرایبر · ' + num(state.kpis.watchHours) + '/۴٬۰۰۰ ساعت تماشا · ' + num(state.kpis.shortsViews) + ' بازدید شورتس (۹۰ روز) · ' + num(state.kpis.videosPublished) + '/۲۵ ویدیوی بلند · ' + num(state.kpis.xFollowers) + ' فالوور X',
      'ROADMAP: روز ' + fa(dayOfSprint()) + '/۹۰ · هفتهٔ ' + fa(currentWeek()) + ' از ۱۳'
    ];
    var wd = weekData(currentWeek());
    lines.push('هفتهٔ ' + fa(currentWeek()) + ': ویدیوی بلند ' + fa(wd.longform || 0) + '/۳ · شورتس ' + fa(wd.shorts || 0) + '/۲ · ستون‌ها ' + fa(DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length) + '/۵');
    lines.push('');
    lines.push('EPISODES:');
    state.episodes.forEach(function (e) {
      var q = qaVerdict(e);
      lines.push('- [' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + '] ' + e.code + ' — ' + e.title + ' · مراحل ' + fa(stageCount(e)) + '/۶ · QA ' + qaVerdict(e).pass + '/۱۵' + (q.blockers.length ? ' · BLOCKERS ' + q.blockers.join(',') : '') + (e.publishDate ? ' · ' + publishLabel(e) : ''));
    });
    lines.push('');
    var activeAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'active'; }).length;
    var focusAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'focus'; }).length;
    var standbyAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'standby'; }).length;
    lines.push('AGENTS: ' + fa(DATA.agents.length) + ' کل · ' + fa(activeAgents) + ' فعال · ' + fa(focusAgents) + ' تمرکز · ' + fa(standbyAgents) + ' آماده‌به‌کار · حق وتوی QA-31 فعال');
    var pf = DATA.payout.preflight.filter(function (_, i) { return state.payout.preflight[i]; }).length;
    lines.push('PAYOUT: مسیر ' + (state.payout.chosenPath || 'تعیین‌نشده') + ' · پیش‌پرواز ' + fa(pf) + '/' + fa(DATA.payout.preflight.length) + ' · AdSense متصل: ' + (state.payout.adsenseLinked ? 'بله' : 'خیر'));
    lines.push('LIVE FEED: data/live-state.json · منبع فعلی: ' + LIVE.source + (LIVE.fetchedAt ? ' · ' + shortTime(LIVE.fetchedAt) : ''));
    lines.push('');
    lines.push('EDITABLE STATE FILE: ' + STATE_FILE + ' (ورود از تب «همگام‌سازی آسرا»)');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------------ navigation */
  var TABS = [
    { id: 'overview', label: 'نمای کلی', icon: 'overview' },
    { id: 'agents', label: '۳۲ ایجنت', icon: 'agents' },
    { id: 'pipeline', label: 'پایپ‌لاین و QA-31', icon: 'pipeline' },
    { id: 'roadmap', label: 'نقشه ۹۰ روزه', icon: 'roadmap' },
    { id: 'rules', label: 'قوانین و اتوماسیون', icon: 'qa' },
    { id: 'monetization', label: 'نقد درآمد', icon: 'monetization' },
    { id: 'sync', label: 'همگام‌سازی آسرا', icon: 'sync' }
  ];
  function parseRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    var r = h || 'overview';
    if (r === 'qa') r = 'pipeline';
    return TABS.some(function (t) { return t.id === r; }) ? r : 'overview';
  }
  function goto(route) {
    if (parseRoute() === route) { render(); }
    else { location.hash = '#/' + route; }
  }
  function renderTabs() {
    var route = ui.route;
    var html = TABS.map(function (t) {
      var extra = '';
      if (t.id === 'agents') extra = '<span class="tab-count">' + fa(DATA.agents.length) + '</span>';
      if (t.id === 'pipeline') extra = '<span class="tab-count">' + fa(state.episodes.length) + '</span>';
      if (t.id === 'sync') extra = '<span class="tab-dot" title="پل همگام‌سازی آسرا"></span>';
      return '<button class="tab' + (route === t.id ? ' active' : '') + '" role="tab" aria-selected="' + (route === t.id) + '" data-action="goto" data-route="' + t.id + '" type="button">' + ICON[t.icon] + '<span>' + esc(t.label) + '</span>' + extra + '</button>';
    }).join('');
    document.getElementById('tabbar').innerHTML = html;
  }

  function render() {
    ui.route = parseRoute();
    renderTabs();
    var view = document.getElementById('view');
    var fn = VIEWS[ui.route] || renderOverview;
    view.innerHTML = fn();
    if (ui.route === 'overview') tickCountdowns();
  }

  /* ------------------------------------------------------------------ shared blocks */
  function scheduleBlock() {
    var today = DATA.today || { schedule: [] };
    var items = today.schedule || [];
    var cards = items.map(function (item) {
      var ms = toUtcMs(item.date || today.date, item.time, 'Asia/Tehran');
      var cls = item.kind === 'xpost' ? ' is-x' : (item.kind === 'short' ? ' is-short' : '');
      var icon = item.platform === 'x' ? ICON.x : (item.kind === 'short' ? ICON.youtube : (item.platform === 'studio' ? ICON.studio : ICON.play));
      var linkLabel = item.linkLabel_fa || (item.kind === 'longform' ? 'لینک تماشا' : (item.kind === 'short' ? 'تماشای شورتس' : (item.kind === 'xpost' ? 'باز کردن X' : (item.kind === 'ops' ? 'باز کردن استودیو' : 'باز کردن'))));
      var btnCls = item.kind === 'short' ? 'btn-ghost' : (item.kind === 'xpost' ? 'btn-ghost' : 'btn-ember');
      var done = item.status === 'published' || item.status === 'done';
      var foot = '';
      if (item.url) foot += '<a class="btn btn-sm ' + btnCls + '" href="' + esc(item.url) + '" target="_blank" rel="noopener">' + icon + ' ' + linkLabel + '</a>';
      if (item.platform === 'x') foot += '<span class="chip chip-steel">@AscentAndAshes</span>';
      if (done) foot += '<span class="chip chip-green">' + esc(item.statusFa || 'انجام شد') + '</span>';
      return [
        '<article class="sched-card' + cls + '">',
        '  <div class="sched-top"><span class="sched-time" dir="ltr">' + esc(fa(item.time)) + '</span><span class="sched-label">' + esc(item.label_fa) + '</span></div>',
        '  <div class="sched-title">' + esc(item.title_fa) + '</div>',
        '  <div class="sched-sub">' + esc(item.sub_fa || '') + '</div>',
        '  ' + (ms && !done ? countdownBlock(ms, 'cd-' + item.id) : ''),
        '  <div class="sched-foot">' + foot + '</div>',
        '</article>'
      ].join('\n');
    }).join('\n');
    var summary = items.length
      ? 'امروز ' + fa(items.length) + ' رویداد به وقت تهران: ' + items.map(function (it) { return '<strong>' + esc(fa(it.time)) + '</strong> ' + esc(it.label_fa || ''); }).join(' · ') + '.'
      : 'برای امروز رویدادی در live-state.json ثبت نشده است.';
    return [
      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">برنامهٔ امروز · از live-state.json</div><h2>ساعت لانچ — ' + esc(today.weekdayFa || '') + '</h2>',
      '  <p class="sub">' + summary + '</p></div>',
      '  <div class="right"><span class="chip chip-green">شمارش معکوس زنده</span></div></div>',
      '  <div class="sched-grid">' + cards + '</div>',
      '</section>'
    ].join('\n');
  }

  function pilotLockCard(ep) {
    var lock = ep.lock || {};
    if (!lock.exists) return '<div class="small faint">قفل هشی برای این اپیزود ثبت نشده است.</div>';
    var arts = (lock.artifacts || []).map(function (a) {
      var color = a.state === 'locked' ? 'green' : (a.state === 'pending' ? 'gold' : 'red');
      return '<span class="chip chip-' + color + '">' + ICON.lock + ' ' + esc(a.label_fa) + ' · ' + esc(a.state_fa) + '</span>';
    }).join(' ');
    return [
      '<div class="small" style="font-weight:500">' + esc(ep.code) + ' · ' + esc(ep.subject || '') + '</div>',
      '<div class="lock-artifacts">' + arts + '</div>',
      '<div class="small ' + (lock.publishGate === 'halted' ? 'red' : 'green') + '">دروازهٔ انتشار: <strong>' + esc(lock.publishGateFa || lock.publishGate) + '</strong>' + (lock.reasonsFa && lock.reasonsFa.length ? ' — ' + esc(lock.reasonsFa.join(' · ')) : '') + '</div>'
    ].join('');
  }

  function architectureOverview() {
    var g = DATA.governance || {};
    var tiers = g.tiers || [];
    var rubric = DATA.rubric || {};
    var cats = rubric.categories || [];
    var fb = DATA.feedback || {};
    var tierChips = tiers.map(function (t) {
      return '<span class="chip chip-' + (TIER_COLOR[t.id] || 'muted') + '" style="font-size:11.5px;padding:4px 10px">' + esc(t.label_fa) + ' ' + num(t.agentCount) + '</span>';
    }).join(' ');
    var rubricBars = cats.map(function (c) {
      return '<div class="rubric-row"><span class="rb-label">' + esc(c.label_fa) + (c.failClosed ? ' <span class="chip chip-red" style="font-size:9px;padding:1px 6px">fail-closed</span>' : '') + '</span><span class="rb-weight">' + fa(c.weight) + '٪</span><div class="bar slim"><div class="bar-fill" style="width:' + c.weight + '%"></div></div></div>';
    }).join('');
    var pilotChips = (rubric.pilots || []).map(function (p) {
      return '<span class="chip chip-green">' + esc(p.code_fa) + ' · ' + fa(p.score) + '/' + fa(p.max) + '</span>';
    }).join(' ');
    var locks = state.episodes.filter(function (e) { return e.id === 'pilot-01' || e.id === 'pilot-02'; }).map(pilotLockCard).join('<hr class="hr" style="margin:8px 0">');
    var fbRows = (fb.entries || []).map(function (e) {
      return '<div class="flex between center gap-8" style="margin-top:4px"><span class="small">' + esc(e.packageCode) + '</span><span class="chip chip-gold">' + esc(e.statusFa) + '</span></div>';
    }).join('');
    return [
      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">معماری ۲۰۲۶</div><h2>دروازهٔ ۴ سطحی، روبریک ۱۰۰ امتیازی، قفل هش و بازخورد ۴۸ساعته</h2><p class="sub">همهٔ این اعداد از <span class="mono">data/live-state.json</span> خوانده می‌شوند و با هر به‌روزرسانی آسرا روی گیت‌هاب تازه می‌شوند.</p></div>',
      '  <div class="right"><button class="btn btn-xs btn-ghost" data-action="goto" data-route="rules">قوانین کامل ' + ICON.arrow + '</button></div></div>',
      '  <div class="arch-grid">',
      '    <div class="card arch-card">',
      '      <div class="card-kicker">دروازهٔ ریسک ۴ سطحی · Human-in-the-Loop</div>',
      '      <div class="card-title" style="font-size:18px">۴ سطح، ' + num(g.actionsTotal || 49) + ' اقدام</div>',
      '      <div class="btn-row" style="gap:6px">' + tierChips + '</div>',
      '      <p class="card-note">ایجنت‌ها: خودکار ۱۲ · اطلاع‌رسانی ۱ · پیش‌نویس ۱۶ · قفل انسانی ۳. اقدام طبقه‌بندی‌نشده <strong>fail-closed</strong> مسدود است.</p>',
      '    </div>',
      '    <div class="card arch-card">',
      '      <div class="card-kicker">روبریک وزنی ۱۰۰ امتیازی QA-31</div>',
      '      <div class="card-title" style="font-size:18px">' + esc(rubric.label_fa || '') + '</div>',
      '      <div class="rubric-bars">' + rubricBars + '</div>',
      '      <div class="rubric-pilots">' + pilotChips + '</div>',
      '    </div>',
      '    <div class="card arch-card">',
      '      <div class="card-kicker">قفل تأیید SHA-256</div>',
      '      <div class="card-title" style="font-size:18px">' + esc((DATA.approvalLock || {}).title_fa || 'قفل هش') + '</div>',
      '      ' + locks,
      '    </div>',
      '    <div class="card arch-card">',
      '      <div class="card-kicker">حلقهٔ بازخورد بستهٔ ۴۸ ساعته</div>',
      '      <div class="card-title" style="font-size:18px">' + esc((DATA.feedbackLoop || {}).title_fa || 'بازخورد ۴۸ساعته') + '</div>',
      '      ' + (fbRows || '<div class="small faint">در انتظار انتشار</div>'),
      '      <p class="card-note">کتابخانهٔ شکست: ' + num(fb.failureOpenCount || 0) + ' مورد باز · ' + num(fb.failureRulesCount || 0) + ' قانون مبنا · ' + num(fb.anchorsCount || 0) + ' لنگر نمونه.</p>',
      '      <div class="small faint">پنجره: ' + num(fb.windowHours || 48) + ' ساعت · اهداف: CTR ≥ ۶٪ · نگهداشت ۳۰ث ≥ ۷۰٪ · AVD ≥ ۴۵٪</div>',
      '    </div>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  function logsBlock() {
    var logs = DATA.logs || [];
    if (!logs.length) return '';
    var rows = logs.slice(0, 9).map(function (l) {
      return '<div class="log-row"><span class="t">' + esc(shortTime(l.at)) + '</span><span class="k">' + esc(l.kindFa || l.kind || '') + '</span><span class="v">' + esc(l.text || '') + '</span></div>';
    }).join('');
    return [
      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">خوراک زنده</div><h2>آخرین رویدادها و لاگ‌ها</h2><p class="sub">از <span class="mono">data/live-state.json</span> — هر تغییر وضعیت، قفل، بازخورد یا رویداد انتشار که آسرا ثبت کند اینجا دیده می‌شود.</p></div>',
      '  <div class="right"><span class="chip ' + (LIVE.source === 'network' ? 'chip-green' : 'chip-gold') + '">' + (LIVE.source === 'network' ? 'دریافت زنده' : 'نسخهٔ داخلی data.js') + '</span></div></div>',
      '  <div class="card"><div class="log-list">' + rows + '</div></div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: نمای کلی */
  function kpiCards() {
    var k = state.kpis;
    var earlySubs = Math.min(k.subscribers || 0, 500);
    var earlyHours = Math.min(k.watchHours || 0, 3000);
    var qaCleared = state.episodes.filter(function (e) { return e.status !== 'idea' && qaVerdict(e).verdict === 'pass'; }).length;
    var qaActive = state.episodes.filter(function (e) { return e.status !== 'idea'; }).length;
    return [
      '<div class="kpi">',
      '  <div class="kpi-label"><span>سابسکرایبر</span><span>Full YPP ۱٬۰۰۰</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.subscribers) + '</span><span class="kpi-target">/ ۱٬۰۰۰</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(k.subscribers, 1000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>Early YPP ' + num(earlySubs) + '/۵۰۰</span><span>' + fa(pct(k.subscribers, 1000).toFixed(1)) + '٪</span></div>',
      '</div>',
      '<div class="kpi ember">',
      '  <div class="kpi-label"><span>ساعت تماشا · ۱۲ ماه</span><span>Full YPP ۴٬۰۰۰</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.watchHours) + '</span><span class="kpi-target">/ ۴٬۰۰۰</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(k.watchHours, 4000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>Early YPP ' + num(earlyHours) + '/۳٬۰۰۰</span><span>' + fa(pct(k.watchHours, 4000).toFixed(1)) + '٪</span></div>',
      '</div>',
      '<div class="kpi violet">',
      '  <div class="kpi-label"><span>بازدید شورتس · ۹۰ روز</span><span>مسیر شورتس YPP</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.shortsViews) + '</span><span class="kpi-target">/ ۱۰٬۰۰۰٬۰۰۰</span></div>',
      '  <div class="bar"><div class="bar-fill violet" style="width:' + pct(k.shortsViews, 10000000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>جایگزین ۴٬۰۰۰ ساعت</span><span>' + fa(pct(k.shortsViews, 10000000).toFixed(1)) + '٪</span></div>',
      '</div>',
      '<div class="kpi green">',
      '  <div class="kpi-label"><span>اسپرینت اوتلایر</span><span>۶۰–۹۰ روز</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.videosPublished) + '</span><span class="kpi-target">/ ۲۵ ویدیوی بلند</span></div>',
      '  <div class="bar"><div class="bar-fill green" style="width:' + pct(k.videosPublished, 25).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>' + num(k.videosPublished) + ' منتشرشده · ریتم ۳ در هفته</span><span>' + fa(pct(k.videosPublished, 25).toFixed(0)) + '٪</span></div>',
      '</div>',
      '<div class="kpi">',
      '  <div class="kpi-label"><span>دروازهٔ QA-31</span><span>وتوی الزام‌آور</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + fa(qaCleared) + '</span><span class="kpi-target">/ ' + fa(qaActive) + ' اپیزود پاک‌شده</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(qaCleared, qaActive || 1).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>۱۵ چک · ۱۳ مسدودکننده</span><span>' + fa(qaActive - qaCleared) + ' در انتظار</span></div>',
      '</div>'
    ].join('');
  }

  function nextActions() {
    var out = [];
    var ep1 = getEp('pilot-01');
    if (ep1 && ep1.status === 'scheduled' && !ep1.stages.xpromo) {
      out.push({ label: 'بستهٔ تبلیغ X پایلوت #۱ را منتشر کن', sub: 'امروز · بلند ۱۶:۰۰ / شورتس ۲۰:۳۰ تهران', btn: 'کپی دستور تبلیغ X', attrs: 'data-action="copy-command" data-cmd="x_promo"' });
    }
    state.episodes.forEach(function (e) {
      if (!e.stages || e.status === 'idea' || e.status === 'published') return;
      if (e.stages.render && e.stages.upload) return;
      if (e.stages.render && !e.stages.upload) {
        out.push({ label: 'انتشار ' + e.code + ' (' + (e.subject || e.title) + ') را زمان‌بندی کن', sub: 'رندر و قفل هش آماده · در انتظار تأیید انسانی برای انتشار', btn: 'کپی دستور آپلود', attrs: 'data-action="copy-command" data-cmd="ep_upload" data-ep="' + e.id + '"' });
      } else if (e.stages.script && qaVerdict(e).verdict !== 'veto') {
        out.push({ label: 'رندر ' + e.code + ' (' + (e.subject || e.title) + ') را شروع کن', sub: 'پکیج و QA-31 آماده · هنوز رندر نشده', btn: 'کپی دستور رندر', attrs: 'data-action="copy-command" data-cmd="ep_render" data-ep="' + e.id + '"' });
      } else {
        out.push({ label: e.code + ' (' + (e.subject || e.title) + ') را تا پکیج کامل و QA-31 ببر', sub: 'تحقیق متقابل و ادعاهای باز · اسکریپت بلند + شورتس‌ها + تامبنیل A/B', btn: 'کپی دستور QA-31', attrs: 'data-action="copy-command" data-cmd="ep_qa" data-ep="' + e.id + '"' });
      }
    });
    var w = currentWeek(), wd = weekData(w);
    var pd = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    if (pd < 5) {
      out.push({ label: 'ستون‌های هفتهٔ ' + fa(w) + ' را تیک بزن (' + fa(pd) + '/۵)', sub: '۳ بلند + ۱–۲ شورتس · ترکیب ۵۰/۵۰ · هنر رشد · دوپلتفرمی', btn: 'باز کردن نقشه راه', attrs: 'data-action="goto" data-route="roadmap"' });
    }
    if ((state.kpis.subscribers || 0) === 0) {
      out.push({ label: 'عکس لحظه‌ای KPI را از اعداد واقعی استودیو ثبت کن', sub: 'به‌روزرسانی KPI در نمای کلی · سابسکرایبر، ساعت تماشا، بازدید شورتس', btn: 'به‌روزرسانی KPIها', attrs: 'data-action="toggle-kpi-edit"' });
    }
    out.push({ label: 'Notion HQ را با وضعیت فعلی همگام کن', sub: 'Company HQ · دیتابیس AI Agents · Content Pipeline · Monetization', btn: 'کپی دستور همگام‌سازی Notion', attrs: 'data-action="copy-command" data-cmd="notion_sync"' });
    return out.slice(0, 4);
  }

  function renderOverview() {
    var k = state.kpis;
    var w = currentWeek(), wd = weekData(w);
    var pillarsDone = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    var days = dayOfSprint();
    var actions = nextActions().map(function (a, i) {
      return '<div class="action-item"><span class="num">' + fa('0' + (i + 1)) + '</span><div class="txt">' + esc(a.label) + '<small>' + esc(a.sub) + '</small></div><button class="btn btn-xs btn-outline-gold" ' + a.attrs + ' type="button">' + ICON.copy + ' ' + esc(a.btn) + '</button></div>';
    }).join('');

    var kpiForm = ui.kpiEdit ? [
      '<div class="card mt-12" style="padding:14px">',
      '  <div class="card-kicker">به‌روزرسانی عکس لحظه‌ای KPI</div>',
      '  <div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">',
      '    <div class="field"><label for="kpi-subs">سابسکرایبر</label><input id="kpi-subs" type="number" min="0" value="' + (k.subscribers || 0) + '" data-change="kpi" data-field="subscribers"></div>',
      '    <div class="field"><label for="kpi-hours">ساعت تماشا · ۱۲ ماه</label><input id="kpi-hours" type="number" min="0" value="' + (k.watchHours || 0) + '" data-change="kpi" data-field="watchHours"></div>',
      '    <div class="field"><label for="kpi-shorts">بازدید شورتس · ۹۰ روز</label><input id="kpi-shorts" type="number" min="0" value="' + (k.shortsViews || 0) + '" data-change="kpi" data-field="shortsViews"></div>',
      '    <div class="field"><label for="kpi-videos">ویدیوی بلند منتشرشده</label><input id="kpi-videos" type="number" min="0" value="' + (k.videosPublished || 0) + '" data-change="kpi" data-field="videosPublished"></div>',
      '    <div class="field"><label for="kpi-x">فالوور X</label><input id="kpi-x" type="number" min="0" value="' + (k.xFollowers || 0) + '" data-change="kpi" data-field="xFollowers"></div>',
      '  </div>',
      '  <div class="btn-row mt-12"><span class="small muted">ذخیرهٔ خودکار روی همین دستگاه · خروجی در ' + STATE_FILE + '</span><button class="btn btn-sm btn-outline-gold" data-action="toggle-kpi-edit" type="button">تمام</button></div>',
      '</div>'
    ].join('\n') : '';

    var snapshot = state.episodes.slice(0, 5).map(function (ep) {
      var sc = stageCount(ep);
      return [
        '<div class="action-item" style="align-items:center">',
        '  <div class="grow"><div style="font-weight:500;font-size:13.5px">' + esc(ep.code) + ' · ' + esc(ep.title) + '</div>',
        '  <div style="display:flex;align-items:center;gap:10px;margin-top:6px"><div class="bar slim" style="flex:1"><div class="bar-fill" style="width:' + (sc / 6 * 100) + '%"></div></div><span class="mono faint" style="font-size:10px">' + fa(sc) + '/۶ مرحله</span></div></div>',
        '  <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">' + statusChip(ep.status) + qaChip(ep) + '</div>',
        '</div>'
      ].join('');
    }).join('');

    var orgRows = DATA.departments.map(function (d) {
      var leads = DATA.agents.filter(function (a) { return a.dept === d.id && (a.lead || a.stratLead); }).map(function (a) { return a.id + ' ' + a.name; });
      return '<div class="req-row"><div class="req-name">' + esc(d.name_fa || d.name) + ' <small>' + esc(leads.join(' · ') || '—') + '</small></div><div class="req-val"><span class="chip ' + (d.id === 'data_qa' ? 'chip-red' : 'chip-muted') + '">' + fa(d.count) + ' ایجنت</span></div></div>';
    }).join('');

    return [
      '<section class="hero">',
      '  <div class="hero-bg"></div><div class="hero-overlay"></div>',
      '  <div class="hero-content">',
      '    <div class="eyebrow">فرماندهی استودیو · ' + fmtDate(todayIso()) + ' · روز ' + fa(days) + ' از ۹۰</div>',
      '    <h1>چطور امپراتوری‌ها <span class="accent">اوج می‌گیرند</span> — <span class="accent-ember">و چرا سقوط می‌کنند.</span></h1>',
      '    <div class="tagline">' + esc(DATA.brand.name.toUpperCase()) + ' · ' + esc(DATA.brand.handle) + ' · کیس‌استادی‌های کسب‌وکار و فناوری</div>',
      '    <p class="lede">استودیو HQ مرکز فرماندهی اتاق خبر ۳۲ ایجنتی پشت یوتیوب و X است: ۶ دپارتمان، یک بازرس کل با حق وتوی الزام‌آور، اسپرینت ۹۰ روزهٔ اوتلایر و موتور ۲۵ ویدیوی بلند.</p>',
      '    <div class="btn-row">',
      '      <a class="btn btn-ember" href="' + DATA.brand.studioUrl + '" target="_blank" rel="noopener">' + ICON.studio + ' باز کردن YouTube Studio</a>',
      '      <a class="btn btn-ghost" href="' + DATA.brand.channelUrl + '" target="_blank" rel="noopener">' + ICON.youtube + ' کانال یوتیوب</a>',
      '      <a class="btn btn-ghost" href="' + DATA.brand.xUrl + '" target="_blank" rel="noopener">' + ICON.x + ' X ' + esc(DATA.brand.handle) + '</a>',
      '      <button class="btn btn-outline-gold" data-action="goto" data-route="sync" type="button">' + ICON.sync + ' همگام‌سازی آسرا</button>',
      '    </div>',
      '    <div class="hero-meta"><span><strong>' + fa(32) + '</strong> ایجنت</span><span><strong>۶</strong> دپارتمان</span><span><strong>QA-31</strong> وتوی فعال</span><span><strong>' + fa(pillarsDone) + '/۵</strong> ستون‌های هفتهٔ ' + fa(w) + '</span><span><strong>' + num(k.xFollowers) + '</strong> فالوور X</span></div>',
      '  </div>',
      '</section>',

      scheduleBlock(),

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">کنترل مأموریت</div><h2>KPIهای زنده</h2><p class="sub">نقاط عطف نقشه راه ۲۰۲۶: ۱٬۰۰۰ سابسکرایبر + ۴٬۰۰۰ ساعت تماشا (Early YPP در ۵۰۰ + ۳٬۰۰۰؛ یا ۱۰ میلیون بازدید شورتس در ۹۰ روز).</p></div>',
      '  <div class="right"><button class="btn btn-sm btn-outline-gold" data-action="toggle-kpi-edit" type="button">' + (ui.kpiEdit ? 'بستن ویرایشگر' : 'به‌روزرسانی KPIها') + '</button></div></div>',
      '  <div class="kpi-grid">' + kpiCards() + '</div>',
      kpiForm,
      '</section>',

      architectureOverview(),

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="card-kicker">مسیرهای سریع</div>',
      '      <div class="card-title">لینک‌های سریع</div>',
      '      <div class="grid grid-2 mt-12">',
      '        <a class="link-tile" href="' + DATA.brand.studioUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.studio + '</span><span><span class="lt-name">YouTube Studio</span><span class="lt-sub">تحلیل · آپلود</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.channelUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.youtube + '</span><span><span class="lt-name">کانال یوتیوب</span><span class="lt-sub">@AscentAndAshes</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.xUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.x + '</span><span><span class="lt-name">X (توییتر)</span><span class="lt-sub">@AscentAndAshes</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.notionUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.notion + '</span><span><span class="lt-name">Notion HQ</span><span class="lt-sub">Company HQ · دیتابیس‌ها</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '      </div>',
      '      <hr class="hr">',
      '      <div class="callout info command-note"><strong>پل دادهٔ زنده:</strong> این اپ وضعیت زنده را از <span class="mono">data/live-state.json</span> می‌خواند؛ هر وقت آسرا آن فایل را در گیت‌هاب به‌روز کند، اپ در همان بار بعدی نمایش می‌دهد. <strong>اجرای مستقیم زنده</strong> در مینی‌اپ Pickle «استودیو Ascent &amp; Ashes» انجام می‌شود و وضعیت با همین فایل و دستورهای کلیپ‌بورد همگام می‌شود.</div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="card-kicker">بهترین اقدام‌های بعدی</div>',
      '      <div class="card-title">حرکت‌های امروز</div>',
      '      <div class="action-list mt-12">' + actions + '</div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="section-head" style="margin-bottom:8px"><div><div class="card-kicker">پایپ‌لاین محتوا</div><div class="card-title">عکس لحظه‌ای اسلیت</div></div><button class="btn btn-sm btn-ghost" data-action="goto" data-route="pipeline" type="button">باز کردن پایپ‌لاین ' + ICON.arrow + '</button></div>',
      '      <div class="action-list">' + snapshot + '</div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="section-head" style="margin-bottom:8px"><div><div class="card-kicker">اتاق خبر</div><div class="card-title">سازمان در یک نگاه</div></div><button class="btn btn-sm btn-ghost" data-action="goto" data-route="agents" type="button">همهٔ ۳۲ ایجنت ' + ICON.arrow + '</button></div>',
      '      ' + orgRows,
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="card card-gold">',
      '    <div class="card-kicker">فرمان سراسری شرکت · صادرشده در ' + fmtDate(DATA.directive.issued) + '</div>',
      '    <div class="card-title">' + esc(DATA.directive.title_fa) + '</div>',
      '    <p class="mt-8" style="color:var(--text-2);max-width:1000px">' + esc(DATA.directive.statement_fa) + '</p>',
      '    <div class="btn-row mt-12">' + DATA.directive.guardrails_fa.map(function (g) { return '<span class="chip chip-gold" style="white-space:normal">' + esc(g) + '</span>'; }).join('') + '</div>',
      '    <div class="btn-row mt-12"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="directive" type="button">' + ICON.copy + ' کپی دستور ابلاغ فرمان</button></div>',
      '  </div>',
      '</section>',

      logsBlock()
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: ۳۲ ایجنت */
  function agentMatches(a) {
    if (ui.agentDept !== 'all' && a.dept !== ui.agentDept) return false;
    if (ui.agentTier !== 'all' && a.tier !== ui.agentTier) return false;
    if (ui.agentLeadsOnly && !(a.lead || a.stratLead)) return false;
    if (ui.agentVetoOnly && !a.veto) return false;
    if (ui.agentSearch) {
      var q = ui.agentSearch.toLowerCase();
      var hay = (a.id + ' ' + a.name + ' ' + a.role + ' ' + a.role_fa + ' ' + getDeptName(a.dept) + ' ' + a.kpis_fa.join(' ')).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function agentCard(a) {
    var st = agentStatus(a.id);
    var badges = [];
    if (a.veto) badges.push('<span class="veto-ribbon">⚖ حق وتو</span>');
    if (a.lead) badges.push('<span class="chip chip-gold">سرپرست دپارتمان</span>');
    if (a.stratLead) badges.push('<span class="chip chip-steel">رهبر استراتژی</span>');
    badges.push(tierChip(a.tier));
    badges.push('<span class="chip chip-muted">' + esc(getDeptName(a.dept)) + '</span>');
    var authority = '';
    if (a.veto && a.authority_fa && a.authority_fa.length) {
      authority = '<ul class="authority small" style="margin:4px 0 0;line-height:1.65">' + a.authority_fa.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    }
    return [
      '<article class="agent-card' + (a.veto ? ' veto' : '') + (st === 'standby' ? ' is-standby' : '') + '" data-agent-card="' + a.id + '">',
      '  <div class="agent-top"><span class="agent-id">' + esc(a.id) + '</span>' + badges.join('') + '</div>',
      '  <div><h3 class="agent-name">' + esc(a.name) + '</h3><div class="agent-role">' + esc(a.role_fa) + '</div></div>',
      authority,
      '  <details class="ep-actions">',
      '    <summary>شرح وظیفه، KPIها و تحویلی‌ها</summary>',
      '    <div class="ep-actions-inner agent-details">',
      '      <h5>مأموریت رشد یوتیوب + X</h5>',
      '      <p class="small muted">مشترکاً پاسخگوی رشد هر دو پلتفرم یوتیوب (' + esc(DATA.brand.handle) + ') و X (' + esc(DATA.brand.handle) + ') — هر تحویلی می‌گوید چطور بازدید، سابسکرایبر و ساعت تماشای یوتیوب و همچنین دسترسی، فالوور و نرخ کلیک X را رشد می‌دهد.' + (a.lead || a.stratLead ? ' رهبر بازبینی هفتگی بانک ایدهٔ CTR بالا (≥ ۵ ایدهٔ باز امتیازدهی‌شده).' : '') + (a.veto ? ' لاگ تعامل ارگانیک روزانه را برای مرزهای ضد اسپم بازرسی می‌کند.' : '') + '</p>',
      '      <h5 style="margin-top:8px">KPIها</h5><ul class="kpi-list">' + a.kpis_fa.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>',
      '      <h5 style="margin-top:8px">خروجی‌های کلیدی</h5><ul>' + a.outputs_fa.slice(0, 5).map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>',
      '      <h5>ورودی‌ها</h5><ul>' + a.inputs_fa.slice(0, 4).map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>',
      '    </div>',
      '  </details>',
      '  <div class="agent-foot">',
      '    <button class="status-toggle ' + st + '" data-action="cycle-agent" data-agent="' + a.id + '" type="button" title="برای تغییر وضعیت کلیک کن: فعال → تمرکز → آماده‌به‌کار"><span class="sd"></span>' + (st === 'active' ? 'فعال' : st === 'focus' ? 'تمرکز' : 'آماده‌به‌کار') + '</button>',
      '    <button class="btn btn-xs btn-outline-gold" data-action="copy-command" data-cmd="agent_assign" data-agent="' + a.id + '" type="button">' + ICON.copy + ' کپی دستور آسرا</button>',
      '  </div>',
      '</article>'
    ].join('\n');
  }

  function agentResultsHtml() {
    var list = DATA.agents.filter(agentMatches).sort(function (a, b) {
      if (a.veto !== b.veto) return a.veto ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    if (!list.length) return '<div class="card"><p class="muted">هیچ ایجنتی با این فیلتر پیدا نشد. جست‌وجو یا فیلتر دپارتمان را پاک کن.</p></div>';
    return list.map(agentCard).join('\n');
  }

  function renderAgents() {
    var deptChips = '<button class="filter-chip' + (ui.agentDept === 'all' ? ' active' : '') + '" data-action="agent-dept" data-dept="all" type="button">همهٔ ۳۲</button>' +
      DATA.departments.map(function (d) {
        return '<button class="filter-chip' + (ui.agentDept === d.id ? ' active' : '') + '" data-action="agent-dept" data-dept="' + d.id + '" type="button">' + esc(d.name_fa || d.name) + ' · ' + fa(d.count) + '</button>';
      }).join('');

    var tierChips = '<button class="filter-chip' + (ui.agentTier === 'all' ? ' active' : '') + '" data-action="agent-tier" data-tier="all" type="button">همهٔ سطح‌ها</button>' +
      (DATA.tiers || []).map(function (t) {
        return '<button class="filter-chip' + (ui.agentTier === t.id ? ' active' : '') + '" data-action="agent-tier" data-tier="' + t.id + '" type="button">' + esc(t.label_fa) + ' ' + fa(t.agentCount) + '</button>';
      }).join('');

    var orgTiles = DATA.departments.map(function (d) {
      var agents = DATA.agents.filter(function (a) { return a.dept === d.id; });
      var leads = agents.filter(function (a) { return a.lead || a.stratLead; });
      var isVeto = agents.some(function (a) { return a.veto; });
      return [
        '<button class="org-tile' + (ui.agentDept === d.id ? ' active' : '') + (isVeto ? ' veto-tile' : '') + '" data-action="filter-dept" data-dept="' + d.id + '" type="button">',
        '  <div class="dept-n"><span>' + esc(d.name_fa || d.name) + '</span><span class="cnt">' + fa(d.count) + '</span></div>',
        '  <div class="dept-mandate">' + esc(d.mandate_fa) + '</div>',
        '  <div class="dept-lead">سرپرست · ' + esc(leads.map(function (a) { return a.id + ' ' + a.name; }).join(' / ') || '—') + '</div>',
        '</button>'
      ].join('');
    }).join('');

    var ceo = AGENTS_BY_ID['MGT-01'];

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">چارت سازمانی و دایرکتوری</div><h1>اتاق خبر ۳۲ ایجنتی</h1>',
      '  <p class="lede">شش دپارتمان، یک پایپ‌لاین ۶ مرحله‌ای دروازه‌دار و QA-31 Guardrail — بازرس کل با حق وتوی الزام‌آور بر هر ۳۱ ایجنت دیگر پیش از انتشار. هر ایجنت مشترکاً پاسخگوی رشد هر دو پلتفرم یوتیوب و X است.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="agent_assign" data-agent="QA-31" type="button">' + ICON.copy + ' دستور کار QA-31</button><button class="btn btn-sm btn-ember" data-action="copy-command" data-cmd="directive" type="button">' + ICON.copy + ' ابلاغ به همهٔ ۳۲ ایجنت</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="stat-row" style="margin-bottom:14px">',
      '    <div class="stat"><span class="sv">۳۲</span><span class="sl">ایجنت</span></div>',
      '    <div class="stat"><span class="sv">۶</span><span class="sl">دپارتمان</span></div>',
      '    <div class="stat"><span class="sv">۶</span><span class="sl">سرپرست دپارتمان</span></div>',
      '    <div class="stat"><span class="sv ember">۱</span><span class="sl">بازرس کل · وتو</span></div>',
      '    <div class="stat"><span class="sv">۶</span><span class="sl">مرحلهٔ دروازه‌دار</span></div>',
      '  </div>',
      '  <div class="org-ceo">',
      '    <button class="org-tile' + (ui.agentDept === 'management' ? ' active' : '') + '" data-action="filter-dept" data-dept="management" type="button" style="width:100%">',
      '      <div class="dept-n"><span>' + esc(ceo.id) + ' ' + esc(ceo.name) + ' — مجری ارشد و مدیرعامل</span><span class="cnt">◆</span></div>',
      '      <div class="dept-mandate">تز تحریریه را نگه می‌دارد و به هر سوژه چراغ سبز می‌دهد: تز اصیل نام‌دار، ≥ ۲ منبع دست‌اول، و دلیلی که چرا همین حالا کلیک می‌خورد. رئیس بازبینی هفتگی بانک ایدهٔ CTR بالا.</div>',
      '      <div class="dept-lead">رهبر استراتژی · MGT-01 Northstar + MGT-03 Horizon</div>',
      '    </button>',
      '  </div>',
      '  <div class="org-connector">▼ &nbsp; ۶ دپارتمان · ۳۲ ایجنت · حق وتوی الزام‌آور QA-31 &nbsp; ▼</div>',
      '  <div class="org-grid">' + orgTiles + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">دروازهٔ ریسک ۴ سطحی · Human-in-the-Loop</div><h2>طبقه‌بندی ریسک ایجنت‌ها</h2><p class="sub">هر ایجنت در یکی از چهار سطح است؛ با کلیک روی هر سطح، دایرکتوری فیلتر می‌شود: خودکار ۱۲ · اطلاع‌رسانی ۱ · پیش‌نویس ۱۶ · قفل انسانی ۳.</p></div></div>',
      '  <div class="tier-grid">',
      (DATA.tiers || []).map(function (t) {
        return '<div class="tier-card t-' + t.id + '" data-tier="' + t.id + '"><div class="tier-head"><span class="tier-name">' + esc(t.label_fa) + '</span><span class="tier-count">' + fa(t.agentCount) + '</span></div><div class="tier-sub">' + fa(t.agentCount) + ' ایجنت · ' + fa(t.actionCount) + ' اقدام</div><div class="tier-desc">' + esc(t.summary_fa) + '</div><div class="tier-examples">مثال: ' + esc((t.examples_fa || []).join(' · ')) + '</div></div>';
      }).join(''),
      '  </div>',
      '</section>',

      '<section class="section" id="directory">',
      '  <div class="section-head"><div><div class="eyebrow">دایرکتوری</div><h2>فهرست ایجنت‌ها</h2><p class="sub">با دپارتمان و سطح ریسک فیلتر کن، با نام، نقش یا KPI جست‌وجو کن. روی دکمهٔ وضعیت بزن تا بین فعال → تمرکز → آماده‌به‌کار بچرخد؛ «کپی دستور آسرا» کار بعدی ایجنت را در چت Pickle به او می‌سپارد.</p></div></div>',
      '  <div class="toolbar">',
      '    <div class="search-box"><label class="sr-only" for="agent-search">جست‌وجوی ایجنت‌ها</label>' + ICON.search + '<input id="agent-search" type="search" placeholder="جست‌وجوی ایجنت، نقش، KPI…" value="' + esc(ui.agentSearch) + '" data-input="agent-search" autocomplete="off"></div>',
      '    <div class="filter-chips">' + deptChips + '</div>',
      '    <div class="filter-chips">' + tierChips + '</div>',
      '    <button class="filter-chip' + (ui.agentLeadsOnly ? ' active ember' : '') + '" data-action="toggle-leads" type="button">★ فقط سرپرست‌ها</button>',
      '    <button class="filter-chip' + (ui.agentVetoOnly ? ' active ember' : '') + '" data-action="toggle-veto" type="button">⚖ فقط حق وتو</button>',
      '  </div>',
      '  <div class="section-head" style="margin-bottom:10px"><div class="mono faint" style="font-size:11px" id="agent-count"></div><button class="btn btn-xs btn-ghost" data-action="reset-agent-filters" type="button">پاک کردن فیلترها</button></div>',
      '  <div class="agent-grid" id="agent-results">' + agentResultsHtml() + '</div>',
      '</section>'
    ].join('\n');
  }

  function updateAgentResults() {
    var res = document.getElementById('agent-results');
    if (!res) return;
    res.innerHTML = agentResultsHtml();
    var list = DATA.agents.filter(agentMatches);
    var cnt = document.getElementById('agent-count');
    if (cnt) cnt.textContent = 'نمایش ' + fa(list.length) + ' از ' + fa(DATA.agents.length) + ' ایجنت';
  }

  /* ------------------------------------------------------------------ VIEW: پایپ‌لاین و QA-31 */
  function stageRow(ep) {
    return '<div class="stage-row">' + STAGES.map(function (s) {
      var done = !!(ep.stages && ep.stages[s.id]);
      return '<button class="stage-toggle' + (done ? ' done' : '') + (s.id === 'qa' ? ' stage-qa' : '') + '" data-action="toggle-stage" data-ep="' + esc(ep.id) + '" data-stage="' + s.id + '" type="button" title="تغییر ' + esc(s.label) + '">' +
        '<span class="tick">' + (done ? '✓' : '') + '</span>' + esc(s.label) + '</button>';
    }).join('') + '</div>';
  }

  function episodeCard(ep) {
    var sc = stageCount(ep);
    var thumb = ep.thumb
      ? '<div class="ep-thumb" style="' + thumbStyle(ep) + '"></div>'
      : '<div class="ep-thumb"><div class="th-fallback">' + esc((ep.subject || ep.code || 'A&A').slice(0, 18)) + '</div></div>';
    var eid = esc(ep.id);
    var scoreChip = (ep.score != null) ? '<span class="chip chip-green">روبریک ' + fa(ep.score) + '/' + fa(ep.maxScore || 100) + '</span>' : '';
    return [
      '<article class="ep-card" data-episode="' + eid + '">',
      '  ' + thumb,
      '  <div class="ep-body">',
      '    <div class="ep-sub"><span class="chip chip-gold" style="position:static">' + esc(ep.code) + '</span><span>' + esc(ep.subject || '') + '</span><span>· ' + esc(ep.format || '') + '</span></div>',
      '    <h3 class="ep-title">' + esc(ep.title) + '</h3>',
      '    <div class="ep-sub"><span>' + (ep.publishDate ? esc(publishLabel(ep)) : 'بدون تاریخ انتشار') + '</span></div>',
      '    ' + (ep.thesis ? '<p class="ep-thesis">' + esc(ep.thesis) + '</p>' : ''),
      '    ' + stageRow(ep),
      '    <div class="ep-progress"><div class="bar slim"><div class="bar-fill' + (sc === 6 ? ' green' : '') + '" style="width:' + (sc / 6 * 100) + '%"></div></div><span>' + fa(sc) + '/۶</span></div>',
      '    <div class="flex between center gap-8" style="flex-wrap:wrap">',
      '      <label class="field" style="flex:1;min-width:120px"><span class="sr-only">وضعیت</span><select data-change="ep-status" data-ep="' + eid + '" aria-label="وضعیت اپیزود">' + KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('') + '</select></label>',
      '      <div class="btn-row" style="gap:4px">' + qaChip(ep) + scoreChip + '</div>',
      '    </div>',
      '    <details class="ep-actions">',
      '      <summary>دستورهای آسرا و ویرایش</summary>',
      '      <div class="ep-actions-inner">',
      '        <button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="ep_render" data-ep="' + eid + '" type="button">' + ICON.play + ' دستور رندر</button>',
      '        <button class="btn btn-xs btn-outline-gold" data-action="copy-command" data-cmd="ep_qa" data-ep="' + eid + '" type="button">' + ICON.copy + ' دستور بازرسی QA-31</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_upload" data-ep="' + eid + '" type="button">' + ICON.copy + ' دستور آپلود</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_xpromo" data-ep="' + eid + '" type="button">' + ICON.copy + ' دستور تبلیغ X</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_notion" data-ep="' + eid + '" type="button">' + ICON.copy + ' دستور همگام‌سازی Notion</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="edit-episode" data-ep="' + eid + '" type="button">ویرایش اپیزود</button>',
      '        ' + (ep.longUrl ? '<a class="btn btn-xs btn-ghost" href="' + esc(ep.longUrl) + '" target="_blank" rel="noopener">باز کردن در یوتیوب</a>' : ''),
      '      </div>',
      '    </details>',
      '  </div>',
      '</article>'
    ].join('\n');
  }

  function pipelineList() {
    var rows = state.episodes.map(function (ep) {
      var sc = stageCount(ep);
      return [
        '<tr>',
        '  <td><span class="ep-title">' + esc(ep.code) + ' · ' + esc(ep.title) + '</span><span class="cell-sub">' + esc(ep.subject || '') + ' · ' + esc(ep.format || '') + '</span></td>',
        '  <td><select data-change="ep-status" data-ep="' + esc(ep.id) + '" aria-label="وضعیت ' + esc(ep.code) + '">' + KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('') + '</select></td>',
        '  <td><div class="bar slim" style="width:90px"><div class="bar-fill" style="width:' + (sc / 6 * 100) + '%"></div></div><span class="cell-sub">' + fa(sc) + '/۶ · ' + STAGES.map(function (s) { return ep.stages[s.id] ? '✓' : '○'; }).join(' ') + '</span></td>',
        '  <td>' + qaChip(ep) + '</td>',
        '  <td><span class="mono small">' + (ep.publishDate ? esc(publishLabel(ep)) : '—') + '</span></td>',
        '  <td><div class="btn-row"><button class="btn btn-xs btn-outline-gold" data-action="edit-episode" data-ep="' + esc(ep.id) + '" type="button">ویرایش</button><button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="ep_render" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' رندر</button><button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_qa" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' QA-31</button></div></td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<div class="table-wrap"><table class="data">',
      '<thead><tr><th>اپیزود</th><th>وضعیت</th><th>مراحل</th><th>دروازهٔ QA-31</th><th>انتشار</th><th>اقدام‌ها</th></tr></thead>',
      '<tbody>' + rows + '</tbody></table></div>'
    ].join('\n');
  }

  function renderQAGate() {
    var active = state.episodes;
    var ep = getEp(state.ui.qaEpisode) || active[0];
    if (!ep) return '<div class="card"><p class="muted">ابتدا در پایپ‌لاین یک اپیزود اضافه کن.</p></div>';
    state.ui.qaEpisode = ep.id;
    var q = qaVerdict(ep);
    var ringCls = q.verdict === 'pass' ? 'green' : q.verdict === 'veto' ? 'red' : 'gold';
    var verdictLabel = q.verdict === 'pass' ? 'آمادهٔ انتشار' : q.verdict === 'veto' ? 'وتو — انتشار مسدود' : 'قبول با هشدار';
    var verdictSub = q.verdict === 'pass' ? 'همهٔ ۱۵ چک قبول است. QA-31 با انتشار مخالفتی ندارد.' : q.verdict === 'veto' ? 'QA-31 Guardrail حق وتوی الزام‌آور خود بر همهٔ ۳۱ ایجنت دیگر را اعمال می‌کند. مسدودکننده‌های باز: ' + q.blockers.join(', ') + '.' : 'انتشار مجاز است، اما هشدارهای باز: ' + q.warnings.join(', ') + '.';

    var epChips = active.map(function (e) {
      var qv = qaVerdict(e);
      return '<button class="filter-chip' + (e.id === ep.id ? ' active' : '') + (qv.verdict === 'veto' ? ' ember' : '') + '" data-action="set-qa-episode" data-ep="' + esc(e.id) + '" type="button">' + esc(e.code) + ' · ' + fa(qv.pass) + '/۱۵</button>';
    }).join('');

    var rows = DATA.checks.map(function (c) {
      var ok = !!ep.qa[c.id];
      var cls = ok ? ' pass' : (c.severity === 'blocker' ? ' fail-blocker' : ' fail-warning');
      return [
        '<div class="qa-row' + cls + '" role="checkbox" aria-checked="' + ok + '" tabindex="0" data-action="toggle-qa" data-check="' + c.id + '">',
        '  <span class="qa-check">' + (ok ? '✓' : '') + '</span>',
        '  <span class="qa-id">' + c.id + '</span>',
        '  <div><div class="qa-title">' + esc(c.title_fa) + '</div><div class="qa-summary">' + esc(c.summary_fa) + '</div></div>',
        '  <span class="chip ' + (c.severity === 'blocker' ? 'chip-red' : 'chip-gold') + '">' + (c.severity === 'blocker' ? 'مسدودکننده' : 'هشدار') + '</span>',
        '</div>'
      ].join('');
    }).join('');

    var rubric = DATA.rubric || {};
    var cats = rubric.categories || [];
    var earnedById = {};
    (ep.rubricCategories || []).forEach(function (c) { earnedById[c.id] = c; });
    var rubricRows = cats.map(function (c) {
      var e = earnedById[c.id];
      var earned = e ? e.earned : null;
      var width = earned != null ? (earned / c.weight * 100) : 100;
      return '<div class="rubric-row"><span class="rb-label">' + esc(c.label_fa) + (c.failClosed ? ' <span class="chip chip-red" style="font-size:9px;padding:1px 6px">fail-closed</span>' : '') + '</span><span class="rb-weight">' + (earned != null ? fa(earned) + '/' : '') + fa(c.weight) + '٪</span><div class="bar slim"><div class="bar-fill" style="width:' + width + '%"></div></div></div>';
    }).join('');
    var thresholds = (rubric.thresholds_fa || []).map(function (t) { return '<span class="chip chip-muted" style="white-space:normal">' + esc(t) + '</span>'; }).join(' ');
    var pilotScore = (ep.score != null)
      ? '<div class="flex between center wrap gap-8"><span class="chip chip-green" style="font-size:13px;padding:5px 12px">امتیاز روبریک: ' + fa(ep.score) + ' / ' + fa(ep.maxScore || 100) + '</span>' + (ep.priorityPeakSlot ? '<span class="chip chip-gold">اسلات اوج اولویت</span>' : '') + (ep.factJudge ? '<span class="chip ' + (ep.factJudge.blocked ? 'chip-red' : 'chip-green') + '">داور واقعیت: ' + (ep.factJudge.blocked ? 'مسدود' : 'پاک') + ' · ' + fa(ep.factJudge.claimsChecked || 0) + ' ادعا / ' + fa(ep.factJudge.statsChecked || 0) + ' آمار</span>' : '') + '</div>'
      : '<div class="small faint">برای این اپیزود هنوز امتیاز روبریک ثبت نشده است.</div>';

    var lock = ep.lock || {};
    var lockHtml;
    if (lock.exists) {
      var arts = (lock.artifacts || []).map(function (a) {
        var color = a.state === 'locked' ? 'green' : (a.state === 'pending' ? 'gold' : 'red');
        return '<span class="chip chip-' + color + '">' + ICON.lock + ' ' + esc(a.label_fa) + ': ' + esc(a.state_fa) + (a.sha256_short ? ' · ' + esc(a.sha256_short) : '') + '</span>';
      }).join(' ');
      lockHtml = [
        '<div class="lock-artifacts">' + arts + '</div>',
        '<div class="small ' + (lock.publishGate === 'halted' ? 'red' : 'green') + '" style="margin-top:6px">دروازهٔ انتشار: <strong>' + esc(lock.publishGateFa || lock.publishGate) + '</strong></div>',
        (lock.reasonsFa && lock.reasonsFa.length ? '<ul class="small lock-reasons" style="margin:4px 0 0"><li>' + esc(lock.reasonsFa.join('</li><li>')) + '</li></ul>' : ''),
        '<div class="small faint" style="margin-top:6px">تأیید QA-31: ' + (lock.qa31Approved ? '✓ ثبت‌شده' : '✗ ثبت نشده') + ' · تأیید انسانی: ' + (lock.humanApproved ? '✓ ثبت‌شده' : '✗ در انتظار') + (lock.lockedAt ? ' · قفل‌شده در ' + esc(shortTime(lock.lockedAt)) : '') + '</div>',
        '<div class="small faint">الگوریتم: ' + esc((lock.hashAlgorithm || 'sha256').toUpperCase()) + ' · آرتیفکت‌ها: اسکریپت + تامبنیل + رندر</div>'
      ].join('');
    } else {
      lockHtml = '<div class="small faint">قفل هشی برای این اپیزود ثبت نشده است.</div>';
    }

    var fb = DATA.feedback || {};
    var fbEntry = (fb.entries || []).filter(function (x) { return x.packageId === ep.id; })[0];
    var fbHtml = fbEntry
      ? '<div class="flex between center gap-8"><span class="small">' + esc(fbEntry.packageCode) + ' · ' + esc(fbEntry.id || '') + '</span><span class="chip chip-gold">' + esc(fbEntry.statusFa) + '</span></div>'
      : '<div class="small faint">پنجرهٔ ۴۸ساعته‌ای برای این اپیزود ثبت نشده است.</div>';

    return [
      '<section class="section" id="qa-gate">',
      '  <div class="section-head"><div><div class="eyebrow">دروازهٔ انطباق و پیش از انتشار QA-31</div><h2>دروازهٔ بازرس کل — ۱۵ چک + روبریک ۱۰۰ امتیازی</h2><p class="sub">۱۵ چک قطعی سیاست و کیفیت یوتیوب (به‌روزرسانی محتوای غیراصیل یوتیوب، ۱۵ ژوئیه ۲۰۲۵) و روبریک وزنی ۱۰۰ امتیازی (۲۵/۲۲/۲۰/۱۸/۱۵) با داور واقعیت fail-closed. هر مسدودکنندهٔ باز حکم را VETO می‌کند — حق الزام‌آور QA-31 Guardrail بر همهٔ ۳۱ ایجنت دیگر.</p></div>',
      '  <div class="right"></div></div>',
      '  <div class="toolbar"><span class="mono faint small">دروازه برای اپیزود:</span><div class="filter-chips">' + epChips + '</div></div>',
      '  <div class="qa-grid">',
      '    <div>',
      '      <div class="card" style="margin-bottom:12px;padding:14px 16px"><div class="flex between center wrap gap-8"><div><div class="card-kicker">در حال بازرسی</div><div class="card-title" style="font-size:20px">' + esc(ep.code) + ' · ' + esc(ep.title) + '</div></div>' + statusChip(ep.status) + '</div></div>',
      '      <div class="qa-list">' + rows + '</div>',
      '    </div>',
      '    <div class="verdict-box">',
      '      <div class="card ' + (q.verdict === 'veto' ? 'card-red' : 'card-gold') + '">',
      '        <div class="ring-wrap"><div class="ring ' + ringCls + '" style="--p:' + (q.pass / q.total * 100).toFixed(1) + '"><div class="ring-txt">' + fa(q.pass) + '/' + fa(q.total) + '<small>چک</small></div></div>',
      '        <div><div class="verdict-line">' + verdictLabel + '</div><div class="verdict-sub">' + esc(verdictSub) + '</div></div></div>',
      '        <hr class="hr">',
      '        <div class="btn-row">',
      '          <button class="btn btn-sm btn-gold" data-action="qa-mark-all" data-ep="' + esc(ep.id) + '" type="button">علامت‌گذاری همهٔ ۱۵ چک</button>',
      '          <button class="btn btn-sm btn-ghost" data-action="qa-reset" data-ep="' + esc(ep.id) + '" type="button">بازنشانی دروازه</button>',
      '          <button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="ep_qa" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' کپی دستور QA-31</button>',
      '        </div>',
      '        <p class="small faint mt-8">مسدودکننده‌ها: ' + fa(DATA.checks.filter(function (c) { return c.severity === 'blocker'; }).length) + ' · هشدارها: ' + fa(DATA.checks.filter(function (c) { return c.severity === 'warning'; }).length) + '. هر مسدودکنندهٔ ناموفق انتشار را مسدود می‌کند؛ هشدار فقط علامت می‌خورد.</p>',
      '      </div>',
      '      <div class="card">',
      '        <div class="card-kicker">روبریک ۱۰۰ امتیازی QA-31</div>',
      '        <div class="card-title">۵ وزن · آستانه‌ها</div>',
      '        ' + pilotScore,
      '        <div class="rubric-bars" style="margin-top:10px">' + rubricRows + '</div>',
      '        <div class="btn-row mt-12" style="gap:6px">' + thresholds + '</div>',
      '        <p class="small faint mt-8">' + esc(rubric.failClosedRule_fa || '') + '</p>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="grid grid-2" style="margin-top:14px">',
      '    <div class="card card-red">',
      '      <div class="flex between center wrap gap-8"><div><div class="card-kicker" style="color:#ff9c9c">قفل تأیید SHA-256</div><div class="card-title">' + esc((DATA.approvalLock || {}).title_fa || 'قفل هش') + '</div></div><span class="veto-ribbon">' + ICON.lock + ' SHA-256</span></div>',
      '      <p class="small muted mt-8">' + esc((DATA.approvalLock || {}).text_fa || '') + '</p>',
      '      <div style="margin-top:8px">' + lockHtml + '</div>',
      '    </div>',
      '    <div class="card card-gold">',
      '      <div class="card-kicker">حلقهٔ بازخورد بستهٔ ۴۸ ساعته</div>',
      '      <div class="card-title">' + esc((DATA.feedbackLoop || {}).title_fa || 'بازخورد ۴۸ساعته') + '</div>',
      '      <p class="small muted mt-8">' + esc((DATA.feedbackLoop || {}).text_fa || '') + '</p>',
      '      <div style="margin-top:8px">' + fbHtml + '</div>',
      '      <div class="small faint" style="margin-top:6px">کتابخانهٔ شکست: ' + fa(fb.failureOpenCount || 0) + ' مورد باز · ' + fa(fb.failureRulesCount || 0) + ' قانون مبنا · ' + fa(fb.anchorsCount || 0) + ' لنگر نمونه · به‌روزرسانی: ' + esc(shortTime(fb.updatedAt)) + '</div>',
      '      <div class="small faint">پنجره: ' + fa(fb.windowHours || 48) + ' ساعت · اهداف: CTR ≥ ۶٪ · نگهداشت ۳۰ثانیه ≥ ۷۰٪ · AVD ≥ ۴۵٪ · VTR شورتس ≥ ۶۰٪ · تعامل X ≥ ۱٫۵٪</div>',
      '    </div>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  function renderPipeline() {
    var isKanban = state.ui.pipelineView !== 'list';
    var counts = {};
    KANBAN_COLS.forEach(function (s) { counts[s] = 0; });
    state.episodes.forEach(function (e) { counts[e.status] = (counts[e.status] || 0) + 1; });
    var kanban = '<div class="kanban">' + KANBAN_COLS.map(function (s) {
      var eps = state.episodes.filter(function (e) { return e.status === s; });
      return [
        '<div class="kanban-col">',
        '  <div class="kanban-col-head"><span class="kn"><span class="kdot ' + s + '"></span>' + STATUS[s].label + '</span><span class="kc">' + fa(eps.length) + '</span></div>',
        '  ' + (eps.length ? eps.map(episodeCard).join('\n') : '<p class="small faint" style="padding:10px 4px">هنوز چیزی اینجا نیست.</p>'),
        '</div>'
      ].join('');
    }).join('') + '</div>';

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">پایپ‌لاین محتوا و کیس‌استادی‌ها</div><h1>کیس‌استادی‌ها و تولید</h1>',
      '  <p class="lede">یک برد تعاملی برای اسلیت: پایلوت #۱ (Magic AI — منتشرشده)، پایلوت #۲ (Byju\'s — منتشرشده) و پایلوت #۳ (Rocket — در تولید، پیش از رندر)، به‌همراه بانک ایده. مراحل را از تحقیق → اسکریپت → QA-31 → رندر → آپلود → تبلیغ X تیک بزن. پایین صفحه، دروازهٔ ۱۵ چکی QA-31 با روبریک ۱۰۰ امتیازی، قفل هش SHA-256 و حلقهٔ بازخورد ۴۸ساعته است.</p></div>',
      '  <div class="page-actions"><button class="btn btn-ember" data-action="new-episode" type="button">+ ایدهٔ اپیزود جدید</button></div>',
      '</div>',
      '<div class="toolbar">',
      '  <div class="seg" role="group" aria-label="نمای پایپ‌لاین"><button class="' + (isKanban ? 'active' : '') + '" data-action="pipeline-view" data-view="kanban" type="button">کانبان</button><button class="' + (!isKanban ? 'active' : '') + '" data-action="pipeline-view" data-view="list" type="button">فهرست</button></div>',
      '  <span class="chip chip-green">' + fa(counts.scheduled) + ' زمان‌بندی‌شده</span><span class="chip chip-gold">' + fa(counts.ready) + ' پکیج آماده</span><span class="chip chip-ember">' + fa(counts.queued) + ' در صف</span><span class="chip chip-muted">' + fa(counts.idea) + ' ایده</span><span class="chip chip-violet">' + fa(counts.published) + ' منتشرشده</span>',
      '  <span class="grow"></span>',
      '  <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="idea_backlog" type="button">' + ICON.copy + ' تازه‌سازی بانک ایده (آسرا)</button>',
      '</div>',
      isKanban ? kanban : pipelineList(),
      renderQAGate()
    ].join('\n');
  }

  /* ------------- episode modal ------------- */
  function openEpisodeModal(id) {
    var ep = id ? getEp(id) : null;
    ui.editingId = ep ? ep.id : null;
    ui.modalDeleteArmed = false;
    var isNew = !ep;
    ep = ep || { id: '', code: 'پایلوت #' + fa(state.episodes.filter(function (e) { return /^pilot/.test(e.id); }).length + 1), title: '', subject: '', status: 'idea', format: 'بلند ۱۰–۱۴ دقیقه', publishDate: '', publishTime: '16:00', publishTz: 'Asia/Tehran', longUrl: '', shortUrl: '', shortTime: '', thumb: '', thesis: '', notes: '' };
    var tzOpts = ['Asia/Tehran', 'America/New_York', 'UTC'].map(function (t) { return '<option value="' + t + '"' + ((ep.publishTz || 'Asia/Tehran') === t ? ' selected' : '') + '>' + (TZ_LABEL[t] || t) + ' (' + t + ')</option>'; }).join('');
    var stOpts = KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('');
    var html = [
      '<div class="modal-overlay" data-modal-overlay="1">',
      '  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">',
      '    <div class="modal-head"><h3 id="modal-title">' + (isNew ? 'ایدهٔ اپیزود جدید' : 'ویرایش اپیزود') + '</h3><button class="modal-close" data-action="close-modal" type="button" aria-label="بستن">×</button></div>',
      '    <div class="form-grid">',
      '      <div class="field full"><label for="f-title">تیتر</label><input id="f-title" type="text" value="' + esc(ep.title) + '" placeholder="تیتر کاری / تیتر کیس‌استادی"></div>',
      '      <div class="field"><label for="f-code">کد</label><input id="f-code" type="text" value="' + esc(ep.code) + '"></div>',
      '      <div class="field"><label for="f-subject">سوژه / شرکت</label><input id="f-subject" type="text" value="' + esc(ep.subject) + '" placeholder="مثلاً Rocket (DhiWise)"></div>',
      '      <div class="field"><label for="f-status">وضعیت</label><select id="f-status">' + stOpts + '</select></div>',
      '      <div class="field"><label for="f-format">فرمت</label><input id="f-format" type="text" value="' + esc(ep.format) + '" placeholder="بلند ۱۰–۱۴ دقیقه + ۱ شورتس"></div>',
      '      <div class="field"><label for="f-date">تاریخ انتشار</label><input id="f-date" type="date" value="' + esc(ep.publishDate || '') + '"></div>',
      '      <div class="field"><label for="f-time">ساعت انتشار</label><input id="f-time" type="time" value="' + esc(ep.publishTime || '') + '"></div>',
      '      <div class="field"><label for="f-tz">منطقهٔ زمانی</label><select id="f-tz">' + tzOpts + '</select></div>',
      '      <div class="field"><label for="f-thumb">فایل یا URL تامبنیل</label><input id="f-thumb" type="text" value="' + esc(ep.thumb) + '" placeholder="pilot-01-thumbnail.jpg یا https://…"></div>',
      '      <div class="field"><label for="f-long">URL ویدیوی بلند</label><input id="f-long" type="url" value="' + esc(ep.longUrl) + '" placeholder="https://youtu.be/…"></div>',
      '      <div class="field"><label for="f-short">URL شورتس</label><input id="f-short" type="url" value="' + esc(ep.shortUrl) + '" placeholder="https://youtube.com/shorts/…"></div>',
      '      <div class="field"><label for="f-shorttime">ساعت شورتس</label><input id="f-shorttime" type="time" value="' + esc(ep.shortTime || '') + '"></div>',
      '      <div class="field full"><label for="f-thesis">تز / زاویه</label><textarea id="f-thesis" placeholder="تز اصیل و نام‌دار — ایده‌ای که بیننده سر شام تکرارش می‌کند">' + esc(ep.thesis) + '</textarea></div>',
      '      <div class="field full"><label for="f-notes">یادداشت‌ها (منابع، احتیاط‌ها، وضعیت پکیج)</label><textarea id="f-notes" placeholder="مثلاً QA ۱۵/۱۵ · ادعاهای مورد اختلاف باید منتسب شوند …">' + esc(ep.notes) + '</textarea></div>',
      '    </div>',
      '    <div class="modal-actions">',
      '      <div>' + (isNew ? '' : '<button class="btn btn-sm btn-danger" data-action="delete-episode" type="button" id="delete-ep-btn">' + (ui.modalDeleteArmed ? 'برای حذف دوباره کلیک کن' : 'حذف اپیزود') + '</button>') + '</div>',
      '      <div class="right"><button class="btn btn-sm btn-ghost" data-action="close-modal" type="button">انصراف</button><button class="btn btn-sm btn-ember" data-action="save-episode" type="button">' + (isNew ? 'افزودن اپیزود' : 'ذخیرهٔ تغییرات') + '</button></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');
    document.getElementById('modal-root').innerHTML = html;
    var inp = document.getElementById('f-title');
    if (inp) inp.focus();
  }
  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    ui.editingId = null;
    ui.modalDeleteArmed = false;
  }
  function saveEpisodeFromModal() {
    var v = function (id) { var el = document.getElementById(id); return el ? el.value.trim() : ''; };
    var title = v('f-title');
    if (!title) { toast('تیتر الزامی است', true); return; }
    var data = {
      title: title,
      code: v('f-code') || 'اپیزود',
      subject: v('f-subject'),
      status: v('f-status'),
      format: v('f-format'),
      publishDate: v('f-date'),
      publishTime: v('f-time'),
      publishTz: v('f-tz'),
      longUrl: v('f-long'),
      shortUrl: v('f-short'),
      shortTime: v('f-shorttime'),
      thumb: v('f-thumb'),
      thesis: v('f-thesis'),
      notes: v('f-notes')
    };
    if (ui.editingId) {
      var ep = getEp(ui.editingId);
      if (ep) Object.keys(data).forEach(function (k) { ep[k] = data[k]; });
      toast('اپیزود ذخیره شد');
    } else {
      var id = uid('ep');
      var qa = {}; DATA.checks.forEach(function (c) { qa[c.id] = false; });
      var stages = {}; STAGES.forEach(function (s) { stages[s.id] = false; });
      state.episodes.push(Object.assign({ id: id, qa: qa, stages: stages, locked: false }, data));
      toast('ایدهٔ اپیزود اضافه شد');
    }
    closeModal();
    commit();
  }
  function deleteEditingEpisode() {
    if (!ui.modalDeleteArmed) {
      ui.modalDeleteArmed = true;
      var btn = document.getElementById('delete-ep-btn');
      if (btn) btn.textContent = 'برای حذف دوباره کلیک کن';
      return;
    }
    var id = ui.editingId;
    state.episodes = state.episodes.filter(function (e) { return e.id !== id; });
    if (state.ui.qaEpisode === id) state.ui.qaEpisode = state.episodes[0] ? state.episodes[0].id : '';
    closeModal();
    toast('اپیزود حذف شد');
    commit();
  }

  /* ------------------------------------------------------------------ VIEW: نقشه ۹۰ روزه */
  function renderRoadmap() {
    var day = dayOfSprint();
    var cw = currentWeek();
    var sel = Math.max(1, Math.min(DATA.roadmap.weeks, state.ui.roadmapWeek || cw));
    var wd = weekData(sel);
    var wdates = weekDates(sel);
    var k = state.kpis;

    var pills = '';
    for (var w = 1; w <= DATA.roadmap.weeks; w++) {
      var wwk = state.weeks[String(w)];
      var has = !!(wwk && ((wwk.longform || 0) + (wwk.shorts || 0) + (Object.keys(wwk.pillars || {}).length) > 0));
      pills += '<button class="week-pill' + (w === sel ? ' active' : '') + (has ? ' has-data' : '') + '" data-action="set-week" data-week="' + w + '" type="button" title="هفتهٔ ' + fa(w) + '">' + fa(w) + '</button>';
    }

    var pillarsHtml = DATA.pillars.map(function (p, i) {
      var done = !!wd.pillars[p.id];
      return [
        '<button class="pillar-card' + (done ? ' done' : '') + '" data-action="toggle-pillar" data-pillar="' + p.id + '" data-week="' + sel + '" type="button" aria-pressed="' + done + '">',
        '  <div class="pillar-top"><span class="p-num">ستون ' + fa('0' + (i + 1)) + '</span><span class="pillar-check">✓</span></div>',
        '  <div class="p-name">' + esc(p.name) + '</div>',
        '  <div class="p-target">' + esc(p.target) + '</div>',
        '  <div class="p-desc">' + esc(p.desc) + '</div>',
        '</button>'
      ].join('');
    }).join('');

    var rows = '';
    for (var wi = 1; wi <= DATA.roadmap.weeks; wi++) {
      var wdd = state.weeks[String(wi)] || { longform: 0, shorts: 0, pillars: {} };
      var pcount = DATA.pillars.filter(function (p) { return wdd.pillars && wdd.pillars[p.id]; }).length;
      var lf = wdd.longform || 0, sh = wdd.shorts || 0;
      var status = (lf >= 3 && sh >= 1) ? '<span class="chip chip-green">طبق هدف</span>' : (wi < cw ? '<span class="chip chip-red">عقب‌تر</span>' : (wi === cw ? '<span class="chip chip-gold">در جریان</span>' : '<span class="chip chip-muted">پیش‌رو</span>'));
      var dts = weekDates(wi);
      rows += '<tr' + (wi === sel ? ' style="background:rgba(242,181,68,.06)"' : '') + '>' +
        '<td><button class="btn btn-xs btn-ghost" data-action="set-week" data-week="' + wi + '" type="button">هفتهٔ ' + fa(wi) + (wi === cw ? ' · اکنون' : '') + '</button></td>' +
        '<td class="mono small">' + fmtDateShort(dts.start) + ' – ' + fmtDateShort(dts.end) + '</td>' +
        '<td><span class="mono">' + fa(lf) + '/۳</span></td>' +
        '<td><span class="mono">' + fa(sh) + '/۲</span></td>' +
        '<td><span class="mono">' + fa(pcount) + '/۵</span></td>' +
        '<td>' + status + '</td></tr>';
    }

    var phasesHtml = DATA.phases.map(function (ph, i) {
      return '<div class="card phase-card"><span class="phase-index">' + fa('0' + (i + 1)) + '</span><div class="phase-days">' + esc(ph.days) + '</div><div class="card-title">' + esc(ph.name) + '</div><ul>' + ph.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>';
    }).join('');

    var pillarsDoneSel = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    var milestonesHtml = [
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">Early YPP</span><span class="ms-val">' + num(Math.min(k.subscribers, 500)) + '/۵۰۰ سابسکرایبر</span></div><div class="ms-row"><span>سابسکرایبر</span><span>' + fa(pct(k.subscribers, 500).toFixed(0)) + '٪</span></div><div class="bar"><div class="bar-fill green" style="width:' + pct(k.subscribers, 500).toFixed(1) + '%"></div></div><div class="ms-row"><span>ساعت تماشا</span><span>' + num(Math.min(k.watchHours, 3000)) + '/۳٬۰۰۰</span></div><div class="bar"><div class="bar-fill green" style="width:' + pct(k.watchHours, 3000).toFixed(1) + '%"></div></div></div>',
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">Full AdSense YPP</span><span class="ms-val">' + num(Math.min(k.subscribers, 1000)) + '/۱٬۰۰۰ سابسکرایبر</span></div><div class="ms-row"><span>سابسکرایبر</span><span>' + fa(pct(k.subscribers, 1000).toFixed(0)) + '٪</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.subscribers, 1000).toFixed(1) + '%"></div></div><div class="ms-row"><span>ساعت تماشا · ۱۲ ماه</span><span>' + num(Math.min(k.watchHours, 4000)) + '/۴٬۰۰۰</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.watchHours, 4000).toFixed(1) + '%"></div></div><div class="ms-row"><span>یا بازدید شورتس · ۹۰ روز</span><span>' + num(k.shortsViews) + '/۱۰M</span></div><div class="bar"><div class="bar-fill violet" style="width:' + pct(k.shortsViews, 10000000).toFixed(1) + '%"></div></div></div>',
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">اسپرینت ۲۵ ویدیوی اوتلایر</span><span class="ms-val">' + num(k.videosPublished) + '/۲۵ ویدیوی بلند</span></div><div class="ms-row"><span>ویدیوهای منتشرشده</span><span>' + fa(pct(k.videosPublished, 25).toFixed(0)) + '٪</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.videosPublished, 25).toFixed(1) + '%"></div></div><div class="ms-row"><span>پنجره</span><span>روزهای ۶۰–۹۰ · vidIQ 2026</span></div><div class="ms-row"><span>ریتم هفتگی</span><span>۳ بلند + ۱–۲ شورتس</span></div></div>'
    ].join('');

    var weekTable = '<div class="table-wrap"><table class="data"><thead><tr><th>هفته</th><th>تاریخ</th><th>ویدیوی بلند (هدف ۳)</th><th>شورتس (هدف ۱–۲)</th><th>ستون‌ها</th><th>وضعیت</th></tr></thead><tbody>' + rows + '</tbody></table></div>';

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">نقشه راه ۹۰ روزه · ۲۰۲۶–۲۷</div><h1>اسپرینت ۲۵ ویدیوی اوتلایر</h1>',
      '  <p class="lede">برنامهٔ داده‌محور ۲۰۲۶: هر هفته ۳ ویدیوی بلند (۱۰–۱۴ دقیقه) + ۱–۲ شورتس، ترکیب ۵۰/۵۰ اخبار ترند و موضوعات جست‌وجوی همیشه‌سبز، ۲۵+ ویدیوی بلند در ۶۰–۹۰ روز، و Early YPP در ۵۰۰ سابسکرایبر + ۳٬۰۰۰ ساعت تماشا.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="weekly_report" type="button">' + ICON.copy + ' دستور گزارش رشد هفتگی</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="day-strip">',
      '    <div class="card day-big"><div class="card-kicker">ساعت اسپرینت</div><div class="day-n">روز <span>' + fa(day) + '</span> <span style="font-size:26px;color:var(--muted)">/ ۹۰</span></div><div class="day-sub">' + fmtDate(DATA.roadmap.start) + ' → ' + fmtDate(addDaysIso(DATA.roadmap.start, 89)) + ' · هفتهٔ ' + fa(cw) + ' از ۱۳</div><div class="bar mt-12"><div class="bar-fill" style="width:' + (day / 90 * 100).toFixed(1) + '%"></div></div></div>',
      '    <div class="card"><div class="flex between center wrap gap-8"><div><div class="card-kicker">دفتر هفتگی</div><div class="card-title">هفتهٔ ' + fa(sel) + ' · ' + fmtDateShort(wdates.start) + ' – ' + fmtDateShort(wdates.end) + (sel === cw ? ' · جاری' : '') + '</div></div><div class="week-pills">' + pills + '</div></div>',
      '      <div class="week-inputs">',
      '        <div class="field"><label for="wk-lf">ویدیوی بلند منتشرشده <span class="faint">/ ۳</span></label><input id="wk-lf" type="number" min="0" max="20" value="' + (wd.longform || 0) + '" data-change="week-field" data-field="longform" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-sh">شورتس منتشرشده <span class="faint">/ ۲</span></label><input id="wk-sh" type="number" min="0" max="20" value="' + (wd.shorts || 0) + '" data-change="week-field" data-field="shorts" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-subs">سابسکرایبر جدید</label><input id="wk-subs" type="number" min="0" value="' + (wd.subs || 0) + '" data-change="week-field" data-field="subs" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-hrs">ساعت تماشای به‌دست‌آمده</label><input id="wk-hrs" type="number" min="0" value="' + (wd.hours || 0) + '" data-change="week-field" data-field="hours" data-week="' + sel + '"></div>',
      '      </div>',
      '      <div class="mono faint small mt-8">ستون‌های این هفته: ' + fa(pillarsDoneSel) + '/۵ · بلند ' + fa(wd.longform || 0) + '/۳ · شورتس ' + fa(wd.shorts || 0) + '/۲</div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">۵ ستون هفتگی</div><h2>خطوط قرمز هفتهٔ ' + fa(sel) + '</h2><p class="sub">روی هر ستون بزن تا برای هفتهٔ انتخابی تیک بخورد. این‌ها پنج چیزی هستند که باید هر هفته درست باشند.</p></div><div class="right"><span class="chip chip-gold">' + fa(pillarsDoneSel) + '/۵ انجام‌شده · هفتهٔ ' + fa(sel) + '</span></div></div>',
      '  <div class="pillar-grid">' + pillarsHtml + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">پیگیری هفتگی</div><h2>دفتر ۱۳ هفته</h2></div></div>',
      '  ' + weekTable,
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">فازها</div><h2>مسیر ۹۰ روزه</h2></div></div>',
      '  <div class="grid grid-3">' + phasesHtml + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">نقاط عطف</div><h2>اعداد باید کجا بنشینند</h2></div></div>',
      '  <div class="milestone-grid">' + milestonesHtml + '</div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: قوانین و اتوماسیون */
  function renderRules() {
    var g = DATA.governance || {};
    var tiers = g.tiers || [];
    var rej = g.rejection || {};
    var d = DATA.directive || {};
    var rules = (DATA.brand && DATA.brand.growthRules) || [];
    var autos = DATA.automations || [];
    var qaAgent = AGENTS_BY_ID['QA-31'];

    var tierCards = tiers.map(function (t) {
      return [
        '<div class="tier-card t-' + t.id + '">',
        '  <div class="tier-head"><span class="tier-name">' + esc(t.label_fa) + '</span><span class="tier-count">' + fa(t.agentCount) + '</span></div>',
        '  <div class="tier-sub">' + fa(t.agentCount) + ' ایجنت · ' + fa(t.actionCount) + ' از ' + fa(g.actionsTotal || 49) + ' اقدام</div>',
        '  <div class="tier-desc">' + esc(t.summary_fa) + '</div>',
        '  <div class="tier-examples">مثال‌ها: ' + esc((t.examples_fa || []).join(' · ')) + '</div>',
        '  <div class="btn-row" style="gap:5px;margin-top:2px">' + (t.requiresApproval ? '<span class="chip chip-gold">نیازمند تأیید</span>' : '<span class="chip chip-green">اجرای خودکار</span>') + (t.irreversible ? '<span class="chip chip-red">برگشت‌ناپذیر</span>' : '') + (t.notifiesHuman ? '<span class="chip chip-steel">اطلاع به انسان</span>' : '') + '</div>',
        '</div>'
      ].join('');
    }).join('');

    var reasonChips = (rej.reasonCodes || []).map(function (r) {
      return '<span class="chip chip-muted" style="white-space:normal">' + esc(r.label_fa) + '</span>';
    }).join('');

    var autoRows = autos.map(function (a) {
      return '<div class="auto-row"><div><div class="auto-title">' + esc(a.title) + '</div><div class="auto-sub">' + esc(a.scheduleFa || a.kindFa || '') + (a.nextRunAt ? ' · اجرای بعدی: ' + esc(shortTime(a.nextRunAt)) : '') + (a.lastRunAt ? ' · آخرین اجرا: ' + esc(shortTime(a.lastRunAt)) : '') + '</div></div><div class="auto-right"><span class="chip ' + (a.active ? 'chip-green' : 'chip-muted') + '">' + (a.active ? 'فعال' : 'متوقف') + '</span></div></div>';
    }).join('') || '<p class="small faint">اتوماسیونی ثبت نشده است.</p>';

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">حکمرانی، قوانین و اتوماسیون‌ها</div><h1>قوانین و اتوماسیون</h1>',
      '  <p class="lede">قواعدی که ۳۲ ایجنت را مهار می‌کنند: دروازهٔ ریسک ۴ سطحی ۲۰۲۶، مسیر رد ساختاریافته، فرمان سراسری شرکت، ۵ قانون رشد در هر آپلود و اتوماسیون‌های فعال. تصمیم‌های برگشت‌ناپذیر (انتشار، هزینه، قرارداد MCN) فقط با تأیید صریح انسانی اجرا می‌شوند.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="directive" type="button">' + ICON.copy + ' کپی دستور ابلاغ فرمان</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">دروازهٔ ریسک ۴ سطحی · نسخهٔ ' + esc(g.version || '2.0.0') + '</div><h2>Human-in-the-Loop: خودکار ۱۲ · اطلاع‌رسانی ۱ · پیش‌نویس ۱۶ · قفل انسانی ۳</h2><p class="sub">' + fa(g.actionsTotal || 49) + ' اقدام طبقه‌بندی شده است. ' + esc(g.unclassifiedActionFa || 'اقدام طبقه‌بندی‌نشده fail-closed مسدود است.') + '</p></div></div>',
      '  <div class="tier-grid">' + tierCards + '</div>',
      '  <div class="card card-red mt-12">',
      '    <div class="card-kicker" style="color:#ff9c9c">' + esc(rej.title_fa || 'مسیر رد') + '</div>',
      '    <div class="card-title">حداکثر ' + fa(rej.maxRevisionCycles || 2) + ' چرخهٔ بازنگری · سپس ' + esc(rej.onExhaustedFa || 'توقف و بایگانی') + '</div>',
      '    <p class="small muted mt-8">' + esc(rej.text_fa || '') + '</p>',
      '    <div class="btn-row mt-8" style="gap:6px">' + reasonChips + '</div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="card card-gold">',
      '    <div class="card-kicker">فرمان سراسری شرکت · صادرشده در ' + fmtDate(d.issued) + ' · برای همهٔ ۳۲ ایجنت</div>',
      '    <div class="card-title">' + esc(d.title_fa || '') + '</div>',
      '    <p class="mt-8" style="color:var(--text-2);max-width:1000px">' + esc(d.statement_fa || '') + '</p>',
      '    <div class="grid grid-3 mt-12">',
      (d.pillars || []).map(function (p) {
        return '<div class="rule-card"><div class="rule-title">' + esc(p.name) + '</div><div class="rule-text">' + esc(p.rule) + '</div></div>';
      }).join(''),
      '    </div>',
      '    <div class="btn-row mt-12">' + (d.guardrails_fa || []).map(function (gx) { return '<span class="chip chip-gold" style="white-space:normal">' + esc(gx) + '</span>'; }).join('') + '</div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">۵ قانون رشد در هر آپلود</div><h2>هنر رشد — بدون استثنا</h2><p class="sub">این پنج قانون روی هر ویدیوی بلند و شورتس اعمال می‌شوند و در ۱۵ چک QA-31 هم بازرسی می‌شوند.</p></div></div>',
      '  <div class="grid grid-2">',
      rules.map(function (r, i) {
        return '<div class="rule-card"><div class="card-kicker">قانون ' + fa(i + 1) + '</div><div class="rule-title">' + esc(r.title) + '</div><div class="rule-text">' + esc(r.rule) + '</div></div>';
      }).join(''),
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">اتوماسیون‌های فعال</div><h2>کارهای زمان‌بندی‌شدهٔ آسرا</h2><p class="sub">این‌ها از پوشهٔ <span class="mono">scheduled-actions</span> خوانده می‌شوند و بدون دخالت شما در زمان مقرر اجرا می‌شوند.</p></div><div class="right"><span class="chip chip-green">' + fa(autos.filter(function (a) { return a.active; }).length) + ' اتوماسیون فعال</span></div></div>',
      '  <div class="card"><div class="action-list">' + autoRows + '</div></div>',
      '</section>',

      '<section class="section">',
      '  <div class="card card-red">',
      '    <div class="flex between center wrap gap-8"><div><div class="card-kicker" style="color:#ff9c9c">QA-31 Guardrail</div><div class="card-title">بازرس کل، حراست، بازرسی، ایرادگیری، عیب‌یابی و تحقیق متقابل</div></div><span class="veto-ribbon">⚖ حق وتو</span></div>',
      '    <p class="small muted mt-8">' + esc(qaAgent ? qaAgent.role : '') + ' — حق وتوی الزام‌آور بر خروجی هر ۳۱ ایجنت دیگر پیش از انتشار.</p>',
      '    <ul class="small" style="color:#ffd5d5;margin:10px 0 0;line-height:1.7">' + (qaAgent ? qaAgent.authority_fa.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') : '') + '</ul>',
      '    <hr class="hr">',
      '    <p class="small faint">مرجع: YouTube Channel Monetization Policies — به‌روزرسانی محتوای غیراصیل (۱۵ ژوئیه ۲۰۲۵)، support.google.com/youtube/answer/1311392. سیاست‌های دقیق در تب «پایپ‌لاین و QA-31» به‌صورت تعاملی در دسترس است.</p>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: نقد درآمد */
  function renderMonetization() {
    var k = state.kpis, p = state.payout;
    var policyEpisodes = state.episodes.filter(function (e) { return e.status !== 'idea'; });
    var policyPass = policyEpisodes.filter(function (e) { return qaVerdict(e).verdict === 'pass'; }).length;
    var preflightDone = DATA.payout.preflight.filter(function (_, i) { return p.preflight[i]; }).length;
    var reqs = [
      { name: 'سابسکرایبر', sub: 'آستانهٔ Full YPP · Early YPP در ۵۰۰', val: num(k.subscribers) + ' / ۱٬۰۰۰', ok: k.subscribers >= 1000 },
      { name: 'ساعت تماشا · ۱۲ ماه', sub: 'یا ۱۰٬۰۰۰٬۰۰۰ بازدید شورتس در ۹۰ روز', val: num(k.watchHours) + ' / ۴٬۰۰۰', ok: k.watchHours >= 4000 },
      { name: 'بازدید شورتس · ۹۰ روز', sub: 'مسیر جایگزین YPP', val: num(k.shortsViews) + ' / ۱۰٬۰۰۰٬۰۰۰', ok: k.shortsViews >= 10000000 },
      { name: 'انطباق سیاست‌ها', sub: '۳ آپلود آخر ۱۰۰٪ قبول در QA-31', val: fa(policyPass) + ' / ' + fa(policyEpisodes.length) + ' اپیزود قبول', ok: policyEpisodes.length > 0 && policyPass === policyEpisodes.length },
      { name: 'کشور سکونت کانال', sub: '۲۹ دسامبر ۲۰۲۶ تنظیم شد · هرگز به ایران تغییر نده', val: DATA.payout.country + ' ✓', ok: true },
      { name: 'حساب AdSense متصل', sub: 'پس از تأیید YPP در YouTube Studio → درآمد متصل کن', val: p.adsenseLinked ? 'متصل ✓' : 'هنوز نه', ok: !!p.adsenseLinked },
      { name: 'مسیر پرداخت انتخاب‌شده', sub: 'مسیر A (فرد مورد اعتماد) یا مسیر B (MCN بازرسی‌شده)', val: p.chosenPath ? ('مسیر ' + (p.chosenPath === 'A' ? 'A' : 'B')) : 'تعیین‌نشده', ok: !!p.chosenPath },
      { name: '2FA + صفر استرایک', sub: 'اپ احرازگر + کدهای پشتیبان آفلاین · ۰ استرایک کپی‌رایت/انجمن', val: p.preflight[2] ? 'فعال ✓' : 'در انتظار', ok: !!p.preflight[2] }
    ];
    var done = reqs.filter(function (r) { return r.ok; }).length;
    var readiness = Math.round(done / reqs.length * 100);
    var ringCls = readiness >= 100 ? 'green' : 'gold';

    var reqHtml = reqs.map(function (r) {
      var chip = r.ok ? '<span class="chip chip-green">✓ آماده</span>' : '<span class="chip chip-muted">در انتظار</span>';
      if (r.name === 'حساب AdSense متصل') chip = '<button class="btn btn-xs ' + (r.ok ? 'btn-ghost' : 'btn-outline-gold') + '" data-action="toggle-adsense" type="button">' + (r.ok ? 'علامت «متصل نیست»' : 'علامت «متصل شد»') + '</button>';
      return '<div class="req-row"><div class="req-name">' + esc(r.name) + '<small>' + esc(r.sub) + '</small></div><div class="req-val"><span>' + esc(r.val) + '</span>' + chip + '</div></div>';
    }).join('');

    var hardRules = DATA.payout.hardRules.map(function (r) {
      var on = !!p.hardRules[r.id];
      return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-payout" data-group="hardRules" data-key="' + r.id + '" type="button" style="width:100%"><span class="box">✓</span><span class="ctext">' + esc(r.text) + '</span></button></li>';
    }).join('');

    function checklist(group, items) {
      return '<ul class="checklist">' + items.map(function (t, i) {
        var on = !!(p[group] && p[group][i]);
        return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-payout" data-group="' + group + '" data-key="' + i + '" type="button" style="width:100%"><span class="box">✓</span><span class="ctext">' + esc(t) + '</span></button></li>';
      }).join('') + '</ul>';
    }
    function countDone(group, n) { var c = 0; for (var i = 0; i < n; i++) if (p[group] && p[group][i]) c++; return c; }

    var preflight = DATA.payout.preflight.map(function (t, i) {
      var on = !!p.preflight[i];
      return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-preflight" data-key="' + i + '" type="button" style="width:100%"><span class="box">✓</span><span class="ctext">' + esc(t) + '</span></button></li>';
    }).join('');

    var mcnRows = DATA.payout.mcn.map(function (name) {
      var dec = (p.mcn && p.mcn[name]) || 'undecided';
      var note = (p.mcnNotes && p.mcnNotes[name]) || '';
      return [
        '<tr>',
        '  <td><strong>' + esc(name) + '</strong><span class="cell-sub">MCN / واسطهٔ پرداخت · نامزد</span></td>',
        '  <td class="small muted" style="min-width:220px">احراز هویت و استعلام ثبتی · درصد سهم درآمد · زمان‌بندی و حداقل پرداخت · معرفی‌ها · تجربهٔ پرداخت به ایران · پرچم‌های قرمز</td>',
        '  <td><select data-change="mcn-decision" data-name="' + esc(name) + '" aria-label="تصمیم برای ' + esc(name) + '">',
        [['undecided', 'تعیین‌نشده'], ['shortlist', 'فهرست کوتاه'], ['contacted', 'تماس گرفته‌شده'], ['rejected', 'ردشده']].map(function (o) { return '<option value="' + o[0] + '"' + (dec === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join(''),
        '  </select></td>',
        '  <td><input type="text" value="' + esc(note) + '" placeholder="یادداشت…" data-change="mcn-note" data-name="' + esc(name) + '" aria-label="یادداشت برای ' + esc(name) + '"></td>',
        '</tr>'
      ].join('');
    }).join('');

    var ledgerRows = (p.ledger || []).map(function (l, i) {
      var toman = Number(l.usd || 0) * Number(l.rate || 0) - Number(l.fee || 0);
      return '<tr><td class="mono small">' + esc(fa(l.date)) + '</td><td class="num">$' + num(l.usd) + '</td><td class="num">' + num(l.rate) + '</td><td class="num">' + num(l.fee) + '</td><td class="num"><strong>' + num(Math.round(toman)) + '</strong> ت</td><td><button class="btn btn-xs btn-danger" data-action="del-ledger" data-idx="' + i + '" type="button">×</button></td></tr>';
    }).join('');
    var ledgerTotal = (p.ledger || []).reduce(function (s, l) { return s + Number(l.usd || 0) * Number(l.rate || 0) - Number(l.fee || 0); }, 0);

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">راهنمای مانیتایزیشن و پرداخت · ایران → تومان</div><h1>آمادگی YPP و پرداخت</h1>',
      '  <p class="lede">آماده‌سازی برای اینکه اولین درآمد YouTube Partner Program بی‌خطر و به تومان برداشت شود — بدون به خطر انداختن کانال، اکانت گوگل یا AdSense. این فقط چک‌لیست آمادگی عملیاتی است؛ تنظیم نهایی را با یک متخصص واجد شرایط تأیید کن.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="mcn_due_diligence" type="button">' + ICON.copy + ' دستور due-diligence MCN</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="ring-wrap" style="margin-bottom:12px"><div class="ring ' + ringCls + '" style="--p:' + readiness + '"><div class="ring-txt">' + fa(readiness) + '٪<small>آماده</small></div></div><div><div class="card-kicker">ردیاب آمادگی YPP</div><div class="card-title" style="font-size:23px">' + fa(done) + ' از ' + fa(reqs.length) + ' شرط برقرار است</div><p class="small muted mt-8">کشور کانال: <strong>' + esc(DATA.payout.country) + '</strong> · واحد پول استودیو: <strong>' + esc(DATA.payout.currency) + '</strong> · Early YPP در ۵۰۰ سابسکرایبر + ۳٬۰۰۰ ساعت.</p></div></div>',
      '      ' + reqHtml,
      '    </div>',
      '    <div style="display:flex;flex-direction:column;gap:14px">',
      '      <div class="card">',
      '        <div class="card-kicker">سه قانون سخت — هرگز نقض نشود</div>',
      '        <div class="card-title">ریل‌های ایمنی</div>',
      '        <ul class="checklist mt-12">' + hardRules + '</ul>',
      '      </div>',
      '      <div class="card card-gold">',
      '        <div class="card-kicker">مکانیک پرداخت</div>',
      '        <div class="card-title">آستانهٔ ' + fa(DATA.payout.thresholdUsd) + ' دلاری · سیکل ' + esc(DATA.payout.cycle) + '</div>',
      '        <p class="small muted mt-8">AdSense وقتی موجودی به آستانهٔ <strong>' + fa(DATA.payout.thresholdUsd) + ' دلار</strong> رسید پرداخت می‌کند. پرداخت‌ها بین <strong>' + esc(DATA.payout.cycle) + '</strong> ماهِ بعد از ماه عبور از آستانه صادر می‌شوند (برداشت بانکی / حواله در صورت وجود).</p>',
      '        <p class="small muted mt-8">سپس: صورت‌حساب AdSense → تبدیل دلار → تومان از طریق صرافی معتبر → ثبت تاریخ، دلار، نرخ ارز، تومان دریافتی و کارمزد در دفتر زیر.</p>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">یک مسیر پرداخت را انتخاب کن</div><h2>مسیر A — فرد مورد اعتماد در برابر مسیر B — MCN</h2><p class="sub">گوگل باید دریافت‌کننده‌ای را ببیند که واقعاً در کشور حساب AdSense زندگی می‌کند. هرگز با IP، آدرس، تلفن یا حساب بانکی ایران وارد AdSense نشو و کشور کانال را عوض نکن.</p></div><div class="right"><span class="chip ' + (p.chosenPath ? 'chip-gold' : 'chip-muted') + '">فعلی: ' + (p.chosenPath ? 'مسیر ' + p.chosenPath : 'تعیین‌نشده') + '</span></div></div>',
      '  <div class="grid grid-2">',
      '    <div class="card path-card' + (p.chosenPath === 'A' ? ' selected' : '') + '">',
      '      <div class="path-head"><div><div class="card-kicker">مسیر A · اگر خویشاوند مورد اعتماد در خارج زندگی می‌کند توصیه می‌شود</div><div class="path-title">حساب AdSense فرد مورد اعتماد (امارات / ترکیه / اروپا / آمریکا)</div></div><span class="path-badge">A</span></div>',
      '      <p class="card-note">فرد مورد اعتماد (ساکن واقعی آن کشور) حساب AdSense را به نام خود، با آدرس، اطلاعات مالیاتی (W-9 / W-8BEN) و حساب بانکی محلی خودش باز می‌کند/نگه می‌دارد. همان شناسهٔ ناشر را در YouTube Studio → درآمد متصل کن. نام دریافت‌کنندهٔ AdSense باید با صاحب حساب بانکی یکی باشد.</p>',
      '      ' + checklist('pathA', DATA.payout.pathA),
      '      <div class="flex between center wrap gap-8 mt-8"><span class="mono faint small">' + fa(countDone('pathA', DATA.payout.pathA.length)) + '/' + fa(DATA.payout.pathA.length) + ' انجام‌شده</span><button class="btn btn-sm ' + (p.chosenPath === 'A' ? 'btn-gold' : 'btn-outline-gold') + '" data-action="choose-path" data-path="A" type="button">' + (p.chosenPath === 'A' ? '✓ مسیر A انتخاب شد' : 'انتخاب مسیر A') + '</button></div>',
      '    </div>',
      '    <div class="card path-card' + (p.chosenPath === 'B' ? ' selected' : '') + '">',
      '      <div class="path-head"><div><div class="card-kicker">مسیر B · بدون نیاز به خویشاوند مورد اعتماد</div><div class="path-title">MCN / واسطهٔ پرداخت یوتیوب بازرسی‌شده</div></div><span class="path-badge">B</span></div>',
      '      <p class="card-note">یک شرکت رسانه‌ای / MCN با قرارداد مکتوب نمایندگی مانیتایزیشن کانال را می‌پذیرد — یا AdSense خودش را متصل می‌کند یا فاکتور می‌زند و طبق زمان‌بندی ثابت پرداخت می‌کند (معمولاً ۱۰–۳۰٪ را نگه می‌دارد). مالکیت کانال و کنترل تحریریه پیش خودت می‌ماند و باید صریحاً در قرارداد بیاید.</p>',
      '      ' + checklist('pathB', DATA.payout.pathB),
      '      <div class="callout danger mt-8"><strong>پرچم‌های قرمز — دور شو:</strong><ul>' + DATA.payout.redFlags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>',
      '      <div class="flex between center wrap gap-8 mt-8"><span class="mono faint small">' + fa(countDone('pathB', DATA.payout.pathB.length)) + '/' + fa(DATA.payout.pathB.length) + ' انجام‌شده</span><button class="btn btn-sm ' + (p.chosenPath === 'B' ? 'btn-gold' : 'btn-outline-gold') + '" data-action="choose-path" data-path="B" type="button">' + (p.chosenPath === 'B' ? '✓ مسیر B انتخاب شد' : 'انتخاب مسیر B') + '</button></div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">گزینه‌های MCN · فهرست کوتاه نامزدها</div><h2>واسطه‌های پرداخت برای ارزیابی</h2><p class="sub">' + esc(DATA.payout.mcnNote) + '</p></div><div class="right"><button class="btn btn-sm btn-ghost" data-action="copy-command" data-cmd="mcn_due_diligence" type="button">' + ICON.copy + ' کپی دستور due-diligence</button></div></div>',
      '  <div class="table-wrap"><table class="data"><thead><tr><th>گزینه</th><th>پیش از امضا چه چیزی را بررسی کن</th><th>تصمیم</th><th>یادداشت</th></tr></thead><tbody>' + mcnRows + '</tbody></table></div>',
      '  <p class="small faint mt-8">با مسیر A مقایسه کن: MCN سهمی از درآمد می‌گیرد (معمولاً ۱۰–۳۰٪) اما نیاز به خویشاوند مورد اعتماد را حذف می‌کند؛ مسیر A کارمزد را در سطح بانک/صرافی نگه می‌دارد اما به صاحب حساب واقعاً مورد اعتماد و دفترداری شفاف نیاز دارد.</p>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">همین حالا — پیش از واجد شرایط شدن</div><h2>چک‌لیست پیش‌پرواز</h2></div><div class="right"><span class="chip chip-gold">' + fa(preflightDone) + '/' + fa(DATA.payout.preflight.length) + ' انجام‌شده</span></div></div>',
      '  <div class="card"><ul class="checklist">' + preflight + '</ul></div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">دفتر ارز</div><h2>گزارش تبدیل تومان</h2><p class="sub">هر تبدیل را ثبت کن: تاریخ، مبلغ دلار، نرخ ارز، کارمزد → تومان دریافتی. محلی و در ' + STATE_FILE + ' نگه داشته می‌شود.</p></div></div>',
      '  <div class="card">',
      '    <div class="ledger-form">',
      '      <div class="field"><label for="lg-date">تاریخ</label><input id="lg-date" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></div>',
      '      <div class="field"><label for="lg-usd">مبلغ دلار</label><input id="lg-usd" type="number" min="0" step="0.01" placeholder="100"></div>',
      '      <div class="field"><label for="lg-rate">نرخ ارز (تومان / دلار)</label><input id="lg-rate" type="number" min="0" step="1" placeholder="مثلاً 120000"></div>',
      '      <div class="field"><label for="lg-fee">کارمزد (تومان)</label><input id="lg-fee" type="number" min="0" step="1" placeholder="0"></div>',
      '      <button class="btn btn-gold" data-action="add-ledger" type="button">+ افزودن ردیف</button>',
      '    </div>',
      (p.ledger && p.ledger.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>تاریخ</th><th class="num">دلار</th><th class="num">نرخ</th><th class="num">کارمزد (ت)</th><th class="num">تومان دریافتی</th><th></th></tr></thead><tbody>' + ledgerRows + '</tbody></table></div><div class="flex between mt-8"><span class="mono small muted">جمع تبدیل‌شده</span><span class="mono"><strong>' + num(Math.round(ledgerTotal)) + '</strong> تومان</span></div>' : '<p class="small faint">هنوز تبدیلی ثبت نشده است.</p>'),
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: همگام‌سازی آسرا */
  var QUICK_CMDS = [
    { key: 'start_render', code: 'START_RENDER', name: 'شروع رندر پایلوت بعدی', desc: 'رندر پایلوت بعدیِ آمادهٔ رندر (پایلوت #۳ · Rocket) را از پکیج کامل و QA-31 آن شروع کن.' },
    { key: 'qa_audit', code: 'QA31_AUDIT_ALL', name: 'اجرای بازرسی QA-31', desc: 'همهٔ اپیزودهای فعال را با ۱۵ چک و روبریک ۱۰۰ امتیازی بسنج؛ مسدودکننده‌ها وتوی الزام‌آور QA-31 را فعال می‌کنند.' },
    { key: 'x_promo', code: 'X_PROMO_UPDATE', name: 'به‌روزرسانی تبلیغ X', desc: 'پست‌های تبلیغ X + اهداف پاسخ ارگانیک ایمن را برای اپیزودهای زمان‌بندی‌شده تازه کن، در مرزهای ضد اسپم QA-31.' },
    { key: 'notion_sync', code: 'SYNC_NOTION_HQ', name: 'همگام‌سازی Notion HQ', desc: 'KPIها، وضعیت اپیزودها و نتایج QA را به Company HQ و دیتابیس‌های Notion بفرست.' },
    { key: 'weekly_report', code: 'WEEKLY_GROWTH_REPORT', name: 'گزارش رشد هفتگی', desc: 'چه چیزی منتشر شد، اعداد در برابر اهداف، ستون‌های جامانده و ۳ حرکت بعدی برای یوتیوب + X.' },
    { key: 'idea_backlog', code: 'REFRESH_IDEA_BACKLOG', name: 'تازه‌سازی بانک ایده', desc: 'بانک CTR بالا را دوباره امتیاز بده (≥ ۵ ایدهٔ باز، ۵۰/۵۰ ترند + همیشه‌سبز) و ۳ اسلات بعدی را پیشنهاد بده.' },
    { key: 'ab_review', code: 'AB_EXPERIMENT_REVIEW', name: 'بازبینی A/B ۷۲ساعته', desc: 'نسخه‌های تامبنیل × تیتر پایلوت #۱ را با CTR ≥ ۶٪ و نگهداشت ۳۰ثانیه ≥ ۷۰٪ بسنج.' },
    { key: 'directive', code: 'DUAL_PLATFORM_BRIEF', name: 'ابلاغ به همهٔ ۳۲ ایجنت', desc: 'همهٔ ۳۲ ایجنت را با فرمان دوپلتفرمی یوتیوب + X، بانک ایده و مرزهای تعامل دوباره توجیه کن.' }
  ];

  function liveBridgeCard() {
    var d = LIVE.data || {};
    var meta = d.meta || {};
    var srcLabel = LIVE.source === 'network' ? 'دریافت زنده از گیت‌هاب' : (LIVE.error ? 'آفلاین — نسخهٔ داخلی data.js' : 'نسخهٔ همراه data.js (پیش از دریافت)');
    return [
      '<div class="card">',
      '  <div class="card-kicker">پل دادهٔ زنده · data/live-state.json</div>',
      '  <div class="flex between center wrap gap-8"><div class="card-title">' + ICON.refresh + ' خوراک وضعیت زنده</div><span class="chip ' + (LIVE.source === 'network' ? 'chip-green' : 'chip-gold') + '">' + esc(srcLabel) + '</span></div>',
      '  <p class="card-note mt-8">اپ در هر بار باز شدن، <span class="mono">./data/live-state.json</span> را از گیت‌هاب می‌خواند و KPIها، وضعیت اپیزودها، معماری ۲۰۲۶، اتوماسیون‌ها و لاگ‌ها را تازه می‌کند. اگر آفلاین باشد به نسخهٔ همراه <span class="mono">data.js</span> برمی‌گردد.</p>',
      '  <div class="stat-row mt-12">',
      '    <div class="stat"><span class="sv">' + esc(fa((d.generated_at || '—').slice(0, 16).replace('T', ' '))) + '</span><span class="sl">ساختهٔ live-state</span></div>',
      '    <div class="stat"><span class="sv">' + esc(shortTime(LIVE.fetchedAt)) + '</span><span class="sl">آخرین دریافت</span></div>',
      '    <div class="stat"><span class="sv">' + fa((d.episodes || []).length) + '</span><span class="sl">اپیزود زنده</span></div>',
      '    <div class="stat"><span class="sv">' + fa((d.logs || []).length) + '</span><span class="sl">رویداد زنده</span></div>',
      '  </div>',
      '  <div class="btn-row mt-12">',
      '    <button class="btn btn-sm btn-outline-gold" data-action="refresh-live" type="button">' + ICON.refresh + ' بازخوانی دادهٔ زنده</button>',
      '    <a class="btn btn-sm btn-ghost" href="' + esc(DATA.brand.webRepoUrl || '#') + '/blob/main/public/data/live-state.json" target="_blank" rel="noopener">' + ICON.notion + ' مشاهده/ویرایش live-state.json در گیت‌هاب</a>',
      '  </div>',
      '  <p class="small faint mt-8">برای به‌روزرسانی از طرف آسرا: کافی است <span class="mono">public/data/live-state.json</span> در مخزن <span class="mono">YUSUF1400/ascent-and-ashes-web</span> ویرایش و commit شود؛ GitHub Actions خودکار دیپلوی می‌کند و اپ در بار بعدی همان را نشان می‌دهد.</p>',
      '</div>'
    ].join('\n');
  }

  function renderSync() {
    var cmds = QUICK_CMDS.map(function (c) {
      var preview = quickCommand(c.key).split('\n').slice(2, 5).join('\n');
      return [
        '<div class="cmd-card">',
        '  <div class="cmd-top"><span class="cmd-code">' + c.code + '</span><button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="' + c.key + '" type="button">' + ICON.copy + ' کپی دستور</button></div>',
        '  <div class="cmd-name">' + esc(c.name) + '</div>',
        '  <div class="cmd-desc">' + esc(c.desc) + '</div>',
        '  <div class="cmd-preview">' + esc(preview) + '…</div>',
        '</div>'
      ].join('');
    }).join('');

    var logRows = (state.sync.log || []).map(function (l) {
      return '<div class="sync-log-row"><span class="t">' + esc(shortTime(l.at)) + '</span><span class="k">' + esc(l.kind) + '</span><span class="v">' + esc(l.label) + '</span></div>';
    }).join('') || '<p class="small faint">هنوز فعالیت همگام‌سازی نداری. کپی کردن دستور یا خروجی وضعیت اینجا ثبت می‌شود.</p>';

    var importPreview = '';
    if (ui.pendingImport) {
      var inc = ui.pendingImport.state;
      var meta = ui.pendingImport.meta;
      importPreview = [
        '<div class="callout good mt-12">',
        '  <strong>آمادهٔ ورود:</strong> ' + esc(meta.name || 'فایل') + ' · ذخیرهٔ ' + esc(shortTime(inc.savedAt)) + '<br>',
        '  ' + fa(inc.episodes.length) + ' اپیزود · ' + num(inc.kpis.subscribers) + ' سابسکرایبر · ' + num(inc.kpis.watchHours) + ' ساعت تماشا · هفتهٔ ' + fa((inc.ui && inc.ui.roadmapWeek) ? inc.ui.roadmapWeek : 1) + ' · مسیر ' + esc(inc.payout.chosenPath || 'تعیین‌نشده'),
        '  <div class="btn-row mt-8"><button class="btn btn-sm btn-gold" data-action="apply-import" type="button">اعمال ورود (جایگزینی وضعیت محلی)</button><button class="btn btn-sm btn-ghost" data-action="cancel-import" type="button">انصراف</button></div>',
        '</div>'
      ].join('');
    }

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">پل اتصال مغز · همگام‌سازی</div><h1>همگام‌سازی آسرا</h1>',
      '  <p class="lede">دو مسیر صادقانه این PWA مستقل را به آسرا در چت Pickle وصل می‌کند: دستورهای کلیپ‌بورد و فایل وضعیت JSON — به‌علاوهٔ خوراک زندهٔ <span class="mono">data/live-state.json</span> که اپ در هر بار باز شدن از گیت‌هاب می‌خواند.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-gold" data-action="export-state" type="button">' + ICON.download + ' خروجی ' + STATE_FILE + '</button><button class="btn btn-sm btn-ghost" data-action="pick-import" type="button">' + ICON.upload + ' ورود وضعیت</button></div>',
      '</div>',

      '<div class="callout">',
      '  <strong>این پل چطور کار می‌کند — یک بار بخوان.</strong> این سایت یک PWA استاتیک است، پس نمی‌تواند مستقیم APIهای داخلی Pickle را صدا بزند. ',
      '  <strong>مسیر ۱ · کپی دستور برای آسرا:</strong> هر دکمهٔ «کپی دستور…» یک دستور ساخت‌یافته و تمیز در کلیپ‌بورد می‌گذارد — همان را در چت Pickle بچسبان تا آسرا با تمام زمینه اجرایش کند. ',
      '  <strong>مسیر ۲ · همگام‌سازی وضعیت:</strong> <span class="mono">' + STATE_FILE + '</span> را از اینجا خروجی بگیر و به آسرا بده، یا عکس لحظه‌ای به‌روزشده‌ای را که آسرا می‌دهد وارد کن — ویرایش‌های محلی تا وقتی خروجی نگیری در همین مرورگر می‌مانند. ',
      '  <strong>مسیر ۳ · خوراک زنده:</strong> <span class="mono">data/live-state.json</span> در گیت‌هاب؛ اپ در هر بار باز شدن همان را می‌خواند و KPIها، وضعیت اپیزودها، معماری ۲۰۲۶ و لاگ‌ها را زنده نشان می‌دهد. ',
      '  <strong>اجرای مستقیم زنده</strong> (اجرای ایجنت‌ها، رندر ویدیو، آپلود، نوشتن در Notion) داخل <strong>مینی‌اپ Pickle «استودیو Ascent &amp; Ashes»</strong> انجام می‌شود که به بک‌اند ورک‌اسپیس وصل است. این اپ کابین برنامه‌ریزی، پیگیری و همگام‌سازی توست.',
      '  <div class="btn-row mt-12"><button class="btn btn-sm btn-outline-gold" data-action="copy-state-brief" type="button">' + ICON.copy + ' کپی خلاصهٔ وضعیت برای آسرا</button><button class="btn btn-sm btn-ghost" data-action="copy-json" type="button">' + ICON.copy + ' کپی JSON وضعیت</button></div>',
      '</div>',

      '<section class="section">',
      '  ' + liveBridgeCard(),
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">مسیر ۱ · دستورهای کلیپ‌بورد</div><h2>دستورهای یک‌کلیکی برای آسرا</h2><p class="sub">هر دکمه یک بلوک ASRA COMMAND ساخت‌یافته کپی می‌کند. در چت Pickle بچسبان؛ هر دستور مهر وضعیت فعلی و زمینهٔ اپیزود را همراه دارد.</p></div></div>',
      '  <div class="cmd-grid">' + cmds + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">مسیر ۲ · فایل وضعیت</div><h2>همگام‌سازی وضعیت — ' + STATE_FILE + '</h2><p class="sub">ویرایش‌های محلی را برای آسرا خروجی بگیر، یا عکس لحظه‌ای تازه را از آسرا وارد کن. ورود، وضعیت محلی همین مرورگر را جایگزین می‌کند (همهٔ فایل پیش از اعمال اعتبارسنجی می‌شود).</p></div></div>',
      '  <div class="sync-cols">',
      '    <div class="card">',
      '      <div class="card-kicker">خروجی · وب‌اپ → آسرا</div>',
      '      <div class="card-title">' + ICON.download + ' دانلود عکس لحظه‌ای وضعیت</div>',
      '      <p class="card-note mt-8"><span class="mono">' + STATE_FILE + '</span> را با KPIها، اپیزودها، مراحل، دروازه‌های QA، نقشه ۱۳ هفته، وضعیت ایجنت‌ها و ردیاب پرداخت می‌نویسد. فایل را در چت Pickle برای آسرا بفرست یا خلاصهٔ وضعیت را بچسبان.</p>',
      '      <div class="btn-row mt-12"><button class="btn btn-gold" data-action="export-state" type="button">' + ICON.download + ' خروجی ' + STATE_FILE + '</button><button class="btn btn-outline-gold" data-action="copy-json" type="button">' + ICON.copy + ' کپی JSON</button><button class="btn btn-ghost" data-action="copy-state-brief" type="button">' + ICON.copy + ' کپی خلاصهٔ وضعیت</button></div>',
      '      <hr class="hr">',
      '      <div class="stat-row">',
      '        <div class="stat"><span class="sv">' + fa(state.episodes.length) + '</span><span class="sl">اپیزود</span></div>',
      '        <div class="stat"><span class="sv">' + fa((JSON.stringify(state).length / 1024).toFixed(1)) + ' کیلوبایت</span><span class="sl">حجم وضعیت</span></div>',
      '        <div class="stat"><span class="sv">' + (state.sync.lastExportAt ? esc(shortTime(state.sync.lastExportAt)) : '—') + '</span><span class="sl">آخرین خروجی</span></div>',
      '        <div class="stat"><span class="sv">' + (state.sync.lastImportAt ? esc(shortTime(state.sync.lastImportAt)) : '—') + '</span><span class="sl">آخرین ورود</span></div>',
      '      </div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="card-kicker">ورود · آسرا → وب‌اپ</div>',
      '      <div class="card-title">' + ICON.upload + ' ورود عکس لحظه‌ای وضعیت</div>',
      '      <p class="card-note mt-8"><span class="mono">' + STATE_FILE + '</span> به‌روزشده توسط آسرا (یا هر خروجی قبلی) را رها کن. خلاصه‌ای می‌بینی و پیش از جایگزینی تأیید می‌کنی.</p>',
      '      <label class="dropzone mt-12" for="import-file" id="dropzone"><strong>' + STATE_FILE + ' را انتخاب کن</strong> یا اینجا رها کن<br><span class="mono small">.json · پیش از اعمال اعتبارسنجی می‌شود</span><input id="import-file" type="file" accept="application/json,.json" hidden data-change="import-file"></label>',
      importPreview,
      '      <hr class="hr">',
      '      <div class="flex between center wrap gap-8"><span class="small muted">این دستگاه را به وضعیت بذر ۲۹ دسامبر ۲۰۲۶ برگردان (پس از تأیید برگشت‌ناپذیر است).</span><button class="btn btn-sm ' + (ui.pendingConfirm === 'reset-state' ? 'btn-ember' : 'btn-danger') + '" data-action="reset-state" type="button">' + (ui.pendingConfirm === 'reset-state' ? 'برای تأیید بازنشانی دوباره کلیک کن' : 'بازنشانی به پیش‌فرض‌ها') + '</button></div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">فعالیت</div><h2>لاگ همگام‌سازی</h2></div><div class="right"><button class="btn btn-xs btn-ghost" data-action="clear-sync-log" type="button">پاک کردن لاگ</button></div></div>',
      '  <div class="card"><div class="sync-log" id="sync-log">' + logRows + '</div></div>',
      '</section>',

      '<section class="section">',
      '  <div class="grid grid-3">',
      '    <div class="card"><div class="card-kicker">قدم ۱</div><div class="card-title">اینجا کار کن</div><p class="card-note mt-8">KPIها را به‌روز کن، مراحل اپیزود را تیک بزن، QA-31 را دروازه‌گذاری کن، هفته و پیشرفت پرداخت را ثبت کن. همه‌چیز فوری روی همین دستگاه (localStorage) ذخیره می‌شود و آفلاین کار می‌کند.</p></div>',
      '    <div class="card"><div class="card-kicker">قدم ۲</div><div class="card-title">برای آسرا بفرست</div><p class="card-note mt-8"><span class="mono">' + STATE_FILE + '</span> را خروجی بگیر یا یک دستور / خلاصهٔ وضعیت را کپی کن و در چت Pickle بچسبان. آسرا می‌خواند و در ورک‌اسپیس اجرا می‌کند.</p></div>',
      '    <div class="card"><div class="card-kicker">قدم ۳</div><div class="card-title">به‌روزرسانی‌ها را برگردان</div><p class="card-note mt-8">عکس لحظه‌ای برگشتی آسرا را وارد کن تا مراحل جدید اپیزود، احکام QA و KPIها را اینجا ببینی — یا زنده در مینی‌اپ Pickle «استودیو Ascent &amp; Ashes» تماشا کن.</p></div>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ export / import */
  function exportPayload() {
    var payload = clone(state);
    payload.savedAt = nowIso();
    payload.exportMeta = { app: 'ascent-and-ashes-web', schema: 2, exportedAt: nowIso(), source: 'PWA پایهٔ مستقل · همگام‌سازی آسرا' };
    return payload;
  }
  function exportState() {
    var payload = exportPayload();
    var text = JSON.stringify(payload, null, 2);
    try {
      var blob = new Blob([text], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = STATE_FILE;
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
    } catch (e) { toast('دانلود ناموفق: ' + e.message, true); }
    state.sync.lastExportAt = nowIso();
    logSync('export', STATE_FILE + ' دانلود شد (' + fa((text.length / 1024).toFixed(1)) + ' کیلوبایت)');
    save();
    toast('خروجی گرفته شد: ' + STATE_FILE);
    render();
  }
  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('فایل خیلی بزرگ است (حداکثر ۲ مگابایت)', true); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(String(reader.result));
        if (!raw || typeof raw !== 'object' || !raw.kpis || !Array.isArray(raw.episodes) || !raw.payout) {
          toast('فایل معتبر ascent-ashes-state.json نیست', true);
          return;
        }
        var base = defaultState();
        var merged = mergeDeep(base, raw);
        if (!merged.episodes.length) merged.episodes = base.episodes;
        merged.episodes.forEach(function (ep) {
          ep.qa = ep.qa || {}; ep.stages = ep.stages || {};
          DATA.checks.forEach(function (c) { if (typeof ep.qa[c.id] !== 'boolean') ep.qa[c.id] = false; });
          STAGES.forEach(function (s) { if (typeof ep.stages[s.id] !== 'boolean') ep.stages[s.id] = false; });
        });
        ui.pendingImport = { state: merged, meta: { name: file.name, size: file.size } };
        toast('عکس لحظه‌ای بارگذاری شد — بازبینی و اعمال کن');
        render();
      } catch (e) {
        toast('تجزیهٔ JSON ممکن نشد: ' + e.message, true);
      }
    };
    reader.onerror = function () { toast('خواندن فایل ممکن نشد', true); };
    reader.readAsText(file);
  }
  function applyImport() {
    if (!ui.pendingImport) return;
    state = ui.pendingImport.state;
    state.sync.lastImportAt = nowIso();
    logSync('import', (ui.pendingImport.meta.name || STATE_FILE) + ' اعمال شد · ' + fa(state.episodes.length) + ' اپیزود');
    ui.pendingImport = null;
    save();
    toast('وضعیت از ' + STATE_FILE + ' وارد شد');
    render();
  }

  /* ------------------------------------------------------------------ events */
  function handleAction(action, el) {
    var epId, ep;
    switch (action) {
      case 'goto': goto(el.dataset.route); break;
      case 'refresh-live': refreshLive(true); break;
      case 'toggle-kpi-edit': ui.kpiEdit = !ui.kpiEdit; render(); break;
      case 'agent-dept': ui.agentDept = el.dataset.dept; render(); break;
      case 'agent-tier': ui.agentTier = el.dataset.tier; render(); break;
      case 'filter-dept': ui.agentDept = (ui.agentDept === el.dataset.dept ? 'all' : el.dataset.dept); render(); setTimeout(function () { var d = document.getElementById('directory'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); break;
      case 'toggle-leads': ui.agentLeadsOnly = !ui.agentLeadsOnly; render(); break;
      case 'toggle-veto': ui.agentVetoOnly = !ui.agentVetoOnly; render(); break;
      case 'reset-agent-filters': ui.agentDept = 'all'; ui.agentTier = 'all'; ui.agentSearch = ''; ui.agentLeadsOnly = false; ui.agentVetoOnly = false; render(); break;
      case 'cycle-agent': {
        var cur = agentStatus(el.dataset.agent);
        var nxt = cur === 'active' ? 'focus' : cur === 'focus' ? 'standby' : 'active';
        state.agents[el.dataset.agent] = nxt;
        commit();
        break;
      }
      case 'copy-command': {
        var cmd = '';
        var label = '';
        var kind = el.dataset.cmd;
        if (kind === 'agent_assign') { cmd = agentCommand(el.dataset.agent); label = 'AGENT → ' + el.dataset.agent; }
        else if (kind === 'ep_render' || kind === 'ep_qa' || kind === 'ep_upload' || kind === 'ep_xpromo' || kind === 'ep_notion') {
          ep = getEp(el.dataset.ep);
          if (!ep) return;
          cmd = episodeCommand(kind.replace('ep_', ''), ep);
          label = kind.toUpperCase() + ' · ' + ep.code;
        } else {
          cmd = quickCommand(kind);
          label = kind.toUpperCase().replace(/_/g, ' ');
        }
        copyText(cmd).then(function (ok) {
          if (ok) {
            state.sync.lastCommandAt = nowIso();
            logSync('command', label + ' در کلیپ‌بورد کپی شد');
            save();
            toast('دستور کپی شد — آن را در چت Pickle برای آسرا بچسبان');
            refreshLog();
          } else {
            toast('کلیپ‌بورد توسط مرورگر مسدود شد — از «کپی JSON وضعیت» در تب همگام‌سازی استفاده کن', true);
          }
        });
        break;
      }
      case 'copy-state-brief': copyText(stateBrief()).then(function (ok) { toast(ok ? 'خلاصهٔ وضعیت کپی شد — در چت Pickle بچسبان' : 'کلیپ‌بورد مسدود شد', !ok); if (ok) { logSync('brief', 'خلاصهٔ وضعیت کپی شد'); save(); refreshLog(); } }); break;
      case 'copy-json': copyText(JSON.stringify(exportPayload(), null, 2)).then(function (ok) { toast(ok ? 'JSON وضعیت کپی شد' : 'کلیپ‌بورد مسدود شد', !ok); if (ok) { logSync('json', 'JSON وضعیت کپی شد'); save(); refreshLog(); } }); break;
      case 'export-state': exportState(); break;
      case 'pick-import': { var fi = document.getElementById('import-file'); if (fi) fi.click(); break; }
      case 'apply-import': applyImport(); break;
      case 'cancel-import': ui.pendingImport = null; render(); break;
      case 'reset-state': {
        if (ui.pendingConfirm !== 'reset-state') {
          ui.pendingConfirm = 'reset-state';
          render();
          setTimeout(function () { if (ui.pendingConfirm === 'reset-state') { ui.pendingConfirm = null; if (ui.route === 'sync') render(); } }, 5000);
        } else {
          ui.pendingConfirm = null;
          state = defaultState();
          save();
          toast('وضعیت به عکس لحظه‌ای بذر برگشت');
          render();
        }
        break;
      }
      case 'clear-sync-log': state.sync.log = []; save(); render(); break;
      case 'pipeline-view': state.ui.pipelineView = el.dataset.view; save(); render(); break;
      case 'toggle-stage': {
        ep = getEp(el.dataset.ep);
        if (!ep) return;
        ep.stages[el.dataset.stage] = !ep.stages[el.dataset.stage];
        commit();
        break;
      }
      case 'new-episode': openEpisodeModal(null); break;
      case 'edit-episode': openEpisodeModal(el.dataset.ep); break;
      case 'save-episode': saveEpisodeFromModal(); break;
      case 'delete-episode': deleteEditingEpisode(); break;
      case 'close-modal': closeModal(); break;
      case 'set-qa-episode': state.ui.qaEpisode = el.dataset.ep; save(); render(); break;
      case 'toggle-qa': {
        ep = getEp(state.ui.qaEpisode);
        if (!ep) return;
        ep.qa[el.dataset.check] = !ep.qa[el.dataset.check];
        commit();
        break;
      }
      case 'qa-mark-all': ep = getEp(el.dataset.ep); if (!ep) return; DATA.checks.forEach(function (c) { ep.qa[c.id] = true; }); toast(ep.code + ' — دروازهٔ QA روی ۱۵/۱۵ تنظیم شد'); commit(); break;
      case 'qa-reset': ep = getEp(el.dataset.ep); if (!ep) return; DATA.checks.forEach(function (c) { ep.qa[c.id] = false; }); toast(ep.code + ' — دروازهٔ QA بازنشانی شد'); commit(); break;
      case 'set-week': state.ui.roadmapWeek = parseInt(el.dataset.week, 10); save(); render(); break;
      case 'toggle-pillar': {
        var wk = weekData(parseInt(el.dataset.week, 10));
        wk.pillars[el.dataset.pillar] = !wk.pillars[el.dataset.pillar];
        commit();
        break;
      }
      case 'toggle-adsense': state.payout.adsenseLinked = !state.payout.adsenseLinked; commit(); break;
      case 'toggle-payout': {
        var g = el.dataset.group, key = el.dataset.key;
        if (!state.payout[g]) state.payout[g] = {};
        state.payout[g][key] = !state.payout[g][key];
        commit();
        break;
      }
      case 'toggle-preflight': {
        var idx = parseInt(el.dataset.key, 10);
        state.payout.preflight[idx] = !state.payout.preflight[idx];
        commit();
        break;
      }
      case 'choose-path': state.payout.chosenPath = (state.payout.chosenPath === el.dataset.path ? '' : el.dataset.path); commit(); break;
      case 'add-ledger': {
        var date = (document.getElementById('lg-date') || {}).value || '';
        var usd = parseFloat((document.getElementById('lg-usd') || {}).value);
        var rate = parseFloat((document.getElementById('lg-rate') || {}).value);
        var fee = parseFloat((document.getElementById('lg-fee') || {}).value) || 0;
        if (!date || !(usd > 0) || !(rate > 0)) { toast('تاریخ، مبلغ دلار و نرخ ارز را وارد کن', true); break; }
        if (!Array.isArray(state.payout.ledger)) state.payout.ledger = [];
        state.payout.ledger.push({ date: date, usd: usd, rate: rate, fee: fee });
        commit();
        toast('تبدیل ثبت شد');
        break;
      }
      case 'del-ledger': {
        var li = parseInt(el.dataset.idx, 10);
        state.payout.ledger.splice(li, 1);
        commit();
        break;
      }
      default: break;
    }
  }

  function refreshLog() {
    var logEl = document.getElementById('sync-log');
    if (!logEl) return;
    var rows = state.sync.log.map(function (l) { return '<div class="sync-log-row"><span class="t">' + esc(shortTime(l.at)) + '</span><span class="k">' + esc(l.kind) + '</span><span class="v">' + esc(l.label) + '</span></div>'; }).join('');
    logEl.innerHTML = rows || '<p class="small faint">هنوز فعالیت همگام‌سازی نداری. کپی کردن دستور یا خروجی وضعیت اینجا ثبت می‌شود.</p>';
  }

  document.addEventListener('click', function (e) {
    var overlay = e.target.closest ? e.target.closest('[data-modal-overlay]') : null;
    if (overlay && e.target === overlay) { closeModal(); return; }
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    if (el.dataset.action === 'toggle-qa') {
      if (e.target.closest('[data-action]') !== el) return;
    }
    handleAction(el.dataset.action, el);
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.change === 'kpi') {
      var field = el.dataset.field;
      var val = Math.max(0, parseInt(el.value, 10) || 0);
      state.kpis[field] = val;
      commit();
    } else if (el.dataset.change === 'ep-status') {
      var ep = getEp(el.dataset.ep);
      if (ep) { ep.status = el.value; commit(); }
    } else if (el.dataset.change === 'week-field') {
      var wk = weekData(parseInt(el.dataset.week, 10));
      wk[el.dataset.field] = Math.max(0, parseInt(el.value, 10) || 0);
      commit();
    } else if (el.dataset.change === 'mcn-decision') {
      state.payout.mcn[el.dataset.name] = el.value; commit();
    } else if (el.dataset.change === 'mcn-note') {
      state.payout.mcnNotes[el.dataset.name] = el.value; save();
    } else if (el.dataset.change === 'import-file') {
      if (el.files && el.files[0]) handleImportFile(el.files[0]);
    }
  });

  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.input === 'agent-search') {
      ui.agentSearch = el.value;
      updateAgentResults();
      var cnt = document.getElementById('agent-count');
      if (cnt) cnt.textContent = 'نمایش ' + fa(DATA.agents.filter(agentMatches).length) + ' از ' + fa(DATA.agents.length) + ' ایجنت';
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var mr = document.getElementById('modal-root');
      if (mr && mr.innerHTML.trim()) closeModal();
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.dataset && e.target.dataset.action === 'toggle-qa') {
      e.preventDefault();
      handleAction('toggle-qa', e.target);
    }
  });

  // drag & drop import
  document.addEventListener('dragover', function (e) {
    var dz = e.target.closest ? e.target.closest('#dropzone') : null;
    if (dz) { e.preventDefault(); dz.classList.add('drag'); }
  });
  document.addEventListener('dragleave', function (e) {
    var dz = e.target.closest ? e.target.closest('#dropzone') : null;
    if (dz) dz.classList.remove('drag');
  });
  document.addEventListener('drop', function (e) {
    var dz = e.target.closest ? e.target.closest('#dropzone') : null;
    if (dz) {
      e.preventDefault(); dz.classList.remove('drag');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) handleImportFile(e.dataTransfer.files[0]);
    }
  });

  /* ------------------------------------------------------------------ clock & countdowns */
  function tickCountdowns() {
    var els = document.querySelectorAll('[data-cd-ms]');
    for (var i = 0; i < els.length; i++) {
      var ms = parseInt(els[i].getAttribute('data-cd-ms'), 10);
      if (!ms) continue;
      var c = countdownText(ms);
      els[i].textContent = c.text;
      els[i].classList.toggle('is-passed', c.passed);
      els[i].classList.toggle('is-soon', c.soon);
    }
  }
  function tickClock() {
    var el = document.getElementById('clock-text');
    if (!el) return;
    try {
      el.textContent = new Intl.DateTimeFormat('fa-IR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tehran' }).format(new Date());
    } catch (e) { el.textContent = fa(new Date().toTimeString().slice(0, 5)); }
  }
  setInterval(function () { if (ui.route === 'overview') tickCountdowns(); }, 1000);
  setInterval(tickClock, 20000);

  /* ------------------------------------------------------------------ PWA install & offline */
  var deferredPrompt = null;
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var btn = document.getElementById('install-btn');
    if (btn && !isStandalone()) btn.hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    var btn = document.getElementById('install-btn');
    if (btn) btn.hidden = true;
    toast('استودیو Ascent & Ashes نصب شد');
  });
  function updateOnlineBar() {
    var bar = document.getElementById('offline-bar');
    if (bar) bar.hidden = navigator.onLine !== false;
  }
  window.addEventListener('online', updateOnlineBar);
  window.addEventListener('offline', updateOnlineBar);

  function initPWA() {
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('./sw.js').catch(function (err) { console.warn('SW registration failed', err); });
      });
    }
    var btn = document.getElementById('install-btn');
    if (btn) {
      if (isStandalone()) btn.hidden = true;
      btn.addEventListener('click', function () {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function (choice) {
            if (choice && choice.outcome === 'accepted') btn.hidden = true;
            deferredPrompt = null;
          }).catch(function () {});
        } else {
          var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
          toast(ios ? 'در iPhone/iPad: Share → Add to Home Screen' : 'از منوی مرورگر → «نصب اپ» یا «افزودن به صفحهٔ اصلی» استفاده کن', false);
        }
      });
    }
  }

  /* ------------------------------------------------------------------ boot */
  var VIEWS = {
    overview: renderOverview,
    agents: renderAgents,
    pipeline: renderPipeline,
    roadmap: renderRoadmap,
    rules: renderRules,
    monetization: renderMonetization,
    sync: renderSync
  };

  window.addEventListener('hashchange', function () {
    ui.kpiEdit = false;
    ui.pendingImport = null;
    render();
    window.scrollTo(0, 0);
  });

  function boot() {
    tickClock();
    updateOnlineBar();
    initPWA();
    // offline fallback first: bundled live snapshot inside data.js
    if (DATA.liveFallback) applyLivePayload(DATA.liveFallback, 'fallback');
    updateSourcePill();
    ui.route = parseRoute();
    if (!location.hash) history.replaceState(null, '', '#/overview');
    render();
    var fb = document.getElementById('footer-build');
    if (fb) fb.textContent = 'PWA v' + fa(APP_VERSION) + ' · آمادهٔ آفلاین · وضعیت محلی · data/live-state.json';
    // live fetch on load: GitHub updates appear immediately; offline falls back to data.js
    refreshLive(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
