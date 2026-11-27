/* Time apps: Clock, Timer, Stopwatch, World, Calendar, Countdown, Time Calc */
(() => {
  const { $, $$, esc, html, pad, fmtDuration, store, icon, setIcon } = Hora;

  // ---------- Shared UI helpers ----------
  let ringId = 0;
  Hora.ring = () => {
    const id = "rg" + ringId++;
    return `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--accent)"/><stop offset="1" style="stop-color:var(--accent-2)"/></linearGradient></defs>
      <circle class="ring-track" cx="60" cy="60" r="54"/>
      <circle class="ring-fill" cx="60" cy="60" r="54" pathLength="100" stroke="url(#${id})" transform="rotate(-90 60 60)"/>
    </svg>`;
  };
  Hora.setRing = (svg, frac) => { $(".ring-fill", svg).style.strokeDashoffset = String(100 * (1 - Math.max(0, Math.min(1, frac)))); };
  Hora.seg = (options, value, onChange) => {
    const el = html(`<div class="seg" role="tablist"></div>`);
    options.forEach(([v, label]) => {
      const b = html(`<button role="tab" data-v="${esc(v)}">${esc(label)}</button>`);
      b.addEventListener("click", () => { el.set(v); onChange(v); });
      el.append(b);
    });
    el.set = (v) => $$("button", el).forEach((b) => b.setAttribute("aria-selected", String(b.dataset.v === String(v))));
    el.set(value);
    return el;
  };
  Hora.head = (title, sub = "") => `<header class="page-head"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ""}</header>`;
  const fmtDate = (d, o = { weekday: "long", month: "long", day: "numeric", year: "numeric" }) => new Intl.DateTimeFormat(undefined, o).format(d);
  Hora.fmtDate = fmtDate;
  const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? "" : "s"}`;
  Hora.plural = plural;
  function relDays(target, now = new Date()) {
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const b = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    const d = Math.round((b - a) / 864e5);
    if (d === 0) return "Today";
    if (d === 1) return "Tomorrow";
    if (d === -1) return "Yesterday";
    return d > 0 ? `in ${plural(d, "day")}` : `${plural(-d, "day")} ago`;
  }
  Hora.relDays = relDays;

  // ---------- Time-of-day ambience ----------
  const palettes = {
    dark: {
      night: ["#2a3a9e", "#5b2a9e", "#0d5f73"], morning: ["#d97a3b", "#b8457a", "#3b6fd8"],
      day: ["#2f7fd8", "#3fb5c9", "#6a5fd8"], evening: ["#d1553f", "#8a3fd1", "#c98a2f"],
    },
    light: {
      night: ["#b4bfff", "#d8c2ff", "#a8dbe8"], morning: ["#ffd0a8", "#ffbcd6", "#bcd2ff"],
      day: ["#a9d4ff", "#a8f0e6", "#c9c2ff"], evening: ["#ffc0a8", "#e3b8ff", "#ffe0a0"],
    },
  };
  const period = (h) => (h >= 5 && h < 12 ? "morning" : h >= 12 && h < 17 ? "day" : h >= 17 && h < 21 ? "evening" : "night");
  let lastPeriod = null;
  Hora.applyPalette = () => {
    const p = period(new Date().getHours());
    const [a, b, c] = palettes[Hora.resolvedTheme()][p];
    const r = document.documentElement.style;
    r.setProperty("--orb-a", a); r.setProperty("--orb-b", b); r.setProperty("--orb-c", c);
    lastPeriod = p;
  };
  Hora.onTick((now) => { if (period(now.getHours()) !== lastPeriod) Hora.applyPalette(); });

  // ---------- Moon ----------
  function moonPhase(d) {
    const syn = 29.530588853;
    const days = (d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
    return ((days % syn) + syn) % syn / syn;
  }
  const moonNames = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
  const moonName = (p) => moonNames[Math.round(p * 8) % 8];
  function moonSvg(p, size = 18) {
    const r = 10, k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r;
    const waxing = p < 0.5;
    const so = waxing ? 1 : 0, st = waxing ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
    return `<svg class="moon" viewBox="0 0 20 20" width="${size}" height="${size}" aria-hidden="true"><circle cx="10" cy="10" r="10" class="moon-dark"/><path class="moon-lit" d="M10 0 A10 10 0 0 ${so} 10 20 A${rx.toFixed(2)} 10 0 0 ${st} 10 0Z"/></svg>`;
  }
  Hora.moonPhase = moonPhase; Hora.moonName = moonName; Hora.moonSvg = moonSvg;

  // =====================================================================
  // CLOCK (home)
  // =====================================================================
  (() => {
    let el, refs = {}, lastWidgetSig = "", lastDate = "";
    const greetings = { morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night" };

    function analogSvg() {
      let ticks = "";
      for (let i = 0; i < 60; i++) {
        const big = i % 5 === 0;
        ticks += `<line class="${big ? "tk-big" : "tk"}" x1="100" y1="${big ? 12 : 14}" x2="100" y2="${big ? 24 : 19}" transform="rotate(${i * 6} 100 100)"/>`;
      }
      return `<svg class="analog" viewBox="0 0 200 200" aria-hidden="true">
        <circle class="face" cx="100" cy="100" r="96"/>${ticks}
        <line class="hand hand-h" x1="100" y1="108" x2="100" y2="56"/>
        <line class="hand hand-m" x1="100" y1="112" x2="100" y2="30"/>
        <g class="hand-s"><line x1="100" y1="118" x2="100" y2="22"/><circle cx="100" cy="100" r="4"/></g>
        <circle class="hub" cx="100" cy="100" r="2"/>
      </svg>`;
    }

    Hora.register({
      id: "clock", name: "Clock", icon: "clock", category: "Time", colors: ["#5b6cff", "#9b5cff"], keywords: "home time date analog digital",
      mount(e) {
        el = e;
        el.innerHTML = `
          <div class="home">
            <p class="greeting"></p>
            <h1 class="clock" aria-live="off"><span class="hm">00:00</span><span class="sec"><span class="colon">:</span><span class="ss">00</span></span><span class="ampm"></span></h1>
            <div class="analog-wrap">${analogSvg()}</div>
            <p class="date"></p>
            <div class="day-progress" title="How much of today has passed">
              <div class="track"><div class="fill"></div></div>
              <div class="meta"><span class="day-pct"></span><span class="zone"></span></div>
            </div>
            <div class="widgets"></div>
          </div>`;
        refs = {
          greeting: $(".greeting", el), hm: $(".hm", el), ss: $(".ss", el), ampm: $(".ampm", el), date: $(".date", el),
          fill: $(".fill", el), pct: $(".day-pct", el), zone: $(".zone", el), widgets: $(".widgets", el),
          h: $(".hand-h", el), m: $(".hand-m", el), s: $(".hand-s", el),
        };
        $(".clock", el).addEventListener("click", () => { Hora.settings.use24h = !Hora.settings.use24h; Hora.saveSettings(); Hora.toast(Hora.settings.use24h ? "24-hour time" : "12-hour time"); });
        $(".analog-wrap", el).addEventListener("click", () => { Hora.settings.clockStyle = "digital"; Hora.saveSettings(); });
        try {
          const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
          const city = tz.split("/").pop().replace(/_/g, " ");
          const off = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
          refs.zone.textContent = [...new Set([city, off].filter(Boolean))].join(" · ") || "Local time";
        } catch { refs.zone.textContent = "Local time"; }
        Hora.on("settings", () => { lastWidgetSig = ""; applyStyle(); });
        Hora.on("data", () => (lastWidgetSig = ""));
        applyStyle();
      },
      show() { lastWidgetSig = ""; },
      tick(now) {
        const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
        if (Hora.settings.use24h) { refs.hm.textContent = `${pad(h)}:${pad(m)}`; refs.ampm.textContent = ""; }
        else { refs.hm.textContent = `${h % 12 || 12}:${pad(m)}`; refs.ampm.textContent = h < 12 ? "AM" : "PM"; }
        refs.ss.textContent = pad(s);
        if (Hora.settings.clockStyle === "analog") {
          const ms = now.getMilliseconds();
          refs.s.setAttribute("transform", `rotate(${(s + ms / 1000) * 6} 100 100)`);
          refs.m.setAttribute("transform", `rotate(${(m + s / 60) * 6} 100 100)`);
          refs.h.setAttribute("transform", `rotate(${((h % 12) + m / 60) * 30} 100 100)`);
        }
        const ds = fmtDate(now, { weekday: "long", month: "long", day: "numeric" });
        if (ds !== lastDate) { refs.date.textContent = ds; lastDate = ds; }
        refs.greeting.textContent = greetings[period(h)];
        const pct = ((h * 3600 + m * 60 + s) / 86400) * 100;
        refs.fill.style.width = pct.toFixed(2) + "%";
        refs.pct.textContent = `${Math.floor(pct)}% of the day`;
        renderWidgets(now);
      },
    });

    function applyStyle() {
      if (!el) return;
      el.classList.toggle("is-analog", Hora.settings.clockStyle === "analog");
      el.classList.toggle("no-widgets", !Hora.settings.widgets);
    }

    function renderWidgets(now) {
      if (!Hora.settings.widgets) return;
      const items = [];
      const doy = Hora.dayOfYear(now);
      items.push({ app: "calendar", icon: icon("calendar", 16), label: `Week ${Hora.isoWeek(now)}`, value: `Day ${doy} of ${Hora.daysInYear(now.getFullYear())}` });
      const mp = moonPhase(now);
      items.push({ app: "calendar", icon: moonSvg(mp, 16), label: "Moon", value: moonName(mp) });
      const next = (Hora.countdowns?.() || []).filter((c) => c.at > now).sort((a, b) => a.at - b.at)[0];
      if (next) items.push({ app: "countdown", icon: icon("countdown", 16), label: next.name, value: relDays(new Date(next.at), now) });
      const city = (Hora.worldCities?.() || [])[0];
      if (city) items.push({ app: "world", icon: icon("world", 16), label: city.name, value: Hora.timeStr(now, { tz: city.tz }) });
      const open = (Hora.taskList?.() || []).filter((t) => !t.done).length;
      if (open) items.push({ app: "tasks", icon: icon("tasks", 16), label: "Tasks", value: `${open} open` });
      const focus = Hora.statOn("focusMin", now);
      if (focus) items.push({ app: "focus", icon: icon("focus", 16), label: "Focus today", value: `${focus} min` });
      const sig = items.map((i) => i.label + i.value).join("|");
      if (sig === lastWidgetSig) return;
      lastWidgetSig = sig;
      refs.widgets.innerHTML = "";
      items.forEach((i) => {
        const b = html(`<button class="widget"><span class="w-ic">${i.icon}</span><span class="w-txt"><span class="w-label">${esc(i.label)}</span><span class="w-value">${esc(i.value)}</span></span></button>`);
        b.addEventListener("click", () => Hora.go(i.app));
        refs.widgets.append(b);
      });
    }
  })();

  // =====================================================================
  // TIMER
  // =====================================================================
  (() => {
    const st = Object.assign({ dur: 5 * 60e3, left: 5 * 60e3, endAt: null, running: false, label: "" }, store.get("timer", {}));
    const save = () => store.set("timer", st);
    const leftNow = () => (st.running ? Math.max(0, st.endAt - Date.now()) : st.left);
    let refs = {};

    function start() { if (st.left <= 0) return; st.endAt = Date.now() + st.left; st.running = true; save(); sync(); }
    function pause() { st.left = leftNow(); st.running = false; st.endAt = null; save(); sync(); }
    function reset() { st.left = st.dur; st.running = false; st.endAt = null; save(); sync(); }
    function setDur(ms) { st.dur = st.left = Math.max(1000, ms); st.running = false; st.endAt = null; save(); sync(); }
    function addTime(ms) {
      if (st.running) st.endAt += ms; else st.left += ms;
      st.dur += ms; save(); sync();
    }

    Hora.onTick(() => {
      if (st.running && Date.now() >= st.endAt) {
        st.running = false; st.endAt = null; st.left = st.dur; save();
        Hora.addStat("timers");
        Hora.startAlarm();
        Hora.sheet({ icon: "timer", title: "Time's up", body: st.label || `${fmtDuration(st.dur)} timer finished`,
          actions: [{ label: "Restart", onClick: start }, { label: "Done", primary: true }] });
        sync();
      }
    });
    Hora.addPill(() => (st.running || st.left !== st.dur) ? { app: "timer", icon: "timer", text: fmtDuration(leftNow()), paused: !st.running } : null);
    const prevTitle = Hora.titleOverride;
    Hora.titleOverride = () => (st.running ? `${fmtDuration(leftNow())} · Timer` : null) || prevTitle?.();

    function sync() {
      if (!refs.root) return;
      const idle = !st.running && st.left === st.dur;
      refs.root.classList.toggle("idle", idle);
      refs.root.classList.toggle("running", st.running);
      setIcon(refs.main, st.running ? "pause" : "play");
      refs.main.setAttribute("aria-label", st.running ? "Pause" : "Start");
      refs.label.value = st.label;
      const total = Math.round(st.dur / 1000);
      refs.h.value = Math.floor(total / 3600); refs.m.value = Math.floor((total % 3600) / 60); refs.s.value = total % 60;
    }

    Hora.register({
      id: "timer", name: "Timer", icon: "timer", category: "Time", colors: ["#ff8a5c", "#ff5c8a"], keywords: "countdown alarm minutes",
      mount(el) {
        el.innerHTML = `<div class="page narrow">
          ${Hora.head("Timer")}
          <div class="ring-stage">
            ${Hora.ring()}
            <div class="ring-center">
              <div class="big-time t-time">05:00</div>
              <input class="ring-label t-label" placeholder="Add a label" maxlength="40" aria-label="Timer label">
            </div>
          </div>
          <div class="controls">
            <button class="round-btn t-reset" aria-label="Reset">${icon("reset", 22)}</button>
            <button class="round-btn primary t-main" aria-label="Start"></button>
            <button class="round-btn t-plus" aria-label="Add one minute"><span class="plus1">+1:00</span></button>
          </div>
          <div class="idle-only">
            <div class="chips t-presets"></div>
            <div class="hms">
              <label><input type="number" min="0" max="23" class="t-h" inputmode="numeric"><span>hr</span></label>
              <label><input type="number" min="0" max="59" class="t-m" inputmode="numeric"><span>min</span></label>
              <label><input type="number" min="0" max="59" class="t-s" inputmode="numeric"><span>sec</span></label>
            </div>
          </div>
        </div>`;
        refs = { root: el, ring: $(".ring", el), time: $(".t-time", el), main: $(".t-main", el), label: $(".t-label", el), h: $(".t-h", el), m: $(".t-m", el), s: $(".t-s", el) };
        const presets = [[1, "1 min"], [3, "3 min"], [5, "5 min"], [10, "10 min"], [15, "15 min"], [25, "25 min"], [30, "30 min"], [60, "1 hr"]];
        presets.forEach(([m, l]) => {
          const b = html(`<button class="chip">${l}</button>`);
          b.addEventListener("click", () => { setDur(m * 60e3); Hora.click(); });
          $(".t-presets", el).append(b);
        });
        refs.main.addEventListener("click", () => (st.running ? pause() : start()));
        $(".t-reset", el).addEventListener("click", reset);
        $(".t-plus", el).addEventListener("click", () => addTime(60e3));
        refs.label.addEventListener("input", () => { st.label = refs.label.value; save(); });
        [refs.h, refs.m, refs.s].forEach((inp) => inp.addEventListener("change", () => {
          const ms = ((+refs.h.value || 0) * 3600 + (+refs.m.value || 0) * 60 + (+refs.s.value || 0)) * 1000;
          setDur(ms || 1000);
        }));
        sync();
      },
      tick() {
        const left = leftNow();
        refs.time.textContent = fmtDuration(left);
        Hora.setRing(refs.ring, st.dur ? left / st.dur : 0);
      },
      key(e) {
        if (e.key === " ") { e.preventDefault(); st.running ? pause() : start(); return true; }
        if (e.key.toLowerCase() === "r") { reset(); return true; }
      },
    });
  })();

  // =====================================================================
  // STOPWATCH
  // =====================================================================
  (() => {
    const st = Object.assign({ startAt: null, acc: 0, laps: [] }, store.get("stopwatch", {}));
    const save = () => store.set("stopwatch", st);
    const elapsed = () => st.acc + (st.startAt ? Date.now() - st.startAt : 0);
    let refs = {};

    function toggle() {
      if (st.startAt) { const seg = Date.now() - st.startAt; st.acc += seg; st.startAt = null; Hora.addStat("stopwatchMs", seg); }
      else st.startAt = Date.now();
      save(); sync();
    }
    function lap() { if (!st.startAt) return; st.laps.push(elapsed()); save(); renderLaps(); }
    function reset() { if (st.startAt) return; if (st.acc) Hora.addStat("stopwatchRuns"); st.acc = 0; st.laps = []; save(); sync(); }

    Hora.addPill(() => st.startAt ? { app: "stopwatch", icon: "stopwatch", text: fmtDuration(elapsed()) } : null);

    function sync() {
      if (!refs.root) return;
      const running = !!st.startAt;
      setIcon(refs.main, running ? "pause" : "play");
      refs.main.setAttribute("aria-label", running ? "Stop" : "Start");
      refs.root.classList.toggle("running", running);
      setIcon(refs.side, running ? "flag" : "reset", 22);
      refs.side.setAttribute("aria-label", running ? "Lap" : "Reset");
      refs.side.disabled = !running && !st.acc;
      renderLaps();
    }
    function renderLaps() {
      const laps = st.laps.map((t, i) => t - (st.laps[i - 1] || 0));
      const min = Math.min(...laps), max = Math.max(...laps);
      refs.laps.innerHTML = laps.map((d, i) => {
        const cls = laps.length >= 3 ? (d === min ? "best" : d === max ? "worst" : "") : "";
        return `<li class="${cls}"><span>Lap ${i + 1}</span><span class="mono">${fmtDuration(d, { cs: true })}</span><span class="mono dim">${fmtDuration(st.laps[i], { cs: true })}</span></li>`;
      }).reverse().join("");
      refs.lapsWrap.hidden = !laps.length;
    }

    Hora.register({
      id: "stopwatch", name: "Stopwatch", icon: "stopwatch", category: "Time", colors: ["#2fd3a8", "#2f8fd3"], keywords: "lap chrono",
      mount(el) {
        el.innerHTML = `<div class="page narrow">
          ${Hora.head("Stopwatch")}
          <div class="sw-display mono"><span class="sw-main">00:00</span><span class="sw-cs">.00</span></div>
          <div class="sw-current mono dim"></div>
          <div class="controls">
            <button class="round-btn sw-side" aria-label="Reset"></button>
            <button class="round-btn primary sw-toggle" aria-label="Start"></button>
          </div>
          <div class="card laps-card" hidden><ol class="laps"></ol></div>
          <p class="hint">Space to start or stop · L for lap · R to reset</p>
        </div>`;
        refs = { root: el, main: $(".sw-toggle", el), side: $(".sw-side", el), laps: $(".laps", el), lapsWrap: $(".laps-card", el), disp: $(".sw-main", el), cs: $(".sw-cs", el), cur: $(".sw-current", el) };
        refs.main.addEventListener("click", toggle);
        refs.side.addEventListener("click", () => (st.startAt ? lap() : reset()));
        sync();
      },
      tick() {
        const e = elapsed();
        const s = fmtDuration(e, { cs: true });
        const i = s.lastIndexOf(".");
        refs.disp.textContent = s.slice(0, i); refs.cs.textContent = s.slice(i);
        refs.cur.textContent = st.laps.length && st.startAt ? `Lap ${st.laps.length + 1} · ${fmtDuration(e - st.laps[st.laps.length - 1], { cs: true })}` : "";
      },
      key(e) {
        const k = e.key.toLowerCase();
        if (k === " ") { e.preventDefault(); toggle(); return true; }
        if (k === "l") { lap(); return true; }
        if (k === "r") { reset(); return true; }
      },
    });
  })();

  // =====================================================================
  // WORLD CLOCK
  // =====================================================================
  (() => {
    const defaults = [
      { tz: "America/New_York", name: "New York" }, { tz: "Europe/London", name: "London" },
      { tz: "Asia/Tokyo", name: "Tokyo" }, { tz: "Australia/Sydney", name: "Sydney" },
    ];
    let cities = store.get("cities", defaults);
    const save = () => { store.set("cities", cities); Hora.emit("data"); };
    Hora.worldCities = () => cities;
    let shiftMin = 0, refs = {}, sig = "";

    let zones = [];
    try { zones = Intl.supportedValuesOf("timeZone"); } catch {}
    if (!zones.length) zones = ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Moscow", "Africa/Cairo", "Africa/Johannesburg", "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo", "Australia/Sydney", "Pacific/Auckland", "Pacific/Honolulu"];
    const cityName = (tz) => tz.split("/").pop().replace(/_/g, " ");

    function offsetMin(tz, d) {
      try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(d).map((p) => [p.type, p.value]));
        const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
        return Math.round((asUtc - Math.floor(d / 1000) * 1000) / 60000);
      } catch { return 0; }
    }
    function hourIn(tz, d) { return +new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(d) % 24; }
    function diffLabel(min) {
      if (min === 0) return "Same time";
      const h = Math.abs(min) / 60;
      const t = Number.isInteger(h) ? `${h}` : h.toFixed(1).replace(/\.0$/, "");
      return `${min > 0 ? "+" : "−"}${t} hr${h === 1 ? "" : "s"}`;
    }

    function render(now) {
      const d = new Date(now.getTime() + shiftMin * 60e3);
      const localOff = -d.getTimezoneOffset();
      refs.local.innerHTML = `<div><div class="wc-name">Your time</div><div class="wc-sub">${esc(fmtDate(d, { weekday: "long", month: "short", day: "numeric" }))}</div></div><div class="wc-time mono">${esc(Hora.timeStr(d))}</div>`;
      refs.list.innerHTML = "";
      cities.forEach((c, i) => {
        const off = offsetMin(c.tz, d);
        const h = hourIn(c.tz, d);
        const day = h >= 6 && h < 18;
        const theirDate = new Date(d.getTime() + (off - localOff) * 60e3);
        const rel = relDays(theirDate, d);
        const row = html(`<li class="wc-row">
          <span class="wc-dn ${day ? "is-day" : "is-night"}" title="${day ? "Daytime" : "Night"}">${icon(day ? "sun" : "moon", 18)}</span>
          <div class="wc-info"><div class="wc-name">${esc(c.name)}</div><div class="wc-sub">${esc(rel === "Today" ? "Today" : rel)}, ${esc(diffLabel(off - localOff))}</div></div>
          <div class="wc-time mono">${esc(Hora.timeStr(d, { tz: c.tz }))}</div>
          <button class="icon-btn small wc-del" aria-label="Remove ${esc(c.name)}">${icon("x", 14)}</button>
        </li>`);
        $(".wc-del", row).addEventListener("click", () => { cities.splice(i, 1); save(); sig = ""; });
        refs.list.append(row);
      });
      refs.empty.hidden = cities.length > 0;
    }

    Hora.register({
      id: "world", name: "World Clock", short: "World", icon: "world", category: "Time", colors: ["#3fa7ff", "#3fd1c4"], keywords: "timezone city zones travel meeting",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("World Clock", "Drag the slider to see what time it will be everywhere.")}
          <div class="card wc-local"></div>
          <div class="card shift">
            <div class="shift-top"><span>Time travel</span><span class="shift-val mono">Now</span><button class="link-btn shift-reset">Reset</button></div>
            <input type="range" min="-720" max="720" step="30" value="0" class="shift-range" aria-label="Shift time">
          </div>
          <ul class="wc-list"></ul>
          <p class="empty wc-empty" hidden>No cities yet. Add one below.</p>
          <form class="add-row wc-add">
            <input list="tzlist" class="input wc-input" placeholder="Add a city or time zone, e.g. Paris" aria-label="City or time zone">
            <datalist id="tzlist">${zones.map((z) => `<option value="${esc(cityName(z))} — ${esc(z)}"></option>`).join("")}</datalist>
            <button class="btn btn-primary" type="submit">${icon("plus", 16, 2)} Add</button>
          </form>
        </div>`;
        refs = { local: $(".wc-local", el), list: $(".wc-list", el), empty: $(".wc-empty", el), range: $(".shift-range", el), val: $(".shift-val", el) };
        refs.range.addEventListener("input", () => {
          shiftMin = +refs.range.value; sig = "";
          refs.val.textContent = shiftMin === 0 ? "Now" : `${shiftMin > 0 ? "+" : "−"}${Math.abs(shiftMin / 60)} h`;
        });
        $(".shift-reset", el).addEventListener("click", () => { refs.range.value = 0; refs.range.dispatchEvent(new Event("input")); });
        $(".wc-add", el).addEventListener("submit", (e) => {
          e.preventDefault();
          const v = $(".wc-input", el).value.trim();
          if (!v) return;
          const lower = v.toLowerCase();
          const tz = zones.find((z) => v.endsWith("— " + z)) || zones.find((z) => z.toLowerCase() === lower) || zones.find((z) => cityName(z).toLowerCase() === lower) || zones.find((z) => cityName(z).toLowerCase().startsWith(lower));
          if (!tz) return Hora.toast(`Couldn't find “${v}”. Try a big nearby city.`);
          if (cities.some((c) => c.tz === tz)) return Hora.toast(`${cityName(tz)} is already in your list`);
          cities.push({ tz, name: cityName(tz) }); save(); sig = "";
          $(".wc-input", el).value = "";
          Hora.toast(`Added ${cityName(tz)}`);
        });
      },
      tick(now) {
        const s = `${now.getMinutes()}|${now.getSeconds() >= 0 ? Hora.timeStr(now) : ""}|${shiftMin}|${cities.length}|${Hora.settings.use24h}`;
        if (s === sig) return;
        sig = s; render(now);
      },
    });
  })();

  // =====================================================================
  // COUNTDOWN
  // =====================================================================
  (() => {
    function seed() {
      const now = new Date();
      const y = now.getFullYear();
      let xmas = new Date(y, 11, 25);
      if (xmas < now) xmas = new Date(y + 1, 11, 25);
      return [
        { id: 1, name: "New Year's Day", at: +new Date(y + 1, 0, 1) },
        { id: 2, name: "Christmas Day", at: +xmas },
      ];
    }
    let events = store.get("countdowns", null) || seed();
    const save = () => { store.set("countdowns", events); Hora.emit("data"); };
    Hora.countdowns = () => events;
    let refs = {}, listSig = "";

    function parts(ms) {
      ms = Math.abs(ms);
      return { d: Math.floor(ms / 864e5), h: Math.floor((ms % 864e5) / 36e5), m: Math.floor((ms % 36e5) / 6e4), s: Math.floor((ms % 6e4) / 1e3) };
    }

    function renderList() {
      const now = Date.now();
      const sorted = [...events].sort((a, b) => (a.at < now) - (b.at < now) || (a.at < now ? b.at - a.at : a.at - b.at));
      refs.list.innerHTML = "";
      sorted.forEach((ev) => {
        const card = html(`<li class="card cd-card" data-id="${ev.id}">
          <div class="cd-top"><div><div class="cd-name">${esc(ev.name)}</div><div class="cd-date">${esc(fmtDate(new Date(ev.at), { weekday: "short", month: "short", day: "numeric", year: "numeric", ...(new Date(ev.at).getHours() || new Date(ev.at).getMinutes() ? { hour: "numeric", minute: "2-digit" } : {}) }))}</div></div>
          <button class="icon-btn small cd-del" aria-label="Delete ${esc(ev.name)}">${icon("trash", 15)}</button></div>
          <div class="cd-units mono"></div>
        </li>`);
        $(".cd-del", card).addEventListener("click", () => { events = events.filter((e) => e.id !== ev.id); save(); listSig = ""; });
        refs.list.append(card);
      });
      refs.empty.hidden = events.length > 0;
    }

    Hora.on("prefillCountdown", (d) => {
      Hora.go("countdown");
      setTimeout(() => { if (refs.date) { refs.date.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; refs.name.focus(); } }, 50);
    });

    Hora.register({
      id: "countdown", name: "Countdown", icon: "countdown", category: "Time", colors: ["#ff5c9a", "#a95cff"], keywords: "event days until birthday holiday",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("Countdown", "Count down to the moments that matter.")}
          <form class="card cd-form">
            <input class="input cd-name-in" placeholder="Event name, e.g. Vacation" required maxlength="50" aria-label="Event name">
            <div class="cd-form-row">
              <input class="input cd-date-in" type="date" required aria-label="Date">
              <input class="input cd-time-in" type="time" aria-label="Time (optional)">
              <button class="btn btn-primary" type="submit">${icon("plus", 16, 2)} Add</button>
            </div>
          </form>
          <ul class="cd-list"></ul>
          <p class="empty cd-empty" hidden>No countdowns yet. Add your first one above.</p>
        </div>`;
        refs = { list: $(".cd-list", el), empty: $(".cd-empty", el), name: $(".cd-name-in", el), date: $(".cd-date-in", el), time: $(".cd-time-in", el) };
        $(".cd-form", el).addEventListener("submit", (e) => {
          e.preventDefault();
          const [y, mo, d] = refs.date.value.split("-").map(Number);
          const [hh, mm] = (refs.time.value || "00:00").split(":").map(Number);
          events.push({ id: Date.now(), name: refs.name.value.trim() || "Event", at: +new Date(y, mo - 1, d, hh, mm) });
          save(); listSig = "";
          refs.name.value = ""; refs.time.value = "";
          Hora.toast("Countdown added");
        });
      },
      tick(now) {
        const s = events.map((e) => e.id + ":" + (e.at < now)).join(",");
        if (s !== listSig) { listSig = s; renderList(); }
        $$(".cd-card", refs.list).forEach((card) => {
          const ev = events.find((e) => String(e.id) === card.dataset.id);
          if (!ev) return;
          const diff = ev.at - now;
          const p = parts(diff);
          const u = $(".cd-units", card);
          const sigU = `${p.d}${p.h}${p.m}${p.s}`;
          if (u.dataset.sig === sigU) return;
          u.dataset.sig = sigU;
          card.classList.toggle("past", diff < 0);
          u.innerHTML = [[p.d, "days"], [p.h, "hours"], [p.m, "min"], [p.s, "sec"]].map(([v, l]) => `<span><b>${v.toLocaleString()}</b><i>${l}</i></span>`).join("") + (diff < 0 ? `<em>ago</em>` : "");
        });
      },
    });
  })();

  // =====================================================================
  // CALENDAR
  // =====================================================================
  (() => {
    let view = new Date(); view.setDate(1);
    let selected = new Date();
    let refs = {}, sig = "";
    let firstDay = 1;
    try { const wi = new Intl.Locale(navigator.language).weekInfo || new Intl.Locale(navigator.language).getWeekInfo?.(); if (wi?.firstDay) firstDay = wi.firstDay % 7; } catch {}
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

    function render() {
      const now = new Date();
      refs.title.textContent = fmtDate(view, { month: "long", year: "numeric" });
      const wd = [];
      for (let i = 0; i < 7; i++) wd.push(new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(new Date(2024, 0, 7 + ((firstDay + i) % 7))));
      const start = new Date(view.getFullYear(), view.getMonth(), 1);
      const offset = (start.getDay() - firstDay + 7) % 7;
      const evs = Hora.countdowns?.() || [];
      let cells = wd.map((w) => `<div class="cal-wd">${w}</div>`).join("");
      for (let i = 0; i < 42; i++) {
        const d = new Date(view.getFullYear(), view.getMonth(), 1 - offset + i);
        const other = d.getMonth() !== view.getMonth();
        if (i >= 35 && other && d.getDate() < 15 && i % 7 === 0) break;
        const has = evs.some((e) => sameDay(new Date(e.at), d));
        cells += `<button class="cal-day ${other ? "other" : ""} ${sameDay(d, now) ? "today" : ""} ${sameDay(d, selected) ? "sel" : ""}" data-t="${+d}">${d.getDate()}${has ? '<i class="dot"></i>' : ""}</button>`;
      }
      refs.grid.innerHTML = cells;
      renderInfo();
    }
    function renderInfo() {
      const d = selected;
      const evs = (Hora.countdowns?.() || []).filter((e) => sameDay(new Date(e.at), d));
      const mp = moonPhase(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12));
      refs.info.innerHTML = `
        <div class="ci-date">${esc(fmtDate(d))}</div>
        <div class="ci-meta">${esc(relDays(d))} · Day ${Hora.dayOfYear(d)} · Week ${Hora.isoWeek(d)} · <span class="ci-moon">${moonSvg(mp, 14)} ${esc(moonName(mp))}</span></div>
        ${evs.length ? `<ul class="ci-events">${evs.map((e) => `<li>${icon("countdown", 14)} ${esc(e.name)}</li>`).join("")}</ul>` : ""}
        <button class="btn ci-add">${icon("plus", 16, 2)} Count down to this day</button>`;
      $(".ci-add", refs.info).addEventListener("click", () => Hora.emit("prefillCountdown", d));
    }

    Hora.register({
      id: "calendar", name: "Calendar", icon: "calendar", category: "Time", colors: ["#ff6b6b", "#ffa35c"], keywords: "month date week moon",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("Calendar")}
          <div class="cal-layout">
            <div class="card cal-card">
              <div class="cal-head">
                <h2 class="cal-title"></h2>
                <div class="cal-nav">
                  <button class="icon-btn small cal-prev" aria-label="Previous month">${icon("chevL", 16)}</button>
                  <button class="btn small cal-today">Today</button>
                  <button class="icon-btn small cal-next" aria-label="Next month">${icon("chevR", 16)}</button>
                </div>
              </div>
              <div class="cal-grid"></div>
            </div>
            <div class="card cal-info"></div>
          </div>
        </div>`;
        refs = { title: $(".cal-title", el), grid: $(".cal-grid", el), info: $(".cal-info", el) };
        $(".cal-prev", el).addEventListener("click", () => { view.setMonth(view.getMonth() - 1); render(); });
        $(".cal-next", el).addEventListener("click", () => { view.setMonth(view.getMonth() + 1); render(); });
        $(".cal-today", el).addEventListener("click", () => { view = new Date(); view.setDate(1); selected = new Date(); render(); });
        refs.grid.addEventListener("click", (e) => {
          const b = e.target.closest(".cal-day"); if (!b) return;
          selected = new Date(+b.dataset.t);
          if (selected.getMonth() !== view.getMonth()) { view = new Date(selected); view.setDate(1); }
          render();
        });
        Hora.on("data", () => refs.grid && render());
        render();
      },
      show() { render(); },
      tick(now) { const s = Hora.dayKey(now); if (s !== sig) { sig = s; render(); } },
      key(e) {
        if (e.key === "ArrowLeft") { view.setMonth(view.getMonth() - 1); render(); return true; }
        if (e.key === "ArrowRight") { view.setMonth(view.getMonth() + 1); render(); return true; }
      },
    });
  })();

  // =====================================================================
  // TIME CALCULATOR
  // =====================================================================
  (() => {
    let refs = {};
    const toLocalInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const toDateInput = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const parseDate = (v) => { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d); };
    const human = (ms) => {
      const neg = ms < 0; ms = Math.abs(ms);
      const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4), s = Math.round((ms % 6e4) / 1e3);
      const out = [d && plural(d, "day"), h && plural(h, "hour"), m && plural(m, "minute"), s && plural(s, "second")].filter(Boolean).join(", ") || "0 minutes";
      return (neg ? "−" : "") + out;
    };

    // --- Durations ---
    function durationsTab() {
      const el = html(`<div class="tc-pane">
        <div class="dur-rows"></div>
        <button class="btn add-dur">${icon("plus", 16, 2)} Add a duration</button>
        <div class="result"><div class="result-big mono dur-total"></div><div class="result-sub dur-sub"></div></div>
      </div>`);
      const rows = $(".dur-rows", el);
      function addRow(sign = "+", h = 0, m = 0, s = 0) {
        const r = html(`<div class="dur-row">
          <button class="sign-btn" aria-label="Toggle add or subtract">${sign}</button>
          <label><input type="number" min="0" value="${h}" class="input dh" inputmode="numeric"><span>h</span></label>
          <label><input type="number" min="0" max="59" value="${m}" class="input dm" inputmode="numeric"><span>m</span></label>
          <label><input type="number" min="0" max="59" value="${s}" class="input ds" inputmode="numeric"><span>s</span></label>
          <button class="icon-btn small" aria-label="Remove">${icon("x", 14)}</button>
        </div>`);
        $(".sign-btn", r).addEventListener("click", (e) => { e.target.textContent = e.target.textContent === "+" ? "−" : "+"; calc(); });
        $(".icon-btn", r).addEventListener("click", () => { r.remove(); calc(); });
        r.addEventListener("input", calc);
        rows.append(r);
      }
      function calc() {
        let total = 0;
        $$(".dur-row", rows).forEach((r) => {
          const v = ((+$(".dh", r).value || 0) * 3600 + (+$(".dm", r).value || 0) * 60 + (+$(".ds", r).value || 0)) * 1000;
          total += $(".sign-btn", r).textContent === "+" ? v : -v;
        });
        $(".dur-total", el).textContent = fmtDuration(total, { forceHours: true });
        const hrs = total / 36e5;
        $(".dur-sub", el).textContent = `${human(total)} · ${(+hrs.toFixed(3)).toLocaleString()} hours · ${(+(total / 6e4).toFixed(2)).toLocaleString()} minutes`;
      }
      $(".add-dur", el).addEventListener("click", () => { addRow(); calc(); });
      addRow("+", 1, 30, 0); addRow("+", 0, 45, 0); addRow("−", 0, 20, 0);
      calc();
      return el;
    }

    // --- Between two dates ---
    function betweenTab() {
      const now = new Date(); now.setSeconds(0, 0);
      const el = html(`<div class="tc-pane">
        <div class="field-grid">
          <label class="field"><span>From</span><input type="datetime-local" class="input b-from" value="${toLocalInput(now)}"></label>
          <label class="field"><span>To</span><input type="datetime-local" class="input b-to" value="${toLocalInput(new Date(now.getFullYear() + 1, 0, 1))}"></label>
        </div>
        <div class="result"><div class="result-big b-main"></div><div class="stat-row b-stats"></div></div>
      </div>`);
      function calc() {
        const a = new Date($(".b-from", el).value), b = new Date($(".b-to", el).value);
        if (isNaN(a) || isNaN(b)) return;
        const ms = b - a;
        $(".b-main", el).textContent = human(ms);
        let biz = 0;
        const step = ms >= 0 ? 1 : -1;
        const cur = new Date(a.getFullYear(), a.getMonth(), a.getDate());
        const end = new Date(b.getFullYear(), b.getMonth(), b.getDate());
        for (let i = 0; i < 40000 && +cur !== +end; i++) { const wd = cur.getDay(); if (wd && wd !== 6) biz++; cur.setDate(cur.getDate() + step); }
        $(".b-stats", el).innerHTML = [
          [(+(ms / 6048e5).toFixed(2)).toLocaleString(), "weeks"],
          [(+(ms / 864e5).toFixed(2)).toLocaleString(), "days"],
          [biz.toLocaleString(), "weekdays"],
          [(+(ms / 36e5).toFixed(1)).toLocaleString(), "hours"],
          [Math.round(ms / 6e4).toLocaleString(), "minutes"],
        ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
      }
      el.addEventListener("input", calc);
      calc();
      return el;
    }

    // --- Add to a date ---
    function addTab() {
      const el = html(`<div class="tc-pane">
        <div class="field-grid three">
          <label class="field"><span>Start</span><input type="date" class="input a-date" value="${toDateInput(new Date())}"></label>
          <label class="field"><span>Add or subtract</span>
            <div class="inline"><select class="input a-op"><option value="1">+</option><option value="-1">−</option></select><input type="number" class="input a-n" value="90" inputmode="numeric"></div></label>
          <label class="field"><span>Unit</span><select class="input a-unit"><option value="d">Days</option><option value="w">Weeks</option><option value="m">Months</option><option value="y">Years</option><option value="h">Hours</option></select></label>
        </div>
        <div class="result"><div class="result-big a-res"></div><div class="result-sub a-sub"></div></div>
      </div>`);
      function calc() {
        const v = $(".a-date", el).value; if (!v) return;
        const d = parseDate(v);
        const n = (+$(".a-n", el).value || 0) * +$(".a-op", el).value;
        const u = $(".a-unit", el).value;
        if (u === "d") d.setDate(d.getDate() + n);
        if (u === "w") d.setDate(d.getDate() + n * 7);
        if (u === "m") d.setMonth(d.getMonth() + n);
        if (u === "y") d.setFullYear(d.getFullYear() + n);
        if (u === "h") d.setHours(d.getHours() + n);
        $(".a-res", el).textContent = fmtDate(d, { weekday: "long", month: "long", day: "numeric", year: "numeric", ...(u === "h" ? { hour: "numeric", minute: "2-digit" } : {}) });
        $(".a-sub", el).textContent = `${relDays(d)} · Week ${Hora.isoWeek(d)} · Day ${Hora.dayOfYear(d)} of the year`;
      }
      el.addEventListener("input", calc);
      el.addEventListener("change", calc);
      calc();
      return el;
    }

    // --- Age ---
    function ageTab() {
      const el = html(`<div class="tc-pane">
        <label class="field narrow-field"><span>Birthday</span><input type="date" class="input g-date" value="1998-06-15"></label>
        <p class="example-note">Example date shown. Put in your own birthday.</p>
        <div class="result"><div class="result-big g-main"></div><div class="stat-row g-stats"></div><div class="result-sub g-sub"></div></div>
      </div>`);
      function calc() {
        const v = $(".g-date", el).value; if (!v) return;
        const b = parseDate(v), now = new Date();
        let y = now.getFullYear() - b.getFullYear(), m = now.getMonth() - b.getMonth(), d = now.getDate() - b.getDate();
        if (d < 0) { m--; d += new Date(now.getFullYear(), now.getMonth(), 0).getDate(); }
        if (m < 0) { y--; m += 12; }
        $(".g-main", el).textContent = `${plural(y, "year")}, ${plural(m, "month")}, ${plural(d, "day")}`;
        const days = Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - b) / 864e5);
        let next = new Date(now.getFullYear(), b.getMonth(), b.getDate());
        if (next < new Date(now.getFullYear(), now.getMonth(), now.getDate())) next = new Date(now.getFullYear() + 1, b.getMonth(), b.getDate());
        $(".g-stats", el).innerHTML = [
          [days.toLocaleString(), "days lived"],
          [Math.floor(days / 7).toLocaleString(), "weeks"],
          [(days * 24).toLocaleString(), "hours"],
          [relDays(next).replace("in ", ""), "to next birthday"],
        ].map(([v, l]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
        $(".g-sub", el).textContent = `Born on a ${fmtDate(b, { weekday: "long" })}. Next birthday falls on a ${fmtDate(next, { weekday: "long" })}, when you turn ${next.getFullYear() - b.getFullYear()}.`;
      }
      el.addEventListener("input", calc);
      calc();
      return el;
    }

    Hora.register({
      id: "timecalc", name: "Time Calculator", short: "Time Calc", icon: "timecalc", category: "Time", colors: ["#7c5cff", "#3fa7ff"], keywords: "duration add subtract between dates age difference hours",
      mount(el) {
        el.innerHTML = `<div class="page">${Hora.head("Time Calculator", "Add up durations, measure the time between dates, and more.")}<div class="tc-tabs"></div><div class="card tc-body"></div></div>`;
        const panes = { dur: durationsTab(), between: betweenTab(), add: addTab(), age: ageTab() };
        const body = $(".tc-body", el);
        const showPane = (k) => { body.innerHTML = ""; body.append(panes[k]); };
        $(".tc-tabs", el).append(Hora.seg([["dur", "Durations"], ["between", "Between dates"], ["add", "Add to date"], ["age", "Age"]], "dur", showPane));
        showPane("dur");
      },
    });
  })();
})();
