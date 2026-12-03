// Charts and tables for the project site. All values come from data.js,
// which is a verbatim copy of the repository's CSV files.
(() => {
  "use strict";
  const DATA = window.PROJECT_DATA;
  const SVGNS = "http://www.w3.org/2000/svg";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();

  // ---------- helpers ----------
  const svgEl = (tag, attrs, parent) => {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const linear = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  const MINUS = "−";
  const num = (v, d = 2) => (v < 0 ? MINUS : "") + Math.abs(v).toFixed(d);
  const signed = (v, d = 2) => (v > 0 ? "+" : "") + num(v, d);
  const pct = (v, d = 2) => signed(v, d) + "%";
  const dayLabel = (d) => (d > 0 ? "+" + d : d < 0 ? MINUS + Math.abs(d) : "0");
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthName = (ym) => { const [y, m] = ym.split("-"); return `${MONTHS[+m - 1]} ${y}`; };
  const longDate = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${MONTHS[+m - 1]} ${y}`; };
  const cell = (row, text, tag = "td") => { const c = document.createElement(tag); c.textContent = text; row.appendChild(c); return c; };

  // One shared tooltip. Content is set with textContent only.
  const tip = document.querySelector(".tooltip");
  tip.setAttribute("aria-hidden", "true");
  const showTip = (rows, x, y) => {
    tip.replaceChildren();
    for (const r of rows) {
      const line = document.createElement("div");
      if (r.key) { const k = document.createElement("span"); k.className = "tt-key"; k.style.background = r.key; line.appendChild(k); }
      const s = document.createElement("span");
      s.className = r.strong ? "tt-value" : "tt-label";
      s.textContent = r.text;
      line.appendChild(s);
      tip.appendChild(line);
    }
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let left = x + 14, top = y - h - 12;
    if (left + w > innerWidth - 8) left = x - w - 14;
    if (top < 8) top = y + 16;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  };
  let tipByPointer = false;
  const hideTip = () => { tip.hidden = true; };

  // Screen-reader readout for keyboard exploration, one per chart.
  const liveRegion = (plot) => {
    const r = document.createElement("p");
    r.className = "visually-hidden";
    r.setAttribute("aria-live", "polite");
    plot.after(r);
    return r;
  };

  // Re-render a chart when its container changes width.
  const responsive = (plot, draw) => {
    let last = 0;
    new ResizeObserver(() => {
      const w = Math.round(plot.clientWidth);
      if (w && w !== last) { last = w; draw(w); }
    }).observe(plot);
  };

  const ticks = (lo, hi, step) => {
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(6));
    return out;
  };

  // ---------- Event study: CAR with 95% band ----------
  function eventStudy() {
    const plot = document.querySelector('[data-chart="car"]');
    const note = document.querySelector("#chart-car .chart-note");
    const live = liveRegion(plot);
    const series = {
      fred: { rows: DATA.carFred, label: "FRED hike date", color: color("--series-fred") },
      fomc: { rows: DATA.carFomc, label: "FOMC announcement", color: color("--series-fomc") },
    };
    const days = DATA.carFred.map((r) => r.day);
    const Y0 = -1.6, Y1 = 0.8; // fixed scale so both definitions of day 0 compare directly
    let current = "fred";
    let shown = series.fred.rows.map((r) => ({ ...r }));
    let width = 0, focusIdx = days.length - 1;
    let svg, x, y, band, line, dots, endLabel, cross, hit;

    const describe = (key) => {
      const r = series[key].rows.at(-1);
      const t = DATA.ttest[key === "fred" ? 0 : 1];
      return `Day 0 = ${series[key].label}: average CAR at day +5 is ${pct(r.mean_car)} (95% band ${num(r.lower)} to ${num(r.upper)}), t = ${num(t.t)}, p = ${t.p.toFixed(2)}, ${t.n_hikes} hikes.`;
    };

    function build(w) {
      width = w;
      const h = Math.round(Math.min(Math.max(w * 0.52, 280), 440));
      const m = { t: 18, r: w < 560 ? 18 : 120, b: 52, l: 52 };
      plot.replaceChildren();
      svg = svgEl("svg", { viewBox: `0 0 ${w} ${h}`, role: "group",
        "aria-label": "Line chart of the average cumulative abnormal return from trading day minus 5 to plus 5 around 52 Fed rate hikes, with a 95% confidence band. The values are in the table below." }, plot);
      x = linear(days[0], days.at(-1), m.l, w - m.r);
      y = linear(Y0, Y1, h - m.b, m.t);

      const grid = svgEl("g", { class: "grid" }, svg);
      for (const v of ticks(Y0, Y1, 0.5)) {
        if (v !== 0) svgEl("line", { x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }, grid);
        svgEl("text", { x: m.l - 10, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = num(v, 1);
      }
      for (const d of days) {
        const t = svgEl("text", { x: x(d), y: h - m.b + 22, "text-anchor": "middle" }, svg);
        t.textContent = dayLabel(d);
        if (d === 0) t.setAttribute("class", "label-strong");
      }
      svgEl("text", { x: (m.l + w - m.r) / 2, y: h - 6, "text-anchor": "middle" }, svg).textContent = "Trading days relative to day 0";
      const yt = svgEl("text", { x: 0, y: 0, "text-anchor": "middle", transform: `translate(14 ${(m.t + h - m.b) / 2}) rotate(-90)` }, svg);
      yt.textContent = "Average CAR (%)";

      svgEl("line", { class: "axis-zero", x1: m.l, x2: w - m.r, y1: y(0), y2: y(0) }, svg);
      svgEl("line", { x1: x(0), x2: x(0), y1: m.t, y2: h - m.b, stroke: color("--ink"), "stroke-width": 1 }, svg);
      svgEl("text", { x: x(0) + 6, y: m.t + 12, class: "label-strong" }, svg).textContent = "Day 0";

      band = svgEl("path", { "fill-opacity": 0.13 }, svg);
      line = svgEl("path", { fill: "none", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      dots = days.map(() => svgEl("circle", { r: 4, stroke: color("--surface"), "stroke-width": 2 }, svg));
      endLabel = svgEl("text", { x: x(days.at(-1)) + 10, class: "label-strong" }, svg);
      cross = svgEl("line", { class: "crosshair", y1: m.t, y2: h - m.b, visibility: "hidden" }, svg);

      hit = svgEl("rect", { class: "hit", x: m.l - 16, y: m.t, width: w - m.r - m.l + 32, height: h - m.b - m.t, tabindex: 0,
        "aria-label": "Explore values by day. Use the left and right arrow keys." }, svg);
      const idxAt = (px) => {
        let best = 0;
        days.forEach((d, i) => { if (Math.abs(x(d) - px) < Math.abs(x(days[best]) - px)) best = i; });
        return best;
      };
      const toLocal = (e) => {
        const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
        return p.matrixTransform(svg.getScreenCTM().inverse()).x;
      };
      hit.addEventListener("pointermove", (e) => inspect(idxAt(toLocal(e)), e.clientX, e.clientY));
      hit.addEventListener("pointerleave", clear);
      hit.addEventListener("blur", clear);
      hit.addEventListener("focus", () => inspect(focusIdx, null, null, true));
      hit.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        focusIdx = Math.min(days.length - 1, Math.max(0, focusIdx + (e.key === "ArrowRight" ? 1 : -1)));
        inspect(focusIdx, null, null, true);
      });
      paint(shown);
    }

    function paint(rows) {
      const c = series[current].color;
      const up = rows.map((r) => `${x(r.day)},${y(r.upper)}`);
      const lo = rows.map((r) => `${x(r.day)},${y(r.lower)}`).reverse();
      band.setAttribute("d", `M${up.join("L")}L${lo.join("L")}Z`);
      band.setAttribute("fill", c);
      line.setAttribute("d", "M" + rows.map((r) => `${x(r.day)},${y(r.mean_car)}`).join("L"));
      line.setAttribute("stroke", c);
      rows.forEach((r, i) => { dots[i].setAttribute("cx", x(r.day)); dots[i].setAttribute("cy", y(r.mean_car)); dots[i].setAttribute("fill", c); });
      const end = rows.at(-1);
      endLabel.setAttribute("y", y(end.mean_car) + 4);
      endLabel.textContent = width < 560 ? "" : pct(end.mean_car) + " at +5";
    }

    function inspect(i, cx, cy, keyboard) {
      const r = shown[i];
      cross.setAttribute("x1", x(r.day)); cross.setAttribute("x2", x(r.day));
      cross.setAttribute("visibility", "visible");
      dots.forEach((d, j) => d.setAttribute("r", j === i ? 6 : 4));
      const rows = [
        { text: pct(r.mean_car), strong: true, key: series[current].color },
        { text: `Day ${dayLabel(r.day)} · average CAR` },
        { text: `95% band ${num(r.lower)} to ${num(r.upper)}` },
      ];
      if (keyboard || cx == null) {
        const b = dots[i].getBoundingClientRect();
        cx = b.left + b.width / 2; cy = b.top;
        live.textContent = `Day ${dayLabel(r.day)}: average CAR ${pct(r.mean_car)}, 95% band ${num(r.lower)} to ${num(r.upper)}.`;
      }
      showTip(rows, cx, cy);
    }
    function clear() { cross?.setAttribute("visibility", "hidden"); dots?.forEach((d) => d.setAttribute("r", 4)); hideTip(); }

    // Switch FRED <-> FOMC, morphing the line from one set of values to the other.
    let raf = 0;
    function switchTo(key) {
      if (key === current) return;
      current = key;
      const from = shown.map((r) => ({ ...r }));
      const to = series[key].rows;
      note.textContent = describe(key);
      cancelAnimationFrame(raf);
      if (reduceMotion.matches) { shown = to.map((r) => ({ ...r })); paint(shown); return; }
      const t0 = performance.now(), dur = 650;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        shown = from.map((f, i) => ({
          day: f.day,
          mean_car: f.mean_car + (to[i].mean_car - f.mean_car) * e,
          lower: f.lower + (to[i].lower - f.lower) * e,
          upper: f.upper + (to[i].upper - f.upper) * e,
        }));
        paint(shown);
        if (p < 1) raf = requestAnimationFrame(step); else shown = to.map((r) => ({ ...r }));
      };
      raf = requestAnimationFrame(step);
    }

    document.querySelectorAll("#chart-car [data-series]").forEach((b) => {
      b.addEventListener("click", () => {
        document.querySelectorAll("#chart-car [data-series]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
        switchTo(b.dataset.series);
      });
    });
    note.textContent = describe("fred");
    responsive(plot, build);

    // Table view: both definitions side by side.
    const tbody = document.querySelector("#table-car tbody");
    DATA.carFred.forEach((r, i) => {
      const f = DATA.carFomc[i];
      const tr = document.createElement("tr");
      cell(tr, dayLabel(r.day), "th").scope = "row";
      cell(tr, pct(r.mean_car)); cell(tr, `${num(r.lower)} to ${num(r.upper)}`);
      cell(tr, pct(f.mean_car)); cell(tr, `${num(f.lower)} to ${num(f.upper)}`);
      tbody.appendChild(tr);
    });
    const ttBody = document.querySelector("#table-ttest tbody");
    DATA.ttest.forEach((t) => {
      const tr = document.createElement("tr");
      cell(tr, t.day0 === "FOMC hike announcement" ? "FOMC announcement" : "FRED hike date", "th").scope = "row";
      cell(tr, pct(t.mean_car)); cell(tr, num(t.t)); cell(tr, t.p.toFixed(2)); cell(tr, String(t.n_hikes));
      ttBody.appendChild(tr);
    });
  }

  // ---------- Fed funds rate with hike rug ----------
  function rateChart() {
    const plot = document.querySelector('[data-chart="rate"]');
    const live = liveRegion(plot);
    const pts = DATA.fedfunds.map((r) => ({ month: r.date.slice(0, 7), rate: r.FEDFUNDS }));
    const toYear = (iso) => { const [yy, mm, dd] = iso.split("-").map(Number); return yy + (mm - 1) / 12 + ((dd || 1) - 1) / 365; };
    const hikesByMonth = new Map();
    for (const h of DATA.hikes) {
      const k = h.fred_date.slice(0, 7);
      hikesByMonth.set(k, [...(hikesByMonth.get(k) || []), h.fred_date]);
    }
    const X0 = toYear(pts[0].month + "-01"), X1 = toYear(pts.at(-1).month + "-01");
    const yMax = Math.ceil(Math.max(...pts.map((p) => p.rate)));
    let focusIdx = pts.length - 1;

    responsive(plot, (w) => {
      const h = Math.round(Math.min(Math.max(w * 0.42, 260), 380));
      const m = { t: 14, r: 16, b: 66, l: 44 };
      plot.replaceChildren();
      const svg = svgEl("svg", { viewBox: `0 0 ${w} ${h}`, role: "group",
        "aria-label": "Line chart of the monthly effective fed funds rate from December 1993 to September 2026, with tick marks for the 52 hike dates. The hike dates are listed in the table below." }, plot);
      const x = linear(X0, X1, m.l, w - m.r);
      const y = linear(0, yMax, h - m.b, m.t);
      const grid = svgEl("g", { class: "grid" }, svg);
      for (const v of ticks(0, yMax, 1)) {
        if (v) svgEl("line", { x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }, grid);
        svgEl("text", { x: m.l - 10, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = v + "%";
      }
      svgEl("line", { class: "axis-zero", x1: m.l, x2: w - m.r, y1: y(0), y2: y(0) }, svg);
      const step = w < 560 ? 10 : 5;
      for (let yr = 1995; yr <= 2025; yr += step) {
        svgEl("text", { x: x(yr), y: h - m.b + 20, "text-anchor": "middle" }, svg).textContent = String(yr);
      }
      svgEl("path", { d: "M" + pts.map((p) => `${x(toYear(p.month + "-01"))},${y(p.rate)}`).join("L"),
        fill: "none", stroke: color("--ink"), "stroke-width": 2, "stroke-linejoin": "round" }, svg);

      // Rug: one tick per hike date, under the axis labels.
      const rugY = h - m.b + 32;
      for (const hk of DATA.hikes) {
        svgEl("line", { x1: x(toYear(hk.fred_date)), x2: x(toYear(hk.fred_date)), y1: rugY, y2: rugY + 14,
          stroke: color("--accent"), "stroke-width": 2 }, svg);
      }
      svgEl("text", { x: m.l, y: h - 4 }, svg).textContent = "Hike dates (52)";

      const cross = svgEl("line", { class: "crosshair", y1: m.t, y2: h - m.b, visibility: "hidden" }, svg);
      const dot = svgEl("circle", { r: 5, fill: color("--ink"), stroke: color("--surface"), "stroke-width": 2, visibility: "hidden" }, svg);
      const hit = svgEl("rect", { class: "hit", x: m.l, y: m.t, width: w - m.r - m.l, height: h - m.t - 10, tabindex: 0,
        "aria-label": "Explore the rate by month. Arrow keys move one month; hold Shift to move a year." }, svg);

      const show = (i, cx, cy, kb) => {
        const p = pts[i], px = x(toYear(p.month + "-01"));
        cross.setAttribute("x1", px); cross.setAttribute("x2", px); cross.setAttribute("visibility", "visible");
        dot.setAttribute("cx", px); dot.setAttribute("cy", y(p.rate)); dot.setAttribute("visibility", "visible");
        const hk = hikesByMonth.get(p.month) || [];
        const rows = [{ text: p.rate.toFixed(2) + "%", strong: true }, { text: monthName(p.month) + " · monthly average" }];
        hk.forEach((d) => rows.push({ text: "Hike on " + longDate(d), key: color("--accent") }));
        if (kb) {
          const b = dot.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top;
          live.textContent = `${monthName(p.month)}: ${p.rate.toFixed(2)}%` + (hk.length ? `, hike on ${hk.map(longDate).join(" and ")}` : "") + ".";
        }
        showTip(rows, cx, cy);
      };
      const clear = () => { cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); hideTip(); };
      hit.addEventListener("pointermove", (e) => {
        const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        const lx = pt.matrixTransform(svg.getScreenCTM().inverse()).x;
        const t = X0 + ((lx - m.l) / (w - m.r - m.l)) * (X1 - X0);
        focusIdx = Math.min(pts.length - 1, Math.max(0, Math.round((t - X0) * 12)));
        show(focusIdx, e.clientX, e.clientY);
      });
      hit.addEventListener("pointerleave", clear);
      hit.addEventListener("blur", clear);
      hit.addEventListener("focus", () => show(focusIdx, 0, 0, true));
      hit.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const d = (e.shiftKey ? 12 : 1) * (e.key === "ArrowRight" ? 1 : -1);
        focusIdx = Math.min(pts.length - 1, Math.max(0, focusIdx + d));
        show(focusIdx, 0, 0, true);
      });
    });

    const tbody = document.querySelector("#table-hikes tbody");
    DATA.hikes.forEach((hk, i) => {
      const tr = document.createElement("tr");
      cell(tr, String(i + 1), "th").scope = "row";
      cell(tr, longDate(hk.fred_date));
      cell(tr, longDate(hk.announcement_date) + (hk.announcement_date !== hk.fred_date ? " (one day earlier)" : ""));
      tbody.appendChild(tr);
    });
  }

  // ---------- Regression scatter ----------
  function scatter() {
    const plot = document.querySelector('[data-chart="scatter"]');
    const live = liveRegion(plot);
    const reg = DATA.regression;
    const pts = DATA.monthly;
    const byX = pts.map((_, i) => i).sort((a, b) => pts[a].rate_change - pts[b].rate_change);
    const xs = pts.map((p) => p.rate_change), ys = pts.map((p) => p.market_return);
    const X0 = Math.floor(Math.min(...xs) * 4) / 4, X1 = Math.ceil(Math.max(...xs) * 4) / 4;
    const Y0 = Math.floor(Math.min(...ys) / 5) * 5, Y1 = Math.ceil(Math.max(...ys) / 5) * 5;
    let focusPos = byX.length - 1;

    responsive(plot, (w) => {
      const h = Math.round(Math.min(Math.max(w * 0.6, 300), 500));
      const m = { t: 16, r: 18, b: 52, l: 52 };
      plot.replaceChildren();
      const svg = svgEl("svg", { viewBox: `0 0 ${w} ${h}`, role: "group",
        "aria-label": `Scatter plot of 393 months: monthly change in the fed funds rate against the monthly market return, with a fitted line of slope ${signed(reg.slope)}. There is no visible downward tilt.` }, plot);
      const x = linear(X0, X1, m.l, w - m.r);
      const y = linear(Y0, Y1, h - m.b, m.t);
      const grid = svgEl("g", { class: "grid" }, svg);
      for (const v of ticks(Y0, Y1, 5)) {
        if (v) svgEl("line", { x1: m.l, x2: w - m.r, y1: y(v), y2: y(v) }, grid);
        svgEl("text", { x: m.l - 10, y: y(v) + 4, "text-anchor": "end" }, svg).textContent = num(v, 0);
      }
      const xStep = w < 560 ? 1 : 0.5;
      for (const v of ticks(X0, X1, xStep)) {
        if (v) svgEl("line", { x1: x(v), x2: x(v), y1: m.t, y2: h - m.b }, grid);
        svgEl("text", { x: x(v), y: h - m.b + 22, "text-anchor": "middle" }, svg).textContent = num(v, 1);
      }
      svgEl("line", { class: "axis-zero", x1: m.l, x2: w - m.r, y1: y(0), y2: y(0) }, svg);
      svgEl("line", { class: "axis-zero", x1: x(0), x2: x(0), y1: m.t, y2: h - m.b }, svg);
      svgEl("text", { x: (m.l + w - m.r) / 2, y: h - 6, "text-anchor": "middle" }, svg).textContent = "Monthly change in fed funds rate (percentage points)";
      svgEl("text", { "text-anchor": "middle", transform: `translate(14 ${(m.t + h - m.b) / 2}) rotate(-90)` }, svg).textContent = "Monthly market return (%)";

      const g = svgEl("g", {}, svg);
      const dots = pts.map((p) => svgEl("circle", { cx: x(p.rate_change), cy: y(p.market_return), r: 4,
        fill: color("--accent"), "fill-opacity": 0.5 }, g));
      const fit = (v) => reg.intercept + reg.slope * v;
      svgEl("line", { x1: x(X0), y1: y(fit(X0)), x2: x(X1), y2: y(fit(X1)), stroke: color("--ink"), "stroke-width": 2.5, "stroke-linecap": "round" }, svg);
      const lab = svgEl("text", { x: x(X1) - 4, y: y(fit(X1)) - 10, "text-anchor": "end", class: "label-strong" }, svg);
      lab.textContent = (w < 560 ? "" : "Fitted line: ") + `slope ${signed(reg.slope)} (p = ${reg.p.toFixed(2)})`;

      const ring = svgEl("circle", { r: 7, fill: "none", stroke: color("--ink"), "stroke-width": 2, visibility: "hidden" }, svg);
      const hit = svgEl("rect", { class: "hit", x: m.l, y: m.t, width: w - m.r - m.l, height: h - m.b - m.t, tabindex: 0,
        "aria-label": "Explore months, ordered by rate change. Use the left and right arrow keys." }, svg);

      const show = (i, cx, cy, kb) => {
        const p = pts[i];
        ring.setAttribute("cx", x(p.rate_change)); ring.setAttribute("cy", y(p.market_return)); ring.setAttribute("visibility", "visible");
        dots.forEach((d, j) => d.setAttribute("fill-opacity", j === i ? 1 : 0.5));
        const rows = [
          { text: monthName(p.month), strong: true },
          { text: `Market return ${pct(p.market_return)}` },
          { text: `Rate change ${signed(p.rate_change)} pp` },
        ];
        if (kb) {
          const b = ring.getBoundingClientRect(); cx = b.left + b.width / 2; cy = b.top;
          live.textContent = `${monthName(p.month)}: rate change ${signed(p.rate_change)} percentage points, market return ${pct(p.market_return)}.`;
        }
        showTip(rows, cx, cy);
      };
      const clear = () => { ring.setAttribute("visibility", "hidden"); dots.forEach((d) => d.setAttribute("fill-opacity", 0.5)); hideTip(); };
      hit.addEventListener("pointermove", (e) => {
        const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        const l = pt.matrixTransform(svg.getScreenCTM().inverse());
        let best = -1, bestD = 24 * 24; // nearest point within 24px
        pts.forEach((p, i) => {
          const dx = x(p.rate_change) - l.x, dy = y(p.market_return) - l.y, d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = i; }
        });
        if (best < 0) return clear();
        focusPos = byX.indexOf(best);
        show(best, e.clientX, e.clientY);
      });
      hit.addEventListener("pointerleave", clear);
      hit.addEventListener("blur", clear);
      hit.addEventListener("focus", () => show(byX[focusPos], 0, 0, true));
      hit.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        focusPos = Math.min(byX.length - 1, Math.max(0, focusPos + (e.key === "ArrowRight" ? 1 : -1)));
        show(byX[focusPos], 0, 0, true);
      });
    });

    const tb = document.querySelector("#table-reg tbody");
    [["Slope (rate change)", reg.slope, reg.slope_se, reg.t, reg.p, true],
     ["Intercept", reg.intercept, reg.intercept_se, null, null, false]].forEach(([name, est, se, t, p, sgn]) => {
      const tr = document.createElement("tr");
      cell(tr, name, "th").scope = "row";
      cell(tr, sgn ? signed(est) : num(est)); cell(tr, num(se));
      cell(tr, t == null ? "" : num(t)); cell(tr, p == null ? "" : p.toFixed(2));
      tb.appendChild(tr);
    });
    document.getElementById("reg-foot").textContent =
      `R² = ${reg.r2.toFixed(3)} · ${reg.n_months} months, January 1994 to September 2026. Slope in % monthly return per percentage point of rate change.`;

    const mb = document.querySelector("#table-monthly tbody");
    const frag = document.createDocumentFragment();
    pts.forEach((p) => {
      const tr = document.createElement("tr");
      cell(tr, monthName(p.month), "th").scope = "row";
      cell(tr, signed(p.rate_change)); cell(tr, pct(p.market_return));
      frag.appendChild(tr);
    });
    mb.appendChild(frag);
  }

  // ---------- Schematic: discounted dividends as bars ----------
  function schematic() {
    const plot = document.querySelector(".schematic-plot");
    // Shapes only: before/after a hike the first term shrinks and the ratio q falls.
    const cases = { low: { a: 1, q: 0.9 }, high: { a: 0.95, q: 0.82 } };
    const N = 24;
    const terms = document.createElement("div"); terms.className = "terms";
    const bars = Array.from({ length: N }, () => { const b = document.createElement("div"); b.className = "term"; terms.appendChild(b); return b; });
    const priceCol = document.createElement("div"); priceCol.className = "price-col";
    const price = document.createElement("div"); price.className = "price-bar"; priceCol.appendChild(price);
    const l1 = document.createElement("span"); l1.className = "plot-label terms-label"; l1.textContent = "Discounted dividends, year 1, 2, 3, …";
    const l2 = document.createElement("span"); l2.className = "plot-label price-label"; l2.textContent = "Price";
    plot.append(terms, priceCol, l1, l2);
    const sum0 = cases.low.a / (1 - cases.low.q);
    const set = (key) => {
      const { a, q } = cases[key];
      bars.forEach((b, k) => { b.style.transform = `scaleY(${a * q ** k})`; });
      price.style.transform = `scaleY(${a / (1 - q) / sum0})`;
    };
    set("low");
    document.querySelectorAll("#schematic [data-q]").forEach((b) => b.addEventListener("click", () => {
      document.querySelectorAll("#schematic [data-q]").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      set(b.dataset.q);
    }));
  }

  // ---------- Masthead background: the market itself, drawn faintly ----------
  // Cumulative US market return (monthly returns compounded, log scale) with the
  // monthly returns as bars underneath and a tick at each hike month.
  function mastheadChart() {
    const host = document.querySelector(".masthead-chart");
    const months = DATA.monthly;
    const W = 1000, H = 600, n = months.length;
    let level = 1;
    const logs = months.map((m) => Math.log10((level *= 1 + m.market_return / 100)));
    const lo = Math.min(0, ...logs), hi = Math.max(...logs);
    const x = (i) => (i / (n - 1)) * W;
    const y = linear(lo, hi, 440, 70);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none", focusable: "false" }, host);
    const grad = svgEl("linearGradient", { id: "mc-wash", x1: 0, y1: 0, x2: 0, y2: 1 }, svgEl("defs", {}, svg));
    svgEl("stop", { offset: 0, "stop-color": "rgb(232 241 239)", "stop-opacity": 0.09 }, grad);
    svgEl("stop", { offset: 1, "stop-color": "rgb(232 241 239)", "stop-opacity": 0 }, grad);

    for (let k = 0; k <= 5; k++) {
      const gy = 70 + (k * (440 - 70)) / 5;
      svgEl("line", { class: "mc-grid", x1: 0, x2: W, y1: gy, y2: gy, "vector-effect": "non-scaling-stroke" }, svg);
    }
    const pts = logs.map((v, i) => `${x(i).toFixed(2)},${y(v).toFixed(2)}`);
    svgEl("path", { class: "mc-area", d: `M0,470L${pts.join("L")}L${W},470Z` }, svg);
    svgEl("path", { class: "mc-line", d: "M" + pts.join("L"), pathLength: 1, "vector-effect": "non-scaling-stroke" }, svg);

    // Monthly returns as bars around a baseline, like a volume strip.
    const base = 566, maxAbs = Math.max(...months.map((m) => Math.abs(m.market_return)));
    const bw = (W / n) * 0.6;
    months.forEach((m, i) => {
      const h = (Math.abs(m.market_return) / maxAbs) * 30;
      svgEl("rect", { class: "mc-bar" + (m.market_return < 0 ? " down" : ""), x: (x(i) - bw / 2).toFixed(2),
        y: (m.market_return < 0 ? base : base - h).toFixed(2), width: bw.toFixed(2), height: Math.max(h, 0.6).toFixed(2) }, svg);
    });

    // A short tick above the line in each month with a hike.
    const index = new Map(months.map((m, i) => [m.month, i]));
    for (const hk of DATA.hikes) {
      const i = index.get(hk.fred_date.slice(0, 7));
      if (i == null) continue;
      const ly = y(logs[i]);
      svgEl("line", { class: "mc-hike", x1: x(i), x2: x(i), y1: ly - 34, y2: ly - 12, "vector-effect": "non-scaling-stroke" }, svg);
    }
    document.querySelector(".masthead-credit").hidden = false;
  }

  // ---------- Section navigation: mark the section in view ----------
  function tocHighlight() {
    const links = [...document.querySelectorAll(".toc a")];
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        links.forEach((a) => a.removeAttribute("aria-current"));
        map.get(e.target.id)?.setAttribute("aria-current", "true");
      }
    }, { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  mastheadChart();
  eventStudy();
  rateChart();
  scatter();
  schematic();
  tocHighlight();
  addEventListener("pointermove", () => { tipByPointer = true; }, { passive: true });
  addEventListener("keydown", () => { tipByPointer = false; });
  addEventListener("scroll", () => { if (tipByPointer) hideTip(); }, { passive: true });
})();
