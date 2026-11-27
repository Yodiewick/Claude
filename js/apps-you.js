/* Wellbeing + You: Focus, Breathe, Habits, Stats, Settings */
(() => {
  const { $, $$, esc, html, store, icon, fmtDuration, dayKey, plural, setIcon } = Hora;

  Hora.switchEl = (on, label, onChange) => {
    const b = html(`<button class="switch" role="switch" aria-checked="${on}" aria-label="${esc(label)}"><i></i></button>`);
    b.addEventListener("click", () => { const v = b.getAttribute("aria-checked") !== "true"; b.setAttribute("aria-checked", v); onChange(v); });
    return b;
  };

  // =====================================================================
  // FOCUS (Pomodoro)
  // =====================================================================
  (() => {
    const cfg = Object.assign({ focus: 25, short: 5, long: 15, rounds: 4, auto: false }, store.get("focusCfg", {}));
    const st = Object.assign({ mode: "focus", left: cfg.focus * 60e3, endAt: null, running: false, round: 1 }, store.get("focus", {}));
    const save = () => { store.set("focus", st); store.set("focusCfg", cfg); };
    const durOf = (m) => cfg[m] * 60e3;
    const leftNow = () => (st.running ? Math.max(0, st.endAt - Date.now()) : st.left);
    const names = { focus: "Focus", short: "Short break", long: "Long break" };
    let refs = {};

    function setMode(m) { st.mode = m; st.left = durOf(m); st.running = false; st.endAt = null; save(); sync(); }
    function start() { st.endAt = Date.now() + st.left; st.running = true; save(); sync(); }
    function pause() { st.left = leftNow(); st.running = false; st.endAt = null; save(); sync(); }
    function finish(skipped) {
      const wasFocus = st.mode === "focus";
      if (wasFocus && !skipped) Hora.addStat("focusMin", cfg.focus);
      let next;
      if (wasFocus) next = st.round % cfg.rounds === 0 ? "long" : "short";
      else { next = "focus"; st.round = st.mode === "long" ? 1 : st.round + 1; }
      setMode(next);
      if (!skipped) {
        Hora.startAlarm();
        Hora.sheet({ icon: "focus", title: wasFocus ? "Focus session done" : "Break's over",
          body: wasFocus ? `Nice work. Time for a ${next === "long" ? "long" : "short"} break.` : `Ready for round ${st.round}?`,
          actions: [{ label: "Later" }, { label: `Start ${names[next].toLowerCase()}`, primary: true, onClick: start }] });
        if (cfg.auto) { Hora.stopAlarm(); Hora.chime(); start(); }
      }
    }

    Hora.onTick(() => { if (st.running && Date.now() >= st.endAt) finish(false); });
    Hora.addPill(() => st.running || st.left !== durOf(st.mode) ? { app: "focus", icon: "focus", text: fmtDuration(leftNow()), paused: !st.running } : null);
    const prev = Hora.titleOverride;
    Hora.titleOverride = () => prev?.() || (st.running ? `${fmtDuration(leftNow())} · ${names[st.mode]}` : null);

    function sync() {
      if (!refs.root) return;
      refs.seg.set(st.mode);
      refs.root.classList.toggle("running", st.running);
      refs.root.dataset.mode = st.mode;
      setIcon(refs.main, st.running ? "pause" : "play");
      refs.main.setAttribute("aria-label", st.running ? "Pause" : "Start");
      refs.round.innerHTML = Array.from({ length: cfg.rounds }, (_, i) => `<i class="${i < st.round - (st.mode === "focus" ? 1 : 0) ? "done" : i === st.round - 1 && st.mode === "focus" ? "cur" : ""}"></i>`).join("");
      refs.label.textContent = `${names[st.mode]} · Round ${st.round} of ${cfg.rounds}`;
      const today = Hora.statOn("focusMin");
      refs.today.textContent = today ? `${today} minutes focused today` : "No focus sessions yet today";
    }

    Hora.register({
      id: "focus", name: "Focus", icon: "focus", category: "Wellbeing", colors: ["#ff5c7a", "#ff9a5c"], keywords: "pomodoro work productivity study",
      mount(el) {
        el.innerHTML = `<div class="page narrow">
          ${Hora.head("Focus")}
          <div class="seg-wrap f-seg"></div>
          <div class="ring-stage">
            ${Hora.ring()}
            <div class="ring-center">
              <div class="big-time f-time">25:00</div>
              <div class="ring-sub f-label"></div>
              <div class="rounds f-rounds"></div>
            </div>
          </div>
          <div class="controls">
            <button class="round-btn f-reset" aria-label="Reset">${icon("reset", 22)}</button>
            <button class="round-btn primary f-main" aria-label="Start"></button>
            <button class="round-btn f-skip" aria-label="Skip to next">${icon("skip", 22)}</button>
          </div>
          <p class="hint f-today"></p>
          <details class="card f-cfg"><summary>Session lengths</summary>
            <div class="cfg-grid">
              <label class="field mini"><span>Focus (min)</span><input type="number" class="input" min="1" max="180" data-k="focus" value="${cfg.focus}"></label>
              <label class="field mini"><span>Short break</span><input type="number" class="input" min="1" max="60" data-k="short" value="${cfg.short}"></label>
              <label class="field mini"><span>Long break</span><input type="number" class="input" min="1" max="90" data-k="long" value="${cfg.long}"></label>
              <label class="field mini"><span>Rounds</span><input type="number" class="input" min="1" max="12" data-k="rounds" value="${cfg.rounds}"></label>
            </div>
            <div class="row-between"><span>Start the next session automatically</span><span class="f-auto"></span></div>
          </details>
        </div>`;
        refs = { root: el, ring: $(".ring", el), time: $(".f-time", el), main: $(".f-main", el), label: $(".f-label", el), round: $(".f-rounds", el), today: $(".f-today", el) };
        refs.seg = Hora.seg([["focus", "Focus"], ["short", "Short break"], ["long", "Long break"]], st.mode, setMode);
        $(".f-seg", el).append(refs.seg);
        refs.main.addEventListener("click", () => (st.running ? pause() : start()));
        $(".f-reset", el).addEventListener("click", () => setMode(st.mode));
        $(".f-skip", el).addEventListener("click", () => finish(true));
        $$(".cfg-grid input", el).forEach((inp) => inp.addEventListener("change", () => {
          cfg[inp.dataset.k] = Math.max(1, Math.round(+inp.value || 1));
          inp.value = cfg[inp.dataset.k];
          if (!st.running) st.left = durOf(st.mode);
          st.round = Math.min(st.round, cfg.rounds);
          save(); sync();
        }));
        $(".f-auto", el).append(Hora.switchEl(cfg.auto, "Auto start", (v) => { cfg.auto = v; save(); }));
        Hora.on("stats", sync);
        sync();
      },
      tick() {
        const l = leftNow();
        refs.time.textContent = fmtDuration(l);
        Hora.setRing(refs.ring, l / durOf(st.mode));
      },
      key(e) { if (e.key === " ") { e.preventDefault(); st.running ? pause() : start(); return true; } },
    });
  })();

  // =====================================================================
  // BREATHE
  // =====================================================================
  (() => {
    const patterns = {
      box: { name: "Box", steps: [["Breathe in", 4], ["Hold", 4], ["Breathe out", 4], ["Hold", 4]], note: "4 · 4 · 4 · 4  Steadies the mind" },
      relax: { name: "4-7-8", steps: [["Breathe in", 4], ["Hold", 7], ["Breathe out", 8]], note: "4 · 7 · 8  Helps you wind down" },
      calm: { name: "Calm", steps: [["Breathe in", 4], ["Breathe out", 6]], note: "4 · 6  Slow, easy rhythm" },
    };
    let pat = "box", minutes = 3, startAt = null, refs = {};
    const cycleLen = () => patterns[pat].steps.reduce((a, s) => a + s[1], 0);

    function stop(completed) {
      if (startAt && completed) { Hora.addStat("breatheMin", minutes); Hora.chime(); Hora.toast("Session complete. Well done."); }
      startAt = null; refs.root.classList.remove("running");
      refs.btn.textContent = "Begin";
      refs.phase.textContent = "Ready when you are";
      refs.count.textContent = "";
      refs.circle.style.transform = "scale(0.6)";
      refs.elapsed.textContent = "";
    }

    Hora.register({
      id: "breathe", name: "Breathe", icon: "breathe", category: "Wellbeing", colors: ["#5cc8ff", "#5c7aff"], keywords: "calm relax meditation breathing anxiety",
      mount(el) {
        el.innerHTML = `<div class="page narrow">
          ${Hora.head("Breathe")}
          <div class="seg-wrap b-pat"></div>
          <p class="hint b-note"></p>
          <div class="breathe-stage">
            <div class="b-glow"></div>
            <div class="b-circle"></div>
            <div class="b-text"><div class="b-phase">Ready when you are</div><div class="b-count mono"></div></div>
          </div>
          <div class="inline-center"><div class="b-min"></div><button class="btn btn-primary b-go">Begin</button></div>
          <p class="hint b-elapsed mono"></p>
        </div>`;
        refs = { root: el, circle: $(".b-circle", el), phase: $(".b-phase", el), count: $(".b-count", el), btn: $(".b-go", el), elapsed: $(".b-elapsed", el), note: $(".b-note", el) };
        const patSeg = Hora.seg(Object.entries(patterns).map(([k, p]) => [k, p.name]), pat, (v) => { pat = v; refs.note.textContent = patterns[pat].note; if (startAt) startAt = Date.now(); });
        $(".b-pat", el).append(patSeg);
        $(".b-min", el).append(Hora.seg([[1, "1 min"], [3, "3 min"], [5, "5 min"]], minutes, (v) => (minutes = +v)));
        refs.note.textContent = patterns[pat].note;
        refs.btn.addEventListener("click", () => {
          if (startAt) return stop(false);
          startAt = Date.now(); refs.root.classList.add("running"); refs.btn.textContent = "End";
        });
      },
      hide() { if (startAt) stop(false); },
      tick() {
        if (!startAt) return;
        const t = (Date.now() - startAt) / 1000;
        if (t >= minutes * 60) return stop(true);
        let c = t % cycleLen(), prevScale = 0.6;
        for (const [label, len] of patterns[pat].steps) {
          if (c < len) {
            const f = c / len, ease = 0.5 - Math.cos(Math.PI * f) / 2;
            let s = prevScale;
            if (label === "Breathe in") s = 0.6 + 0.4 * ease;
            if (label === "Breathe out") s = 1 - 0.4 * ease;
            refs.circle.style.transform = `scale(${s.toFixed(4)})`;
            refs.phase.textContent = label;
            refs.count.textContent = Math.ceil(len - c);
            break;
          }
          c -= len;
          prevScale = label === "Breathe in" ? 1 : label === "Breathe out" ? 0.6 : prevScale;
        }
        refs.elapsed.textContent = `${fmtDuration(t * 1000, {})} of ${minutes}:00`;
      },
    });
  })();

  // =====================================================================
  // HABITS
  // =====================================================================
  (() => {
    let habits = store.get("habits", null) || [
      { id: 1, name: "Drink 8 glasses of water", days: {} },
      { id: 2, name: "Read for 20 minutes", days: {} },
      { id: 3, name: "Move your body", days: {} },
    ];
    let refs = {}, sig = "";
    const save = () => { store.set("habits", habits); Hora.emit("data"); render(); };
    Hora.habitList = () => habits;
    const lastDays = (n) => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return d; });
    function streak(h) {
      let n = 0; const d = new Date();
      if (!h.days[dayKey(d)]) d.setDate(d.getDate() - 1);
      while (h.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }

    function render() {
      if (!refs.list) return;
      const days = lastDays(7);
      refs.head.innerHTML = `<span></span>` + days.map((d) => `<span class="hb-wd">${esc(new Intl.DateTimeFormat(undefined, { weekday: "narrow" }).format(d))}<b>${d.getDate()}</b></span>`).join("") + "<span></span>";
      refs.list.innerHTML = "";
      habits.forEach((h) => {
        const s = streak(h);
        const row = html(`<li class="hb-row">
          <div class="hb-info"><div class="hb-name">${esc(h.name)}</div><div class="hb-streak dim">${s ? `${plural(s, "day")} in a row` : "No streak yet"}</div></div>
          ${days.map((d, i) => `<button class="hb-dot ${h.days[dayKey(d)] ? "on" : ""} ${i === 6 ? "today" : ""}" data-k="${dayKey(d)}" aria-label="${esc(h.name)}, ${esc(Hora.fmtDate(d))}" aria-pressed="${!!h.days[dayKey(d)]}"></button>`).join("")}
          <button class="icon-btn small hb-del" aria-label="Delete habit">${icon("x", 14)}</button>
        </li>`);
        $$(".hb-dot", row).forEach((b) => b.addEventListener("click", () => {
          const k = b.dataset.k;
          if (h.days[k]) delete h.days[k]; else { h.days[k] = true; Hora.addStat("habits"); Hora.click(); }
          save();
        }));
        $(".hb-del", row).addEventListener("click", (e) => {
          const btn = e.currentTarget;
          if (!btn.classList.contains("confirm")) { btn.classList.add("confirm"); btn.setAttribute("aria-label", "Tap again to delete"); Hora.toast("Tap × again to delete"); setTimeout(() => btn.classList.remove("confirm"), 3000); return; }
          habits = habits.filter((x) => x !== h); save();
        });
        refs.list.append(row);
      });
      const todayK = dayKey();
      const doneToday = habits.filter((h) => h.days[todayK]).length;
      refs.sum.textContent = habits.length ? `${doneToday} of ${habits.length} done today` : "";
      refs.empty.hidden = habits.length > 0;
    }

    Hora.register({
      id: "habits", name: "Habits", icon: "habit", category: "Wellbeing", colors: ["#5ce1a0", "#5c9aff"], keywords: "streak routine daily tracker",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("Habits", "Tap a circle to mark a day. Build streaks.")}
          <form class="add-row hb-add"><input class="input hb-in" placeholder="New habit, e.g. Stretch" maxlength="60" aria-label="New habit"><button class="btn btn-primary" type="submit">${icon("plus", 16, 2)} Add</button></form>
          <div class="card hb-card">
            <div class="row-between"><span class="dim hb-sum"></span></div>
            <div class="hb-scroll"><div class="hb-head"></div><ul class="hb-list"></ul></div>
            <p class="empty hb-empty" hidden>No habits yet. Add one above.</p>
          </div>
        </div>`;
        refs = { list: $(".hb-list", el), head: $(".hb-head", el), sum: $(".hb-sum", el), empty: $(".hb-empty", el) };
        $(".hb-add", el).addEventListener("submit", (e) => {
          e.preventDefault(); const inp = $(".hb-in", el); const v = inp.value.trim(); if (!v) return;
          habits.push({ id: Date.now(), name: v, days: {} }); inp.value = ""; save();
        });
        render();
      },
      tick(now) { const k = dayKey(now); if (k !== sig) { sig = k; render(); } },
    });
  })();

  // =====================================================================
  // STATS
  // =====================================================================
  (() => {
    let refs = {}, sig = "";
    const startOfWeek = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
    function sumRange(key, days) {
      let t = 0; const d = new Date();
      for (let i = 0; i < days; i++) { t += Hora.statOn(key, d); d.setDate(d.getDate() - 1); }
      return t;
    }
    function streak() {
      const active = (d) => Object.values(Hora.stats.days[dayKey(d)] || {}).some((v) => v > 0);
      let n = 0; const d = new Date();
      if (!active(d)) d.setDate(d.getDate() - 1);
      while (active(d) && n < 3650) { n++; d.setDate(d.getDate() - 1); }
      return n;
    }
    function leftText(ms) {
      const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
      return d ? `${d}d ${h}h left` : h ? `${h}h ${m}m left` : `${m}m left`;
    }

    function renderProgress(now) {
      const y = now.getFullYear(), mo = now.getMonth();
      const spans = [
        ["Today", new Date(y, mo, now.getDate()), new Date(y, mo, now.getDate() + 1)],
        ["This week", startOfWeek(now), new Date(+startOfWeek(now) + 7 * 864e5)],
        [Hora.fmtDate(now, { month: "long" }), new Date(y, mo, 1), new Date(y, mo + 1, 1)],
        [String(y), new Date(y, 0, 1), new Date(y + 1, 0, 1)],
      ];
      spans.forEach(([label, a, b], i) => {
        const f = (now - a) / (b - a);
        const card = refs.prog[i];
        Hora.setRing($(".ring", card), f);
        $(".pr-pct", card).textContent = (f * 100).toFixed(i === 3 ? 2 : 1) + "%";
        $(".pr-label", card).textContent = label;
        $(".pr-left", card).textContent = leftText(b - now);
      });
    }

    function renderActivity() {
      const tiles = [
        ["focus", "Focus", `${Hora.statOn("focusMin")}`, "min today", `${sumRange("focusMin", 7)} min this week`],
        ["timer", "Timers", `${Hora.statOn("timers")}`, "finished today", `${sumRange("timers", 7)} this week`],
        ["tasks", "Tasks", `${Hora.statOn("tasksDone")}`, "done today", `${sumRange("tasksDone", 7)} this week`],
        ["breathe", "Breathing", `${Hora.statOn("breatheMin")}`, "min today", `${sumRange("breatheMin", 7)} min this week`],
        ["stopwatch", "Stopwatch", fmtDuration(Hora.statOn("stopwatchMs"), { cs: false }), "timed today", `${fmtDuration(sumRange("stopwatchMs", 7))} this week`],
        ["habits", "Habit check-ins", `${Hora.statOn("habits")}`, "today", `${sumRange("habits", 7)} this week`],
      ];
      refs.tiles.innerHTML = tiles.map(([ic, l, v, u, sub]) => `<div class="stat-tile"><div class="st-head">${icon(ic === "habits" ? "habit" : ic, 16)}<span>${l}</span></div><div class="st-val"><b>${esc(v)}</b> <span>${esc(u)}</span></div><div class="st-sub dim">${esc(sub)}</div></div>`).join("");
      const s = streak();
      refs.streak.innerHTML = `<b>${s}</b><span>${s === 1 ? "day" : "days"} active in a row</span>`;
      renderChart();
    }

    function renderChart() {
      const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d; });
      const vals = days.map((d) => Hora.statOn("focusMin", d));
      const max = Math.max(...vals);
      const W = 560, H = 200, pl = 34, pr = 8, pt = 14, pb = 28;
      const niceMax = max ? Math.ceil(max / 25) * 25 : 100;
      const bw = (W - pl - pr) / 7;
      let g = "";
      for (let i = 0; i <= 4; i++) {
        const v = (niceMax / 4) * i, y = H - pb - (v / niceMax) * (H - pt - pb);
        g += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text class="axis" x="${pl - 8}" y="${y + 4}" text-anchor="end">${Math.round(v)}</text>`;
      }
      days.forEach((d, i) => {
        const v = vals[i], h = (v / niceMax) * (H - pt - pb);
        const x = pl + i * bw + bw * 0.25, w = bw * 0.5, y = H - pb - h;
        if (v) g += `<path class="bar ${i === 6 ? "today" : ""}" d="M${x} ${H - pb}V${y + 4}q0 -4 4 -4h${w - 8}q4 0 4 4V${H - pb}z"/>`;
        g += `<rect class="hit" x="${pl + i * bw}" y="${pt}" width="${bw}" height="${H - pt - pb}" data-i="${i}"/>`;
        g += `<text class="axis ${i === 6 ? "strong" : ""}" x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${esc(i === 6 ? "Today" : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(d))}</text>`;
        if (i === 6 && v) g += `<text class="val" x="${x + w / 2}" y="${y - 6}" text-anchor="middle">${v}</text>`;
      });
      refs.chart.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Focus minutes over the last 7 days">${g}</svg><div class="tip" hidden></div>${max ? "" : '<p class="chart-empty">Finish a Focus session to start filling this chart.</p>'}`;
      const tip = $(".tip", refs.chart);
      $$(".hit", refs.chart).forEach((r) => {
        const i = +r.dataset.i;
        const showTip = () => {
          const box = refs.chart.getBoundingClientRect(), rb = r.getBoundingClientRect();
          tip.innerHTML = `<b>${vals[i]} min</b><span>${esc(Hora.fmtDate(days[i], { weekday: "long", month: "short", day: "numeric" }))}</span>`;
          tip.hidden = false;
          tip.style.left = Math.min(Math.max(rb.left - box.left + rb.width / 2, 60), box.width - 60) + "px";
          tip.style.top = rb.top - box.top + "px";
          r.classList.add("hover");
        };
        r.addEventListener("pointerenter", showTip);
        r.addEventListener("pointerdown", showTip);
        r.addEventListener("pointerleave", () => { tip.hidden = true; r.classList.remove("hover"); });
      });
    }

    Hora.register({
      id: "stats", name: "Stats", icon: "stats", category: "You", colors: ["#a95cff", "#ff5cc8"], keywords: "progress activity year week month chart",
      mount(el) {
        const ring = () => `<div class="card prog">${Hora.ring()}<div class="pr-center"><b class="pr-pct mono"></b></div><div class="pr-label"></div><div class="pr-left dim mono"></div></div>`;
        el.innerHTML = `<div class="page wide">
          ${Hora.head("Stats", "How your time is going, live.")}
          <div class="prog-grid">${ring()}${ring()}${ring()}${ring()}</div>
          <div class="stats-split">
            <div class="card chart-card"><div class="card-head"><h2>Focus minutes</h2><span class="dim">Last 7 days</span></div><div class="chart"></div></div>
            <div class="card streak-card"><div class="card-head"><h2>Streak</h2></div><div class="streak"></div><p class="dim small">A day counts when you finish a timer, focus session, task, habit or breathing session.</p></div>
          </div>
          <div class="tile-grid"></div>
          <p class="hint">Stats are saved on this device only.</p>
        </div>`;
        refs = { prog: $$(".prog", el), tiles: $(".tile-grid", el), chart: $(".chart", el), streak: $(".streak", el) };
        Hora.on("stats", () => refs.tiles && renderActivity());
        renderActivity();
      },
      show() { renderActivity(); },
      tick(now) {
        const s = Math.floor(now / 1000);
        if (s === sig) return; sig = s;
        renderProgress(now);
        if (now.getSeconds() === 0) renderActivity();
      },
    });
  })();

  // =====================================================================
  // SETTINGS
  // =====================================================================
  (() => {
    let refs = {};
    const S = () => Hora.settings;
    function row(title, sub, control) {
      const r = html(`<div class="set-row"><div class="set-txt"><div class="set-title">${esc(title)}</div>${sub ? `<div class="set-sub dim">${esc(sub)}</div>` : ""}</div><div class="set-ctl"></div></div>`);
      $(".set-ctl", r).append(control);
      return r;
    }
    function renderDockPicker() {
      const box = refs.dock;
      box.innerHTML = "";
      Hora.apps.filter((a) => a.id !== "prefs").forEach((a) => {
        const idx = S().dock.indexOf(a.id);
        const b = html(`<button class="dock-pick ${idx >= 0 ? "on" : ""}" aria-pressed="${idx >= 0}"><span class="app-icon small" style="--c1:${a.colors[0]};--c2:${a.colors[1]}">${icon(a.icon, 18, 1.9)}</span><span>${esc(a.short || a.name)}</span>${idx >= 0 ? `<i>${idx + 1}</i>` : ""}</button>`);
        b.addEventListener("click", () => {
          const d = S().dock;
          if (idx >= 0) { if (d.length <= 1) return Hora.toast("Keep at least one app in the dock"); d.splice(idx, 1); }
          else { if (d.length >= 4) return Hora.toast("The dock holds 4 apps. Remove one first."); d.push(a.id); }
          Hora.saveSettings(); renderDockPicker();
        });
        box.append(b);
      });
    }

    Hora.register({
      id: "prefs", name: "Settings", icon: "prefs", category: "You", colors: ["#8a94a8", "#5c667a"], keywords: "preferences theme dark light accent dock options",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("Settings")}
          <section class="card set-group"><h2>Appearance</h2><div class="g-appear"></div></section>
          <section class="card set-group"><h2>Dock</h2><p class="dim small">Choose up to 4 apps for the bar at the bottom. Everything else lives behind Apps.</p><div class="dock-picker"></div></section>
          <section class="card set-group"><h2>Sound and screen</h2><div class="g-sound"></div></section>
          <section class="card set-group"><h2>Keyboard shortcuts</h2>
            <ul class="kv-list shortcuts">
              <li><span>Open all apps</span><b><kbd>K</kbd> or <kbd>/</kbd></b></li>
              <li><span>Jump to a dock app</span><b><kbd>1</kbd>–<kbd>4</kbd></b></li>
              <li><span>Fullscreen</span><b><kbd>F</kbd></b></li>
              <li><span>Start or pause (Timer, Stopwatch, Focus)</span><b><kbd>Space</kbd></b></li>
              <li><span>Theme, seconds, 12/24h (on Clock)</span><b><kbd>T</kbd> <kbd>S</kbd> <kbd>H</kbd></b></li>
              <li><span>Calculator</span><b>Type numbers and <kbd>Enter</kbd></b></li>
            </ul>
          </section>
          <section class="card set-group"><h2>Data</h2>
            <div class="set-row"><div class="set-txt"><div class="set-title">Reset everything</div><div class="set-sub dim">Removes settings, tasks, notes, countdowns, habits and stats from this device.</div></div><div class="set-ctl"><button class="btn danger-btn reset-all">Reset</button></div></div>
          </section>
          <p class="hint">Hora · version 2.0</p>
        </div>`;
        refs = { dock: $(".dock-picker", el) };
        const ap = $(".g-appear", el);
        ap.append(row("Theme", "", Hora.seg([["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], S().theme, (v) => { S().theme = v; Hora.saveSettings(); })));
        const sw = html(`<div class="swatches"></div>`);
        Object.entries(Hora.accents).forEach(([k, a]) => {
          const b = html(`<button class="swatch ${S().accent === k ? "on" : ""}" style="--s1:${a.dark[0]};--s2:${a.dark[1]}" aria-label="${a.name}" title="${a.name}"></button>`);
          b.addEventListener("click", () => { S().accent = k; Hora.saveSettings(); $$(".swatch", sw).forEach((x) => x.classList.toggle("on", x === b)); });
          sw.append(b);
        });
        ap.append(row("Accent color", "", sw));
        ap.append(row("Clock style", "", Hora.seg([["digital", "Digital"], ["analog", "Analog"]], S().clockStyle, (v) => { S().clockStyle = v; Hora.saveSettings(); })));
        const fmtSeg = Hora.seg([["12", "12-hour"], ["24", "24-hour"]], S().use24h ? "24" : "12", (v) => { S().use24h = v === "24"; Hora.saveSettings(); });
        ap.append(row("Time format", "", fmtSeg));
        const secSw = Hora.switchEl(S().seconds, "Show seconds", (v) => { S().seconds = v; Hora.saveSettings(); });
        ap.append(row("Show seconds", "", secSw));
        ap.append(row("Home widgets", "Week, moon, next countdown and more under the clock", Hora.switchEl(S().widgets, "Home widgets", (v) => { S().widgets = v; Hora.saveSettings(); })));
        Hora.on("settings", () => { fmtSeg.set(S().use24h ? "24" : "12"); secSw.setAttribute("aria-checked", S().seconds); });

        const so = $(".g-sound", el);
        const test = html(`<button class="btn small">Test</button>`);
        test.addEventListener("click", () => { const was = S().sound; S().sound = true; Hora.chime(); S().sound = was; });
        const sndCtl = html(`<div class="inline"></div>`); sndCtl.append(test, Hora.switchEl(S().sound, "Sounds", (v) => { S().sound = v; Hora.saveSettings(); }));
        so.append(row("Sounds", "Chimes for timers, focus sessions and taps", sndCtl));
        so.append(row("Keep screen awake", "Stops the screen from dimming while Hora is open, where supported", Hora.switchEl(S().wakeLock, "Keep screen awake", (v) => { S().wakeLock = v; Hora.saveSettings(); })));

        const rb = $(".reset-all", el);
        rb.addEventListener("click", () => {
          if (rb.textContent === "Reset") { rb.textContent = "Tap again to confirm"; setTimeout(() => (rb.textContent = "Reset"), 4000); return; }
          store.clearAll(); location.hash = ""; location.reload();
        });
        renderDockPicker();
      },
      show() { refs.dock && renderDockPicker(); },
    });
  })();
})();
