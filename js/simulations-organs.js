/* ==========================================================
   BioLab – simulations-organs.js
   آزمایشگاه اندام‌ها: حافظه (مغز)، معده، کبد، روده باریک،
   روده بزرگ، کلیه و مثانه.
   همان قرارداد simulations.js: factory(ctx) ← { start, stop, reset, destroy }
   ========================================================== */
(function (global) {
  'use strict';

  const B = global.BioLab;
  if (!B || !B.simUtils || !B.registerSimulation) {
    console.error('BioLab: ابتدا باید simulations.js بارگذاری شود.');
    return;
  }
  const fa = B.fa;
  const U = B.simUtils;
  const clamp = U.clamp;
  const createLoop = U.createLoop;
  const smooth = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- ابزارهای کمکی ساخت رابط ---------- */
  function metricsHTML(items) {
    return '<div class="metrics">' + items.map(function (i) {
      return '<div class="metric' + (i.wide ? ' metric-wide' : '') + '"><span class="metric-label">' + i.l +
        '</span><strong data-r="' + i.k + '"></strong></div>';
    }).join('') + '</div>';
  }
  function sliderHTML(id, label, min, max, step, value) {
    return '<div class="control"><label for="' + id + '">' + label + ': <output id="' + id + '-out" for="' + id + '"></output></label>' +
      '<div class="range-row"><span>' + fa(min) + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max +
      '" step="' + step + '" value="' + value + '" aria-label="' + label + '"><span>' + fa(max) + '</span></div></div>';
  }
  /** نوشتن متن در عناصر data-r فقط وقتی تغییر کرده باشند */
  function createWriter(root, keys) {
    const el = {};
    const cache = {};
    keys.forEach(function (k) { el[k] = root.querySelector('[data-r="' + k + '"]'); });
    return function (k, text) {
      if (el[k] && cache[k] !== text) { cache[k] = text; el[k].textContent = text; }
    };
  }
  function lerpColor(stops, v) {
    // stops: [[مقدار, [r,g,b]], ...] به ترتیب صعودی
    if (v <= stops[0][0]) return 'rgb(' + stops[0][1].join(',') + ')';
    for (let i = 1; i < stops.length; i++) {
      if (v <= stops[i][0]) {
        const a = stops[i - 1], b = stops[i];
        const k = (v - a[0]) / (b[0] - a[0]);
        return 'rgb(' + a[1].map(function (c, j) { return Math.round(c + (b[1][j] - c) * k); }).join(',') + ')';
      }
    }
    return 'rgb(' + stops[stops.length - 1][1].join(',') + ')';
  }
  const rgb = function (r, g, b) { return [r, g, b]; };

  /* ==========================================================
     موتور مشترک آزمایش‌های زمان‌دار (معده، کبد، روده باریک)
     یک مقدار S از ۱ به سمت ۰ کاهش می‌یابد: S ← S × e^(−نرخ × زمان)
     ========================================================== */
  function createRunLab(ctx, cfg) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    const DUR = cfg.duration || 10;
    const SPM = cfg.secPerMin || 0.9;
    const GX0 = 40, GX1 = 380, GY0 = 14, GY1 = 120;
    const gx = function (m) { return GX0 + m / DUR * (GX1 - GX0); };
    const gy = function (v) { return GY1 - clamp(v, 0, 1) * (GY1 - GY0); };

    let t = 0, S = 1, running = false, rows = [];
    let hist = [[0, cfg.graphValue(1)]];

    stage.innerHTML = '<div class="enzyme-stage">' + cfg.stageHTML +
      '<svg class="enz-graph" viewBox="-8 0 416 158" role="img" aria-label="' + cfg.graph.aria + '">' +
      '<path d="M' + GX0 + ' ' + GY0 + 'V' + GY1 + 'H' + GX1 + '" fill="none" stroke="#9aa9a2" stroke-width="2"/>' +
      '<path data-el="gtrace" fill="none" stroke="#3b82c4" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle data-el="gdot" r="5" fill="#1d7a52" stroke="#fff" stroke-width="2"/>' +
      '<g class="e-tick" text-anchor="middle">' +
      '<text x="' + gx(0) + '" y="136">' + fa(0) + '</text><text x="' + gx(DUR / 2) + '" y="136">' + fa(DUR / 2) + '</text><text x="' + gx(DUR) + '" y="136">' + fa(DUR) + '</text>' +
      '<text x="210" y="152">زمان (دقیقه)</text>' +
      '<text x="34" y="' + (gy(1) + 4) + '" text-anchor="end">' + fa(100) + '</text>' +
      '<text x="34" y="' + (gy(0.5) + 4) + '" text-anchor="end">' + fa(50) + '</text>' +
      '<text x="34" y="' + (gy(0) + 4) + '" text-anchor="end">' + fa(0) + '</text>' +
      '<text x="12" y="67" transform="rotate(-90 12 67)">' + cfg.graph.yLabel + '</text>' +
      '</g></svg></div>';
    controls.innerHTML = cfg.controlsHTML;
    results.innerHTML = metricsHTML(cfg.metrics) +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<div class="records"><h3>جدول نتایج دورهای کامل</h3><div class="table-wrap"><table><thead><tr>' +
      cfg.tableHead.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
      '</tr></thead><tbody data-r="rows"></tbody></table></div></div>' +
      '<p class="notice">' + cfg.notice + '</p>';

    const gTrace = stage.querySelector('[data-el="gtrace"]');
    const gDot = stage.querySelector('[data-el="gdot"]');
    const rowsEl = results.querySelector('[data-r="rows"]');
    const keys = cfg.metrics.map(function (m) { return m.k; }).concat(['msg']);
    const write = createWriter(results, keys);

    function render() {
      const st = { t: t, S: S };
      cfg.draw(st);
      const vals = cfg.values(st);
      Object.keys(vals).forEach(function (k) { write(k, vals[k]); });
      write('msg', cfg.message(st));
      let d = '';
      hist.forEach(function (p, i) { d += (i ? 'L' : 'M') + gx(p[0]).toFixed(1) + ' ' + gy(p[1]).toFixed(1); });
      gTrace.setAttribute('d', d);
      gDot.setAttribute('cx', gx(t).toFixed(1));
      gDot.setAttribute('cy', gy(cfg.graphValue(S)).toFixed(1));
    }

    function renderRows() {
      rowsEl.innerHTML = rows.length ? rows.map(function (r, i) {
        return '<tr><td>' + fa(i + 1) + '</td>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
      }).join('') : '<tr><td class="empty-row" colspan="' + cfg.tableHead.length + '">هنوز دور کاملی انجام نشده است.</td></tr>';
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      const step = Math.min(dt / SPM, DUR - t);
      S *= Math.exp(-cfg.rate() * step);
      t += step;
      hist.push([t, cfg.graphValue(S)]);
      render();
      if (t >= DUR - 1e-9) {
        running = false;
        ctx.setRunning(false);
        rows.push(cfg.row({ t: t, S: S }));
        if (rows.length > 8) rows.shift();
        renderRows();
        ctx.notify('آزمایش ' + fa(DUR) + ' دقیقه‌ای کامل شد.');
        return false;
      }
      return true;
    }, function () {
      running = false;
      ctx.setRunning(false);
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function resetRun() {
      running = false;
      loop.stop();
      t = 0;
      S = 1;
      hist = [[0, cfg.graphValue(1)]];
      ctx.setRunning(false);
      render();
    }

    const env = { stage: stage, controls: controls, results: results, refresh: render, resetRun: resetRun };
    cfg.init(env);
    renderRows();
    render();
    ctx.setRunning(false);

    return {
      start: function () {
        if (t >= DUR - 1e-9) resetRun();
        running = true;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); },
      reset: function () {
        rows = [];
        renderRows();
        if (cfg.onReset) cfg.onReset();
        resetRun();
      },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  /* ==========================================================
     ۱) معده: اثر pH بر کار پپسین
     ========================================================== */
  function createStomachSimulation(ctx) {
    const K = 0.35;
    const PH_STOPS = [[1, rgb(229, 72, 77)], [3, rgb(240, 138, 60)], [5, rgb(242, 213, 60)], [7, rgb(88, 179, 104)], [9, rgb(59, 111, 196)]];
    const CUBES = [[125, 112, -8], [178, 160, 10], [238, 132, -5], [204, 98, 14]];
    let ph = 2;
    let els = {};
    const act = function () { return Math.exp(-Math.pow((ph - 2) / 1.3, 2)); };

    let bar = '';
    for (let i = 0; i < 9; i++) {
      bar += '<rect x="352" y="' + (30 + i * 20) + '" width="16" height="20" fill="' + lerpColor(PH_STOPS, i + 1) + '"/>';
    }

    return createRunLab(ctx, {
      duration: 10,
      secPerMin: 0.9,
      stageHTML:
        '<svg class="enz-svg" viewBox="0 0 400 250" role="img" aria-label="مدل معده حاوی مایع و مکعب‌های پروتئین؛ نوار pH در کنار آن است">' +
        '<path d="M126 8 V46" stroke="#e8a0b0" stroke-width="22" stroke-linecap="round" fill="none"/>' +
        '<path data-el="liq" d="M120 40 C70 44 52 100 70 150 C88 205 150 228 214 214 C276 200 318 160 306 112 C298 84 270 76 248 92 C232 104 214 82 190 62 C170 46 146 38 120 40 Z" stroke="#b9776a" stroke-width="5" stroke-linejoin="round" fill-opacity="0.8"/>' +
        '<g data-el="cubes"></g>' + bar +
        '<path data-el="mark" d="M346 0 L336 -6 L336 6 Z" fill="#1c2b25"/>' +
        '<text class="e-label" x="360" y="22" text-anchor="middle">pH</text>' +
        '<text class="e-label" x="190" y="244" text-anchor="middle">معده (مکعب‌ها: پروتئین سفیدهٔ تخم‌مرغ)</text>' +
        '</svg>',
      controlsHTML: sliderHTML('ph-range', 'اسیدیتهٔ محیط (pH)', 1, 9, 0.1, 2) +
        '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
        '<button type="button" class="btn btn-soft btn-sm" data-ph="1.5">معدهٔ خالی (۱٫۵)</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-ph="4">بعد از غذا (۴)</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-ph="7">خنثی (۷)</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-ph="9">قلیایی (۹)</button></div>',
      metrics: [
        { l: 'زمان آزمایش', k: 'time' }, { l: 'اسیدیتهٔ محیط (pH)', k: 'ph' },
        { l: 'فعالیت پپسین (نسبی)', k: 'act' }, { l: 'پروتئین باقی‌مانده', k: 'prot' }
      ],
      graph: { aria: 'نمودار مقدار پروتئین باقی‌مانده نسبت به زمان', yLabel: 'پروتئین باقی‌مانده (٪)' },
      graphValue: function (S) { return S; },
      rate: function () { return K * act(); },
      tableHead: ['#', 'pH', 'پروتئین پس از ۱۰ دقیقه'],
      notice: 'مدل ساده‌شده است؛ مقدارها دادهٔ آزمایشگاهی دقیق نیستند.',
      init: function (env) {
        const s = env.stage, c = env.controls;
        els.liq = s.querySelector('[data-el="liq"]');
        els.cubes = s.querySelector('[data-el="cubes"]');
        els.mark = s.querySelector('[data-el="mark"]');
        els.slider = c.querySelector('#ph-range');
        els.out = c.querySelector('#ph-range-out');
        const sync = function () { els.out.textContent = fa(ph, 1); env.refresh(); };
        els.slider.addEventListener('input', function () { ph = Number(els.slider.value); sync(); });
        c.addEventListener('click', function (e) {
          const b = e.target.closest('button[data-ph]');
          if (b) { ph = Number(b.dataset.ph); els.slider.value = String(ph); sync(); }
        });
        els.out.textContent = fa(ph, 1);
        els.cubes.innerHTML = CUBES.map(function () { return '<rect fill="#fffaf0" stroke="#d8c9a6" stroke-width="2"/>'; }).join('');
      },
      onReset: function () { ph = 2; els.slider.value = '2'; els.out.textContent = fa(2, 1); },
      draw: function (st) {
        els.liq.setAttribute('fill', lerpColor(PH_STOPS, ph));
        const size = 32 * Math.cbrt(st.S);
        Array.prototype.forEach.call(els.cubes.children, function (r, i) {
          const c = CUBES[i];
          r.setAttribute('x', (c[0] - size / 2).toFixed(1));
          r.setAttribute('y', (c[1] - size / 2).toFixed(1));
          r.setAttribute('width', size.toFixed(1));
          r.setAttribute('height', size.toFixed(1));
          r.setAttribute('rx', '3');
          r.setAttribute('transform', 'rotate(' + c[2] + ' ' + c[0] + ' ' + c[1] + ')');
        });
        els.mark.setAttribute('transform', 'translate(0 ' + (30 + (ph - 1) / 8 * 180).toFixed(1) + ')');
      },
      values: function (st) {
        return {
          time: fa(st.t, 1) + ' از ' + fa(10) + ' دقیقه', ph: fa(ph, 1),
          act: fa(Math.round(act() * 100)) + '٪', prot: fa(Math.round(st.S * 100)) + '٪'
        };
      },
      message: function (st) {
        const a = act();
        let m;
        if (a >= 0.5) m = 'pH در محدودهٔ اسیدی معده است و پپسین بهترین کارایی را دارد.';
        else if (a >= 0.1) m = 'پپسین در این pH فعال است، اما به‌اندازهٔ pH معده سریع نیست.';
        else m = 'در این pH پپسین تقریباً غیرفعال است و پروتئین کم تجزیه می‌شود.';
        if (ph >= 6) m += ' pH خنثی یا قلیایی مانند محیط دهان یا روده است، نه معده.';
        if (st.S < 0.05) m = 'پروتئین تقریباً کامل تجزیه شد.';
        return m;
      },
      row: function (st) { return [fa(ph, 1), fa(Math.round(st.S * 100)) + '٪']; }
    });
  }

  /* ==========================================================
     ۲) کبد: صفرا و گوارش چربی
     ========================================================== */
  function createBileSimulation(ctx) {
    const K = 0.045;
    const R0 = 26, MAX_N = 220;
    let bile = 70;
    let lipase = true;
    let els = {};

    const nOf = function () { return Math.max(1, Math.round(Math.exp(bile / 100 * Math.log(MAX_N)))); };
    const areaOf = function () { return Math.cbrt(nOf()); };

    function buildDrops() {
      const N = nOf();
      const r = R0 / Math.cbrt(N);
      let html = '';
      for (let i = 0; i < N; i++) {
        const rad = Math.sqrt(i / N);
        const a = i * 2.39996;
        const x = 200 + rad * 80 * Math.cos(a);
        const y = 150 + rad * 38 * Math.sin(a);
        html += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r.toFixed(2) + '" data-r0="' + r.toFixed(3) + '" fill="#f7d154" stroke="#d9a82a" stroke-width="1.2"/>';
      }
      els.drops.innerHTML = html;
    }

    return createRunLab(ctx, {
      duration: 10,
      secPerMin: 0.9,
      stageHTML:
        '<svg class="enz-svg" viewBox="0 0 400 264" role="img" aria-label="ظرف آب و چربی؛ با افزایش صفرا قطره‌های چربی ریزتر و بیشتر می‌شوند">' +
        '<path d="M90 70 L90 220 Q90 232 102 232 L298 232 Q310 232 310 220 L310 70" fill="none" stroke="#6b8a99" stroke-width="4" stroke-linecap="round"/>' +
        '<rect data-el="water" x="93" y="96" width="214" height="134" rx="6" opacity="0.6"/>' +
        '<g data-el="drops"></g>' +
        '<text class="e-label" x="200" y="56" text-anchor="middle">آب + چربی (قطره‌های زرد)</text>' +
        '<text class="e-label" x="200" y="252" text-anchor="middle" data-el="cap"></text>' +
        '</svg>',
      controlsHTML: sliderHTML('bile-range', 'مقدار صفرا (٪)', 0, 100, 1, 70) +
        '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
        '<button type="button" class="btn btn-soft btn-sm" data-bile="0">بدون صفرا</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-bile="30">کم</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-bile="70">عادی</button>' +
        '<button type="button" class="btn btn-soft btn-sm" data-bile="100">زیاد</button></div>' +
        '<div class="control"><label for="lipase">آنزیم لیپاز</label>' +
        '<select id="lipase"><option value="yes">دارد</option><option value="no">ندارد</option></select></div>',
      metrics: [
        { l: 'زمان آزمایش', k: 'time' }, { l: 'مقدار صفرا', k: 'bile' },
        { l: 'تعداد قطره‌های چربی', k: 'count' }, { l: 'مساحت کل سطح قطره‌ها', k: 'area' },
        { l: 'چربی باقی‌مانده', k: 'fat', wide: true }
      ],
      graph: { aria: 'نمودار مقدار چربی باقی‌مانده نسبت به زمان', yLabel: 'چربی باقی‌مانده (٪)' },
      graphValue: function (S) { return S; },
      rate: function () { return lipase ? K * areaOf() : 0; },
      tableHead: ['#', 'صفرا', 'لیپاز', 'چربی پس از ۱۰ دقیقه'],
      notice: 'مدل ساده‌شده است. مجموع حجم چربی ثابت می‌ماند؛ با ریزتر شدن قطره‌ها فقط سطح آن‌ها بیشتر می‌شود.',
      init: function (env) {
        const s = env.stage, c = env.controls;
        els.drops = s.querySelector('[data-el="drops"]');
        els.water = s.querySelector('[data-el="water"]');
        els.cap = s.querySelector('[data-el="cap"]');
        els.slider = c.querySelector('#bile-range');
        els.out = c.querySelector('#bile-range-out');
        els.lipase = c.querySelector('#lipase');
        const sync = function () { els.out.textContent = fa(bile) + '٪'; buildDrops(); env.refresh(); };
        els.slider.addEventListener('input', function () { bile = Number(els.slider.value); sync(); });
        els.lipase.addEventListener('change', function () { lipase = els.lipase.value === 'yes'; env.resetRun(); });
        c.addEventListener('click', function (e) {
          const b = e.target.closest('button[data-bile]');
          if (b) { bile = Number(b.dataset.bile); els.slider.value = String(bile); sync(); }
        });
        els.out.textContent = fa(bile) + '٪';
        buildDrops();
      },
      onReset: function () {
        bile = 70;
        lipase = true;
        els.slider.value = '70';
        els.lipase.value = 'yes';
        els.out.textContent = fa(70) + '٪';
        buildDrops();
      },
      draw: function (st) {
        const k = Math.cbrt(st.S);
        Array.prototype.forEach.call(els.drops.children, function (c) {
          c.setAttribute('r', (Number(c.dataset.r0) * k).toFixed(2));
        });
        els.water.setAttribute('fill', lerpColor([[0, rgb(191, 227, 245)], [100, rgb(201, 232, 184)]], bile));
        els.cap.textContent = bile > 0 ? 'صفرا اضافه شده: ' + fa(bile) + '٪' : 'بدون صفرا';
      },
      values: function (st) {
        return {
          time: fa(st.t, 1) + ' از ' + fa(10) + ' دقیقه', bile: fa(bile) + '٪', count: fa(nOf()),
          area: '×' + fa(areaOf(), 1) + ' (نسبت به یک قطرهٔ درشت)', fat: fa(Math.round(st.S * 100)) + '٪'
        };
      },
      message: function (st) {
        if (st.S < 0.05) return 'چربی تقریباً کامل تجزیه شد.';
        if (!lipase) return 'بدون لیپاز، حتی با قطره‌های ریز چربی تجزیه نمی‌شود؛ صفرا فقط سطح را بیشتر می‌کند، آنزیم ندارد.';
        if (bile < 10) return 'بدون صفرا، چربی به صورت قطره‌های درشت است و لیپاز فقط به سطح کمی دسترسی دارد؛ گوارش کند است.';
        return 'صفرا قطره‌ها را ریز کرد و سطح تماس ×' + fa(areaOf(), 1) + ' شد؛ لیپاز سریع‌تر چربی را تجزیه می‌کند.';
      },
      row: function (st) { return [fa(bile) + '٪', lipase ? 'دارد' : 'ندارد', fa(Math.round(st.S * 100)) + '٪']; }
    });
  }

  /* ==========================================================
     ۳) روده باریک: چین‌ها، پرزها و ریزپرزها
     ========================================================== */
  function createAbsorptionSimulation(ctx) {
    const opts = { folds: false, villi: false, micro: false };
    const MULT = { folds: 3, villi: 10, micro: 20 };
    const NUT = 40;
    let els = {};
    const area = function () {
      return (opts.folds ? MULT.folds : 1) * (opts.villi ? MULT.villi : 1) * (opts.micro ? MULT.micro : 1);
    };
    const wallY = function (x) { return 176 - (opts.folds ? 16 * Math.sin(x / 130 * Math.PI * 2) : 0); };
    function structureName() {
      const n = [];
      if (opts.folds) n.push('چین');
      if (opts.villi) n.push('پرز');
      if (opts.micro) n.push('ریزپرز');
      return n.length ? n.join(' + ') : 'لولهٔ صاف';
    }

    function buildWall() {
      let d = 'M0 ' + wallY(0).toFixed(1);
      for (let x = 4; x <= 400; x += 4) d += 'L' + x + ' ' + wallY(x).toFixed(1);
      let html = '<path d="' + d + 'L400 250 L0 250 Z" fill="#f6c9d0" stroke="#e39aa8" stroke-width="3"/>';
      if (opts.villi) {
        for (let x = 10; x <= 392; x += 14) {
          const y = wallY(x);
          html += '<rect x="' + (x - 4) + '" y="' + (y - 30) + '" width="8" height="34" rx="4" fill="#f9d3d9" stroke="#e39aa8" stroke-width="2"/>' +
            '<path d="M' + x + ' ' + (y + 2) + 'V' + (y - 22) + '" stroke="#e5484d" stroke-width="2"/>';
          if (opts.micro) {
            html += '<rect x="' + (x - 6) + '" y="' + (y - 33) + '" width="12" height="20" rx="6" fill="none" stroke="#c97a8c" stroke-width="3" stroke-dasharray="1.5 2"/>';
          }
        }
      } else if (opts.micro) {
        html += '<path d="' + d + '" fill="none" stroke="#c97a8c" stroke-width="5" stroke-dasharray="1.5 2.5" transform="translate(0 -3)"/>';
      }
      els.wall.innerHTML = html;
    }

    function buildNutrients() {
      let html = '';
      for (let i = 0; i < NUT; i++) {
        const x = 16 + ((i * 97) % 368);
        const y = 52 + ((i * 53) % 70);
        html += '<circle cx="' + x + '" cy="' + y + '" r="4.5" fill="#f59e0b" stroke="#fff" stroke-width="1"/>';
      }
      els.nut.innerHTML = html;
    }

    return createRunLab(ctx, {
      duration: 10,
      secPerMin: 0.9,
      stageHTML:
        '<svg class="enz-svg" viewBox="0 0 400 250" role="img" aria-label="برش دیوارهٔ روده باریک با چین‌ها، پرزها و ریزپرزها؛ نقطه‌های نارنجی مواد مغذی درون روده‌اند">' +
        '<rect x="0" y="30" width="400" height="140" fill="#fff8ec"/>' +
        '<g data-el="nut"></g><g data-el="wall"></g>' +
        '<text class="e-label" x="200" y="22" text-anchor="middle">درون روده (مواد مغذی)</text>' +
        '<text class="e-label" x="200" y="236" text-anchor="middle">دیوارهٔ روده</text>' +
        '</svg>',
      controlsHTML:
        '<div class="control"><span class="control-label">ساختار دیوارهٔ روده</span></div>' +
        '<label class="check"><input type="checkbox" data-opt="folds"> چین‌های حلقوی (حدود ×۳)</label>' +
        '<label class="check"><input type="checkbox" data-opt="villi"> پرزها (حدود ×۱۰)</label>' +
        '<label class="check"><input type="checkbox" data-opt="micro"> ریزپرزها (حدود ×۲۰)</label>' +
        '<p class="control-hint">هر گزینه سطح جذب را ضرب می‌کند. ضریب‌ها تقریبی و آموزشی‌اند.</p>',
      metrics: [
        { l: 'زمان آزمایش', k: 'time' }, { l: 'ساختار', k: 'struct' },
        { l: 'مساحت سطح جذب (نسبی)', k: 'area' }, { l: 'مواد جذب‌شده', k: 'abs' },
        { l: 'مواد باقی‌مانده در روده', k: 'rem', wide: true }
      ],
      graph: { aria: 'نمودار مواد جذب‌شده نسبت به زمان', yLabel: 'مواد جذب‌شده (٪)' },
      graphValue: function (S) { return 1 - S; },
      rate: function () { return 0.03 * Math.pow(area(), 0.55); },
      tableHead: ['#', 'ساختار', 'جذب‌شده پس از ۱۰ دقیقه'],
      notice: 'مدل نسبی و ساده است و فقط نقش سطح در جذب را نشان می‌دهد.',
      init: function (env) {
        els.wall = env.stage.querySelector('[data-el="wall"]');
        els.nut = env.stage.querySelector('[data-el="nut"]');
        els.boxes = Array.prototype.slice.call(env.controls.querySelectorAll('input[data-opt]'));
        els.boxes.forEach(function (box) {
          box.addEventListener('change', function () {
            opts[box.dataset.opt] = box.checked;
            buildWall();
            env.resetRun();
          });
        });
        buildWall();
        buildNutrients();
      },
      onReset: function () {
        opts.folds = opts.villi = opts.micro = false;
        els.boxes.forEach(function (b) { b.checked = false; });
        buildWall();
      },
      draw: function (st) {
        const visible = Math.ceil(st.S * NUT - 1e-6);
        Array.prototype.forEach.call(els.nut.children, function (c, i) {
          c.style.display = i < visible ? '' : 'none';
        });
      },
      values: function (st) {
        return {
          time: fa(st.t, 1) + ' از ' + fa(10) + ' دقیقه', struct: structureName(), area: '×' + fa(area()),
          abs: fa(Math.round((1 - st.S) * 100)) + '٪', rem: fa(Math.round(st.S * 100)) + '٪'
        };
      },
      message: function (st) {
        if (area() === 1) return 'دیوارهٔ صاف سطح کمی دارد و جذب آهسته است. چین‌ها، پرزها و ریزپرزها را روشن کنید.';
        if (st.S < 0.05) return 'مواد مغذی تقریباً کامل جذب شدند؛ سطح بزرگ جذب را سریع کرده است.';
        return 'مساحت سطح جذب ×' + fa(area()) + ' شد و مواد مغذی از مویرگ‌های درون پرزها سریع‌تر وارد خون می‌شوند.';
      },
      row: function (st) { return [structureName(), fa(Math.round((1 - st.S) * 100)) + '٪']; }
    });
  }

  /* ==========================================================
     ۴) روده بزرگ: جذب آب
     ========================================================== */
  function createColonSimulation(ctx) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    const RUN_SECONDS = 8;
    const PATH = 'M110 215 V92 Q110 56 146 56 H254 Q290 56 290 92 V215';
    const COLORS = [[0, rgb(217, 183, 122)], [1, rgb(122, 74, 34)]];
    let hours = 24;
    let f = 1;
    let running = false;

    const finalWater = function (h) { return 70 + 20 * Math.exp(-h / 18); };
    const waterAt = function (p) { return 92 - (92 - finalWater(hours)) * smooth(p); };
    const colorFor = function (w) { return lerpColor(COLORS, clamp((92 - w) / 22, 0, 1)); };
    function consistency(w) {
      if (w > 82) return 'آبکی و شل (زمان کوتاه)';
      if (w >= 74) return 'معمولی و نرم';
      return 'سفت و خشک (زمان زیاد)';
    }

    stage.innerHTML =
      '<div class="enzyme-stage">' +
      '<svg class="enz-svg" viewBox="0 0 400 250" role="img" aria-label="مدل روده بزرگ؛ مواد از سمت چپ وارد می‌شوند و در مسیر آب آن‌ها جذب می‌شود">' +
      '<path d="' + PATH + '" fill="none" stroke="#d99c8d" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + PATH + '" fill="none" stroke="#f6d9d0" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path data-el="fill" d="' + PATH + '" fill="none" stroke="#d9b77a" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<g data-el="drops" fill="#60a5fa"></g>' +
      '<text class="e-label" x="110" y="244" text-anchor="middle">ورود (از روده باریک)</text>' +
      '<text class="e-label" x="290" y="244" text-anchor="middle">خروج</text>' +
      '<text class="e-label" x="200" y="32" text-anchor="middle">روده بزرگ</text>' +
      '</svg>' +
      '<div class="meter"><span>آب مواد: <b data-el="w"></b></span><div class="meter-bar"><i data-el="wbar"></i></div></div></div>';

    controls.innerHTML = sliderHTML('hours-range', 'مدت ماندن مواد در روده بزرگ (ساعت)', 4, 72, 1, 24) +
      '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
      '<button type="button" class="btn btn-soft btn-sm" data-h="8">کوتاه (۸)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-h="24">معمول (۲۴)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-h="60">طولانی (۶۰)</button></div>' +
      '<p class="control-hint">دکمهٔ شروع، حرکت مواد را از ابتدا تا انتهای روده نشان می‌دهد.</p>';

    results.innerHTML = metricsHTML([
      { l: 'مدت ماندن', k: 'hours' }, { l: 'پیشرفت در مسیر', k: 'pos' },
      { l: 'آب مواد در این نقطه', k: 'water' }, { l: 'آب مواد در پایان مسیر', k: 'final' },
      { l: 'حالت مواد پایانی', k: 'cons', wide: true }
    ]) +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">مدل ساده‌شده و آموزشی است و برای بررسی سلامت یا توصیهٔ پزشکی نیست.</p>';

    const write = createWriter(results, ['hours', 'pos', 'water', 'final', 'cons', 'msg']);
    const q = function (sel) { return stage.querySelector(sel); };
    const fillEl = q('[data-el="fill"]');
    const dropsEl = q('[data-el="drops"]');
    const wEl = q('[data-el="w"]');
    const wBar = q('[data-el="wbar"]');
    const slider = controls.querySelector('#hours-range');
    const out = controls.querySelector('#hours-range-out');
    const len = fillEl.getTotalLength() || 600;
    fillEl.style.strokeDasharray = len + ' ' + (len + 10);

    function render() {
      const w = waterAt(f);
      fillEl.style.strokeDashoffset = '0';
      fillEl.style.strokeDasharray = (len * f).toFixed(1) + ' ' + (len + 10);
      fillEl.setAttribute('stroke', colorFor(w));
      fillEl.style.display = f <= 0.001 ? 'none' : '';
      // قطره‌های آب نزدیک جلوی مواد
      let drops = '';
      if (running && f > 0.02 && f < 0.995) {
        for (let i = 0; i < 4; i++) {
          const pt = fillEl.getPointAtLength(clamp(len * f - i * 14, 0, len));
          const off = 22 + ((performance.now() / 20 + i * 15) % 14);
          const dir = pt.x < 200 ? -1 : 1;
          drops += '<circle cx="' + (pt.x + dir * off * (pt.y < 70 ? 0 : 1)).toFixed(1) + '" cy="' + (pt.y + (pt.y < 70 ? -off : 0)).toFixed(1) + '" r="3.5" opacity="0.8"/>';
        }
      }
      dropsEl.innerHTML = drops;
      wEl.textContent = fa(Math.round(w)) + '٪';
      wBar.style.width = clamp(w, 0, 100).toFixed(0) + '%';
      out.textContent = fa(hours);
      write('hours', fa(hours) + ' ساعت');
      write('pos', fa(Math.round(f * 100)) + '٪');
      write('water', fa(Math.round(w)) + '٪');
      write('final', fa(Math.round(finalWater(hours))) + '٪');
      write('cons', consistency(finalWater(hours)));
      write('msg', f < 0.999
        ? 'مواد در حال حرکت‌اند و روده بزرگ در طول مسیر آب آن‌ها را جذب می‌کند.'
        : 'هرچه مواد مدت بیشتری در روده بزرگ بمانند، آب بیشتری جذب و مواد سفت‌تر می‌شوند. ' +
          (hours >= 18 && hours <= 36 ? 'این مدت در محدودهٔ معمول است.' : ''));
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      f = Math.min(1, f + dt / RUN_SECONDS);
      render();
      if (f >= 1) {
        running = false;
        ctx.setRunning(false);
        return false;
      }
      return true;
    }, function () { running = false; ctx.setRunning(false); ctx.notify('در شبیه‌سازی خطایی رخ داد.'); });

    function setHours(h) {
      hours = clamp(Math.round(h), 4, 72);
      slider.value = String(hours);
      running = false;
      loop.stop();
      ctx.setRunning(false);
      f = 1;
      render();
    }
    slider.addEventListener('input', function () { setHours(Number(slider.value)); });
    controls.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-h]');
      if (b) setHours(Number(b.dataset.h));
    });

    render();
    ctx.setRunning(false);

    return {
      start: function () {
        if (f >= 1) f = 0;
        running = true;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); render(); },
      reset: function () { setHours(24); },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  /* ==========================================================
     ۵) کلیه: تنظیم حجم و غلظت ادرار
     ========================================================== */
  function createKidneySimulation(ctx) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    const SOLUTE = 600;       // مواد محلول دفعی روزانه (میلی‌اسمول، حدودی)
    const BASE_LOSS = 0.9;    // آب از دست‌رفته از پوست و تنفس (لیتر)
    const METABOLIC = 0.3;    // آب حاصل از سوخت‌وساز (لیتر)
    const SWEAT = { normal: 0, hot: 0.6, exercise: 1.0 };
    const RUN_SECONDS = 8;
    const URINE = [[50, rgb(255, 246, 184)], [300, rgb(250, 220, 100)], [1200, rgb(210, 138, 0)]];
    let intake = 2;
    let cond = 'normal';
    let p = 1;
    let running = false;

    const volume = function () { return Math.max(0.5, intake + METABOLIC - BASE_LOSS - SWEAT[cond]); };
    const conc = function () { return clamp(SOLUTE / volume(), 50, 1200); };

    stage.innerHTML =
      '<div class="enzyme-stage">' +
      '<svg class="enz-svg" viewBox="0 0 400 250" role="img" aria-label="کلیه که خون را صاف می‌کند و ادرار را به جام می‌ریزد؛ رنگ و سطح ادرار با آب نوشیده تغییر می‌کند">' +
      '<path d="M40 20 C40 8 56 8 56 20 C56 34 40 34 40 20Z" fill="#60a5fa"/>' +
      '<text class="e-label" x="76" y="26" text-anchor="start" data-el="in"></text>' +
      '<path d="M48 40 V70" stroke="#60a5fa" stroke-width="4" stroke-linecap="round"/>' +
      '<ellipse cx="110" cy="140" rx="50" ry="70" fill="#9b3d45" stroke="#7a2b33" stroke-width="3"/>' +
      '<circle cx="154" cy="140" r="22" fill="#fff"/>' +
      '<text class="e-label" x="100" y="146" text-anchor="middle" fill="#fff" style="fill:#fff">کلیه</text>' +
      '<path d="M158 150 Q200 210 252 190" fill="none" stroke="#e6c35c" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M246 182 L258 190 L244 198Z" fill="#e6c35c"/>' +
      '<text class="e-label" x="204" y="228" text-anchor="middle">میزنای</text>' +
      '<path d="M268 70 V205 Q268 216 279 216 H349 Q360 216 360 205 V70" fill="#fff" fill-opacity="0.5" stroke="#8aa0a8" stroke-width="4" stroke-linecap="round"/>' +
      '<rect data-el="level" x="272" width="84" rx="4"/>' +
      '<text class="e-label" x="314" y="244" text-anchor="middle">ادرار یک شبانه‌روز</text>' +
      '<text class="e-label" x="314" y="56" text-anchor="middle" data-el="vol"></text>' +
      '</svg>' +
      '<div class="meter"><span>ساعت: <b data-el="clock"></b></span><div class="meter-bar"><i data-el="pbar"></i></div></div></div>';

    controls.innerHTML = sliderHTML('intake-range', 'آب نوشیده در شبانه‌روز (لیتر)', 0.5, 4, 0.1, 2) +
      '<div class="control"><label for="cond">شرایط محیط و فعالیت</label>' +
      '<select id="cond"><option value="normal">معمولی</option><option value="hot">هوای گرم (عرق کردن)</option><option value="exercise">ورزش (عرق زیاد)</option></select></div>' +
      '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
      '<button type="button" class="btn btn-soft btn-sm" data-i="0.5">آب کم (۰٫۵)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-i="2">معمول (۲)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-i="4">آب زیاد (۴)</button></div>';

    results.innerHTML = metricsHTML([
      { l: 'آب نوشیده', k: 'in' }, { l: 'آب از دست‌رفته (پوست، تنفس، عرق)', k: 'loss' },
      { l: 'حجم ادرار در شبانه‌روز', k: 'vol' }, { l: 'غلظت ادرار (میلی‌اسمول بر لیتر)', k: 'conc' },
      { l: 'هورمون ضدادراری (ADH)', k: 'adh' }, { l: 'رنگ ادرار', k: 'color' }
    ]) +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">اعداد تقریبی‌اند. میزان آب مناسب برای هر فرد فرق می‌کند و این صفحه راهنمای پزشکی نیست.</p>';

    const write = createWriter(results, ['in', 'loss', 'vol', 'conc', 'adh', 'color', 'msg']);
    const q = function (sel) { return stage.querySelector(sel); };
    const levelEl = q('[data-el="level"]');
    const volEl = q('[data-el="vol"]');
    const inEl = q('[data-el="in"]');
    const clockEl = q('[data-el="clock"]');
    const pbar = q('[data-el="pbar"]');
    const slider = controls.querySelector('#intake-range');
    const out = controls.querySelector('#intake-range-out');
    const select = controls.querySelector('#cond');

    function colorName(c) {
      if (c < 150) return 'زرد بسیار روشن (رقیق)';
      if (c < 500) return 'زرد معمولی';
      if (c < 900) return 'زرد پررنگ';
      return 'کهربایی (غلیظ)';
    }

    function render() {
      const v = volume(), c = conc();
      const H = clamp(v * p / 4.5, 0, 1) * 138;
      levelEl.setAttribute('y', (214 - H).toFixed(1));
      levelEl.setAttribute('height', H.toFixed(1));
      levelEl.setAttribute('fill', lerpColor(URINE, c));
      inEl.textContent = fa(intake, 1) + ' لیتر آب';
      volEl.textContent = fa(v * p, 1) + ' لیتر';
      clockEl.textContent = fa(Math.round(p * 24)) + ' از ' + fa(24);
      pbar.style.width = (p * 100).toFixed(0) + '%';
      out.textContent = fa(intake, 1);
      const adh = c > 800 ? 'زیاد (آب بیشتری جذب می‌شود)' : c > 300 ? 'متوسط' : 'کم (آب اضافی دفع می‌شود)';
      write('in', fa(intake, 1) + ' لیتر');
      write('loss', fa(BASE_LOSS + SWEAT[cond], 1) + ' لیتر');
      write('vol', fa(v, 1) + ' لیتر');
      write('conc', fa(Math.round(c)));
      write('adh', adh);
      write('color', colorName(c));
      let msg;
      if (v <= 0.5 + 1e-9) msg = 'آب بدن کم است؛ کلیه‌ها ادرار را تا حد ممکن غلیظ می‌کنند. حجم ادرار نمی‌تواند از حد کمینه کمتر شود، چون مواد زائد باید دفع شوند.';
      else if (c < 150) msg = 'آب زیادی نوشیده شده است؛ ADH کم می‌شود و کلیه‌ها آب اضافی را به شکل ادرار رقیق و زیاد دفع می‌کنند.';
      else msg = 'کلیه‌ها حجم و غلظت ادرار را با آب مصرفی و آب از دست‌رفته هماهنگ می‌کنند.';
      write('msg', msg);
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      p = Math.min(1, p + dt / RUN_SECONDS);
      render();
      if (p >= 1) { running = false; ctx.setRunning(false); return false; }
      return true;
    }, function () { running = false; ctx.setRunning(false); ctx.notify('در شبیه‌سازی خطایی رخ داد.'); });

    function setInputs(i, cnd) {
      intake = clamp(Math.round(i * 10) / 10, 0.5, 4);
      if (cnd) cond = cnd;
      slider.value = String(intake);
      select.value = cond;
      running = false;
      loop.stop();
      ctx.setRunning(false);
      p = 1;
      render();
    }
    slider.addEventListener('input', function () { setInputs(Number(slider.value)); });
    select.addEventListener('change', function () { setInputs(intake, select.value); });
    controls.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-i]');
      if (b) setInputs(Number(b.dataset.i));
    });

    render();
    ctx.setRunning(false);

    return {
      start: function () {
        if (p >= 1) p = 0;
        running = true;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); },
      reset: function () { setInputs(2, 'normal'); },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  /* ==========================================================
     ۶) مثانه: پر شدن، پیام کشیدگی و تخلیه
     ========================================================== */
  function createBladderSimulation(ctx) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    const CAP = 600;            // حداکثر حجم نمایشی (میلی‌لیتر)
    const HOURS_PER_SEC = 1 / 6; // هر ثانیه واقعی = ۱۰ دقیقه
    let rate = 60;
    let vol = 30;
    let hours = 0;
    let voids = 0;
    let running = false;
    let dashT = 0;

    stage.innerHTML =
      '<div class="enzyme-stage">' +
      '<svg class="enz-svg" viewBox="0 0 400 250" role="img" aria-label="مدل مثانه که با ورود ادرار بزرگ می‌شود و با کشیده شدن پیام عصبی به نخاع و مغز می‌فرستد">' +
      '<path d="M120 4 V82 M280 4 V82" stroke="#e6c35c" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<text class="e-label" x="200" y="18" text-anchor="middle">ادرار از کلیه‌ها (میزنای)</text>' +
      '<ellipse data-el="wall" cx="200"/>' +
      '<ellipse data-el="urine" cx="200" fill="#f2d95c" fill-opacity="0.9"/>' +
      '<path d="M200 190 V238" stroke="#e6c35c" stroke-width="14" stroke-linecap="round"/>' +
      '<rect x="182" y="184" width="36" height="9" rx="4" fill="#b9776a"/>' +
      '<rect x="182" y="212" width="36" height="9" rx="4" fill="#8f3d3d"/>' +
      '<text class="e-label" x="150" y="194" text-anchor="end">بندآورندهٔ داخلی</text>' +
      '<text class="e-label" x="150" y="222" text-anchor="end">بندآورندهٔ خارجی (ارادی)</text>' +
      '<path data-el="nerve" d="M268 130 C310 130 330 110 340 78" fill="none" stroke="#3b82c4" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 6"/>' +
      '<rect x="318" y="58" width="44" height="22" rx="8" fill="#eef6ff" stroke="#3b82c4" stroke-width="2"/>' +
      '<text class="e-label" x="340" y="74" text-anchor="middle">نخاع</text>' +
      '<circle cx="340" cy="26" r="16" fill="#f4b6c2" stroke="#d98a9b" stroke-width="2"/>' +
      '<text class="e-label" x="340" y="52" text-anchor="middle">مغز</text>' +
      '<path d="M340 58 V42" stroke="#3b82c4" stroke-width="3"/>' +
      '</svg>' +
      '<div class="meter"><span>حجم مثانه: <b data-el="v"></b></span><div class="meter-bar"><i data-el="vbar"></i></div></div></div>';

    controls.innerHTML = sliderHTML('rate-range', 'سرعت تولید ادرار (میلی‌لیتر در ساعت)', 30, 150, 5, 60) +
      '<div class="control-row">' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="void">' + B.icon('check') + ' تخلیهٔ مثانه</button></div>' +
      '<p class="control-hint">هر ثانیه واقعی معادل حدود ۱۰ دقیقه در شبیه‌سازی است.</p>';

    results.innerHTML = metricsHTML([
      { l: 'حجم مثانه', k: 'vol' }, { l: 'درصد ظرفیت', k: 'pct' },
      { l: 'زمان گذشته', k: 'time' }, { l: 'دفعات تخلیه', k: 'voids' },
      { l: 'احساس نیاز', k: 'urge', wide: true }
    ]) +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">آموزشی و ساده است؛ حجم‌های واقعی در افراد فرق می‌کند و این صفحه راهنمای پزشکی نیست.</p>';

    const write = createWriter(results, ['vol', 'pct', 'time', 'voids', 'urge', 'msg']);
    const q = function (sel) { return stage.querySelector(sel); };
    const wallEl = q('[data-el="wall"]');
    const urineEl = q('[data-el="urine"]');
    const nerveEl = q('[data-el="nerve"]');
    const vEl = q('[data-el="v"]');
    const vbar = q('[data-el="vbar"]');
    const slider = controls.querySelector('#rate-range');
    const out = controls.querySelector('#rate-range-out');
    const voidBtn = controls.querySelector('[data-act="void"]');

    function level() {
      if (vol < 150) return { name: 'بدون احساس نیاز', msg: 'مثانه هنوز خالی‌تر از حد لازم برای احساس نیاز است و پیام عصبی کمی فرستاده می‌شود.' };
      if (vol < 300) return { name: 'اولین احساس نیاز', msg: 'گیرنده‌های کشش دیوارهٔ مثانه پیام را به نخاع و مغز فرستادند و اولین احساس نیاز ایجاد شد.' };
      if (vol < 450) return { name: 'نیاز قوی', msg: 'مثانه بیشتر کشیده شده و پیام عصبی قوی‌تر است. مغز می‌تواند دفع را تا زمان مناسب به تأخیر بیندازد.' };
      return { name: 'نیاز فوری (نزدیک ظرفیت)', msg: 'مثانه به ظرفیت خود نزدیک است و نیاز به دفع بسیار شدید است.' };
    }

    function render() {
      const k = vol / CAP;
      const ry = 26 + 70 * k, rx = 38 + 50 * k;
      const cy = 188 - ry;
      const sw = 10 - 6 * k;
      wallEl.setAttribute('cy', cy.toFixed(1));
      wallEl.setAttribute('rx', rx.toFixed(1));
      wallEl.setAttribute('ry', ry.toFixed(1));
      wallEl.setAttribute('fill', '#f6c9d0');
      wallEl.setAttribute('stroke', '#d98a9b');
      wallEl.setAttribute('stroke-width', '3');
      urineEl.setAttribute('cy', cy.toFixed(1));
      urineEl.setAttribute('rx', Math.max(2, rx - sw).toFixed(1));
      urineEl.setAttribute('ry', Math.max(2, ry - sw).toFixed(1));
      nerveEl.setAttribute('opacity', (0.15 + 0.85 * clamp((vol - 100) / 400, 0, 1)).toFixed(2));
      nerveEl.setAttribute('stroke-dashoffset', String(-dashT * 40));
      vEl.textContent = fa(Math.round(vol)) + ' mL';
      vbar.style.width = (k * 100).toFixed(0) + '%';
      out.textContent = fa(rate);
      voidBtn.disabled = vol < 20;
      const lv = level();
      write('vol', fa(Math.round(vol)) + ' mL');
      write('pct', fa(Math.round(k * 100)) + '٪ از ' + fa(CAP) + ' mL');
      write('time', fa(hours, 1) + ' ساعت');
      write('voids', fa(voids));
      write('urge', lv.name);
      write('msg', lv.msg);
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      const dh = dt * HOURS_PER_SEC;
      hours += dh;
      vol = Math.min(CAP, vol + rate * dh);
      dashT += dt;
      render();
      return true;
    }, function () { running = false; ctx.setRunning(false); ctx.notify('در شبیه‌سازی خطایی رخ داد.'); });

    slider.addEventListener('input', function () { rate = Number(slider.value); render(); });
    voidBtn.addEventListener('click', function () {
      if (vol < 20) return;
      vol = 0;
      voids++;
      render();
      ctx.notify('مثانه تخلیه شد: ماهیچهٔ مثانه منقبض و بندآورنده‌ها شل شدند.');
    });

    render();
    ctx.setRunning(false);

    return {
      start: function () { running = true; ctx.setRunning(true); loop.start(); },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); render(); },
      reset: function () {
        running = false;
        loop.stop();
        rate = 60; vol = 30; hours = 0; voids = 0; dashT = 0;
        slider.value = '60';
        ctx.setRunning(false);
        render();
      },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  /* ==========================================================
     ۷) مغز: حافظهٔ کوتاه‌مدت (بازی دنبالهٔ رقم)
     ========================================================== */
  function createMemorySimulation(ctx) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    const MAX_LEN = 12;
    let phase = 'idle';        // idle | show | input | result
    let len = 3;
    let seq = [];
    let entered = [];
    let strikes = 0;
    let best = 0;
    let history = [];
    let timers = [];
    let showMs = 1000;

    stage.classList.add('stage-reaction');
    stage.innerHTML =
      '<div class="mem-pad"><div class="mem-screen" data-el="screen" aria-live="polite"></div>' +
      '<div class="mem-entered" data-el="entered" aria-live="polite"></div>' +
      '<div class="mem-keys" data-el="keys">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (d) { return '<button type="button" data-k="' + d + '">' + fa(d) + '</button>'; }).join('') +
      '<button type="button" data-k="back" aria-label="پاک کردن یک رقم">⌫</button>' +
      '<button type="button" data-k="0">' + fa(0) + '</button>' +
      '<button type="button" data-k="ok" class="mem-ok">تأیید</button></div></div>';

    controls.innerHTML =
      '<div class="control"><label for="mem-speed">سرعت نمایش رقم‌ها</label>' +
      '<select id="mem-speed"><option value="1400">آرام (۱٫۴ ثانیه)</option><option value="1000" selected>معمولی (۱ ثانیه)</option><option value="650">سریع (۰٫۶۵ ثانیه)</option></select></div>' +
      '<p class="control-hint">رقم‌ها را یکی‌یکی می‌بینید. بعد از پایان نمایش، همان رقم‌ها را به همان ترتیب وارد کنید (با دکمه‌ها یا کیبورد). دنباله از ۳ رقم شروع می‌شود و با دو اشتباه پیاپی بازی تمام می‌شود.</p>';

    results.innerHTML = metricsHTML([
      { l: 'طول دنبالهٔ فعلی', k: 'len' }, { l: 'بهترین دامنهٔ حافظه', k: 'best' },
      { l: 'اشتباه‌های پیاپی', k: 'strikes' }, { l: 'وضعیت', k: 'phase' }
    ]) +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<div class="records"><h3>دورهای شما</h3><ul class="rt-list" data-r="list"></ul></div>' +
      '<p class="notice">این بازی ابزار سنجش هوش یا سلامت نیست و فقط برای آموزش است.</p>';

    const write = createWriter(results, ['len', 'best', 'strikes', 'phase', 'msg']);
    const screen = stage.querySelector('[data-el="screen"]');
    const enteredEl = stage.querySelector('[data-el="entered"]');
    const keysEl = stage.querySelector('[data-el="keys"]');
    const listEl = results.querySelector('[data-r="list"]');
    const speedSel = controls.querySelector('#mem-speed');
    const keyButtons = Array.prototype.slice.call(keysEl.querySelectorAll('button'));

    const PHASE_TEXT = { idle: 'آماده', show: 'در حال نمایش', input: 'نوبت شما', result: 'بازی تمام شد' };

    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function setKeys(on) { keyButtons.forEach(function (b) { b.disabled = !on; }); }

    function renderInfo(msg) {
      write('len', fa(len) + ' رقم');
      write('best', best ? fa(best) + ' رقم' : '—');
      write('strikes', fa(strikes) + ' از ' + fa(2));
      write('phase', PHASE_TEXT[phase]);
      if (msg) write('msg', msg);
      listEl.innerHTML = history.length ? history.map(function (h, i) {
        return '<li><span class="rt-n">' + fa(i + 1) + '</span><span class="rt-kind">' + fa(h.len) + ' رقم</span>' +
          '<span class="rt-bar"><i style="width:' + Math.round(h.len / MAX_LEN * 100) + '%"></i></span><span class="rt-ms">' + (h.ok ? '✓' : '✗') + '</span></li>';
      }).join('') : '<li class="empty-row">هنوز دوری انجام نشده است.</li>';
      enteredEl.textContent = entered.map(function (d) { return fa(d); }).join(' ');
    }

    function newSeq(n) {
      const s = [];
      while (s.length < n) {
        const d = Math.floor(Math.random() * 10);
        if (s.length && s[s.length - 1] === d) continue;
        s.push(d);
      }
      return s;
    }

    function startRound() {
      clearTimers();
      seq = newSeq(len);
      entered = [];
      phase = 'show';
      setKeys(false);
      ctx.setRunning(true);
      screen.className = 'mem-screen';
      screen.textContent = 'آماده شوید…';
      renderInfo('رقم‌ها را یکی‌یکی ببینید و به خاطر بسپارید.');
      const step = showMs + 250;
      seq.forEach(function (d, i) {
        later(function () { screen.className = 'mem-screen is-digit'; screen.textContent = fa(d); }, 900 + i * step);
        later(function () { screen.textContent = ''; }, 900 + i * step + showMs);
      });
      later(function () {
        phase = 'input';
        screen.className = 'mem-screen';
        screen.textContent = 'حالا رقم‌ها را وارد کنید';
        setKeys(true);
        renderInfo('همان ' + fa(len) + ' رقم را به همان ترتیب وارد کنید.');
      }, 900 + seq.length * step + 100);
    }

    function submit() {
      if (phase !== 'input') return;
      if (entered.length !== seq.length) { ctx.notify('باید ' + fa(seq.length) + ' رقم وارد کنید.'); return; }
      const ok = entered.every(function (d, i) { return d === seq[i]; });
      setKeys(false);
      history.push({ len: len, ok: ok });
      if (ok) {
        best = Math.max(best, len);
        strikes = 0;
        screen.className = 'mem-screen is-ok';
        screen.textContent = 'درست بود!';
        len = Math.min(MAX_LEN, len + 1);
        renderInfo('آفرین! دنبالهٔ بعدی یک رقم بیشتر دارد.');
        later(startRound, 1200);
      } else {
        strikes++;
        screen.className = 'mem-screen is-bad';
        screen.textContent = 'درست: ' + seq.map(function (d) { return fa(d); }).join(' ');
        if (strikes >= 2) {
          phase = 'result';
          ctx.setRunning(false);
          renderInfo('بازی تمام شد. دامنهٔ حافظهٔ شما در این بازی: ' + (best ? fa(best) + ' رقم' : 'کمتر از ۳ رقم') +
            '. بیشتر افراد حدود ۵ تا ۹ رقم را به یاد می‌آورند. با گروه‌بندی رقم‌ها دوباره امتحان کنید.');
        } else {
          renderInfo('نادرست بود. یک فرصت دیگر با همین طول دارید.');
          later(startRound, 2000);
        }
      }
    }

    function press(k) {
      if (phase !== 'input') return;
      if (k === 'back') entered.pop();
      else if (k === 'ok') { submit(); return; }
      else if (entered.length < seq.length) entered.push(Number(k));
      renderInfo();
    }

    keysEl.addEventListener('click', function (e) {
      const b = e.target.closest('button[data-k]');
      if (b) press(b.dataset.k);
    });
    function onKey(e) {
      if (phase !== 'input') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'SELECT' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (/^[0-9]$/.test(e.key)) { press(e.key); e.preventDefault(); }
      else if (e.key === 'Backspace') { press('back'); e.preventDefault(); }
      else if (e.key === 'Enter') { press('ok'); e.preventDefault(); }
    }
    document.addEventListener('keydown', onKey);
    speedSel.addEventListener('change', function () { showMs = Number(speedSel.value); });

    function toIdle(text) {
      clearTimers();
      phase = 'idle';
      setKeys(false);
      entered = [];
      screen.className = 'mem-screen';
      screen.textContent = text;
      ctx.setRunning(false);
      renderInfo('برای شروع، «شروع بازی جدید» را بزنید.');
    }

    toIdle('برای شروع، «شروع بازی جدید» را بزنید');

    return {
      start: function () {
        clearTimers();
        len = 3;
        strikes = 0;
        history = [];
        startRound();
      },
      stop: function () { toIdle('بازی متوقف شد'); },
      reset: function () {
        best = 0;
        len = 3;
        strikes = 0;
        history = [];
        toIdle('برای شروع، «شروع بازی جدید» را بزنید');
      },
      destroy: function () { clearTimers(); document.removeEventListener('keydown', onKey); }
    };
  }

  B.registerSimulation('memory', createMemorySimulation);
  B.registerSimulation('stomach-ph', createStomachSimulation);
  B.registerSimulation('bile-fat', createBileSimulation);
  B.registerSimulation('absorption', createAbsorptionSimulation);
  B.registerSimulation('colon-water', createColonSimulation);
  B.registerSimulation('kidney', createKidneySimulation);
  B.registerSimulation('bladder', createBladderSimulation);

  /* ---------- شبیه‌سازی‌های تعاملی اندام‌های تازه ---------- */
  function createNewOrganLab(ctx, config) {
    const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
    let value = config.initial || 50;
    let running = false;
    stage.innerHTML = '<div class="new-organ-lab" style="padding:18px;text-align:center">' +
      '<div data-lab-visual style="min-height:170px;display:grid;place-items:center;background:var(--surface-2,#f3f7f5);border-radius:16px;padding:18px">' +
      '<div style="font-size:58px" data-lab-icon>' + config.icon + '</div>' +
      '<strong data-lab-title style="font-size:20px">' + config.title + '</strong>' +
      '<p data-lab-desc style="margin:8px 0 0;color:var(--muted)">' + config.low + '</p></div>' +
      '<div style="height:12px;background:var(--surface-2,#edf2ef);border-radius:20px;overflow:hidden;margin:18px 0">' +
      '<div data-lab-bar style="height:100%;width:50%;background:var(--green-600,#1d7a52);border-radius:20px;transition:width .25s"></div></div>' +
      '<div data-lab-value style="font-weight:800;font-size:18px"></div></div>';
    controls.innerHTML = '<div class="control"><label for="new-organ-range">' + config.label + '</label>' +
      '<div class="range-row"><span>' + config.minLabel + '</span><input id="new-organ-range" type="range" min="0" max="100" value="' + value + '" aria-label="' + config.label + '"><span>' + config.maxLabel + '</span></div></div>' +
      '<p class="control-hint">' + config.hint + '</p>';
    results.innerHTML = '<div class="metrics"><div class="metric"><span class="metric-label">وضعیت مدل</span><strong data-r="state"></strong></div>' +
      '<div class="metric"><span class="metric-label">مقدار تنظیم‌شده</span><strong data-r="value"></strong></div></div>' +
      '<p class="result-message" data-r="message" aria-live="polite"></p>';
    const range = controls.querySelector('#new-organ-range');
    const bar = stage.querySelector('[data-lab-bar]');
    const valueEl = stage.querySelector('[data-lab-value]');
    const desc = stage.querySelector('[data-lab-desc]');
    const stateEl = results.querySelector('[data-r="state"]');
    const resultValue = results.querySelector('[data-r="value"]');
    const message = results.querySelector('[data-r="message"]');
    function update() {
      value = Number(range.value);
      const level = value < 34 ? 0 : value < 68 ? 1 : 2;
      bar.style.width = value + '%';
      valueEl.textContent = config.valueText(value);
      desc.textContent = config.levels[level];
      stateEl.textContent = config.states[level];
      resultValue.textContent = value + '٪';
      message.textContent = config.explain[level];
    }
    range.addEventListener('input', update);
    update();
    return {
      start: function () { running = true; update(); },
      stop: function () { running = false; },
      reset: function () { range.value = config.initial || 50; update(); },
      destroy: function () { running = false; range.removeEventListener('input', update); }
    };
  }
  const NEW_LABS = {
    hearing: {title:'موج صوتی',icon:'🔊',label:'بسامد و شدت موج',minLabel:'کم',maxLabel:'زیاد',low:'موج آرام و بم',hint:'نوار را جابه‌جا کنید؛ در این مدل، مقدار بیشتر موجی زیرتر و پرشدت‌تر را نمایش می‌دهد.',levels:['موج بم و آرام','موج با ویژگی متوسط','موج زیرتر و پرشدت‌تر'],states:['کم','متوسط','زیاد'],valueText:function(v){return 'بسامد/شدت نسبی: '+v+'٪';},explain:['در مقدار کم، موج در مدل بسامد و دامنهٔ کمتری دارد.','در محدودهٔ میانی، ویژگی‌های موج متوسط نمایش داده می‌شود.','در مقدار بالا، موج زیرتر و دامنهٔ آن در مدل بیشتر است.'],initial:45},
    smell: {title:'گیرنده‌های بویایی',icon:'👃',label:'شدت مولکول‌های بو',minLabel:'کم',maxLabel:'زیاد',low:'محرک بویایی کم است',hint:'شدت فرضی مولکول‌های بو را تغییر دهید و پاسخ گیرنده‌ها را ببینید.',levels:['گیرنده‌های کمتری تحریک می‌شوند','پاسخ گیرنده‌ها متوسط است','گیرنده‌های بیشتری تحریک می‌شوند'],states:['پاسخ کم','پاسخ متوسط','پاسخ بیشتر'],valueText:function(v){return 'شدت محرک: '+v+'٪';},explain:['در مدل، محرک کم باعث پاسخ محدودتر می‌شود.','با افزایش محرک، پاسخ گیرنده‌ها بیشتر می‌شود.','در مقدار زیاد، پاسخ مدل به بیشترین حالت نزدیک می‌شود؛ پاسخ واقعی بدن خطی و نامحدود نیست.'],initial:40},
    'mouth-digestion': {title:'خرد شدن و آمیلاز بزاق',icon:'🦷',label:'میزان خردشدن غذا و بزاق',minLabel:'کم',maxLabel:'زیاد',low:'تماس غذا با بزاق محدود است',hint:'این نوار وضعیت کلی خردشدن و مخلوط شدن غذا با بزاق را نمایش می‌دهد.',levels:['سطح تماس کم است','سطح تماس متوسط است','سطح تماس بیشتر است'],states:['آغاز گوارش آهسته‌تر','آغاز گوارش متوسط','آغاز گوارش مؤثرتر'],valueText:function(v){return 'میزان آماده‌سازی غذا: '+v+'٪';},explain:['قطعات درشت‌تر سطح تماس کمتری با بزاق دارند.','با خرد شدن بیشتر، سطح تماس افزایش پیدا می‌کند.','خرد شدن و مخلوط شدن بهتر، به عملکرد آمیلاز بزاقی کمک می‌کند.'],initial:55},
    peristalsis: {title:'حرکت کرمی مری',icon:'〰️',label:'سرعت موج انقباض',minLabel:'آهسته',maxLabel:'سریع',low:'موج انقباض در حال حرکت است',hint:'سرعت موج انقباض را تغییر دهید و زمان نسبی انتقال لقمه را مقایسه کنید.',levels:['انتقال آهسته‌تر','انتقال با سرعت متوسط','انتقال سریع‌تر'],states:['موج آهسته','موج متوسط','موج سریع'],valueText:function(v){return 'سرعت نسبی موج: '+v+'٪';},explain:['موج آهسته‌تر، زمان بیشتری برای انتقال لقمه نیاز دارد.','سرعت متوسط، انتقال متوسطی را در مدل نشان می‌دهد.','با افزایش سرعت موج، زمان انتقال در مدل کمتر می‌شود.'],initial:50},
    'pancreas-enzymes': {title:'انتخاب آنزیم گوارشی',icon:'🧪',label:'مقدار ترشح فرضی شیرهٔ لوزالمعده',minLabel:'کم',maxLabel:'زیاد',low:'ترشح آنزیم کم است',hint:'مقدار فرضی شیره را تغییر دهید. آنزیم‌های مختلف روی مواد غذایی متفاوت اثر دارند.',levels:['مقدار آنزیم کم','مقدار آنزیم متوسط','مقدار آنزیم بیشتر'],states:['ترشح کم','ترشح متوسط','ترشح بیشتر'],valueText:function(v){return 'ترشح فرضی: '+v+'٪';},explain:['در مدل، آنزیم کمتری برای گوارش در دسترس است.','مقدار متوسطی از آنزیم‌ها در مدل وجود دارد.','در مدل مقدار بیشتری آنزیم در دسترس است؛ بدن ترشح را به‌صورت تنظیم‌شده کنترل می‌کند.'],initial:50}
  };
  Object.keys(NEW_LABS).forEach(function (id) {
    B.registerSimulation(id, function (ctx) { return createNewOrganLab(ctx, NEW_LABS[id]); });
  });

})(window);
