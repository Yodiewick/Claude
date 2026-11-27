/* Tool apps: Calculator, Converter, Random, Tasks, Notes */
(() => {
  const { $, $$, esc, html, store, icon } = Hora;
  const fmtNum = (v, max = 10) => (Object.is(v, -0) ? 0 : v).toLocaleString(undefined, { maximumFractionDigits: max });
  const clean = (v) => parseFloat(Number(v).toPrecision(12));

  // =====================================================================
  // CALCULATOR
  // =====================================================================
  (() => {
    let expr = "", history = store.get("calcHistory", []), justEvaluated = false, refs = {};
    const ops = "+−×÷";

    function evaluate(input) {
      const s = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
      let i = 0;
      const peek = () => s[i];
      function num() {
        const st = i;
        while (i < s.length && /[\d.]/.test(s[i])) i++;
        const v = parseFloat(s.slice(st, i));
        if (st === i || isNaN(v)) throw new Error("bad");
        return v;
      }
      function factor() {
        const c = peek(); let v;
        if (c === "-") { i++; return -factor(); }
        if (c === "+") { i++; return factor(); }
        if (c === "(") { i++; v = sum(); if (peek() === ")") i++; }
        else v = num();
        while (peek() === "%") { i++; v /= 100; }
        return v;
      }
      function term() {
        let v = factor();
        for (;;) {
          const c = peek();
          if (c === "*") { i++; v *= factor(); }
          else if (c === "/") { i++; v /= factor(); }
          else if (c === "(") v *= factor();
          else return v;
        }
      }
      function sum() {
        let v = term();
        for (;;) {
          const c = peek();
          if (c === "+") { i++; v += term(); }
          else if (c === "-") { i++; v -= term(); }
          else return v;
        }
      }
      const v = sum();
      if (i < s.length) throw new Error("bad");
      return v;
    }
    function tryEval(e) {
      try { const v = evaluate(e); return isFinite(v) ? clean(v) : null; } catch { return null; }
    }

    function press(k) {
      Hora.click();
      const last = expr.slice(-1);
      if (k === "AC") { expr = ""; }
      else if (k === "⌫") { expr = justEvaluated ? "" : expr.slice(0, -1); }
      else if (k === "=") {
        const v = tryEval(expr);
        if (v === null) { if (expr) flash(); render(); if (/÷0(?![.\d])/.test(expr)) refs.prev.textContent = "Can't divide by zero"; return; }
        if (expr && expr !== String(v)) {
          history.unshift({ e: expr, r: v });
          history = history.slice(0, 20); store.set("calcHistory", history);
        }
        expr = String(v).replace("-", "−");
        justEvaluated = true;
        return render(true);
      }
      else if (k === "()") {
        const open = (expr.match(/\(/g) || []).length - (expr.match(/\)/g) || []).length;
        expr += open > 0 && /[\d)%]/.test(last) ? ")" : "(";
      }
      else if (ops.includes(k)) {
        if (!expr && k !== "−") return;
        if (ops.includes(last)) expr = expr.slice(0, -1);
        expr += k;
      }
      else if (k === "%") { if (/[\d)]/.test(last)) expr += "%"; }
      else if (k === ".") {
        if (justEvaluated) expr = "";
        const seg = expr.split(/[+−×÷()%]/).pop();
        if (!seg.includes(".")) expr += seg ? "." : "0.";
      }
      else { if (justEvaluated) expr = ""; expr += k; }
      justEvaluated = false;
      render();
    }
    function flash() { refs.disp.classList.remove("shake"); void refs.disp.offsetWidth; refs.disp.classList.add("shake"); }
    function pretty(e) { return e.replace(/(\d+)(\.\d*)?/g, (m, a, b) => Number(a).toLocaleString() + (b || "")); }

    function render(done) {
      refs.expr.textContent = expr ? pretty(expr) : "0";
      const v = tryEval(expr);
      refs.prev.textContent = !done && v !== null && /[+−×÷%(]/.test(expr) ? "= " + fmtNum(v) : "";
      const len = refs.expr.textContent.length;
      refs.expr.style.fontSize = len > 16 ? "28px" : len > 11 ? "38px" : "";
      refs.hist.innerHTML = history.map((h, i) => `<li><button data-i="${i}"><span class="dim">${esc(pretty(h.e))} =</span><b>${esc(fmtNum(h.r))}</b></button></li>`).join("");
      refs.histCard.hidden = !history.length;
    }

    Hora.register({
      id: "calculator", name: "Calculator", short: "Calc", icon: "calculator", category: "Tools", colors: ["#ffb347", "#ff7a45"], keywords: "math add multiply percent",
      mount(el) {
        const keys = ["AC", "()", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "⌫", "0", ".", "="];
        el.innerHTML = `<div class="page calc-page">
          ${Hora.head("Calculator")}
          <div class="calc-layout">
            <div class="card calc">
              <div class="calc-display"><div class="calc-prev mono"></div><div class="calc-expr mono">0</div>
                <button class="icon-btn small calc-copy" aria-label="Copy result">${icon("copy", 14)}</button></div>
              <div class="calc-keys">${keys.map((k) => `<button class="ck ${"÷×−+".includes(k) ? "op" : ""} ${k === "=" ? "eq" : ""} ${["AC", "()", "%", "⌫"].includes(k) ? "fn" : ""}" data-k="${k}" aria-label="${k === "⌫" ? "Backspace" : k === "AC" ? "Clear" : k}">${k}</button>`).join("")}</div>
            </div>
            <div class="card calc-hist" hidden>
              <div class="card-head"><h2>History</h2><button class="link-btn hist-clear">Clear</button></div>
              <ul class="hist-list"></ul>
            </div>
          </div>
        </div>`;
        refs = { expr: $(".calc-expr", el), prev: $(".calc-prev", el), disp: $(".calc-display", el), hist: $(".hist-list", el), histCard: $(".calc-hist", el) };
        $(".calc-keys", el).addEventListener("click", (e) => { const b = e.target.closest(".ck"); if (b) press(b.dataset.k); });
        refs.hist.addEventListener("click", (e) => {
          const b = e.target.closest("button"); if (!b) return;
          expr = String(history[+b.dataset.i].r).replace("-", "−"); justEvaluated = true; render(true);
        });
        $(".hist-clear", el).addEventListener("click", () => { history = []; store.set("calcHistory", history); render(); });
        $(".calc-copy", el).addEventListener("click", () => {
          const v = tryEval(expr); const text = v === null ? expr : String(v);
          navigator.clipboard?.writeText(text).then(() => Hora.toast("Copied " + text), () => Hora.toast("Couldn't copy"));
        });
        render();
      },
      key(e) {
        const map = { "*": "×", "x": "×", "/": "÷", "-": "−", "+": "+", "Enter": "=", "=": "=", "Backspace": "⌫", "Delete": "AC", "c": "AC", "%": "%", ".": ".", ",": ".", "(": "()", ")": "()" };
        const k = /^\d$/.test(e.key) ? e.key : map[e.key];
        if (!k) return;
        e.preventDefault();
        press(k);
        const btn = $(`.ck[data-k="${k}"]`); btn?.classList.add("pressed"); setTimeout(() => btn?.classList.remove("pressed"), 120);
        return true;
      },
    });
  })();

  // =====================================================================
  // CONVERTER
  // =====================================================================
  (() => {
    const cats = {
      Length: { mm: ["Millimeters", 0.001], cm: ["Centimeters", 0.01], m: ["Meters", 1], km: ["Kilometers", 1000], in: ["Inches", 0.0254], ft: ["Feet", 0.3048], yd: ["Yards", 0.9144], mi: ["Miles", 1609.344], nmi: ["Nautical miles", 1852] },
      Weight: { mg: ["Milligrams", 1e-6], g: ["Grams", 0.001], kg: ["Kilograms", 1], t: ["Metric tons", 1000], oz: ["Ounces", 0.028349523125], lb: ["Pounds", 0.45359237], st: ["Stone", 6.35029318] },
      Temperature: { C: ["Celsius"], F: ["Fahrenheit"], K: ["Kelvin"] },
      Volume: { ml: ["Milliliters", 0.001], l: ["Liters", 1], m3: ["Cubic meters", 1000], tsp: ["Teaspoons (US)", 0.00492892159375], tbsp: ["Tablespoons (US)", 0.01478676478125], floz: ["Fluid ounces (US)", 0.0295735295625], cup: ["Cups (US)", 0.2365882365], pt: ["Pints (US)", 0.473176473], qt: ["Quarts (US)", 0.946352946], gal: ["Gallons (US)", 3.785411784] },
      Area: { cm2: ["Square cm", 1e-4], m2: ["Square meters", 1], km2: ["Square km", 1e6], ft2: ["Square feet", 0.09290304], yd2: ["Square yards", 0.83612736], ac: ["Acres", 4046.8564224], ha: ["Hectares", 1e4], mi2: ["Square miles", 2589988.110336] },
      Speed: { mps: ["Meters / second", 1], kph: ["Kilometers / hour", 1 / 3.6], mph: ["Miles / hour", 0.44704], kn: ["Knots", 1852 / 3600], fps: ["Feet / second", 0.3048] },
      Data: { bit: ["Bits", 0.125], B: ["Bytes", 1], KB: ["Kilobytes", 1e3], MB: ["Megabytes", 1e6], GB: ["Gigabytes", 1e9], TB: ["Terabytes", 1e12], KiB: ["Kibibytes", 1024], MiB: ["Mebibytes", 1048576], GiB: ["Gibibytes", 1073741824] },
      Time: { ms: ["Milliseconds", 0.001], s: ["Seconds", 1], min: ["Minutes", 60], h: ["Hours", 3600], d: ["Days", 86400], wk: ["Weeks", 604800], mo: ["Months (avg)", 2629746], yr: ["Years (avg)", 31556952] },
    };
    const defaults = { Length: ["km", "mi"], Weight: ["kg", "lb"], Temperature: ["C", "F"], Volume: ["l", "gal"], Area: ["m2", "ft2"], Speed: ["kph", "mph"], Data: ["MB", "GB"], Time: ["h", "min"] };
    const toBase = (cat, u, v) => cat === "Temperature" ? (u === "C" ? v : u === "F" ? (v - 32) * 5 / 9 : v - 273.15) : v * cats[cat][u][1];
    const fromBase = (cat, u, v) => cat === "Temperature" ? (u === "C" ? v : u === "F" ? v * 9 / 5 + 32 : v + 273.15) : v / cats[cat][u][1];
    const conv = (cat, a, b, v) => clean(fromBase(cat, b, toBase(cat, a, v)));

    let cat = "Length", refs = {};
    function fillSelects() {
      const opts = Object.entries(cats[cat]).map(([k, [n]]) => `<option value="${k}">${esc(n)}</option>`).join("");
      refs.ua.innerHTML = opts; refs.ub.innerHTML = opts;
      [refs.ua.value, refs.ub.value] = defaults[cat];
    }
    function update(from = "a") {
      const [src, dst, us, ud] = from === "a" ? [refs.a, refs.b, refs.ua, refs.ub] : [refs.b, refs.a, refs.ub, refs.ua];
      const v = parseFloat(src.value);
      dst.value = isNaN(v) ? "" : conv(cat, us.value, ud.value, v);
      const one = conv(cat, refs.ua.value, refs.ub.value, 1);
      refs.formula.textContent = `1 ${cats[cat][refs.ua.value][0].toLowerCase()} = ${fmtNum(one, 8)} ${cats[cat][refs.ub.value][0].toLowerCase()}`;
      const av = parseFloat(refs.a.value);
      refs.all.innerHTML = isNaN(av) ? "" : Object.entries(cats[cat]).filter(([k]) => k !== refs.ua.value)
        .map(([k, [n]]) => `<li><span>${esc(n)}</span><b class="mono">${fmtNum(conv(cat, refs.ua.value, k, av), 6)}</b></li>`).join("");
    }

    Hora.register({
      id: "converter", name: "Converter", icon: "converter", category: "Tools", colors: ["#2fd3a8", "#9ad32f"], keywords: "units length weight temperature volume speed data metric imperial",
      mount(el) {
        el.innerHTML = `<div class="page">
          ${Hora.head("Converter")}
          <div class="chips cv-cats"></div>
          <div class="card cv-card">
            <div class="cv-row"><input class="input cv-a big-input" type="number" value="10" inputmode="decimal" aria-label="From value"><select class="input cv-ua" aria-label="From unit"></select></div>
            <button class="icon-btn cv-swap" aria-label="Swap units">${icon("swap", 18)}</button>
            <div class="cv-row"><input class="input cv-b big-input" type="number" inputmode="decimal" aria-label="To value"><select class="input cv-ub" aria-label="To unit"></select></div>
            <p class="cv-formula dim"></p>
          </div>
          <div class="card"><div class="card-head"><h2>In every unit</h2></div><ul class="cv-all kv-list"></ul></div>
        </div>`;
        refs = { a: $(".cv-a", el), b: $(".cv-b", el), ua: $(".cv-ua", el), ub: $(".cv-ub", el), formula: $(".cv-formula", el), all: $(".cv-all", el) };
        Object.keys(cats).forEach((c) => {
          const b = html(`<button class="chip ${c === cat ? "on" : ""}">${c}</button>`);
          b.addEventListener("click", () => { cat = c; $$(".cv-cats .chip", el).forEach((x) => x.classList.toggle("on", x === b)); fillSelects(); update(); });
          $(".cv-cats", el).append(b);
        });
        refs.a.addEventListener("input", () => update("a"));
        refs.b.addEventListener("input", () => update("b"));
        refs.ua.addEventListener("change", () => update("a"));
        refs.ub.addEventListener("change", () => update("a"));
        $(".cv-swap", el).addEventListener("click", () => { [refs.ua.value, refs.ub.value] = [refs.ub.value, refs.ua.value]; refs.a.value = refs.b.value || refs.a.value; update("a"); });
        fillSelects(); update();
      },
    });
  })();

  // =====================================================================
  // RANDOM
  // =====================================================================
  (() => {
    const rand = (n) => { try { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; } catch { return Math.floor(Math.random() * n); } };
    const pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
    const die = (n) => `<div class="die" aria-label="${n}">${Array.from({ length: 9 }, (_, i) => `<i class="${pips[n].includes(i + 1) ? "on" : ""}"></i>`).join("")}</div>`;

    function coinPane() {
      let heads = 0, tails = 0;
      const el = html(`<div class="rnd-pane center">
        <button class="coin" aria-label="Flip coin"><span class="coin-face">H</span></button>
        <div class="rnd-result co-res">Tap the coin to flip</div>
        <div class="dim co-tally"></div>
      </div>`);
      const coin = $(".coin", el);
      coin.addEventListener("click", () => {
        const h = rand(2) === 0;
        coin.classList.remove("flip"); void coin.offsetWidth; coin.classList.add("flip");
        $(".co-res", el).textContent = "…";
        setTimeout(() => {
          $(".coin-face", el).textContent = h ? "H" : "T";
          h ? heads++ : tails++;
          $(".co-res", el).textContent = h ? "Heads" : "Tails";
          $(".co-tally", el).textContent = `Heads ${heads} · Tails ${tails}`;
          Hora.click();
        }, 600);
      });
      return el;
    }
    function dicePane() {
      let count = 2;
      const el = html(`<div class="rnd-pane center">
        <div class="dice-row"></div>
        <div class="rnd-result di-res"></div>
        <div class="inline-center"><span class="dim">Dice</span><div class="di-count"></div><button class="btn btn-primary di-roll">Roll</button></div>
      </div>`);
      const roll = () => {
        const vals = Array.from({ length: count }, () => rand(6) + 1);
        $(".dice-row", el).innerHTML = vals.map(die).join("");
        $$(".die", el).forEach((d, i) => d.style.animationDelay = i * 40 + "ms");
        $(".di-res", el).textContent = count > 1 ? `Total ${vals.reduce((a, b) => a + b, 0)}` : `You rolled ${vals[0]}`;
        Hora.click();
      };
      $(".di-count", el).append(Hora.seg([[1, "1"], [2, "2"], [3, "3"], [4, "4"], [5, "5"]], count, (v) => { count = +v; roll(); }));
      $(".di-roll", el).addEventListener("click", roll);
      $(".dice-row", el).addEventListener("click", roll);
      roll();
      return el;
    }
    function numberPane() {
      const el = html(`<div class="rnd-pane center">
        <div class="rnd-big mono nu-res">?</div>
        <div class="inline-center">
          <label class="field mini"><span>Min</span><input class="input nu-min" type="number" value="1" inputmode="numeric"></label>
          <label class="field mini"><span>Max</span><input class="input nu-max" type="number" value="100" inputmode="numeric"></label>
          <button class="btn btn-primary nu-go">Generate</button>
        </div>
      </div>`);
      $(".nu-go", el).addEventListener("click", () => {
        let a = Math.ceil(+$(".nu-min", el).value), b = Math.floor(+$(".nu-max", el).value);
        if (a > b) [a, b] = [b, a];
        const r = $(".nu-res", el);
        r.textContent = (a + rand(b - a + 1)).toLocaleString();
        r.classList.remove("pop"); void r.offsetWidth; r.classList.add("pop");
        Hora.click();
      });
      return el;
    }
    function pickPane() {
      const el = html(`<div class="rnd-pane">
        <label class="field"><span>One option per line</span><textarea class="input pk-list" rows="5">Pizza\nSushi\nTacos\nCurry\nBurgers</textarea></label>
        <div class="inline-center"><button class="btn btn-primary pk-go">Pick one</button><button class="btn pk-shuffle">Shuffle list</button></div>
        <div class="rnd-result pk-res"></div>
      </div>`);
      const items = () => $(".pk-list", el).value.split("\n").map((s) => s.trim()).filter(Boolean);
      $(".pk-go", el).addEventListener("click", () => {
        const list = items(); if (!list.length) return Hora.toast("Add a few options first");
        let n = 0; const res = $(".pk-res", el);
        const spin = setInterval(() => {
          res.textContent = list[rand(list.length)]; Hora.click();
          if (++n > 12) { clearInterval(spin); res.textContent = list[rand(list.length)]; res.classList.remove("pop"); void res.offsetWidth; res.classList.add("pop"); }
        }, 70);
      });
      $(".pk-shuffle", el).addEventListener("click", () => {
        const list = items();
        for (let i = list.length - 1; i > 0; i--) { const j = rand(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
        $(".pk-list", el).value = list.join("\n");
      });
      return el;
    }

    Hora.register({
      id: "random", name: "Random", icon: "random", category: "Tools", colors: ["#ff5c5c", "#ffb35c"], keywords: "dice coin flip number picker decide",
      mount(el) {
        el.innerHTML = `<div class="page narrow">${Hora.head("Random", "Flip, roll, pick. Let chance decide.")}<div class="tc-tabs"></div><div class="card rnd-body"></div></div>`;
        const panes = { coin: coinPane(), dice: dicePane(), num: numberPane(), pick: pickPane() };
        const body = $(".rnd-body", el);
        const showPane = (k) => { body.innerHTML = ""; body.append(panes[k]); };
        $(".tc-tabs", el).append(Hora.seg([["coin", "Coin"], ["dice", "Dice"], ["num", "Number"], ["pick", "Picker"]], "coin", showPane));
        showPane("coin");
      },
    });
  })();

  // =====================================================================
  // TASKS
  // =====================================================================
  (() => {
    let tasks = store.get("tasks", null) || [
      { id: 1, text: "Try the Focus timer for one session", done: false },
      { id: 2, text: "Add your city to World Clock", done: false },
      { id: 3, text: "Open Hora", done: true },
    ];
    let filter = "all", refs = {};
    const save = () => { store.set("tasks", tasks); Hora.emit("data"); render(); };
    Hora.taskList = () => tasks;

    function render() {
      if (!refs.list) return;
      const shown = tasks.filter((t) => filter === "all" || (filter === "open" ? !t.done : t.done));
      refs.list.innerHTML = "";
      shown.forEach((t) => {
        const li = html(`<li class="task ${t.done ? "done" : ""}">
          <button class="check" role="checkbox" aria-checked="${t.done}" aria-label="Mark done"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
          <span class="task-text" contenteditable="plaintext-only" spellcheck="false">${esc(t.text)}</span>
          <button class="icon-btn small task-del" aria-label="Delete task">${icon("x", 14)}</button>
        </li>`);
        $(".check", li).addEventListener("click", () => { t.done = !t.done; if (t.done) { Hora.addStat("tasksDone"); Hora.click(); } save(); });
        $(".task-del", li).addEventListener("click", () => { tasks = tasks.filter((x) => x !== t); save(); });
        const txt = $(".task-text", li);
        txt.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); txt.blur(); } });
        txt.addEventListener("blur", () => { const v = txt.textContent.trim(); if (!v) { tasks = tasks.filter((x) => x !== t); } else t.text = v; save(); });
        refs.list.append(li);
      });
      const open = tasks.filter((t) => !t.done).length;
      refs.count.textContent = tasks.length ? `${open} open · ${tasks.length - open} done` : "";
      refs.empty.hidden = shown.length > 0;
      refs.empty.textContent = filter === "done" ? "Nothing finished yet." : filter === "open" ? "All clear. Nice work." : "No tasks yet. Add one above.";
      refs.clear.hidden = !tasks.some((t) => t.done);
    }

    Hora.register({
      id: "tasks", name: "Tasks", icon: "tasks", category: "Tools", colors: ["#3fd17a", "#2fb5d3"], keywords: "todo list checklist",
      mount(el) {
        el.innerHTML = `<div class="page narrow">
          ${Hora.head("Tasks")}
          <form class="add-row t-add"><input class="input t-in" placeholder="Add a task and press Enter" maxlength="200" aria-label="New task"><button class="btn btn-primary" type="submit">${icon("plus", 16, 2)} Add</button></form>
          <div class="row-between"><div class="t-filter"></div><span class="dim t-count"></span></div>
          <ul class="card task-list"></ul>
          <p class="empty t-empty" hidden></p>
          <button class="link-btn t-clear" hidden>Clear finished tasks</button>
        </div>`;
        refs = { list: $(".task-list", el), count: $(".t-count", el), empty: $(".t-empty", el), clear: $(".t-clear", el) };
        $(".t-filter", el).append(Hora.seg([["all", "All"], ["open", "Open"], ["done", "Done"]], filter, (v) => { filter = v; render(); }));
        $(".t-add", el).addEventListener("submit", (e) => {
          e.preventDefault();
          const inp = $(".t-in", el); const v = inp.value.trim(); if (!v) return;
          tasks.unshift({ id: Date.now(), text: v, done: false }); inp.value = ""; save();
        });
        refs.clear.addEventListener("click", () => { tasks = tasks.filter((t) => !t.done); save(); });
        render();
      },
    });
  })();

  // =====================================================================
  // NOTES
  // =====================================================================
  (() => {
    let notes = store.get("notes", null) || [{ id: 1, text: "Welcome to Notes\n\nEverything you type here saves automatically on this device.\n\nThe first line becomes the title.", at: Date.now() }];
    let currentId = notes[0]?.id, refs = {}, saveT;
    const save = () => store.set("notes", notes);
    const cur = () => notes.find((n) => n.id === currentId);
    const title = (n) => n.text.split("\n").find((l) => l.trim())?.trim().slice(0, 60) || "New note";

    function renderList() {
      refs.list.innerHTML = "";
      [...notes].sort((a, b) => b.at - a.at).forEach((n) => {
        const b = html(`<li><button class="note-item ${n.id === currentId ? "on" : ""}"><span class="note-title">${esc(title(n))}</span><span class="note-date dim">${esc(Hora.relDays(new Date(n.at)))}</span></button></li>`);
        $("button", b).addEventListener("click", () => { currentId = n.id; open(); });
        refs.list.append(b);
      });
    }
    function open() {
      const n = cur();
      refs.ed.value = n ? n.text : "";
      refs.ed.disabled = !n;
      refs.del.textContent = "Delete";
      count(); renderList();
    }
    function count() {
      const t = refs.ed.value;
      const words = (t.match(/\S+/g) || []).length;
      refs.count.textContent = `${words.toLocaleString()} words · ${t.length.toLocaleString()} characters · ${Math.max(1, Math.round(words / 230))} min read`;
    }

    Hora.register({
      id: "notes", name: "Notes", icon: "notes", category: "Tools", colors: ["#ffd35c", "#ffa35c"], keywords: "write text memo scratchpad",
      mount(el) {
        el.innerHTML = `<div class="page wide">
          ${Hora.head("Notes")}
          <div class="notes-layout">
            <div class="card notes-side"><button class="btn btn-primary n-new">${icon("plus", 16, 2)} New note</button><ul class="notes-list"></ul></div>
            <div class="card notes-main">
              <textarea class="note-editor" placeholder="Start typing…" aria-label="Note"></textarea>
              <div class="row-between note-foot"><span class="dim n-count"></span><button class="link-btn danger n-del">Delete</button></div>
            </div>
          </div>
        </div>`;
        refs = { list: $(".notes-list", el), ed: $(".note-editor", el), count: $(".n-count", el), del: $(".n-del", el) };
        $(".n-new", el).addEventListener("click", () => { const n = { id: Date.now(), text: "", at: Date.now() }; notes.push(n); currentId = n.id; save(); open(); refs.ed.focus(); });
        refs.ed.addEventListener("input", () => {
          const n = cur(); if (!n) return;
          n.text = refs.ed.value; n.at = Date.now(); count();
          clearTimeout(saveT); saveT = setTimeout(() => { save(); renderList(); }, 300);
        });
        refs.del.addEventListener("click", () => {
          if (refs.del.textContent === "Delete") { refs.del.textContent = "Tap again to delete"; setTimeout(() => (refs.del.textContent = "Delete"), 3000); return; }
          notes = notes.filter((n) => n.id !== currentId);
          currentId = [...notes].sort((a, b) => b.at - a.at)[0]?.id; save(); open();
        });
        open();
      },
    });
  })();
})();
