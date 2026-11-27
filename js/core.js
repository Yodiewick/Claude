/* Hora core: storage, settings, routing, dock, launcher, sound, toasts, sheets. */
(() => {
  const Hora = (window.Hora = {});
  const root = document.documentElement;

  // ---------- DOM helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function html(str) {
    const t = document.createElement("template");
    t.innerHTML = str.trim();
    return t.content.firstElementChild;
  }
  Object.assign(Hora, { $, $$, esc, html });

  // ---------- Storage (per device; always optional) ----------
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("hora." + key); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) { try { localStorage.setItem("hora." + key, JSON.stringify(value)); } catch {} },
    clearAll() {
      try { Object.keys(localStorage).filter((k) => k.startsWith("hora.")).forEach((k) => localStorage.removeItem(k)); } catch {}
    },
  };
  Hora.store = store;

  // ---------- Formatting ----------
  const pad = (n, l = 2) => String(Math.floor(Math.abs(n))).padStart(l, "0");
  function fmtDuration(ms, { cs = false, forceHours = false } = {}) {
    const neg = ms < 0; ms = Math.abs(ms);
    const totalS = cs ? Math.floor(ms / 1000) : Math.ceil(ms / 1000 - 1e-9);
    const h = Math.floor(totalS / 3600), m = Math.floor((totalS % 3600) / 60), s = totalS % 60;
    let out = h || forceHours ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
    if (cs) out += "." + pad(Math.floor((ms % 1000) / 10));
    return (neg ? "−" : "") + out;
  }
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }
  function dayOfYear(d) { return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5); }
  const daysInYear = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
  function timeStr(d, { seconds = false, tz } = {}) {
    const o = { hour: "numeric", minute: "2-digit", hour12: !Hora.settings.use24h };
    if (seconds) o.second = "2-digit";
    if (tz) o.timeZone = tz;
    if (Hora.settings.use24h) o.hourCycle = "h23";
    return new Intl.DateTimeFormat(undefined, o).format(d);
  }
  Object.assign(Hora, { pad, fmtDuration, dayKey, isoWeek, dayOfYear, daysInYear, timeStr });

  // ---------- Settings ----------
  function twelveHourDefault() {
    try { return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 === true; }
    catch { return false; }
  }
  const defaults = {
    use24h: !twelveHourDefault(),
    seconds: true,
    theme: "auto",          // auto | light | dark
    accent: "iris",
    clockStyle: "digital",  // digital | analog
    widgets: true,
    sound: true,
    wakeLock: false,
    dock: ["clock", "timer", "stopwatch", "world"],
  };
  const saved = store.get("settings", {});
  // Carry over choices from the first version of the site
  if (saved.use24h === undefined && store.get("use24h", null) !== null) saved.use24h = store.get("use24h");
  if (saved.seconds === undefined && store.get("seconds", null) !== null) saved.seconds = store.get("seconds");
  Hora.settings = Object.assign({}, defaults, saved);
  Hora.saveSettings = () => { store.set("settings", Hora.settings); Hora.applySettings(); };

  const accents = {
    iris:   { name: "Iris",   dark: ["#8ea8ff", "#c79bff"], light: ["#4a5fe0", "#9a4fd8"] },
    ocean:  { name: "Ocean",  dark: ["#6cd0ff", "#6f8dff"], light: ["#0a84c6", "#3d5ce0"] },
    mint:   { name: "Mint",   dark: ["#6ee7b7", "#4fc3dc"], light: ["#0e9a6c", "#0f8aa8"] },
    sunset: { name: "Sunset", dark: ["#ffb07a", "#ff7a9c"], light: ["#e0661f", "#d93a6a"] },
    rose:   { name: "Rose",   dark: ["#ff9ec4", "#c9a2ff"], light: ["#d6336c", "#8f4fd8"] },
    gold:   { name: "Gold",   dark: ["#ffd479", "#ffa25e"], light: ["#b7791f", "#d9601a"] },
  };
  Hora.accents = accents;

  const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const resolvedTheme = () => Hora.settings.theme === "auto" ? (darkQuery && !darkQuery.matches ? "light" : "dark") : Hora.settings.theme;
  Hora.resolvedTheme = resolvedTheme;
  darkQuery?.addEventListener?.("change", () => Hora.settings.theme === "auto" && Hora.applySettings());

  Hora.applySettings = () => {
    const theme = resolvedTheme();
    root.dataset.theme = theme;
    const acc = accents[Hora.settings.accent] || accents.iris;
    root.style.setProperty("--accent", acc[theme][0]);
    root.style.setProperty("--accent-2", acc[theme][1]);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#f4f3ef" : "#0b0d12";
    document.body.classList.toggle("no-seconds", !Hora.settings.seconds);
    Hora.applyPalette?.();
    renderDock();
    updateWakeLock();
    Hora.emit("settings");
  };

  // ---------- Tiny event bus ----------
  const listeners = {};
  Hora.on = (ev, fn) => (listeners[ev] ||= []).push(fn);
  Hora.emit = (ev, data) => (listeners[ev] || []).forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });

  // ---------- Stats log ----------
  Hora.stats = store.get("stats", { days: {} });
  Hora.addStat = (key, amount = 1) => {
    const k = dayKey();
    const d = (Hora.stats.days[k] ||= {});
    d[key] = (d[key] || 0) + amount;
    store.set("stats", Hora.stats);
    Hora.emit("stats");
  };
  Hora.statOn = (key, date) => (Hora.stats.days[dayKey(date)] || {})[key] || 0;

  // ---------- Icons ----------
  const P = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4M9.5 2.5h5M19 6l-1.5 1.5"/>',
    stopwatch: '<path d="M7 3h10v4a5 5 0 0 1-10 0V3zM7 21h10v-4a5 5 0 0 0-10 0v4z"/>',
    focus: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    countdown: '<path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/>',
    timecalc: '<circle cx="9" cy="10" r="6"/><path d="M9 7v3l2 1.5M15 15h6M18 12v6"/>',
    calculator: '<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
    converter: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    tasks: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    notes: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h6M9 16h6"/>',
    breathe: '<path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z"/><path d="M12 8v6"/>',
    random: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/><circle cx="8.5" cy="15.5" r="1"/><circle cx="12" cy="12" r="1"/>',
    habit: '<path d="M12 21.5a7 7 0 0 0 7-7c0-4.5-3.5-6.5-4.5-11-2 2-2.5 4.5-3 6-1-1-1.5-2.2-2-3.5-2 2.2-4.5 5-4.5 8.5a7 7 0 0 0 7 7z"/>',
    stats: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    prefs: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    apps: '<rect x="4" y="4" width="6" height="6" rx="1.8"/><rect x="14" y="4" width="6" height="6" rx="1.8"/><rect x="4" y="14" width="6" height="6" rx="1.8"/><rect x="14" y="14" width="6" height="6" rx="1.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    skip: '<path d="M6 5l9 7-9 7zM18 5v14"/>',
    swap: '<path d="M7 4L3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    chevL: '<path d="M15 5l-7 7 7 7"/>',
    chevR: '<path d="M9 5l7 7-7 7"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  };
  Hora.icon = (name, size = 20, sw = 1.7) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ""}</svg>`;

  // Swap a button's icon only when it changes, so a click in progress is never lost
  Hora.setIcon = (btn, name, size = 26) => {
    if (btn.dataset.icon === name) return;
    btn.dataset.icon = name;
    btn.innerHTML = Hora.icon(name, size, name === "pause" ? 2.2 : 2);
  };

  // ---------- Sound (Web Audio, starts after first interaction) ----------
  let actx;
  function audio() {
    try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === "suspended") actx.resume(); return actx; }
    catch { return null; }
  }
  document.addEventListener("pointerdown", () => audio(), { once: true });
  Hora.tone = (freq, start, dur, vol = 0.18, type = "sine") => {
    const ctx = audio(); if (!ctx) return;
    const t = ctx.currentTime + start;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  };
  Hora.chime = () => {
    if (!Hora.settings.sound) return;
    [[880, 0], [1108.7, 0.16], [1318.5, 0.32]].forEach(([f, s]) => Hora.tone(f, s, 1.2));
  };
  Hora.click = () => Hora.settings.sound && Hora.tone(1400, 0, 0.05, 0.05, "triangle");
  let alarmTimer = null;
  Hora.startAlarm = () => {
    Hora.stopAlarm();
    let n = 0;
    Hora.chime();
    alarmTimer = setInterval(() => { if (++n > 12) return Hora.stopAlarm(); Hora.chime(); }, 2200);
    try { navigator.vibrate?.([300, 150, 300, 150, 300]); } catch {}
  };
  Hora.stopAlarm = () => { clearInterval(alarmTimer); alarmTimer = null; };

  // ---------- Toast ----------
  let toastTimer;
  Hora.toast = (msg) => {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
  };

  // ---------- Sheet (in-page dialog) ----------
  Hora.sheet = ({ icon = "bell", title, body = "", actions = [{ label: "OK", primary: true }] }) => {
    const wrap = $("#sheet");
    wrap.innerHTML = "";
    const card = html(`<div class="sheet-card" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-icon">${Hora.icon(icon, 26)}</div>
      <h2>${esc(title)}</h2>${body ? `<p>${esc(body)}</p>` : ""}
      <div class="sheet-actions"></div></div>`);
    const row = $(".sheet-actions", card);
    const close = () => { wrap.hidden = true; Hora.stopAlarm(); };
    actions.forEach((a) => {
      const b = html(`<button class="btn ${a.primary ? "btn-primary" : ""}">${esc(a.label)}</button>`);
      b.addEventListener("click", () => { close(); a.onClick?.(); });
      row.append(b);
    });
    wrap.append(card);
    wrap.hidden = false;
    $("button", row)?.focus();
  };

  // ---------- Wake lock ----------
  let wakeSentinel = null;
  async function updateWakeLock() {
    try {
      if (Hora.settings.wakeLock && document.visibilityState === "visible" && !wakeSentinel && navigator.wakeLock) {
        wakeSentinel = await navigator.wakeLock.request("screen");
        wakeSentinel.addEventListener("release", () => (wakeSentinel = null));
      } else if (!Hora.settings.wakeLock && wakeSentinel) {
        await wakeSentinel.release(); wakeSentinel = null;
      }
    } catch { wakeSentinel = null; }
  }
  document.addEventListener("visibilitychange", updateWakeLock);

  // ---------- App registry & router ----------
  const apps = [];
  const byId = {};
  Hora.apps = apps;
  Hora.register = (app) => { apps.push(app); byId[app.id] = app; };
  Hora.categories = ["Time", "Tools", "Wellbeing", "You"];
  let current = null;

  function show(id) {
    const app = byId[id] || byId.clock;
    if (current === app) return;
    const views = $("#views");
    if (current) { current.el.hidden = true; current.hide?.(); }
    if (!app.el) {
      app.el = html(`<section class="view view-${app.id}" aria-label="${esc(app.name)}"></section>`);
      views.append(app.el);
      app.mount(app.el);
    }
    app.el.hidden = false;
    app.el.classList.remove("enter"); void app.el.offsetWidth; app.el.classList.add("enter");
    views.scrollTop = 0;
    current = app;
    app.show?.();
    app.tick?.(new Date());
    document.body.dataset.view = app.id;
    renderDock();
  }
  Hora.go = (id) => {
    closeLauncher();
    if (location.hash.slice(1) === id) show(id);
    else location.hash = id;
  };
  Hora.current = () => current;
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));

  // ---------- Dock ----------
  function renderDock() {
    const dock = $("#dock");
    if (!dock || !apps.length) return;
    const ids = Hora.settings.dock.filter((id) => byId[id]).slice(0, 4);
    dock.innerHTML = "";
    ids.forEach((id) => {
      const a = byId[id];
      const b = html(`<a class="dock-item ${current === a ? "active" : ""}" href="#${a.id}" ${current === a ? 'aria-current="page"' : ""}>${Hora.icon(a.icon, 22)}<span>${esc(a.short || a.name)}</span></a>`);
      b.addEventListener("click", (e) => { e.preventDefault(); Hora.go(a.id); });
      dock.append(b);
    });
    const inDock = current && ids.includes(current.id);
    const more = html(`<button class="dock-item dock-apps ${!inDock && current ? "active" : ""}" aria-label="All apps">${Hora.icon(!inDock && current ? current.icon : "apps", 22)}<span>${!inDock && current ? esc(current.short || current.name) : "Apps"}</span></button>`);
    more.addEventListener("click", openLauncher);
    dock.append(more);
  }
  Hora.renderDock = renderDock;

  // ---------- Launcher ----------
  function buildLauncher(filter = "") {
    const grid = $("#launcherGrid");
    const q = filter.trim().toLowerCase();
    grid.innerHTML = "";
    let first = null;
    Hora.categories.forEach((cat) => {
      const list = apps.filter((a) => a.category === cat && (!q || (a.name + " " + (a.keywords || "")).toLowerCase().includes(q)));
      if (!list.length) return;
      const sec = html(`<div class="launch-group"><h3>${cat}</h3><div class="launch-grid"></div></div>`);
      list.forEach((a) => {
        first ||= a;
        const t = html(`<button class="launch-tile"><span class="app-icon" style="--c1:${a.colors[0]};--c2:${a.colors[1]}">${Hora.icon(a.icon, 26, 1.9)}</span><span class="launch-name">${esc(a.name)}</span></button>`);
        t.addEventListener("click", () => Hora.go(a.id));
        $(".launch-grid", sec).append(t);
      });
      grid.append(sec);
    });
    if (!first) grid.innerHTML = `<p class="launch-empty">No apps match “${esc(filter)}”.</p>`;
    return first;
  }
  function openLauncher() {
    const l = $("#launcher");
    const input = $("#launcherSearch");
    input.value = "";
    buildLauncher();
    l.hidden = false;
    requestAnimationFrame(() => l.classList.add("open"));
    if (matchMedia("(pointer: fine)").matches) setTimeout(() => input.focus(), 60);
  }
  function closeLauncher() {
    const l = $("#launcher");
    if (l.hidden) return;
    l.classList.remove("open");
    setTimeout(() => { if (!l.classList.contains("open")) l.hidden = true; }, 220);
  }
  Hora.openLauncher = openLauncher;
  Hora.closeLauncher = closeLauncher;

  // ---------- Running pills (timer / stopwatch / focus shown on every screen) ----------
  const pillSources = [];
  Hora.addPill = (fn) => pillSources.push(fn);
  function renderPills() {
    const box = $("#pills");
    const pills = pillSources.map((f) => f()).filter(Boolean).filter((p) => p.app !== current?.id);
    const sig = pills.map((p) => p.app + p.text + p.paused).join("|");
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = "";
    pills.forEach((p) => {
      const b = html(`<button class="pill ${p.paused ? "paused" : ""}">${Hora.icon(p.icon, 14, 2)}<span>${esc(p.text)}</span></button>`);
      b.addEventListener("click", () => Hora.go(p.app));
      box.append(b);
    });
    document.body.classList.toggle("has-pills", pills.length > 0);
  }

  // ---------- Main loop ----------
  const tickers = [];
  Hora.onTick = (fn) => tickers.push(fn);   // background checks, run even when hidden
  let lastTitle = "";
  function loop() {
    const now = new Date();
    tickers.forEach((fn) => fn(now));
    current?.tick?.(now);
    renderPills();
    const t = Hora.titleOverride?.() || `${timeStr(now)} · Hora`;
    if (t !== lastTitle) { document.title = t; lastTitle = t; }
  }
  function rafLoop() { loop(); requestAnimationFrame(rafLoop); }

  // ---------- Boot ----------
  Hora.boot = () => {
    // Top bar buttons
    $("#brand").addEventListener("click", () => Hora.go("clock"));
    $("#toggleTheme").addEventListener("click", () => {
      Hora.settings.theme = resolvedTheme() === "dark" ? "light" : "dark";
      Hora.saveSettings();
    });
    $("#toggleFull").addEventListener("click", () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => Hora.toast("Fullscreen isn't available here"));
      else document.exitFullscreen?.();
    });
    $("#openPrefs").addEventListener("click", () => Hora.go("prefs"));
    $("#launcher").addEventListener("click", (e) => { if (e.target.id === "launcher") closeLauncher(); });
    $("#launcherClose").addEventListener("click", closeLauncher);
    $("#launcherSearch").addEventListener("input", (e) => buildLauncher(e.target.value));
    $("#launcherSearch").addEventListener("keydown", (e) => {
      if (e.key === "Enter") { const a = buildLauncher(e.target.value); if (a) Hora.go(a.id); }
    });

    // Keyboard shortcuts (ignored while typing)
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { if (!$("#sheet").hidden) { $("#sheet").hidden = true; Hora.stopAlarm(); } else closeLauncher(); return; }
      const tag = (e.target.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || e.target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (current?.key?.(e) === true) return;   // let the open app handle it first
      const k = e.key.toLowerCase();
      if (k === "/" || k === "k") { e.preventDefault(); openLauncher(); }
      else if (k === "f") $("#toggleFull").click();
      else if (k === "t" && current?.id === "clock") $("#toggleTheme").click();
      else if (k === "s" && current?.id === "clock") { Hora.settings.seconds = !Hora.settings.seconds; Hora.saveSettings(); Hora.toast(Hora.settings.seconds ? "Seconds on" : "Seconds off"); }
      else if (k === "h" && current?.id === "clock") { Hora.settings.use24h = !Hora.settings.use24h; Hora.saveSettings(); Hora.toast(Hora.settings.use24h ? "24-hour time" : "12-hour time"); }
      else if (/^[1-9]$/.test(k)) { const id = Hora.settings.dock[+k - 1]; if (id) Hora.go(id); }
    });

    Hora.applySettings();
    show(location.hash.slice(1) || "clock");
    rafLoop();
    setInterval(() => { if (document.hidden) loop(); }, 1000);
  };
})();
