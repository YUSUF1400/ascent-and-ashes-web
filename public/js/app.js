/* ==========================================================================
   Ascent & Ashes — Studio HQ · app.js
   Zero-dependency static SPA · localStorage state · JSON export/import
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.AA_DATA;
  var STORAGE_KEY = 'ascent-ashes-state-v1';
  var STATE_FILE = 'ascent-ashes-state.json';
  var APP_VERSION = '1.0.0';

  /* ------------------------------------------------------------------ utils */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Number(n || 0).toLocaleString('en-US'); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pct(v, t) { if (!t) return 0; return Math.max(0, Math.min(100, (Number(v || 0) / t) * 100)); }
  function uid(prefix) { return prefix + '-' + Math.random().toString(36).slice(2, 8); }
  function nowIso() { return new Date().toISOString(); }
  function shortTime(iso) {
    if (!iso) return '—';
    try {
      var d = new Date(iso);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ' · ' +
        d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
    } catch (e) { return iso; }
  }
  function addDaysIso(iso, days) {
    var d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    var d = new Date(iso + 'T12:00:00Z');
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function fmtDateShort(iso) {
    if (!iso) return '—';
    var d = new Date(iso + 'T12:00:00Z');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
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
    { id: 'research', label: 'Research' },
    { id: 'script', label: 'Script' },
    { id: 'qa', label: 'QA-31' },
    { id: 'render', label: 'Render' },
    { id: 'upload', label: 'Upload' },
    { id: 'xpromo', label: 'X Promo' }
  ];

  var STATUS = {
    scheduled: { label: 'Scheduled', color: 'green' },
    ready: { label: 'Package Ready', color: 'gold' },
    queued: { label: 'Queued', color: 'ember' },
    idea: { label: 'Idea', color: 'muted' },
    published: { label: 'Published', color: 'violet' }
  };
  var KANBAN_COLS = ['scheduled', 'ready', 'queued', 'idea', 'published'];

  var TZ_OFFSET = { 'Asia/Tehran': '+03:30', 'America/New_York': '-05:00', 'UTC': '+00:00' };
  var TZ_LABEL = { 'Asia/Tehran': 'Tehran', 'America/New_York': 'ET', 'UTC': 'UTC' };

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
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V5m0 0l-4 4m4-4l4 4M4 19h16"/></svg>'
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
      version: 1,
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
      ui: { pipelineView: 'kanban', roadmapWeek: 1, qaEpisode: 'pilot-01' }
    };
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      var merged = mergeDeep(base, parsed);
      // normalise dynamic maps that mergeDeep would keep from base arrays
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
    catch (e) { toast('Could not save to localStorage: ' + e.message, true); }
  }
  function commit(rerender) { save(); if (rerender !== false) render(); }

  /* ------------------------------------------------------------------ helpers */
  function getDeptName(id) { return DEPTS[id] ? DEPTS[id].name : id; }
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
    var label = q.verdict === 'pass' ? 'QA 15/15 PASS' : q.verdict === 'warn' ? ('QA ' + q.pass + '/15 · warn') : ('QA VETO · ' + q.blockers.length + ' blocker' + (q.blockers.length > 1 ? 's' : ''));
    return '<span class="chip ' + cls + '">' + esc(label) + '</span>';
  }
  function statusChip(status) {
    var m = STATUS[status] || STATUS.idea;
    return '<span class="chip chip-' + m.color + '">' + esc(m.label) + '</span>';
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
    if (!ep.publishDate) return 'No publish date';
    return fmtDate(ep.publishDate) + (ep.publishTime ? ' · ' + ep.publishTime + ' ' + (TZ_LABEL[ep.publishTz] || ep.publishTz || '') : '');
  }
  function countdownText(ms) {
    var diff = ms - Date.now();
    if (diff <= 0) return { passed: true, text: 'Window reached — verify in Studio', soon: false, live: true };
    var s = Math.floor(diff / 1000);
    var d = Math.floor(s / 86400); s -= d * 86400;
    var h = Math.floor(s / 3600); s -= h * 3600;
    var m = Math.floor(s / 60); s -= m * 60;
    var txt = d > 0 ? ('T− ' + d + 'd ' + String(h).padStart(2, '0') + 'h ' + String(m).padStart(2, '0') + 'm')
      : ('T− ' + String(h).padStart(2, '0') + 'h ' + String(m).padStart(2, '0') + 'm ' + String(s).padStart(2, '0') + 's');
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

  /* ------------------------------------------------------------------ command builder (Asra Brain Sync) */
  function stateStamp() {
    return 'ascent-ashes-web state v' + state.version + ' · saved ' + shortTime(state.savedAt);
  }
  function stageLine(ep) {
    return STAGES.map(function (s) { return s.label.toLowerCase().replace('-', '') + (ep.stages[s.id] ? ' ✓' : ' ○'); }).join(' · ');
  }
  function packagePath(ep) {
    return ep.id.indexOf('pilot') === 0 ? 'content/' + ep.id : 'new package → content/' + ep.id;
  }
  function epBrief(ep) {
    return ep.code + ' — ' + ep.title;
  }
  function episodeCommand(kind, ep) {
    var q = qaVerdict(ep);
    var head = ['# ASRA COMMAND · Ascent & Ashes Studio HQ', ''];
    var lines = [];
    if (kind === 'render') {
      lines = [
        'ACTION: START_RENDER',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'PACKAGE: ' + packagePath(ep),
        'STAGES: ' + stageLine(ep),
        'QA-31 GATE: ' + q.pass + '/15' + (q.blockers.length ? ' · BLOCKED (' + q.blockers.join(', ') + ')' : ' PASS'),
        'PUBLISH TARGET: ' + (ep.publishDate ? publishLabel(ep) : 'not set'),
        'REQUEST: Render this episode from its production package through the 6-stage pipeline. QA-31 must stay 15/15 before upload. Report output paths, then update Notion HQ and the pipeline JSON.'
      ];
    } else if (kind === 'qa') {
      lines = [
        'ACTION: QA31_AUDIT',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'CURRENT GATE: ' + q.pass + '/15',
        'PENDING CHECKS: ' + ((q.blockers.concat(q.warnings)).join(', ') || 'none'),
        'REQUEST: Run the 15-check YouTube policy & quality audit (YT-01 … YT-15) on this episode. Every blocker vetoes release. Return pass/fail per check with the exact fix for each failure, then update the QA gate in ascent-ashes-state.json and Notion.'
      ];
    } else if (kind === 'upload') {
      lines = [
        'ACTION: SCHEDULE_UPLOAD',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'PUBLISH TARGET: ' + (ep.publishDate ? publishLabel(ep) : 'not set'),
        'LONG-FORM URL: ' + (ep.longUrl || '—'),
        'SHORT URL: ' + (ep.shortUrl || '—'),
        'REQUEST: Schedule/upload this episode in YouTube Studio: title + description + 3–5 hashtags on the last line, thumbnail, altered/synthetic disclosure checkbox, first-hour pinned discussion question and binge-loop end screen. Confirm what was saved and return the live links.'
      ];
    } else if (kind === 'xpromo') {
      lines = [
        'ACTION: X_PROMO_PACK',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'LONG-FORM URL: ' + (ep.longUrl || '—'),
        'SHORT URL: ' + (ep.shortUrl || '—'),
        'REQUEST: Prepare the X promo pack for this episode: 1 main post + a 3-post thread, and 5 value-adding organic reply targets (max 8/day/platform, 100% unique, link only when asked, mention @AscentAndAshes by name, disclose affiliation, promotional replies under 1 in 5). Run it past QA-31 anti-spam guardrails before posting and log it.'
      ];
    } else if (kind === 'notion') {
      lines = [
        'ACTION: SYNC_NOTION_HQ',
        'EPISODE: ' + epBrief(ep),
        'EPISODE_ID: ' + ep.id,
        'STATUS: ' + (STATUS[ep.status] ? STATUS[ep.status].label : ep.status),
        'STAGES: ' + stageLine(ep),
        'QA-31: ' + q.pass + '/15',
        'REQUEST: Sync this episode to Notion HQ — Company HQ page, Content Pipeline database and (if QA or payout changed) the Monetization page. Report the updated page URLs.'
      ];
    }
    return head.concat(lines, ['STATE: ' + stateStamp()]).join('\n');
  }

  function shortlist() {
    return state.episodes.filter(function (e) { return e.status !== 'idea'; });
  }
  function quickCommand(key) {
    var head = ['# ASRA COMMAND · Ascent & Ashes Studio HQ', ''];
    var lines = [];
    if (key === 'start_render') {
      var ep = getEp('pilot-02') || state.episodes.filter(function (e) { return e.status === 'ready'; })[0] || state.episodes[0];
      return episodeCommand('render', ep);
    }
    if (key === 'qa_audit') {
      lines.push('ACTION: QA31_AUDIT_ALL');
      shortlist().forEach(function (e) {
        var q = qaVerdict(e);
        lines.push('EPISODE: ' + e.code + ' [' + e.status + '] · QA ' + q.pass + '/15' + (q.blockers.length ? ' · BLOCKERS ' + q.blockers.join(',') : '') + (q.warnings.length ? ' · WARN ' + q.warnings.join(',') : ''));
      });
      lines.push('REQUEST: Audit every active episode against the 15-check YouTube policy gate (YT-01 … YT-15). Lead with blockers and the exact fix for each; exercise QA-31\'s binding VETO on any release with an open blocker. Update the QA gates in ascent-ashes-state.json and Notion.');
    } else if (key === 'x_promo') {
      lines.push('ACTION: X_PROMO_UPDATE');
      shortlist().forEach(function (e) {
        lines.push('EPISODE: ' + e.code + ' [' + e.status + '] · ' + e.title + ' · ' + (e.longUrl || 'no link yet'));
      });
      lines.push('REQUEST: Update the X promo for every scheduled episode: main post + thread, plus 5 organic reply targets that add real value (max 8/day/platform, 100% unique, link only when asked, mention @AscentAndAshes, disclose affiliation). QA-31 reviews the engagement log before anything is posted.');
    } else if (key === 'notion_sync') {
      var qaPass = state.episodes.filter(function (e) { return qaVerdict(e).verdict === 'pass'; }).length;
      lines.push('ACTION: SYNC_NOTION_HQ');
      lines.push('KPIS: ' + num(state.kpis.subscribers) + '/1,000 subscribers · ' + num(state.kpis.watchHours) + '/4,000 watch hours · ' + num(state.kpis.shortsViews) + ' Shorts views (90d) · ' + num(state.kpis.videosPublished) + '/25 long-form published · ' + num(state.kpis.xFollowers) + ' X followers');
      state.episodes.forEach(function (e) { lines.push('EPISODE: ' + e.code + ' · ' + e.title + ' · ' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + ' · stages ' + stageCount(e) + '/6 · QA ' + qaVerdict(e).pass + '/15'); });
      lines.push('ROADMAP: Day ' + dayOfSprint() + '/90 · Week ' + currentWeek() + ' of 13 · ' + qaPass + ' episodes QA-passed');
      lines.push('REQUEST: Sync the Notion HQ — Company HQ page, AI Agents DB, Content Pipeline DB and Monetization & Payout page — with this state. Update statuses, KPIs and QA results; report the page URLs.');
    } else if (key === 'weekly_report') {
      var w = currentWeek(), wd = weekData(w), wdates = weekDates(w);
      var pillarsDone = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
      lines.push('ACTION: WEEKLY_GROWTH_REPORT');
      lines.push('WEEK: ' + w + ' of 13 (' + fmtDateShort(wdates.start) + ' – ' + fmtDateShort(wdates.end) + ') · Day ' + dayOfSprint() + ' of 90');
      lines.push('ACTUALS: long-form ' + (wd.longform || 0) + '/3 · Shorts ' + (wd.shorts || 0) + '/2 · pillars ' + pillarsDone + '/5 · new subs ' + (wd.subs || 0) + ' · watch hours ' + (wd.hours || 0));
      lines.push('KPIS: ' + num(state.kpis.subscribers) + '/1,000 subs · ' + num(state.kpis.watchHours) + '/4,000 hrs · ' + num(state.kpis.shortsViews) + ' Shorts views · ' + num(state.kpis.videosPublished) + '/25 long-form');
      lines.push('REQUEST: Write the weekly YouTube + X growth report: what shipped this week, numbers vs targets (CTR ≥6%, 30s retention ≥70%, AVD ≥45%), which weekly pillars were missed, X reach and engagement, and the 3 highest-leverage actions for next week.');
    } else if (key === 'idea_backlog') {
      lines.push('ACTION: REFRESH_IDEA_BACKLOG');
      state.episodes.filter(function (e) { return e.status === 'idea' || e.status === 'queued'; }).forEach(function (e) { lines.push('OPEN IDEA: ' + e.title + ' · ' + (e.subject || '') + ' · ' + (STATUS[e.status] ? STATUS[e.status].label : e.status)); });
      lines.push('REQUIREMENT: at least 5 scored open ideas · 50/50 trend + evergreen · every department lead contributes one idea per week.');
      lines.push('REQUEST: Refresh the high-CTR idea backlog (content/ideas/backlog.md). Score each idea on demand, CTR potential, originality and source depth; propose the next 3 slots and update Notion.');
    } else if (key === 'ab_review') {
      lines.push('ACTION: AB_EXPERIMENT_REVIEW');
      lines.push('EXPERIMENT: Pilot #01 — The AI Startup That Turned Down a $10 Billion Valuation · thumbnail T-A "HE SAID NO" vs T-B / T-C × 3 title variants · 72-hour window');
      lines.push('TARGETS: CTR ≥ 6% · 30-second retention ≥ 70% · AVD ≥ 45%');
      lines.push('REQUEST: Review the 72h A/B results for Pilot #01 in YouTube Studio, compare variants against the targets, recommend the winning thumbnail + title (or continue the test), and log the result in Notion and the experiments block.');
    } else if (key === 'directive') {
      lines.push('ACTION: DUAL_PLATFORM_DIRECTIVE_BRIEF');
      lines.push('DIRECTIVE: dual-platform-growth-2026-12-29 — ' + DATA.directive.statement);
      lines.push('GUARDRAILS: ' + DATA.directive.guardrails.join(' · '));
      lines.push('REQUEST: Brief all 32 agents on the company-wide directive: every deliverable must state how it grows BOTH YouTube (@AscentAndAshes) and X (@AscentAndAshes). Return a one-line plan per department, confirm the weekly idea backlog (≥5 scored ideas) and the organic engagement guardrails.');
    } else if (key === 'mcn_due_diligence') {
      lines.push('ACTION: MCN_DUE_DILIGENCE');
      var picked = [];
      Object.keys(state.payout.mcn || {}).forEach(function (n) { if (state.payout.mcn[n] === 'shortlist' || state.payout.mcn[n] === 'contacted') picked.push(n + (state.payout.mcnNotes && state.payout.mcnNotes[n] ? ' (' + state.payout.mcnNotes[n] + ')' : '')); });
      lines.push('OPTIONS: ' + (picked.length ? picked.join(' ; ') : DATA.payout.mcn.join(', ')));
      lines.push('CURRENT PATH: ' + (state.payout.chosenPath || 'undecided') + ' · trusted-contact AdSense (Path A) vs vetted MCN (Path B)');
      lines.push('REQUEST: Research and vet the shortlisted MCN / payout intermediaries: legal entity and registry check, ownership, revenue share (industry 10–30%), payout schedule and minimum, references from other creators, experience paying Iranian creators, red flags. Produce a risk-scored comparison vs Path A. Do NOT contact anyone or sign anything yet.');
    }
    return head.concat(lines, ['STATE: ' + stateStamp()]).join('\n');
  }

  function agentCommand(agentId) {
    var a = AGENTS_BY_ID[agentId];
    if (!a) return '';
    var lines = [
      '# ASRA COMMAND · Ascent & Ashes Studio HQ', '',
      'ACTION: ASSIGN_AGENT',
      'AGENT: ' + a.id + ' ' + a.name + ' — ' + a.role,
      'DEPARTMENT: ' + getDeptName(a.dept) + (a.lead ? ' · department lead' : '') + (a.veto ? ' · INSPECTOR GENERAL · binding VETO' : ''),
      'STATUS: ' + agentStatus(a.id),
      'KPI FOCUS: ' + a.kpis.slice(0, 3).join(' · ')
    ];
    shortlist().slice(0, 4).forEach(function (e) {
      lines.push('SLATE: ' + e.code + ' — ' + e.subject + ' [' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + ' · stages ' + stageCount(e) + '/6 · QA ' + qaVerdict(e).pass + '/15]');
    });
    lines.push('REQUEST: Give ' + a.id + ' ' + a.name + ' its next concrete task for this slate. The deliverable must state how it grows BOTH YouTube (@AscentAndAshes) and X (@AscentAndAshes). Return the deliverable, log it to the pipeline/Notion, and route it through QA-31 before anything is published.');
    lines.push('STATE: ' + stateStamp());
    return lines.join('\n');
  }

  function stateBrief() {
    var lines = [
      '# ASCENT & ASHES — STATE BRIEF (from Ascent & Ashes Studio HQ PWA)',
      'Generated: ' + nowIso() + ' · state saved: ' + (state.savedAt || '—'),
      '',
      'KPI: ' + num(state.kpis.subscribers) + '/1,000 subscribers · ' + num(state.kpis.watchHours) + '/4,000 watch hours · ' + num(state.kpis.shortsViews) + ' Shorts views (90d) · ' + num(state.kpis.videosPublished) + '/25 long-form published · ' + num(state.kpis.xFollowers) + ' X followers',
      'ROADMAP: Day ' + dayOfSprint() + '/90 · week ' + currentWeek() + ' of 13'
    ];
    var wd = weekData(currentWeek());
    lines.push('WEEK ' + currentWeek() + ': long-form ' + (wd.longform || 0) + '/3 · Shorts ' + (wd.shorts || 0) + '/2 · pillars ' + DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length + '/5');
    lines.push('');
    lines.push('EPISODES:');
    state.episodes.forEach(function (e) {
      var q = qaVerdict(e);
      lines.push('- [' + (STATUS[e.status] ? STATUS[e.status].label : e.status) + '] ' + e.code + ' — ' + e.title + ' · stages ' + stageCount(e) + '/6 · QA ' + q.pass + '/15' + (q.blockers.length ? ' · BLOCKERS ' + q.blockers.join(',') : '') + (e.publishDate ? ' · ' + publishLabel(e) : ''));
    });
    lines.push('');
    var activeAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'active'; }).length;
    var focusAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'focus'; }).length;
    var standbyAgents = DATA.agents.filter(function (a) { return agentStatus(a.id) === 'standby'; }).length;
    lines.push('AGENTS: ' + DATA.agents.length + ' total · ' + activeAgents + ' active · ' + focusAgents + ' focus · ' + standbyAgents + ' standby · QA-31 veto power active');
    var pf = DATA.payout.preflight.filter(function (_, i) { return state.payout.preflight[i]; }).length;
    lines.push('PAYOUT: path ' + (state.payout.chosenPath || 'undecided') + ' · preflight ' + pf + '/' + DATA.payout.preflight.length + ' · AdSense linked: ' + (state.payout.adsenseLinked ? 'yes' : 'no'));
    lines.push('');
    lines.push('EDITABLE STATE FILE: ' + STATE_FILE + ' (import via Asra Brain Sync tab)');
    return lines.join('\n');
  }

  /* ------------------------------------------------------------------ navigation */
  var TABS = [
    { id: 'overview', label: 'Overview', icon: 'overview' },
    { id: 'agents', label: 'Agents', icon: 'agents' },
    { id: 'pipeline', label: 'Pipeline', icon: 'pipeline' },
    { id: 'roadmap', label: 'Roadmap', icon: 'roadmap' },
    { id: 'qa', label: 'QA-31 Gate', icon: 'qa' },
    { id: 'monetization', label: 'Monetization', icon: 'monetization' },
    { id: 'sync', label: 'Asra Sync', icon: 'sync' }
  ];
  function parseRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
    var r = h || 'overview';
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
      if (t.id === 'agents') extra = '<span class="tab-count">' + DATA.agents.length + '</span>';
      if (t.id === 'pipeline') extra = '<span class="tab-count">' + state.episodes.length + '</span>';
      if (t.id === 'sync') extra = '<span class="tab-dot" title="Brain sync bridge"></span>';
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

  /* ------------------------------------------------------------------ VIEW: Overview */
  function kpiCards() {
    var k = state.kpis;
    var earlySubs = Math.min(k.subscribers || 0, 500);
    var earlyHours = Math.min(k.watchHours || 0, 3000);
    var qaCleared = state.episodes.filter(function (e) { return e.status !== 'idea' && qaVerdict(e).verdict === 'pass'; }).length;
    var qaActive = state.episodes.filter(function (e) { return e.status !== 'idea'; }).length;
    return [
      '<div class="kpi">',
      '  <div class="kpi-label"><span>Subscribers</span><span>Full YPP 1,000</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.subscribers) + '</span><span class="kpi-target">/ 1,000</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(k.subscribers, 1000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>Early YPP ' + num(earlySubs) + '/500</span><span>' + pct(k.subscribers, 1000).toFixed(1) + '%</span></div>',
      '</div>',
      '<div class="kpi ember">',
      '  <div class="kpi-label"><span>Watch hours · 12 mo</span><span>Full YPP 4,000</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.watchHours) + '</span><span class="kpi-target">/ 4,000</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(k.watchHours, 4000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>Early YPP ' + num(earlyHours) + '/3,000</span><span>' + pct(k.watchHours, 4000).toFixed(1) + '%</span></div>',
      '</div>',
      '<div class="kpi violet">',
      '  <div class="kpi-label"><span>Shorts views · 90 d</span><span>YPP Shorts route</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.shortsViews) + '</span><span class="kpi-target">/ 10,000,000</span></div>',
      '  <div class="bar"><div class="bar-fill violet" style="width:' + pct(k.shortsViews, 10000000).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>Alternative to 4,000 hours</span><span>' + pct(k.shortsViews, 10000000).toFixed(1) + '%</span></div>',
      '</div>',
      '<div class="kpi green">',
      '  <div class="kpi-label"><span>Outlier sprint</span><span>60–90 days</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + num(k.videosPublished) + '</span><span class="kpi-target">/ 25 long-form</span></div>',
      '  <div class="bar"><div class="bar-fill green" style="width:' + pct(k.videosPublished, 25).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>' + num(k.videosPublished) + ' published · 3 / week cadence</span><span>' + pct(k.videosPublished, 25).toFixed(0) + '%</span></div>',
      '</div>',
      '<div class="kpi">',
      '  <div class="kpi-label"><span>QA-31 gate</span><span>Binding veto</span></div>',
      '  <div class="kpi-value-row"><span class="kpi-value">' + qaCleared + '</span><span class="kpi-target">/ ' + qaActive + ' episodes cleared</span></div>',
      '  <div class="bar"><div class="bar-fill" style="width:' + pct(qaCleared, qaActive || 1).toFixed(1) + '%"></div></div>',
      '  <div class="kpi-foot"><span>15 checks · 13 blockers</span><span>' + (qaActive - qaCleared) + ' pending</span></div>',
      '</div>'
    ].join('');
  }

  function launchesBlock() {
    var ep1 = getEp('pilot-01');
    var ep2 = getEp('pilot-02');
    var longMs = toUtcMs('2026-12-29', '16:00', 'Asia/Tehran');
    var shortMs = toUtcMs('2026-12-29', '20:30', 'Asia/Tehran');
    var cards = [];
    cards.push([
      '<article class="card launch-card card-ember">',
      '  <div class="launch-thumb" style="' + thumbStyle(ep1) + '"><span class="chip chip-green">Scheduled</span></div>',
      '  <div class="launch-body">',
      '    <div class="launch-title">Pilot #01 · Long-form — Magic AI</div>',
      '    <div class="launch-when">29 Dec 2026 · 16:00 Tehran · 11:00 · “The AI Startup That Turned Down a $10 Billion Valuation”</div>',
      '    ' + countdownBlock(longMs, 'cd-long'),
      '    <div class="launch-foot"><a class="btn btn-sm btn-ember" href="https://youtu.be/6bFp60-skwA" target="_blank" rel="noopener">' + ICON.play + ' Watch link</a><button class="btn btn-sm btn-ghost" data-action="copy-command" data-cmd="x_promo" type="button">' + ICON.copy + ' Copy X promo command</button></div>',
      '  </div>',
      '</article>'
    ].join('\n'));
    cards.push([
      '<article class="card launch-card">',
      '  <div class="launch-thumb" style="background-image:url(./assets/pilot-01-thumbnail.jpg)"><span class="chip chip-green">Scheduled</span></div>',
      '  <div class="launch-body">',
      '    <div class="launch-title">Pilot #01 · Short — 0:52 cut</div>',
      '    <div class="launch-when">29 Dec 2026 · 20:30 Tehran · #shorts #business #startup #tech</div>',
      '    ' + countdownBlock(shortMs, 'cd-short'),
      '    <div class="launch-foot"><a class="btn btn-sm btn-ghost" href="https://youtube.com/shorts/BAHc5rpsPfY" target="_blank" rel="noopener">' + ICON.play + ' Watch Short</a><a class="btn btn-sm btn-ghost" href="' + DATA.brand.studioUrl + '" target="_blank" rel="noopener">Open Studio</a></div>',
      '  </div>',
      '</article>'
    ].join('\n'));
    var p2ms = ep2 && ep2.publishDate ? toUtcMs(ep2.publishDate, ep2.publishTime || '17:00', ep2.publishTz || 'America/New_York') : null;
    cards.push([
      '<article class="card launch-card card-gold">',
      '  <div class="launch-thumb" style="' + thumbStyle(ep2 || {}) + '"><span class="chip chip-gold">Package Ready</span></div>',
      '  <div class="launch-body">',
      '    <div class="launch-title">Pilot #02 · Byju\'s — render paused</div>',
      '    <div class="launch-when">Target 04 Jan 2027 · 17:00 ET (05 Jan 01:30 Tehran) · QA 15/15 · 32/32 artefacts</div>',
      '    ' + (p2ms ? countdownBlock(p2ms, 'cd-p2') : '<div class="countdown is-passed">No target set</div>'),
      '    <div class="launch-foot"><button class="btn btn-sm btn-gold" data-action="copy-command" data-cmd="ep_render" data-ep="pilot-02" type="button">' + ICON.play + ' Copy render command</button><button class="btn btn-sm btn-ghost" data-action="goto" data-route="pipeline" type="button">Open pipeline</button></div>',
      '  </div>',
      '</article>'
    ].join('\n'));
    return cards.join('\n');
  }

  function nextActions() {
    var out = [];
    var ep1 = getEp('pilot-01');
    if (ep1 && ep1.status === 'scheduled' && !ep1.stages.xpromo) {
      out.push({ label: 'Post the Pilot #01 X promo pack', sub: 'Scheduled today · long-form 16:00 / Short 20:30 Tehran', btn: 'Copy X promo command', attrs: 'data-action="copy-command" data-cmd="x_promo"' });
    }
    var ep2 = getEp('pilot-02');
    if (ep2 && !ep2.stages.render) {
      out.push({ label: 'Start Pilot #02 (Byju\'s) render', sub: 'Package ready · QA 15/15 · render paused', btn: 'Copy render command', attrs: 'data-action="copy-command" data-cmd="ep_render" data-ep="pilot-02"' });
    }
    state.episodes.forEach(function (e) {
      if (e.status !== 'idea' && e.status !== 'queued' && qaVerdict(e).verdict === 'veto' && !out.some(function (x) { return x.key === 'qa-' + e.id; })) {
        out.push({ key: 'qa-' + e.id, label: 'Clear QA-31 blockers on ' + e.code, sub: qaVerdict(e).blockers.join(', ') + ' open', btn: 'Copy QA-31 command', attrs: 'data-action="copy-command" data-cmd="ep_qa" data-ep="' + e.id + '"' });
      }
    });
    var w = currentWeek(), wd = weekData(w);
    var pd = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    if (pd < 5) {
      out.push({ label: 'Tick Week ' + w + ' pillars (' + pd + '/5)', sub: '3 long-form + 1–2 Shorts · 50/50 mix · growth craft · dual-platform', btn: 'Open roadmap', attrs: 'data-action="goto" data-route="roadmap"' });
    }
    if ((state.kpis.subscribers || 0) === 0) {
      out.push({ label: 'Log the first KPI snapshot after Pilot #01 goes live', sub: 'Update KPIs in Overview · subscribers, watch hours, Shorts views', btn: 'Update KPIs', attrs: 'data-action="toggle-kpi-edit"' });
    }
    out.push({ label: 'Sync Notion HQ with the current state', sub: 'Company HQ · AI Agents DB · Content Pipeline · Monetization', btn: 'Copy Notion sync command', attrs: 'data-action="copy-command" data-cmd="notion_sync"' });
    return out.slice(0, 4);
  }

  function renderOverview() {
    var k = state.kpis;
    var w = currentWeek(), wd = weekData(w);
    var pillarsDone = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    var days = dayOfSprint();
    var actions = nextActions().map(function (a, i) {
      return '<div class="action-item"><span class="num">0' + (i + 1) + '</span><div class="txt">' + esc(a.label) + '<small>' + esc(a.sub) + '</small></div><button class="btn btn-xs btn-outline-gold" ' + a.attrs + ' type="button">' + ICON.copy + ' ' + esc(a.btn) + '</button></div>';
    }).join('');

    var kpiForm = ui.kpiEdit ? [
      '<div class="card mt-12" style="padding:14px">',
      '  <div class="card-kicker">Update KPI snapshot</div>',
      '  <div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">',
      '    <div class="field"><label for="kpi-subs">Subscribers</label><input id="kpi-subs" type="number" min="0" value="' + (k.subscribers || 0) + '" data-change="kpi" data-field="subscribers"></div>',
      '    <div class="field"><label for="kpi-hours">Watch hours · 12 mo</label><input id="kpi-hours" type="number" min="0" value="' + (k.watchHours || 0) + '" data-change="kpi" data-field="watchHours"></div>',
      '    <div class="field"><label for="kpi-shorts">Shorts views · 90 d</label><input id="kpi-shorts" type="number" min="0" value="' + (k.shortsViews || 0) + '" data-change="kpi" data-field="shortsViews"></div>',
      '    <div class="field"><label for="kpi-videos">Long-form published</label><input id="kpi-videos" type="number" min="0" value="' + (k.videosPublished || 0) + '" data-change="kpi" data-field="videosPublished"></div>',
      '    <div class="field"><label for="kpi-x">X followers</label><input id="kpi-x" type="number" min="0" value="' + (k.xFollowers || 0) + '" data-change="kpi" data-field="xFollowers"></div>',
      '  </div>',
      '  <div class="btn-row mt-12"><span class="small muted">Saved automatically to this device · exported in ' + STATE_FILE + '</span><button class="btn btn-sm btn-outline-gold" data-action="toggle-kpi-edit" type="button">Done</button></div>',
      '</div>'
    ].join('\n') : '';

    var snapshot = state.episodes.slice(0, 5).map(function (ep) {
      var sc = stageCount(ep);
      return [
        '<div class="action-item" style="align-items:center">',
        '  <div class="grow"><div style="font-weight:500;font-size:13.5px">' + esc(ep.code) + ' · ' + esc(ep.title) + '</div>',
        '  <div style="display:flex;align-items:center;gap:10px;margin-top:6px"><div class="bar slim" style="flex:1"><div class="bar-fill" style="width:' + (sc / 6 * 100) + '%"></div></div><span class="mono faint" style="font-size:10px">' + sc + '/6 stages</span></div></div>',
        '  <div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end">' + statusChip(ep.status) + qaChip(ep) + '</div>',
        '</div>'
      ].join('');
    }).join('');

    var orgRows = DATA.departments.map(function (d) {
      var leads = DATA.agents.filter(function (a) { return a.dept === d.id && (a.lead || a.stratLead); }).map(function (a) { return a.id + ' ' + a.name; });
      return '<div class="req-row"><div class="req-name">' + esc(d.name) + ' <small>' + esc(leads.join(' · ') || '—') + '</small></div><div class="req-val"><span class="chip ' + (d.id === 'data_qa' ? 'chip-red' : 'chip-muted') + '">' + d.count + ' agents</span></div></div>';
    }).join('');

    return [
      '<section class="hero">',
      '  <div class="hero-bg"></div><div class="hero-overlay"></div>',
      '  <div class="hero-content">',
      '    <div class="eyebrow">Studio Command · ' + fmtDate(DATA.roadmap.start) + ' · Day ' + days + ' of 90</div>',
      '    <h1>How empires <span class="accent">climb</span> — <span class="accent-ember">and why they fall.</span></h1>',
      '    <div class="tagline">' + esc(DATA.brand.name.toUpperCase()) + ' · ' + esc(DATA.brand.handle) + ' · BUSINESS &amp; TECH CASE STUDIES</div>',
      '    <p class="lede">Studio HQ is the command center for the 32-agent newsroom behind YouTube and X: 6 departments, one Inspector General with binding veto, a 90-day outlier sprint and a 25-video long-form engine.</p>',
      '    <div class="btn-row">',
      '      <a class="btn btn-ember" href="' + DATA.brand.studioUrl + '" target="_blank" rel="noopener">' + ICON.studio + ' Open YouTube Studio</a>',
      '      <a class="btn btn-ghost" href="' + DATA.brand.channelUrl + '" target="_blank" rel="noopener">' + ICON.youtube + ' YouTube Channel</a>',
      '      <a class="btn btn-ghost" href="' + DATA.brand.xUrl + '" target="_blank" rel="noopener">' + ICON.x + ' X ' + esc(DATA.brand.handle) + '</a>',
      '      <button class="btn btn-outline-gold" data-action="goto" data-route="sync" type="button">' + ICON.sync + ' Asra Brain Sync</button>',
      '    </div>',
      '    <div class="hero-meta"><span><strong>32</strong> AGENTS</span><span><strong>6</strong> DEPARTMENTS</span><span><strong>QA-31</strong> VETO ACTIVE</span><span><strong>' + pillarsDone + '/5</strong> WEEK ' + w + ' PILLARS</span><span><strong>' + num(k.xFollowers) + '</strong> X FOLLOWERS</span></div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Mission control</div><h2>Live KPIs</h2><p class="sub">Milestones from the 2026 growth roadmap: 1,000 subscribers + 4,000 watch hours (Early YPP at 500 + 3,000; or 10M Shorts views in 90 days).</p></div>',
      '  <div class="right"><button class="btn btn-sm btn-outline-gold" data-action="toggle-kpi-edit" type="button">' + (ui.kpiEdit ? 'Close editor' : 'Update KPIs') + '</button></div></div>',
      '  <div class="kpi-grid">' + kpiCards() + '</div>',
      kpiForm,
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Scheduled launches</div><h2>Launch clock</h2><p class="sub">Pilot #01 drops on 29 Dec 2026 (16:00 long-form · 20:30 Short, Tehran). Pilot #02 is package-ready with rendering paused until Pilot #01 is reviewed.</p></div>',
      '  <div class="right"><span class="chip chip-green"><span class="dot" style="width:6px;height:6px;border-radius:50%;background:currentColor;display:inline-block"></span> Live countdown</span></div></div>',
      '  <div class="grid grid-3">' + launchesBlock() + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="card-kicker">Fast lanes</div>',
      '      <div class="card-title">Quick links</div>',
      '      <div class="grid grid-2 mt-12">',
      '        <a class="link-tile" href="' + DATA.brand.studioUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.studio + '</span><span><span class="lt-name">YouTube Studio</span><span class="lt-sub">Analytics · uploads</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.channelUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.youtube + '</span><span><span class="lt-name">YouTube Channel</span><span class="lt-sub">@AscentAndAshes</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.xUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.x + '</span><span><span class="lt-name">X (Twitter)</span><span class="lt-sub">@AscentAndAshes</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '        <a class="link-tile" href="' + DATA.brand.notionUrl + '" target="_blank" rel="noopener"><span class="lt-icon">' + ICON.notion + '</span><span><span class="lt-name">Notion HQ</span><span class="lt-sub">Company HQ · databases</span></span><span class="lt-arrow">' + ICON.arrow + '</span></a>',
      '      </div>',
      '      <hr class="hr">',
      '      <div class="callout info command-note"><strong>Brain Sync:</strong> this app is a static PWA. Use <strong>Copy … command</strong> buttons to send clean structured instructions to Asra in Pickle chat, and move state with <span class="mono">' + STATE_FILE + '</span> in the <a href="#/sync">Asra Sync</a> tab. Live direct execution runs in the Pickle Mini-App “Ascent &amp; Ashes HQ”.</div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="card-kicker">Next best actions</div>',
      '      <div class="card-title">Today’s moves</div>',
      '      <div class="action-list mt-12">' + actions + '</div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="section-head" style="margin-bottom:8px"><div><div class="card-kicker">Content pipeline</div><div class="card-title">Slate snapshot</div></div><button class="btn btn-sm btn-ghost" data-action="goto" data-route="pipeline" type="button">Open pipeline ' + ICON.arrow + '</button></div>',
      '      <div class="action-list">' + snapshot + '</div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="section-head" style="margin-bottom:8px"><div><div class="card-kicker">The newsroom</div><div class="card-title">Org at a glance</div></div><button class="btn btn-sm btn-ghost" data-action="goto" data-route="agents" type="button">All 32 agents ' + ICON.arrow + '</button></div>',
      '      ' + orgRows,
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="card card-gold">',
      '    <div class="card-kicker">Company-wide directive · issued ' + esc(DATA.directive.issued) + '</div>',
      '    <div class="card-title">' + esc(DATA.directive.title) + '</div>',
      '    <p class="mt-8" style="color:var(--text-2);max-width:1000px">' + esc(DATA.directive.statement) + '</p>',
      '    <div class="btn-row mt-12">' + DATA.directive.guardrails.map(function (g) { return '<span class="chip chip-gold">' + esc(g) + '</span>'; }).join('') + '</div>',
      '    <div class="btn-row mt-12"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="directive" type="button">' + ICON.copy + ' Copy directive brief command</button></div>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: Agents */
  function agentMatches(a) {
    if (ui.agentDept !== 'all' && a.dept !== ui.agentDept) return false;
    if (ui.agentLeadsOnly && !(a.lead || a.stratLead)) return false;
    if (ui.agentVetoOnly && !a.veto) return false;
    if (ui.agentSearch) {
      var q = ui.agentSearch.toLowerCase();
      var hay = (a.id + ' ' + a.name + ' ' + a.role + ' ' + getDeptName(a.dept) + ' ' + a.kpis.join(' ')).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function agentCard(a) {
    var st = agentStatus(a.id);
    var badges = [];
    if (a.veto) badges.push('<span class="veto-ribbon">⚖ Veto Power</span>');
    if (a.lead) badges.push('<span class="chip chip-gold">Dept Lead</span>');
    if (a.stratLead) badges.push('<span class="chip chip-steel">Strategy Lead</span>');
    badges.push('<span class="chip chip-muted">' + esc(getDeptName(a.dept)) + '</span>');
    var authority = a.veto ? '<ul class="authority" style="margin:4px 0 0;padding-left:16px">' +
      '<li><strong>حراست</strong> — account &amp; copyright security (2FA, Content ID, strike log)</li>' +
      '<li><strong>تحقیق متقابل</strong> — cross-checking &amp; deep counter-research on every number</li>' +
      '<li><strong>ایرادگیری</strong> — fault-finding &amp; technical debugging of code, scripts, A/V and SEO</li>' +
      '<li><strong>حق وتو</strong> — binding veto over the outputs of all 31 other agents before publish</li>' +
      '</ul>' : '';
    return [
      '<article class="agent-card' + (a.veto ? ' veto' : '') + (st === 'standby' ? ' is-standby' : '') + '" data-agent-card="' + a.id + '">',
      '  <div class="agent-top"><span class="agent-id">' + esc(a.id) + '</span>' + badges.join('') + '</div>',
      '  <div><h3 class="agent-name">' + esc(a.name) + '</h3><div class="agent-role">' + esc(a.role) + '</div></div>',
      authority,
      '  <details class="ep-actions">',
      '    <summary>Mandate, KPIs &amp; deliverables</summary>',
      '    <div class="ep-actions-inner agent-details">',
      '      <h5>YouTube + X growth mandate</h5>',
      '      <p class="small muted">Jointly accountable for growing BOTH YouTube (' + esc(DATA.brand.handle) + ') and X (' + esc(DATA.brand.handle) + ') — every deliverable states how it drives YouTube views, subscribers and watch time AND X reach, followers and click-through.' + (a.lead || a.stratLead ? ' Leads the weekly high-CTR idea backlog review (≥ 5 scored open ideas).' : '') + (a.veto ? ' Audits the daily organic-engagement log for anti-spam guardrails.' : '') + '</p>',
      '      <h5 style="margin-top:8px">KPIs</h5><ul class="kpi-list">' + a.kpis.map(function (k) { return '<li>' + esc(k) + '</li>'; }).join('') + '</ul>',
      '      <h5 style="margin-top:8px">Key outputs</h5><ul>' + a.outputs.slice(0, 5).map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>',
      '      <h5>Inputs</h5><ul>' + a.inputs.slice(0, 4).map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>',
      '    </div>',
      '  </details>',
      '  <div class="agent-foot">',
      '    <button class="status-toggle ' + st + '" data-action="cycle-agent" data-agent="' + a.id + '" type="button" title="Click to toggle status: Active → Focus → Standby"><span class="sd"></span>' + st + '</button>',
      '    <button class="btn btn-xs btn-outline-gold" data-action="copy-command" data-cmd="agent_assign" data-agent="' + a.id + '" type="button">' + ICON.copy + ' Copy Asra command</button>',
      '  </div>',
      '</article>'
    ].join('\n');
  }

  function agentResultsHtml() {
    var list = DATA.agents.filter(agentMatches).sort(function (a, b) {
      if (a.veto !== b.veto) return a.veto ? -1 : 1;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    if (!list.length) return '<div class="card"><p class="muted">No agents match this filter. Try clearing the search or department filter.</p></div>';
    return list.map(agentCard).join('\n');
  }

  function renderAgents() {
    var deptChips = '<button class="filter-chip' + (ui.agentDept === 'all' ? ' active' : '') + '" data-action="agent-dept" data-dept="all" type="button">All 32</button>' +
      DATA.departments.map(function (d) {
        return '<button class="filter-chip' + (ui.agentDept === d.id ? ' active' : '') + '" data-action="agent-dept" data-dept="' + d.id + '" type="button">' + esc(d.name) + ' · ' + d.count + '</button>';
      }).join('');

    var orgTiles = DATA.departments.map(function (d) {
      var agents = DATA.agents.filter(function (a) { return a.dept === d.id; });
      var leads = agents.filter(function (a) { return a.lead || a.stratLead; });
      var isVeto = agents.some(function (a) { return a.veto; });
      return [
        '<button class="org-tile' + (ui.agentDept === d.id ? ' active' : '') + (isVeto ? ' veto-tile' : '') + '" data-action="filter-dept" data-dept="' + d.id + '" type="button">',
        '  <div class="dept-n"><span>' + esc(d.name) + '</span><span class="cnt">' + d.count + '</span></div>',
        '  <div class="dept-mandate">' + esc(d.mandate) + '</div>',
        '  <div class="dept-lead">LEAD · ' + esc(leads.map(function (a) { return a.id + ' ' + a.name; }).join(' / ') || '—') + '</div>',
        '</button>'
      ].join('');
    }).join('');

    var ceo = AGENTS_BY_ID['MGT-01'];

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">Org chart &amp; directory</div><h1>The 32-Agent Newsroom</h1>',
      '  <p class="lede">Six departments, one gated six-stage pipeline, and QA-31 Guardrail — Inspector General with binding veto over all 31 other agents before anything is published. Every agent is jointly accountable for growing BOTH YouTube and X.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="agent_assign" data-agent="QA-31" type="button">' + ICON.copy + ' QA-31 task command</button><button class="btn btn-sm btn-ember" data-action="copy-command" data-cmd="directive" type="button">' + ICON.copy + ' Brief all 32 agents</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="stat-row" style="margin-bottom:14px">',
      '    <div class="stat"><span class="sv">32</span><span class="sl">Agents</span></div>',
      '    <div class="stat"><span class="sv">6</span><span class="sl">Departments</span></div>',
      '    <div class="stat"><span class="sv">6</span><span class="sl">Department leads</span></div>',
      '    <div class="stat"><span class="sv ember">1</span><span class="sl">Inspector General · veto</span></div>',
      '    <div class="stat"><span class="sv">6</span><span class="sl">Gated pipeline stages</span></div>',
      '  </div>',
      '  <div class="org-ceo">',
      '    <button class="org-tile' + (ui.agentDept === 'management' ? ' active' : '') + '" data-action="filter-dept" data-dept="management" type="button" style="width:100%">',
      '      <div class="dept-n"><span>' + esc(ceo.id) + ' ' + esc(ceo.name) + ' — Showrunner &amp; CEO</span><span class="cnt">◆</span></div>',
      '      <div class="dept-mandate">Holds the editorial thesis and greenlights every topic: named original thesis, ≥ 2 primary sources, a reason Tier-1 clicks now. Chairs the weekly high-CTR idea backlog review.</div>',
      '      <div class="dept-lead">STRATEGY LEAD · MGT-01 Northstar + MGT-03 Horizon</div>',
      '    </button>',
      '  </div>',
      '  <div class="org-connector">▼ &nbsp; 6 departments · 32 agents · QA-31 binding veto &nbsp; ▼</div>',
      '  <div class="org-grid">' + orgTiles + '</div>',
      '</section>',

      '<section class="section" id="directory">',
      '  <div class="section-head"><div><div class="eyebrow">Directory</div><h2>Agent roster</h2><p class="sub">Filter by department, search by name, role or KPI. Click a status pill to cycle Active → Focus → Standby; click “Copy Asra command” to hand the agent its next task in Pickle chat.</p></div></div>',
      '  <div class="toolbar">',
      '    <div class="search-box"><label class="sr-only" for="agent-search">Search agents</label>' + ICON.search + '<input id="agent-search" type="search" placeholder="Search agents, roles, KPIs…" value="' + esc(ui.agentSearch) + '" data-input="agent-search" autocomplete="off"></div>',
      '    <div class="filter-chips">' + deptChips + '</div>',
      '    <button class="filter-chip' + (ui.agentLeadsOnly ? ' active ember' : '') + '" data-action="toggle-leads" type="button">★ Leads only</button>',
      '    <button class="filter-chip' + (ui.agentVetoOnly ? ' active ember' : '') + '" data-action="toggle-veto" type="button">⚖ Veto only</button>',
      '  </div>',
      '  <div class="section-head" style="margin-bottom:10px"><div class="mono faint" style="font-size:11px" id="agent-count"></div><button class="btn btn-xs btn-ghost" data-action="reset-agent-filters" type="button">Reset filters</button></div>',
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
    if (cnt) cnt.textContent = 'SHOWING ' + list.length + ' OF ' + DATA.agents.length + ' AGENTS';
  }

  /* ------------------------------------------------------------------ VIEW: Pipeline */
  function stageRow(ep) {
    return '<div class="stage-row">' + STAGES.map(function (s) {
      var done = !!(ep.stages && ep.stages[s.id]);
      return '<button class="stage-toggle' + (done ? ' done' : '') + (s.id === 'qa' ? ' stage-qa' : '') + '" data-action="toggle-stage" data-ep="' + esc(ep.id) + '" data-stage="' + s.id + '" type="button" title="Toggle ' + esc(s.label) + '">' +
        '<span class="tick">' + (done ? '✓' : '') + '</span>' + esc(s.label) + '</button>';
    }).join('') + '</div>';
  }

  function episodeCard(ep) {
    var sc = stageCount(ep);
    var thumb = ep.thumb
      ? '<div class="ep-thumb" style="' + thumbStyle(ep) + '"></div>'
      : '<div class="ep-thumb"><div class="th-fallback">' + esc((ep.subject || ep.code || 'A&A').slice(0, 18)) + '</div></div>';
    var eid = esc(ep.id);
    return [
      '<article class="ep-card" data-episode="' + eid + '">',
      '  ' + thumb,
      '  <div class="ep-body">',
      '    <div class="ep-sub"><span class="chip chip-gold" style="position:static">' + esc(ep.code) + '</span><span>' + esc(ep.subject || '') + '</span><span>· ' + esc(ep.format || 'Long-form') + '</span></div>',
      '    <h3 class="ep-title">' + esc(ep.title) + '</h3>',
      '    <div class="ep-sub"><span>' + (ep.publishDate ? esc(publishLabel(ep)) : 'No publish date') + '</span></div>',
      '    ' + (ep.thesis ? '<p class="ep-thesis">' + esc(ep.thesis) + '</p>' : ''),
      '    ' + stageRow(ep),
      '    <div class="ep-progress"><div class="bar slim"><div class="bar-fill' + (sc === 6 ? ' green' : '') + '" style="width:' + (sc / 6 * 100) + '%"></div></div><span>' + sc + '/6</span></div>',
      '    <div class="flex between center gap-8" style="flex-wrap:wrap">',
      '      <label class="field" style="flex:1;min-width:120px"><span class="lbl" style="position:absolute;left:-9999px">Status</span><select data-change="ep-status" data-ep="' + eid + '" aria-label="Episode status">' + KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('') + '</select></label>',
      '      ' + qaChip(ep),
      '    </div>',
      '    <details class="ep-actions">',
      '      <summary>Asra commands &amp; edit</summary>',
      '      <div class="ep-actions-inner">',
      '        <button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="ep_render" data-ep="' + eid + '" type="button">' + ICON.play + ' Render command</button>',
      '        <button class="btn btn-xs btn-outline-gold" data-action="copy-command" data-cmd="ep_qa" data-ep="' + eid + '" type="button">' + ICON.copy + ' QA-31 audit command</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_upload" data-ep="' + eid + '" type="button">' + ICON.copy + ' Upload command</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_xpromo" data-ep="' + eid + '" type="button">' + ICON.copy + ' X promo command</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_notion" data-ep="' + eid + '" type="button">' + ICON.copy + ' Notion sync command</button>',
      '        <button class="btn btn-xs btn-ghost" data-action="edit-episode" data-ep="' + eid + '" type="button">Edit episode</button>',
      '        ' + (ep.longUrl ? '<a class="btn btn-xs btn-ghost" href="' + esc(ep.longUrl) + '" target="_blank" rel="noopener">Open on YouTube</a>' : ''),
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
        '  <td><select data-change="ep-status" data-ep="' + esc(ep.id) + '" aria-label="Status for ' + esc(ep.code) + '">' + KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('') + '</select></td>',
        '  <td><div class="bar slim" style="width:90px"><div class="bar-fill" style="width:' + (sc / 6 * 100) + '%"></div></div><span class="cell-sub">' + sc + '/6 · ' + STAGES.map(function (s) { return ep.stages[s.id] ? '✓' : '○'; }).join(' ') + '</span></td>',
        '  <td>' + qaChip(ep) + '</td>',
        '  <td><span class="mono small">' + (ep.publishDate ? esc(publishLabel(ep)) : '—') + '</span></td>',
        '  <td><div class="btn-row"><button class="btn btn-xs btn-outline-gold" data-action="edit-episode" data-ep="' + esc(ep.id) + '" type="button">Edit</button><button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="ep_render" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' Render</button><button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="ep_qa" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' QA-31</button></div></td>',
        '</tr>'
      ].join('');
    }).join('');
    return [
      '<div class="table-wrap"><table class="data">',
      '<thead><tr><th>Episode</th><th>Status</th><th>Stages</th><th>QA-31 gate</th><th>Publish</th><th>Actions</th></tr></thead>',
      '<tbody>' + rows + '</tbody></table></div>'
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
        '  <div class="kanban-col-head"><span class="kn"><span class="kdot ' + s + '"></span>' + STATUS[s].label + '</span><span class="kc">' + eps.length + '</span></div>',
        '  ' + (eps.length ? eps.map(episodeCard).join('\n') : '<p class="small faint" style="padding:10px 4px">Nothing here yet.</p>'),
        '</div>'
      ].join('');
    }).join('') + '</div>';

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">Content pipeline &amp; case studies</div><h1>Case Studies &amp; Production</h1>',
      '  <p class="lede">One interactive board for the slate: Pilot #01 (Magic AI — scheduled), Pilot #02 (Byju\'s — package ready, render paused) and Pilot #03 (Rocket — queued), plus the idea backlog. Tick stages from Research → Script → QA-31 → Render → Upload → X Promo.</p></div>',
      '  <div class="page-actions"><button class="btn btn-ember" data-action="new-episode" type="button">+ New episode idea</button></div>',
      '</div>',
      '<div class="toolbar">',
      '  <div class="seg" role="group" aria-label="Pipeline view"><button class="' + (isKanban ? 'active' : '') + '" data-action="pipeline-view" data-view="kanban" type="button">Kanban</button><button class="' + (!isKanban ? 'active' : '') + '" data-action="pipeline-view" data-view="list" type="button">List</button></div>',
      '  <span class="chip chip-green">' + counts.scheduled + ' scheduled</span><span class="chip chip-gold">' + counts.ready + ' package ready</span><span class="chip chip-ember">' + counts.queued + ' queued</span><span class="chip chip-muted">' + counts.idea + ' ideas</span><span class="chip chip-violet">' + counts.published + ' published</span>',
      '  <span class="grow"></span>',
      '  <button class="btn btn-xs btn-ghost" data-action="copy-command" data-cmd="idea_backlog" type="button">' + ICON.copy + ' Refresh idea backlog (Asra)</button>',
      '</div>',
      isKanban ? kanban : pipelineList()
    ].join('\n');
  }

  /* ------------- episode modal ------------- */
  function openEpisodeModal(id) {
    var ep = id ? getEp(id) : null;
    ui.editingId = ep ? ep.id : null;
    ui.modalDeleteArmed = false;
    var isNew = !ep;
    ep = ep || { id: '', code: 'Pilot #0' + (state.episodes.filter(function (e) { return /^pilot/.test(e.id); }).length + 1), title: '', subject: '', status: 'idea', format: 'Long-form 10–14 min', publishDate: '', publishTime: '16:00', publishTz: 'Asia/Tehran', longUrl: '', shortUrl: '', shortTime: '', thumb: '', thesis: '', notes: '' };
    var tzOpts = ['Asia/Tehran', 'America/New_York', 'UTC'].map(function (t) { return '<option value="' + t + '"' + ((ep.publishTz || 'Asia/Tehran') === t ? ' selected' : '') + '>' + (TZ_LABEL[t] || t) + ' (' + t + ')</option>'; }).join('');
    var stOpts = KANBAN_COLS.map(function (s) { return '<option value="' + s + '"' + (ep.status === s ? ' selected' : '') + '>' + STATUS[s].label + '</option>'; }).join('');
    var html = [
      '<div class="modal-overlay" data-modal-overlay="1">',
      '  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">',
      '    <div class="modal-head"><h3 id="modal-title">' + (isNew ? 'New episode idea' : 'Edit episode') + '</h3><button class="modal-close" data-action="close-modal" type="button" aria-label="Close">×</button></div>',
      '    <div class="form-grid">',
      '      <div class="field full"><label for="f-title">Title</label><input id="f-title" type="text" value="' + esc(ep.title) + '" placeholder="Working title / case study headline"></div>',
      '      <div class="field"><label for="f-code">Code</label><input id="f-code" type="text" value="' + esc(ep.code) + '"></div>',
      '      <div class="field"><label for="f-subject">Subject / company</label><input id="f-subject" type="text" value="' + esc(ep.subject) + '" placeholder="e.g. Rocket (DhiWise)"></div>',
      '      <div class="field"><label for="f-status">Status</label><select id="f-status">' + stOpts + '</select></div>',
      '      <div class="field"><label for="f-format">Format</label><input id="f-format" type="text" value="' + esc(ep.format) + '" placeholder="Long-form 10–14 min + 1 Short"></div>',
      '      <div class="field"><label for="f-date">Publish date</label><input id="f-date" type="date" value="' + esc(ep.publishDate || '') + '"></div>',
      '      <div class="field"><label for="f-time">Publish time</label><input id="f-time" type="time" value="' + esc(ep.publishTime || '') + '"></div>',
      '      <div class="field"><label for="f-tz">Timezone</label><select id="f-tz">' + tzOpts + '</select></div>',
      '      <div class="field"><label for="f-thumb">Thumbnail file or URL</label><input id="f-thumb" type="text" value="' + esc(ep.thumb) + '" placeholder="pilot-01-thumbnail.jpg or https://…"></div>',
      '      <div class="field"><label for="f-long">Long-form URL</label><input id="f-long" type="url" value="' + esc(ep.longUrl) + '" placeholder="https://youtu.be/…"></div>',
      '      <div class="field"><label for="f-short">Shorts URL</label><input id="f-short" type="url" value="' + esc(ep.shortUrl) + '" placeholder="https://youtube.com/shorts/…"></div>',
      '      <div class="field"><label for="f-shorttime">Shorts time</label><input id="f-shorttime" type="time" value="' + esc(ep.shortTime || '') + '"></div>',
      '      <div class="field full"><label for="f-thesis">Thesis / angle</label><textarea id="f-thesis" placeholder="Named, original thesis — the one idea a viewer repeats at dinner">' + esc(ep.thesis) + '</textarea></div>',
      '      <div class="field full"><label for="f-notes">Notes (sources, cautions, package status)</label><textarea id="f-notes" placeholder="e.g. QA 15/15 · disputed claims must be attributed …">' + esc(ep.notes) + '</textarea></div>',
      '    </div>',
      '    <div class="modal-actions">',
      '      <div>' + (isNew ? '' : '<button class="btn btn-sm btn-danger" data-action="delete-episode" type="button" id="delete-ep-btn">' + (ui.modalDeleteArmed ? 'Click again to delete' : 'Delete episode') + '</button>') + '</div>',
      '      <div class="right"><button class="btn btn-sm btn-ghost" data-action="close-modal" type="button">Cancel</button><button class="btn btn-sm btn-ember" data-action="save-episode" type="button">' + (isNew ? 'Add episode' : 'Save changes') + '</button></div>',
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
    if (!title) { toast('A title is required', true); return; }
    var data = {
      title: title,
      code: v('f-code') || 'Episode',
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
      toast('Episode saved');
    } else {
      var id = uid('ep');
      var qa = {}; DATA.checks.forEach(function (c) { qa[c.id] = false; });
      var stages = {}; STAGES.forEach(function (s) { stages[s.id] = false; });
      state.episodes.push(Object.assign({ id: id, qa: qa, stages: stages, locked: false }, data));
      toast('Episode idea added');
    }
    closeModal();
    commit();
  }
  function deleteEditingEpisode() {
    if (!ui.modalDeleteArmed) {
      ui.modalDeleteArmed = true;
      var btn = document.getElementById('delete-ep-btn');
      if (btn) btn.textContent = 'Click again to delete';
      return;
    }
    var id = ui.editingId;
    state.episodes = state.episodes.filter(function (e) { return e.id !== id; });
    if (state.ui.qaEpisode === id) state.ui.qaEpisode = state.episodes[0] ? state.episodes[0].id : '';
    closeModal();
    toast('Episode deleted');
    commit();
  }

  /* ------------------------------------------------------------------ VIEW: Roadmap */
  function renderRoadmap() {
    var day = dayOfSprint();
    var cw = currentWeek();
    var sel = Math.max(1, Math.min(DATA.roadmap.weeks, state.ui.roadmapWeek || cw));
    var wd = weekData(sel);
    var wdates = weekDates(sel);
    var k = state.kpis;

    // week pills
    var pills = '';
    for (var w = 1; w <= DATA.roadmap.weeks; w++) {
      var wwk = state.weeks[String(w)];
      var has = !!(wwk && ((wwk.longform || 0) + (wwk.shorts || 0) + (Object.keys(wwk.pillars || {}).length) > 0));
      pills += '<button class="week-pill' + (w === sel ? ' active' : '') + (has ? ' has-data' : '') + '" data-action="set-week" data-week="' + w + '" type="button" title="Week ' + w + '">' + w + '</button>';
    }

    var pillarsHtml = DATA.pillars.map(function (p, i) {
      var done = !!wd.pillars[p.id];
      return [
        '<button class="pillar-card' + (done ? ' done' : '') + '" data-action="toggle-pillar" data-pillar="' + p.id + '" data-week="' + sel + '" type="button" aria-pressed="' + done + '">',
        '  <div class="pillar-top"><span class="p-num">PILLAR 0' + (i + 1) + '</span><span class="pillar-check">✓</span></div>',
        '  <div class="p-name">' + esc(p.name) + '</div>',
        '  <div class="p-target">' + esc(p.target) + '</div>',
        '  <div class="p-desc">' + esc(p.desc) + '</div>',
        '</button>'
      ].join('');
    }).join('');

    // weekly log table
    var rows = '';
    for (var wi = 1; wi <= DATA.roadmap.weeks; wi++) {
      var wdd = state.weeks[String(wi)] || { longform: 0, shorts: 0, pillars: {} };
      var pcount = DATA.pillars.filter(function (p) { return wdd.pillars && wdd.pillars[p.id]; }).length;
      var lf = wdd.longform || 0, sh = wdd.shorts || 0;
      var status = (lf >= 3 && sh >= 1) ? '<span class="chip chip-green">On target</span>' : (wi < cw ? '<span class="chip chip-red">Behind</span>' : (wi === cw ? '<span class="chip chip-gold">In progress</span>' : '<span class="chip chip-muted">Upcoming</span>'));
      var dts = weekDates(wi);
      rows += '<tr' + (wi === sel ? ' style="background:rgba(242,181,68,.06)"' : '') + '>' +
        '<td><button class="btn btn-xs btn-ghost" data-action="set-week" data-week="' + wi + '" type="button">W' + wi + (wi === cw ? ' · now' : '') + '</button></td>' +
        '<td class="mono small">' + fmtDateShort(dts.start) + ' – ' + fmtDateShort(dts.end) + '</td>' +
        '<td><span class="mono">' + lf + '/3</span></td>' +
        '<td><span class="mono">' + sh + '/2</span></td>' +
        '<td><span class="mono">' + pcount + '/5</span></td>' +
        '<td>' + status + '</td></tr>';
    }

    var phasesHtml = DATA.phases.map(function (ph, i) {
      return '<div class="card phase-card"><span class="phase-index">0' + (i + 1) + '</span><div class="phase-days">' + esc(ph.days) + '</div><div class="card-title">' + esc(ph.name) + '</div><ul>' + ph.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>';
    }).join('');

    var pillarsDoneSel = DATA.pillars.filter(function (p) { return wd.pillars[p.id]; }).length;
    var milestonesHtml = [
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">Early YPP</span><span class="ms-val">' + num(Math.min(k.subscribers, 500)) + '/500 subs</span></div><div class="ms-row"><span>Subscribers</span><span>' + pct(k.subscribers, 500).toFixed(0) + '%</span></div><div class="bar"><div class="bar-fill green" style="width:' + pct(k.subscribers, 500).toFixed(1) + '%"></div></div><div class="ms-row"><span>Watch hours</span><span>' + num(Math.min(k.watchHours, 3000)) + '/3,000</span></div><div class="bar"><div class="bar-fill green" style="width:' + pct(k.watchHours, 3000).toFixed(1) + '%"></div></div></div>',
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">Full AdSense YPP</span><span class="ms-val">' + num(Math.min(k.subscribers, 1000)) + '/1,000 subs</span></div><div class="ms-row"><span>Subscribers</span><span>' + pct(k.subscribers, 1000).toFixed(0) + '%</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.subscribers, 1000).toFixed(1) + '%"></div></div><div class="ms-row"><span>Watch hours · 12 mo</span><span>' + num(Math.min(k.watchHours, 4000)) + '/4,000</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.watchHours, 4000).toFixed(1) + '%"></div></div><div class="ms-row"><span>or Shorts views · 90 d</span><span>' + num(k.shortsViews) + '/10M</span></div><div class="bar"><div class="bar-fill violet" style="width:' + pct(k.shortsViews, 10000000).toFixed(1) + '%"></div></div></div>',
      '<div class="card ms-card"><div class="ms-top"><span class="ms-title">25-Video Outlier Sprint</span><span class="ms-val">' + num(k.videosPublished) + '/25 long-form</span></div><div class="ms-row"><span>Videos published</span><span>' + pct(k.videosPublished, 25).toFixed(0) + '%</span></div><div class="bar"><div class="bar-fill" style="width:' + pct(k.videosPublished, 25).toFixed(1) + '%"></div></div><div class="ms-row"><span>Window</span><span>Days 60–90 · vidIQ 2026</span></div><div class="ms-row"><span>Weekly cadence</span><span>3 long-form + 1–2 Shorts</span></div></div>'
    ].join('');

    var weekTable = '<div class="table-wrap"><table class="data"><thead><tr><th>Week</th><th>Dates</th><th>Long-form (target 3)</th><th>Shorts (target 1–2)</th><th>Pillars</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>';

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">90-day roadmap · 2026–27</div><h1>The 25-Video Outlier Sprint</h1>',
      '  <p class="lede">The 2026 data-backed plan: 3 long-form videos (10–14 min) + 1–2 Shorts every week, a 50/50 mix of trending news and evergreen search topics, 25+ long-form videos inside 60–90 days, and Early YPP at 500 subscribers + 3,000 watch hours.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="weekly_report" type="button">' + ICON.copy + ' Weekly growth report command</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="day-strip">',
      '    <div class="card day-big"><div class="card-kicker">Sprint clock</div><div class="day-n">Day <span>' + day + '</span> <span style="font-size:26px;color:var(--muted)">/ 90</span></div><div class="day-sub">' + fmtDate(DATA.roadmap.start) + ' → ' + fmtDate(addDaysIso(DATA.roadmap.start, 89)) + ' · Week ' + cw + ' of 13</div><div class="bar mt-12"><div class="bar-fill" style="width:' + (day / 90 * 100).toFixed(1) + '%"></div></div></div>',
      '    <div class="card"><div class="flex between center wrap gap-8"><div><div class="card-kicker">Weekly log</div><div class="card-title">Week ' + sel + ' · ' + fmtDateShort(wdates.start) + ' – ' + fmtDateShort(wdates.end) + (sel === cw ? ' · current' : '') + '</div></div><div class="week-pills">' + pills + '</div></div>',
      '      <div class="week-inputs">',
      '        <div class="field"><label for="wk-lf">Long-form published <span class="faint">/ 3</span></label><input id="wk-lf" type="number" min="0" max="20" value="' + (wd.longform || 0) + '" data-change="week-field" data-field="longform" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-sh">Shorts published <span class="faint">/ 2</span></label><input id="wk-sh" type="number" min="0" max="20" value="' + (wd.shorts || 0) + '" data-change="week-field" data-field="shorts" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-subs">New subscribers</label><input id="wk-subs" type="number" min="0" value="' + (wd.subs || 0) + '" data-change="week-field" data-field="subs" data-week="' + sel + '"></div>',
      '        <div class="field"><label for="wk-hrs">Watch hours gained</label><input id="wk-hrs" type="number" min="0" value="' + (wd.hours || 0) + '" data-change="week-field" data-field="hours" data-week="' + sel + '"></div>',
      '      </div>',
      '      <div class="mono faint small mt-8">PILLARS THIS WEEK: ' + pillarsDoneSel + '/5 · long-form ' + (wd.longform || 0) + '/3 · Shorts ' + (wd.shorts || 0) + '/2</div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">5 weekly pillars</div><h2>Week ' + sel + ' non-negotiables</h2><p class="sub">Tap a pillar to tick it for the selected week. These are the five things that have to be true every single week.</p></div><div class="right"><span class="chip chip-gold">' + pillarsDoneSel + '/5 done · Week ' + sel + '</span></div></div>',
      '  <div class="pillar-grid">' + pillarsHtml + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Weekly tracker</div><h2>13-week log</h2></div></div>',
      '  ' + weekTable,
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Phases</div><h2>The 90-day path</h2></div></div>',
      '  <div class="grid grid-3">' + phasesHtml + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Milestones</div><h2>Where the numbers need to land</h2></div></div>',
      '  <div class="milestone-grid">' + milestonesHtml + '</div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: QA-31 Gate */
  function renderQA() {
    var active = state.episodes;
    var selId = state.ui.qaEpisode;
    var ep = getEp(selId) || active[0];
    if (!ep) return '<div class="page-head"><div><h1>QA-31 Gate</h1></div></div><div class="card"><p class="muted">Add an episode in the Pipeline first.</p></div>';
    state.ui.qaEpisode = ep.id;
    var q = qaVerdict(ep);
    var ringCls = q.verdict === 'pass' ? 'green' : q.verdict === 'veto' ? 'red' : 'gold';
    var verdictLabel = q.verdict === 'pass' ? 'CLEARED FOR PUBLISH' : q.verdict === 'veto' ? 'VETO — RELEASE BLOCKED' : 'PASS WITH WARNINGS';
    var verdictSub = q.verdict === 'pass' ? 'All 15 checks pass. QA-31 does not object to release.' : q.verdict === 'veto' ? 'QA-31 Guardrail exercises its binding veto over all 31 other agents. Open blockers: ' + q.blockers.join(', ') + '.' : 'Release allowed, but open warnings: ' + q.warnings.join(', ') + '.';

    var epChips = active.map(function (e) {
      var qv = qaVerdict(e);
      return '<button class="filter-chip' + (e.id === ep.id ? ' active' : '') + (qv.verdict === 'veto' ? ' ember' : '') + '" data-action="set-qa-episode" data-ep="' + esc(e.id) + '" type="button">' + esc(e.code) + ' · ' + qv.pass + '/15</button>';
    }).join('');

    var rows = DATA.checks.map(function (c) {
      var ok = !!ep.qa[c.id];
      var cls = ok ? ' pass' : (c.severity === 'blocker' ? ' fail-blocker' : ' fail-warning');
      return [
        '<div class="qa-row' + cls + '" role="checkbox" aria-checked="' + ok + '" tabindex="0" data-action="toggle-qa" data-check="' + c.id + '">',
        '  <span class="qa-check">' + (ok ? '✓' : '') + '</span>',
        '  <span class="qa-id">' + c.id + '</span>',
        '  <div><div class="qa-title">' + esc(c.title) + '</div><div class="qa-summary">' + esc(c.summary) + '</div></div>',
        '  <span class="chip ' + (c.severity === 'blocker' ? 'chip-red' : 'chip-gold') + '">' + c.severity.toUpperCase() + '</span>',
        '</div>'
      ].join('');
    }).join('');

    var qaAgent = AGENTS_BY_ID['QA-31'];
    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">QA-31 compliance &amp; pre-publish gate</div><h1>Inspector General Gate</h1>',
      '  <p class="lede">The 15 deterministic YouTube policy and quality checks from YouTube’s inauthentic-content update (15 July 2025). Any open blocker sets the verdict to VETO — the binding right of QA-31 Guardrail over all 31 other agents before anything is published.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-ember" data-action="copy-command" data-cmd="qa_audit" type="button">' + ICON.copy + ' Run QA-31 audit (Asra command)</button></div>',
      '</div>',

      '<div class="toolbar"><span class="mono faint small" style="letter-spacing:.1em;text-transform:uppercase">GATE FOR EPISODE:</span><div class="filter-chips">' + epChips + '</div></div>',

      '<div class="qa-grid">',
      '  <div>',
      '    <div class="card" style="margin-bottom:12px;padding:14px 16px"><div class="flex between center wrap gap-8"><div><div class="card-kicker">Inspecting</div><div class="card-title" style="font-size:22px">' + esc(ep.code) + ' · ' + esc(ep.title) + '</div></div>' + statusChip(ep.status) + '</div></div>',
      '    <div class="qa-list">' + rows + '</div>',
      '  </div>',
      '  <div class="verdict-box">',
      '    <div class="card ' + (q.verdict === 'veto' ? 'card-red' : q.verdict === 'warn' ? 'card-gold' : 'card-gold') + '">',
      '      <div class="ring-wrap"><div class="ring ' + ringCls + '" style="--p:' + (q.pass / q.total * 100).toFixed(1) + '"><div class="ring-txt">' + q.pass + '/' + q.total + '<small>CHECKS</small></div></div>',
      '      <div><div class="verdict-line">' + verdictLabel + '</div><div class="verdict-sub">' + esc(verdictSub) + '</div></div></div>',
      '      <hr class="hr">',
      '      <div class="btn-row">',
      '        <button class="btn btn-sm btn-gold" data-action="qa-mark-all" data-ep="' + esc(ep.id) + '" type="button">Mark all 15 pass</button>',
      '        <button class="btn btn-sm btn-ghost" data-action="qa-reset" data-ep="' + esc(ep.id) + '" type="button">Reset gate</button>',
      '        <button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="ep_qa" data-ep="' + esc(ep.id) + '" type="button">' + ICON.copy + ' Copy QA-31 command</button>',
      '      </div>',
      '      <p class="small faint mt-8">Blockers: ' + DATA.checks.filter(function (c) { return c.severity === 'blocker'; }).length + ' · Warnings: ' + DATA.checks.filter(function (c) { return c.severity === 'warning'; }).length + '. A failed blocker blocks the release; a warning is flagged but does not block.</p>',
      '    </div>',
      '    <div class="card card-red">',
      '      <div class="flex between center wrap gap-8"><div><div class="card-kicker" style="color:#ff9c9c">QA-31 Guardrail</div><div class="card-title">Inspector General &amp; Security Auditor</div></div><span class="veto-ribbon">⚖ Veto Power</span></div>',
      '      <p class="small muted mt-8">' + esc(qaAgent ? qaAgent.role : '') + ' — <span dir="rtl" lang="fa">بازرس کل، حراست، بازرسی، ایرادگیری، عیب‌یابی و تحقیق متقابل</span></p>',
      '      <ul class="small" style="color:#ffd5d5;margin:10px 0 0;padding-left:16px;line-height:1.5">',
      '        <li><strong>Security &amp; account protection (حراست):</strong> 2FA, recovery codes, least privilege, Content ID, licensing, zero-strike log.</li>',
      '        <li><strong>Cross-checking &amp; deep counter-research (تحقیق متقابل):</strong> re-verify every number against primary documents; hunt disconfirming evidence.</li>',
      '        <li><strong>Fault-finding &amp; debugging (ایرادگیری و عیب‌یابی):</strong> defects in code, scripts, audio/video and SEO, each logged with a reproducible fix.</li>',
      '        <li><strong>Binding veto (حق وتو):</strong> blocks the release of any output from the other 31 agents until every blocker is closed.</li>',
      '      </ul>',
      '      <hr class="hr">',
      '      <p class="small faint">Reference: YouTube Channel Monetization Policies — inauthentic content update (15 Jul 2025), support.google.com/youtube/answer/1311392. Policy packages: Pilot #01 ' + (DATA.pkgSummary['pilot-01'].artifacts[0]) + '/' + DATA.pkgSummary['pilot-01'].artifacts[1] + ' artefacts · ' + DATA.pkgSummary['pilot-01'].compliance + '% · fingerprint ' + DATA.pkgSummary['pilot-01'].fingerprint + '; Pilot #02 ' + DATA.pkgSummary['pilot-02'].compliance + '% · fingerprint ' + DATA.pkgSummary['pilot-02'].fingerprint + '.</p>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: Monetization */
  function renderMonetization() {
    var k = state.kpis, p = state.payout;
    var policyEpisodes = state.episodes.filter(function (e) { return e.status !== 'idea'; });
    var policyPass = policyEpisodes.filter(function (e) { return qaVerdict(e).verdict === 'pass'; }).length;
    var preflightDone = DATA.payout.preflight.filter(function (_, i) { return p.preflight[i]; }).length;
    var reqs = [
      { name: 'Subscribers', sub: 'Full YPP threshold · Early YPP at 500', val: num(k.subscribers) + ' / 1,000', ok: k.subscribers >= 1000 },
      { name: 'Watch hours · 12 months', sub: 'Or 10,000,000 Shorts views in 90 days', val: num(k.watchHours) + ' / 4,000', ok: k.watchHours >= 4000 },
      { name: 'Shorts views · 90 days', sub: 'Alternative route to YPP', val: num(k.shortsViews) + ' / 10,000,000', ok: k.shortsViews >= 10000000 },
      { name: 'Policy compliance', sub: 'Last 3 uploads 100% QA-31 pass', val: policyPass + ' / ' + policyEpisodes.length + ' episodes pass', ok: policyEpisodes.length > 0 && policyPass === policyEpisodes.length },
      { name: 'Channel country of residence', sub: 'Set 29 Dec 2026 · never change to Iran', val: DATA.payout.country + ' ✓', ok: true },
      { name: 'AdSense account linked', sub: 'Link in YouTube Studio → Earn after YPP approval', val: p.adsenseLinked ? 'Linked ✓' : 'Not yet', ok: !!p.adsenseLinked },
      { name: 'Payment path chosen', sub: 'Path A trusted-contact AdSense or Path B vetted MCN', val: p.chosenPath ? ('Path ' + p.chosenPath) : 'Undecided', ok: !!p.chosenPath },
      { name: '2FA + zero strikes', sub: 'Authenticator + offline backup codes · 0 copyright / community strikes', val: p.preflight[2] ? 'Active ✓' : 'Pending', ok: !!p.preflight[2] }
    ];
    var done = reqs.filter(function (r) { return r.ok; }).length;
    var readiness = Math.round(done / reqs.length * 100);
    var ringCls = readiness >= 100 ? 'green' : readiness >= 50 ? 'gold' : 'gold';

    var reqHtml = reqs.map(function (r) {
      var chip = r.ok ? '<span class="chip chip-green">✓ Ready</span>' : '<span class="chip chip-muted">Pending</span>';
      if (r.name === 'AdSense account linked') chip = '<button class="btn btn-xs ' + (r.ok ? 'btn-ghost' : 'btn-outline-gold') + '" data-action="toggle-adsense" type="button">' + (r.ok ? 'Mark not linked' : 'Mark linked') + '</button>';
      return '<div class="req-row"><div class="req-name">' + esc(r.name) + '<small>' + esc(r.sub) + '</small></div><div class="req-val"><span>' + esc(r.val) + '</span>' + chip + '</div></div>';
    }).join('');

    var hardRules = DATA.payout.hardRules.map(function (r) {
      var on = !!p.hardRules[r.id];
      return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-payout" data-group="hardRules" data-key="' + r.id + '" type="button" style="width:100%;text-align:left"><span class="box">✓</span><span class="ctext">' + esc(r.text) + '</span></button></li>';
    }).join('');

    function checklist(group, items) {
      return '<ul class="checklist">' + items.map(function (t, i) {
        var on = !!(p[group] && p[group][i]);
        return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-payout" data-group="' + group + '" data-key="' + i + '" type="button" style="width:100%;text-align:left"><span class="box">✓</span><span class="ctext">' + esc(t) + '</span></button></li>';
      }).join('') + '</ul>';
    }
    function countDone(group, n) { var c = 0; for (var i = 0; i < n; i++) if (p[group] && p[group][i]) c++; return c; }

    var preflight = DATA.payout.preflight.map(function (t, i) {
      var on = !!p.preflight[i];
      return '<li><button class="check-item' + (on ? ' done' : '') + '" data-action="toggle-preflight" data-key="' + i + '" type="button" style="width:100%;text-align:left"><span class="box">✓</span><span class="ctext">' + esc(t) + '</span></button></li>';
    }).join('');

    var mcnRows = DATA.payout.mcn.map(function (name) {
      var dec = (p.mcn && p.mcn[name]) || 'undecided';
      var note = (p.mcnNotes && p.mcnNotes[name]) || '';
      return [
        '<tr>',
        '  <td><strong>' + esc(name) + '</strong><span class="cell-sub">MCN / payout intermediary · candidate</span></td>',
        '  <td class="small muted" style="min-width:220px">Entity &amp; registry check · revenue share % · payout schedule &amp; minimum · references · Iran payout experience · red flags</td>',
        '  <td><select data-change="mcn-decision" data-name="' + esc(name) + '" aria-label="Decision for ' + esc(name) + '">',
        ['undecided:Undecided', 'shortlist:Shortlist', 'contacted:Contacted', 'rejected:Rejected'].map(function (o) { var kv = o.split(':'); return '<option value="' + kv[0] + '"' + (dec === kv[0] ? ' selected' : '') + '>' + kv[1] + '</option>'; }).join(''),
        '  </select></td>',
        '  <td><input type="text" value="' + esc(note) + '" placeholder="Notes…" data-change="mcn-note" data-name="' + esc(name) + '" aria-label="Notes for ' + esc(name) + '"></td>',
        '</tr>'
      ].join('');
    }).join('');

    var ledgerRows = (p.ledger || []).map(function (l, i) {
      var toman = Number(l.usd || 0) * Number(l.rate || 0) - Number(l.fee || 0);
      return '<tr><td class="mono small">' + esc(l.date) + '</td><td class="num">$' + num(l.usd) + '</td><td class="num">' + num(l.rate) + '</td><td class="num">' + num(l.fee) + '</td><td class="num"><strong>' + Math.round(toman).toLocaleString('en-US') + '</strong> T</td><td><button class="btn btn-xs btn-danger" data-action="del-ledger" data-idx="' + i + '" type="button">×</button></td></tr>';
    }).join('');
    var ledgerTotal = (p.ledger || []).reduce(function (s, l) { return s + Number(l.usd || 0) * Number(l.rate || 0) - Number(l.fee || 0); }, 0);

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">Monetization &amp; payout guide · Iran → Toman</div><h1>YPP Readiness &amp; Payout</h1>',
      '  <p class="lede">Preparation so the first YouTube Partner Program earnings can be collected safely in Toman — without risking the channel, the Google account or AdSense. Operational readiness checklist only; confirm final setup with a qualified professional.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-outline-gold" data-action="copy-command" data-cmd="mcn_due_diligence" type="button">' + ICON.copy + ' MCN due-diligence command</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="grid grid-2">',
      '    <div class="card">',
      '      <div class="ring-wrap" style="margin-bottom:12px"><div class="ring ' + ringCls + '" style="--p:' + readiness + '"><div class="ring-txt">' + readiness + '%<small>READY</small></div></div><div><div class="card-kicker">YPP readiness tracker</div><div class="card-title" style="font-size:26px">' + done + ' of ' + reqs.length + ' requirements met</div><p class="small muted mt-8">Channel country: <strong>' + esc(DATA.payout.country) + '</strong> · Studio currency: <strong>' + esc(DATA.payout.currency) + '</strong> · Early YPP at 500 subs + 3,000 hours.</p></div></div>',
      '      ' + reqHtml,
      '    </div>',
      '    <div style="display:flex;flex-direction:column;gap:14px">',
      '      <div class="card">',
      '        <div class="card-kicker">Three hard rules — never break these</div>',
      '        <div class="card-title">Safety rails</div>',
      '        <ul class="checklist mt-12">' + hardRules + '</ul>',
      '      </div>',
      '      <div class="card card-gold">',
      '        <div class="card-kicker">Payment mechanics</div>',
      '        <div class="card-title">$' + DATA.payout.thresholdUsd + ' threshold · ' + esc(DATA.payout.cycle) + ' cycle</div>',
      '        <p class="small muted mt-8">AdSense pays once your balance reaches the <strong>$' + DATA.payout.thresholdUsd + '</strong> threshold. Payments are issued between the <strong>' + DATA.payout.cycle + '</strong> of the month following the month the threshold was crossed (bank transfer / wire where available).</p>',
      '        <p class="small muted mt-8">Then: AdSense statement → convert USD → Toman through a reputable exchange → record date, USD, FX rate, Toman received and fee in the ledger below.</p>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Choose one payout path</div><h2>Path A — trusted contact vs Path B — MCN</h2><p class="sub">Google must see a payee who really lives in the country of the AdSense account. Never use an Iran IP, address, phone or bank account for AdSense; never change the channel’s country.</p></div><div class="right"><span class="chip ' + (p.chosenPath ? 'chip-gold' : 'chip-muted') + '">Current: ' + (p.chosenPath ? 'Path ' + p.chosenPath : 'Undecided') + '</span></div></div>',
      '  <div class="grid grid-2">',
      '    <div class="card path-card' + (p.chosenPath === 'A' ? ' selected' : '') + '">',
      '      <div class="path-head"><div><div class="card-kicker">Path A · recommended if a trusted relative lives abroad</div><div class="path-title">Trusted contact’s AdSense (UAE / Turkey / EU / US)</div></div><span class="path-badge">A</span></div>',
      '      <p class="card-note">The trusted person (a real resident of that country) opens/holds the AdSense account in their own name, with their own address, tax info (W-9 / W-8BEN) and local bank account. Link that publisher ID in YouTube Studio → Earn. The AdSense payee name must match the bank account holder.</p>',
      '      ' + checklist('pathA', DATA.payout.pathA),
      '      <div class="flex between center wrap gap-8 mt-8"><span class="mono faint small">' + countDone('pathA', DATA.payout.pathA.length) + '/' + DATA.payout.pathA.length + ' done</span><button class="btn btn-sm ' + (p.chosenPath === 'A' ? 'btn-gold' : 'btn-outline-gold') + '" data-action="choose-path" data-path="A" type="button">' + (p.chosenPath === 'A' ? '✓ Path A chosen' : 'Choose Path A') + '</button></div>',
      '    </div>',
      '    <div class="card path-card' + (p.chosenPath === 'B' ? ' selected' : '') + '">',
      '      <div class="path-head"><div><div class="card-kicker">Path B · no trusted relative needed</div><div class="path-title">Vetted YouTube payout MCN / intermediary</div></div><span class="path-badge">B</span></div>',
      '      <p class="card-note">A media company / MCN signs a written contract to represent the channel for monetisation — either linking its own AdSense or invoicing and paying out on a fixed schedule (commonly retaining 10–30%). You keep channel ownership and editorial control, stated explicitly in the contract.</p>',
      '      ' + checklist('pathB', DATA.payout.pathB),
      '      <div class="callout danger mt-8"><strong>Red flags — walk away:</strong><ul>' + DATA.payout.redFlags.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul></div>',
      '      <div class="flex between center wrap gap-8 mt-8"><span class="mono faint small">' + countDone('pathB', DATA.payout.pathB.length) + '/' + DATA.payout.pathB.length + ' done</span><button class="btn btn-sm ' + (p.chosenPath === 'B' ? 'btn-gold' : 'btn-outline-gold') + '" data-action="choose-path" data-path="B" type="button">' + (p.chosenPath === 'B' ? '✓ Path B chosen' : 'Choose Path B') + '</button></div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">MCN options · candidate shortlist</div><h2>Payout intermediaries to evaluate</h2><p class="sub">' + esc(DATA.payout.mcnNote) + '</p></div><div class="right"><button class="btn btn-sm btn-ghost" data-action="copy-command" data-cmd="mcn_due_diligence" type="button">' + ICON.copy + ' Copy due-diligence command</button></div></div>',
      '  <div class="table-wrap"><table class="data"><thead><tr><th>Option</th><th>What to verify before signing</th><th>Decision</th><th>Notes</th></tr></thead><tbody>' + mcnRows + '</tbody></table></div>',
      '  <p class="small faint mt-8">Compare against Path A: an MCN costs a revenue share (typically 10–30%) but removes the need for a trusted relative; Path A keeps fees at bank/exchange level but needs a genuinely trusted account holder and clear bookkeeping.</p>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Do now — before eligibility</div><h2>Pre-eligibility checklist</h2></div><div class="right"><span class="chip chip-gold">' + preflightDone + '/' + DATA.payout.preflight.length + ' done</span></div></div>',
      '  <div class="card"><ul class="checklist">' + preflight + '</ul></div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">FX ledger</div><h2>Toman conversion log</h2><p class="sub">Record every conversion: date, USD amount, FX rate, fee → Toman received. Kept locally and in ' + STATE_FILE + '.</p></div></div>',
      '  <div class="card">',
      '    <div class="ledger-form">',
      '      <div class="field"><label for="lg-date">Date</label><input id="lg-date" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></div>',
      '      <div class="field"><label for="lg-usd">USD amount</label><input id="lg-usd" type="number" min="0" step="0.01" placeholder="100"></div>',
      '      <div class="field"><label for="lg-rate">FX rate (Toman / USD)</label><input id="lg-rate" type="number" min="0" step="1" placeholder="e.g. 120000"></div>',
      '      <div class="field"><label for="lg-fee">Fee (Toman)</label><input id="lg-fee" type="number" min="0" step="1" placeholder="0"></div>',
      '      <button class="btn btn-gold" data-action="add-ledger" type="button">+ Add row</button>',
      '    </div>',
      (p.ledger && p.ledger.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th class="num">USD</th><th class="num">Rate</th><th class="num">Fee (T)</th><th class="num">Toman received</th><th></th></tr></thead><tbody>' + ledgerRows + '</tbody></table></div><div class="flex between mt-8"><span class="mono small muted">Total converted</span><span class="mono"><strong>' + Math.round(ledgerTotal).toLocaleString('en-US') + '</strong> Toman</span></div>' : '<p class="small faint">No conversions recorded yet.</p>'),
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ VIEW: Asra Brain Sync */
  var QUICK_CMDS = [
    { key: 'start_render', code: 'START_RENDER', name: 'Start Pilot #2 render', desc: 'Kick off the paused Byju’s render from its ready package (QA 15/15) without touching Pilot #1.' },
    { key: 'qa_audit', code: 'QA31_AUDIT_ALL', name: 'Run QA-31 audit', desc: 'Audit every active episode against the 15-check gate; blockers trigger QA-31’s binding veto.' },
    { key: 'x_promo', code: 'X_PROMO_UPDATE', name: 'Update X promo', desc: 'Refresh X promo posts + safe organic reply targets for scheduled episodes, within QA-31 anti-spam guardrails.' },
    { key: 'notion_sync', code: 'SYNC_NOTION_HQ', name: 'Sync Notion HQ', desc: 'Push KPIs, episode statuses and QA results to Company HQ and the Notion databases.' },
    { key: 'weekly_report', code: 'WEEKLY_GROWTH_REPORT', name: 'Weekly growth report', desc: 'What shipped, numbers vs targets, missed pillars and the next 3 moves for YouTube + X.' },
    { key: 'idea_backlog', code: 'REFRESH_IDEA_BACKLOG', name: 'Refresh idea backlog', desc: 'Re-score the high-CTR backlog (≥ 5 open ideas, 50/50 trend + evergreen) and propose the next 3 slots.' },
    { key: 'ab_review', code: 'AB_EXPERIMENT_REVIEW', name: '72h A/B review', desc: 'Review Pilot #01 thumbnail × title variants against CTR ≥ 6% and 30s retention ≥ 70%.' },
    { key: 'directive', code: 'DUAL_PLATFORM_BRIEF', name: 'Brief all 32 agents', desc: 'Re-brief all 32 agents on the dual YouTube + X directive, idea backlog and engagement guardrails.' }
  ];

  function renderSync() {
    var cmds = QUICK_CMDS.map(function (c) {
      var preview = quickCommand(c.key).split('\n').slice(2, 5).join('\n');
      return [
        '<div class="cmd-card">',
        '  <div class="cmd-top"><span class="cmd-code">' + c.code + '</span><button class="btn btn-xs btn-gold" data-action="copy-command" data-cmd="' + c.key + '" type="button">' + ICON.copy + ' Copy command</button></div>',
        '  <div class="cmd-name">' + esc(c.name) + '</div>',
        '  <div class="cmd-desc">' + esc(c.desc) + '</div>',
        '  <div class="cmd-preview">' + esc(preview) + '…</div>',
        '</div>'
      ].join('');
    }).join('');

    var stateSize = 0;
    try { stateSize = new Blob([JSON.stringify(state)]).size; } catch (e) { stateSize = JSON.stringify(state).length; }
    var logRows = (state.sync.log || []).map(function (l) {
      return '<div class="sync-log-row"><span class="t">' + shortTime(l.at) + '</span><span class="k">' + esc(l.kind) + '</span><span class="v">' + esc(l.label) + '</span></div>';
    }).join('') || '<p class="small faint">No sync activity yet. Copying a command or exporting state will be logged here.</p>';

    var importPreview = '';
    if (ui.pendingImport) {
      var inc = ui.pendingImport.state;
      var meta = ui.pendingImport.meta;
      importPreview = [
        '<div class="callout good mt-12">',
        '  <strong>Ready to import:</strong> ' + esc(meta.name || 'file') + ' · saved ' + esc(shortTime(inc.savedAt)) + '<br>',
        '  ' + inc.episodes.length + ' episodes · ' + num(inc.kpis.subscribers) + ' subs · ' + num(inc.kpis.watchHours) + ' watch hours · week ' + (inc.ui && inc.ui.roadmapWeek ? inc.ui.roadmapWeek : 1) + ' · path ' + esc(inc.payout.chosenPath || 'undecided'),
        '  <div class="btn-row mt-8"><button class="btn btn-sm btn-gold" data-action="apply-import" type="button">Apply import (replace local state)</button><button class="btn btn-sm btn-ghost" data-action="cancel-import" type="button">Cancel</button></div>',
        '</div>'
      ].join('');
    }

    return [
      '<div class="page-head">',
      '  <div><div class="eyebrow">Brain connection · sync bridge</div><h1>Asra Brain Sync</h1>',
      '  <p class="lede">Two honest lanes connect this standalone PWA with Asra in Pickle chat: clipboard commands and a JSON state file. No fake API calls, no silent backend tricks.</p></div>',
      '  <div class="page-actions"><button class="btn btn-sm btn-gold" data-action="export-state" type="button">' + ICON.download + ' Export ' + STATE_FILE + '</button><button class="btn btn-sm btn-ghost" data-action="pick-import" type="button">' + ICON.upload + ' Import state</button></div>',
      '</div>',

      '<div class="callout">',
      '  <strong>How this bridge works — read once.</strong> This site is a static PWA, so it cannot call Pickle’s internal backend APIs directly. ',
      '  <strong>Lane 1 · Copy command for Asra:</strong> every “Copy … command” button copies a clean, structured command to your clipboard — paste it straight into Pickle chat so Asra executes it with full context. ',
      '  <strong>Lane 2 · State sync:</strong> export <span class="mono">' + STATE_FILE + '</span> from here and hand it to Asra, or import the updated snapshot Asra gives you — local edits stay in this browser until you export them. ',
      '  <strong>Live direct execution</strong> (running agents, rendering videos, uploading, writing to Notion) runs inside the <strong>Pickle Mini-App “Ascent &amp; Ashes HQ”</strong>, which is connected to the workspace backend. This app is your planning, tracking and sync cockpit.',
      '  <div class="btn-row mt-12"><button class="btn btn-sm btn-outline-gold" data-action="copy-state-brief" type="button">' + ICON.copy + ' Copy State Brief for Asra</button><button class="btn btn-sm btn-ghost" data-action="copy-json" type="button">' + ICON.copy + ' Copy state JSON</button></div>',
      '</div>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Lane 1 · clipboard commands</div><h2>One-click commands for Asra</h2><p class="sub">Each button copies a structured ASRA COMMAND block. Paste it into Pickle chat; every command carries the current state stamp and episode context.</p></div></div>',
      '  <div class="cmd-grid">' + cmds + '</div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Lane 2 · state file</div><h2>State Sync — ' + STATE_FILE + '</h2><p class="sub">Export your local edits for Asra, or import a fresh snapshot from Asra. Import replaces this browser’s local state (everything in the file is validated before it is applied).</p></div></div>',
      '  <div class="sync-cols">',
      '    <div class="card">',
      '      <div class="card-kicker">Export · web app → Asra</div>',
      '      <div class="card-title">' + ICON.download + ' Download state snapshot</div>',
      '      <p class="card-note mt-8">Writes <span class="mono">' + STATE_FILE + '</span> with KPIs, episodes, stages, QA gates, 13-week roadmap, agent statuses and payout tracker. Send the file to Asra in Pickle chat, or paste the State Brief.</p>',
      '      <div class="btn-row mt-12"><button class="btn btn-gold" data-action="export-state" type="button">' + ICON.download + ' Export ' + STATE_FILE + '</button><button class="btn btn-outline-gold" data-action="copy-json" type="button">' + ICON.copy + ' Copy JSON</button><button class="btn btn-ghost" data-action="copy-state-brief" type="button">' + ICON.copy + ' Copy State Brief</button></div>',
      '      <hr class="hr">',
      '      <div class="stat-row">',
      '        <div class="stat"><span class="sv">' + state.episodes.length + '</span><span class="sl">Episodes</span></div>',
      '        <div class="stat"><span class="sv">' + (JSON.stringify(state).length / 1024).toFixed(1) + ' KB</span><span class="sl">State size</span></div>',
      '        <div class="stat"><span class="sv">' + (state.sync.lastExportAt ? shortTime(state.sync.lastExportAt) : '—') + '</span><span class="sl">Last export</span></div>',
      '        <div class="stat"><span class="sv">' + (state.sync.lastImportAt ? shortTime(state.sync.lastImportAt) : '—') + '</span><span class="sl">Last import</span></div>',
      '      </div>',
      '    </div>',
      '    <div class="card">',
      '      <div class="card-kicker">Import · Asra → web app</div>',
      '      <div class="card-title">' + ICON.upload + ' Import state snapshot</div>',
      '      <p class="card-note mt-8">Drop the <span class="mono">' + STATE_FILE + '</span> that Asra updated (or any earlier export). You will see a summary and confirm before anything is replaced.</p>',
      '      <label class="dropzone mt-12" for="import-file" id="dropzone"><strong>Choose ' + STATE_FILE + '</strong> or drop it here<br><span class="mono small">.json · validated before apply</span><input id="import-file" type="file" accept="application/json,.json" hidden data-change="import-file"></label>',
      importPreview,
      '      <hr class="hr">',
      '      <div class="flex between center wrap gap-8"><span class="small muted">Reset this device to the seeded 29 Dec 2026 state (cannot be undone once confirmed).</span><button class="btn btn-sm ' + (ui.pendingConfirm === 'reset-state' ? 'btn-ember' : 'btn-danger') + '" data-action="reset-state" type="button">' + (ui.pendingConfirm === 'reset-state' ? 'Click again to confirm reset' : 'Reset to defaults') + '</button></div>',
      '    </div>',
      '  </div>',
      '</section>',

      '<section class="section">',
      '  <div class="section-head"><div><div class="eyebrow">Activity</div><h2>Sync log</h2></div><div class="right"><button class="btn btn-xs btn-ghost" data-action="clear-sync-log" type="button">Clear log</button></div></div>',
      '  <div class="card"><div class="sync-log" id="sync-log">' + logRows + '</div></div>',
      '</section>',

      '<section class="section">',
      '  <div class="grid grid-3">',
      '    <div class="card"><div class="card-kicker">Step 1</div><div class="card-title">Work here</div><p class="card-note mt-8">Update KPIs, tick episode stages, gate QA-31, log your week and payout progress. Everything saves instantly to this device (localStorage) and works offline.</p></div>',
      '    <div class="card"><div class="card-kicker">Step 2</div><div class="card-title">Send to Asra</div><p class="card-note mt-8">Export <span class="mono">' + STATE_FILE + '</span> or copy a command / the State Brief and paste it into Pickle chat. Asra reads it and executes in the workspace.</p></div>',
      '    <div class="card"><div class="card-kicker">Step 3</div><div class="card-title">Bring updates back</div><p class="card-note mt-8">Import the snapshot Asra returns to see new episode stages, QA verdicts and KPIs here — or watch them live in the Pickle Mini-App “Ascent &amp; Ashes HQ”.</p></div>',
      '  </div>',
      '</section>'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ export / import */
  function exportPayload() {
    var payload = clone(state);
    payload.savedAt = nowIso();
    payload.exportMeta = { app: 'ascent-and-ashes-web', schema: 1, exportedAt: nowIso(), source: 'Standalone PWA · Asra Brain Sync' };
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
    } catch (e) { toast('Download failed: ' + e.message, true); }
    state.sync.lastExportAt = nowIso();
    logSync('export', STATE_FILE + ' downloaded (' + (text.length / 1024).toFixed(1) + ' KB)');
    save();
    toast('Exported ' + STATE_FILE);
    render();
  }
  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { toast('File too large (max 2 MB)', true); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var raw = JSON.parse(String(reader.result));
        if (!raw || typeof raw !== 'object' || !raw.kpis || !Array.isArray(raw.episodes) || !raw.payout) {
          toast('Not a valid ascent-ashes-state.json snapshot', true);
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
        toast('Snapshot loaded — review and apply');
        render();
      } catch (e) {
        toast('Could not parse JSON: ' + e.message, true);
      }
    };
    reader.onerror = function () { toast('Could not read file', true); };
    reader.readAsText(file);
  }
  function applyImport() {
    if (!ui.pendingImport) return;
    state = ui.pendingImport.state;
    state.sync.lastImportAt = nowIso();
    logSync('import', (ui.pendingImport.meta.name || STATE_FILE) + ' applied · ' + state.episodes.length + ' episodes');
    ui.pendingImport = null;
    save();
    toast('State imported from ' + STATE_FILE);
    render();
  }

  /* ------------------------------------------------------------------ events */
  function handleAction(action, el) {
    var epId, ep;
    switch (action) {
      case 'goto': goto(el.dataset.route); break;
      case 'toggle-kpi-edit': ui.kpiEdit = !ui.kpiEdit; render(); break;
      case 'agent-dept': ui.agentDept = el.dataset.dept; render(); break;
      case 'filter-dept': ui.agentDept = (ui.agentDept === el.dataset.dept ? 'all' : el.dataset.dept); render(); setTimeout(function () { var d = document.getElementById('directory'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30); break;
      case 'toggle-leads': ui.agentLeadsOnly = !ui.agentLeadsOnly; render(); break;
      case 'toggle-veto': ui.agentVetoOnly = !ui.agentVetoOnly; render(); break;
      case 'reset-agent-filters': ui.agentDept = 'all'; ui.agentSearch = ''; ui.agentLeadsOnly = false; ui.agentVetoOnly = false; render(); break;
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
            logSync('command', label + ' copied to clipboard');
            save();
            toast('Command copied — paste it into Pickle chat for Asra');
            var logEl = document.getElementById('sync-log');
            if (logEl) {
              var rows = state.sync.log.map(function (l) { return '<div class="sync-log-row"><span class="t">' + shortTime(l.at) + '</span><span class="k">' + esc(l.kind) + '</span><span class="v">' + esc(l.label) + '</span></div>'; }).join('');
              logEl.innerHTML = rows;
            }
          } else {
            toast('Clipboard blocked by the browser — use Copy State JSON in the sync tab', true);
          }
        });
        break;
      }
      case 'copy-state-brief': copyText(stateBrief()).then(function (ok) { toast(ok ? 'State Brief copied — paste it into Pickle chat' : 'Clipboard blocked', !ok); if (ok) { logSync('brief', 'State Brief copied'); save(); refreshLog(); } }); break;
      case 'copy-json': copyText(JSON.stringify(exportPayload(), null, 2)).then(function (ok) { toast(ok ? 'State JSON copied' : 'Clipboard blocked', !ok); if (ok) { logSync('json', 'State JSON copied'); save(); refreshLog(); } }); break;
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
          toast('State reset to the seeded snapshot');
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
      case 'qa-mark-all': ep = getEp(el.dataset.ep); if (!ep) return; DATA.checks.forEach(function (c) { ep.qa[c.id] = true; }); toast(ep.code + ' QA gate set to 15/15'); commit(); break;
      case 'qa-reset': ep = getEp(el.dataset.ep); if (!ep) return; DATA.checks.forEach(function (c) { ep.qa[c.id] = false; }); toast(ep.code + ' QA gate reset'); commit(); break;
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
        if (!date || !(usd > 0) || !(rate > 0)) { toast('Enter a date, USD amount and FX rate', true); break; }
        if (!Array.isArray(state.payout.ledger)) state.payout.ledger = [];
        state.payout.ledger.push({ date: date, usd: usd, rate: rate, fee: fee });
        commit();
        toast('Conversion logged');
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
    var rows = state.sync.log.map(function (l) { return '<div class="sync-log-row"><span class="t">' + shortTime(l.at) + '</span><span class="k">' + esc(l.kind) + '</span><span class="v">' + esc(l.label) + '</span></div>'; }).join('');
    logEl.innerHTML = rows || '<p class="small faint">No sync activity yet. Copying a command or exporting state will be logged here.</p>';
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
      if (cnt) cnt.textContent = 'SHOWING ' + DATA.agents.filter(agentMatches).length + ' OF ' + DATA.agents.length + ' AGENTS';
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
      el.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tehran' });
    } catch (e) { el.textContent = new Date().toTimeString().slice(0, 5); }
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
    toast('Ascent & Ashes Studio installed');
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
          toast(ios ? 'On iPhone/iPad: Share → Add to Home Screen' : 'Use your browser menu → Install app / Add to Home screen', false);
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
    qa: renderQA,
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
    ui.route = parseRoute();
    if (!location.hash) history.replaceState(null, '', '#/overview');
    render();
    var fb = document.getElementById('footer-build');
    if (fb) fb.textContent = 'PWA v' + APP_VERSION + ' · offline-ready · state saved locally · ' + STATE_FILE;
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
