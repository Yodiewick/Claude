(() => {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;

  // ---- Settings (remembered per device) ----
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("hora." + key); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("hora." + key, JSON.stringify(value)); } catch {}
    },
  };

  const prefersLight = window.matchMedia?.("(prefers-color-scheme: light)").matches;
  const settings = {
    use24h: store.get("use24h", !usesTwelveHourByDefault()),
    seconds: store.get("seconds", true),
    theme: store.get("theme", prefersLight ? "light" : "dark"),
  };

  function usesTwelveHourByDefault() {
    try { return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 === true; }
    catch { return false; }
  }

  // ---- Elements ----
  const el = {
    hm: $("hm"), ss: $("ss"), ampm: $("ampm"),
    date: $("date"), greeting: $("greeting"),
    dayFill: $("dayFill"), dayPct: $("dayPct"), zone: $("zone"),
    formatLabel: $("formatLabel"), toast: $("toast"),
  };

  const pad = (n) => String(n).padStart(2, "0");
  const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });

  // Time-of-day palettes for the ambient background
  const palettes = {
    dark: {
      night:   ["#2a3a9e", "#5b2a9e", "#0d5f73"],
      morning: ["#d97a3b", "#b8457a", "#3b6fd8"],
      day:     ["#2f7fd8", "#3fb5c9", "#6a5fd8"],
      evening: ["#d1553f", "#8a3fd1", "#c98a2f"],
    },
    light: {
      night:   ["#b4bfff", "#d8c2ff", "#a8dbe8"],
      morning: ["#ffd0a8", "#ffbcd6", "#bcd2ff"],
      day:     ["#a9d4ff", "#a8f0e6", "#c9c2ff"],
      evening: ["#ffc0a8", "#e3b8ff", "#ffe0a0"],
    },
  };

  function period(h) {
    if (h >= 5 && h < 12) return "morning";
    if (h >= 12 && h < 17) return "day";
    if (h >= 17 && h < 21) return "evening";
    return "night";
  }

  const greetings = { morning: "Good morning", day: "Good afternoon", evening: "Good evening", night: "Good night" };

  let lastPeriod = null;
  let lastDateStr = null;

  function render() {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();

    if (settings.use24h) {
      el.hm.textContent = `${pad(h)}:${pad(m)}`;
      el.ampm.textContent = "";
    } else {
      const h12 = h % 12 || 12;
      el.hm.textContent = `${h12}:${pad(m)}`;
      el.ampm.textContent = h < 12 ? "AM" : "PM";
    }
    el.ss.textContent = pad(s);

    const dateStr = dateFmt.format(now);
    if (dateStr !== lastDateStr) { el.date.textContent = dateStr; lastDateStr = dateStr; }

    const p = period(h);
    if (p !== lastPeriod) { lastPeriod = p; el.greeting.textContent = greetings[p]; applyPalette(); }

    const secondsToday = h * 3600 + m * 60 + s;
    const pct = (secondsToday / 86400) * 100;
    el.dayFill.style.width = pct.toFixed(2) + "%";
    el.dayPct.textContent = `${Math.floor(pct)}% of the day`;

    document.title = `${el.hm.textContent}${el.ampm.textContent ? " " + el.ampm.textContent : ""} · Hora`;
  }

  function applyPalette() {
    const [a, b, c] = palettes[settings.theme][lastPeriod || "night"];
    root.style.setProperty("--orb-a", a);
    root.style.setProperty("--orb-b", b);
    root.style.setProperty("--orb-c", c);
  }

  function applySettings() {
    root.dataset.theme = settings.theme;
    document.querySelector('meta[name="theme-color"]').content = settings.theme === "light" ? "#f4f3ef" : "#0b0d12";
    document.body.classList.toggle("no-seconds", !settings.seconds);
    $("toggleSeconds").classList.toggle("on", settings.seconds);
    el.formatLabel.textContent = settings.use24h ? "24h" : "12h";
    applyPalette();
    render();
  }

  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 1600);
  }

  // ---- Controls ----
  $("toggleFormat").addEventListener("click", () => {
    settings.use24h = !settings.use24h; store.set("use24h", settings.use24h);
    applySettings(); toast(settings.use24h ? "24-hour time" : "12-hour time");
  });
  $("toggleSeconds").addEventListener("click", () => {
    settings.seconds = !settings.seconds; store.set("seconds", settings.seconds);
    applySettings(); toast(settings.seconds ? "Seconds on" : "Seconds off");
  });
  $("toggleTheme").addEventListener("click", () => {
    settings.theme = settings.theme === "dark" ? "light" : "dark"; store.set("theme", settings.theme);
    applySettings();
  });
  $("toggleFull").addEventListener("click", () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => toast("Fullscreen not available"));
    else document.exitFullscreen?.();
  });
  document.querySelectorAll(".dock-item.soon").forEach((a) =>
    a.addEventListener("click", (e) => { e.preventDefault(); toast(`${a.textContent.trim()} — coming soon`); })
  );
  document.querySelector(".dock-item.active").addEventListener("click", (e) => e.preventDefault());

  // Keyboard shortcuts: F fullscreen, T theme, S seconds, H 12/24h
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const map = { f: "toggleFull", t: "toggleTheme", s: "toggleSeconds", h: "toggleFormat" };
    const id = map[e.key.toLowerCase()];
    if (id) $(id).click();
  });

  // Time zone label, e.g. "New York · GMT-5"
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const city = tz.split("/").pop().replace(/_/g, " ");
    const offset = new Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
      .formatToParts(new Date()).find((p) => p.type === "timeZoneName")?.value;
    el.zone.textContent = [...new Set([city, offset].filter(Boolean))].join(" · ") || "Local time";
  } catch {}

  applySettings();

  // Tick exactly on each second boundary
  (function tick() {
    render();
    setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
  })();
})();
