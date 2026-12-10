/* ==========================================================
   BioLab – simulations-extra.js
   شبیه‌سازی‌های تکمیلی: پتانسیل عمل (نورون)، تنفس، زمان واکنش، آنزیم.
   همان قرارداد simulations.js را دارند:
     factory(ctx) ← { start(), stop(), reset(), destroy() }
   ========================================================== */
(function (global) {
  'use strict';

  const B = global.BioLab;
  if (!B || !B.simUtils || !B.registerSimulation) {
    console.error('BioLab: ابتدا باید simulations.js بارگذاری شود.');
    return;
  }
  const fa = B.fa;
  const signed = B.signed;
  const U = B.simUtils;
  const clamp = U.clamp;
  const bump = U.bump;
  const createLoop = U.createLoop;

  const smooth = function (x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const plus = function (v) { return '<bdi dir="ltr">+' + fa(Math.abs(v), 0) + '</bdi>'; };
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ==========================================================
     ۱) انتقال پیام عصبی: نورون و پتانسیل عمل
     ========================================================== */
  function createNeuronSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;

    /* ثابت‌های علمی (حدودی): پتانسیل استراحت، آستانه، اوج */
    const REST = -70, THRESH = -55, PEAK = 40;
    const AP_END = 1.6;       // پایان یک پتانسیل عمل (ثانیهٔ نمایشی)
    const ABS_REFRACT = 1.05; // پایان دورهٔ تحریک‌ناپذیری مطلق
    const NODES = 6, CELLS = 36;
    const AX0 = 190, AX1 = 730, AY = 120;
    const TRAVEL = { myelin: 2.6, bare: 7.5 }; // زمان نمایشی رسیدن به پایانه
    const AUTO_EVERY = 3.4;
    const GX0 = 96, GX1 = 880, GY0 = 246, GY1 = 396, VMIN = -90, VMAX = 55, WINDOW = 8;
    const vy = function (v) { return GY0 + (VMAX - v) / (VMAX - VMIN) * (GY1 - GY0); };

    const nodeFrac = [];
    for (let i = 0; i < NODES; i++) nodeFrac.push((i + 1) / (NODES + 1));
    const nodeX = nodeFrac.map(function (f) { return AX0 + f * (AX1 - AX0); });

    /* شکل پتانسیل عمل بر حسب زمان از لحظهٔ رسیدن به آستانه */
    function apWave(tau) {
      if (tau < 0) return REST;
      if (tau < 0.15) return REST + 15 * (tau / 0.15);
      if (tau < 0.45) return THRESH + 95 * smooth((tau - 0.15) / 0.30);
      if (tau < 1.05) return PEAK - 118 * smooth((tau - 0.45) / 0.60);
      if (tau < AP_END) return -78 + 8 * smooth((tau - 1.05) / 0.55);
      return REST;
    }
    function phaseOf(tau) {
      if (tau < 0.15) return { name: 'رسیدن به آستانه', na: 'در حال باز شدن', k: 'بسته' };
      if (tau < 0.45) return { name: 'بالا رفتن پتانسیل (ورود یون سدیم)', na: 'باز', k: 'بسته' };
      if (tau < 1.05) return { name: 'بازگشت پتانسیل (خروج یون پتاسیم)', na: 'غیرفعال (بسته)', k: 'باز' };
      return { name: 'بازیابی (پمپ سدیم–پتاسیم)', na: 'بسته', k: 'در حال بسته شدن' };
    }
    function stateColor(tau) {
      if (tau < 0 || tau >= AP_END) return null;
      if (tau < 0.15) return '#fdba74';
      if (tau < 0.45) return '#f97316';
      if (tau < 1.05) return '#facc15';
      return '#93c5fd';
    }

    /* --- ساخت صحنه --- */
    let myelinSvg = '';
    for (let i = 0; i <= NODES; i++) {
      const xs = i === 0 ? AX0 + 6 : nodeX[i - 1] + 8;
      const xe = i === NODES ? AX1 - 4 : nodeX[i] - 8;
      myelinSvg += '<rect x="' + xs.toFixed(1) + '" y="' + (AY - 18) + '" width="' + (xe - xs).toFixed(1) + '" height="36" rx="14" fill="#f6d98b" stroke="#d9a93c" stroke-width="2"/>' +
        '<rect data-seg="' + i + '" x="' + xs.toFixed(1) + '" y="' + (AY - 18) + '" width="' + (xe - xs).toFixed(1) + '" height="36" rx="14" fill="#fb923c" opacity="0"/>';
    }
    for (let i = 0; i < NODES; i++) {
      myelinSvg += '<rect data-node="' + i + '" x="' + (nodeX[i] - 8).toFixed(1) + '" y="' + (AY - 12) + '" width="16" height="24" rx="6" fill="#e7f3ed" stroke="#9cccb3" stroke-width="2"/>';
    }
    const midSeg = (nodeX[1] + nodeX[2]) / 2;
    myelinSvg += '<text class="n-label" x="' + midSeg.toFixed(1) + '" y="' + (AY - 28) + '" text-anchor="middle">غلاف میلین</text>' +
      '<path d="M' + nodeX[3].toFixed(1) + ' ' + (AY + 14) + 'V' + (AY + 32) + '" stroke="#5b6b64" stroke-width="2"/>' +
      '<text class="n-label" x="' + nodeX[3].toFixed(1) + '" y="' + (AY + 50) + '" text-anchor="middle">گرهٔ رانویه</text>';

    let bareSvg = '';
    const cw = (AX1 - AX0) / CELLS;
    for (let i = 0; i < CELLS; i++) {
      bareSvg += '<rect data-cell="' + i + '" x="' + (AX0 + i * cw).toFixed(1) + '" y="' + (AY - 9) + '" width="' + (cw + 0.6).toFixed(1) + '" height="18" fill="#b9dccb"/>';
    }
    bareSvg += '<text class="n-label" x="460" y="' + (AY + 44) + '" text-anchor="middle">آکسون بدون غلاف میلین</text>';

    const yLabels = [
      { v: 40, t: '+' + fa(40) }, { v: 0, t: fa(0) },
      { v: THRESH, t: '−' + fa(55) }, { v: REST, t: '−' + fa(70) }
    ].map(function (l) {
      return '<text class="n-tick" direction="ltr" x="' + (GX0 - 8) + '" y="' + (vy(l.v) + 4).toFixed(1) + '" text-anchor="end">' + l.t + '</text>';
    }).join('');

    stage.classList.add('stage-nerve');
    stage.innerHTML =
      '<div class="nerve-wrap">' +
      '<svg class="neuron-svg" viewBox="0 0 900 424" role="img" aria-label="مدل یک نورون با دندریت، جسم سلولی، آکسون و پایانه، و نمودار پتانسیل غشا در زیر آن">' +
      /* دندریت‌ها */
      '<g fill="none" stroke="#7fb89c" stroke-width="5" stroke-linecap="round">' +
      '<path d="M86 96 Q56 84 28 64"/><path d="M52 82 Q46 62 54 44"/>' +
      '<path d="M78 120 Q50 120 22 118"/><path d="M44 120 Q30 136 24 152"/>' +
      '<path d="M86 146 Q58 160 34 184"/><path d="M104 160 Q98 178 90 192"/><path d="M102 82 Q96 58 78 36"/></g>' +
      /* جسم سلولی، هسته و تپهٔ آکسونی */
      '<path d="M158 104 L192 114 L192 126 L158 136Z" fill="#cdeedd" stroke="#2f9e6e" stroke-width="3" stroke-linejoin="round"/>' +
      '<circle data-el="soma" cx="120" cy="120" r="44" fill="#cdeedd" stroke="#2f9e6e" stroke-width="4"/>' +
      '<circle cx="116" cy="118" r="17" fill="#9fd0b8" stroke="#2f9e6e" stroke-width="3"/>' +
      /* آکسون */
      '<path d="M192 120H730" stroke="#9cccb3" stroke-width="10" stroke-linecap="round"/>' +
      '<g data-g="myelin">' + myelinSvg + '</g>' +
      '<g data-g="bare">' + bareSvg + '</g>' +
      /* پایانه و سلول هدف */
      '<g stroke="#9cccb3" stroke-width="6" stroke-linecap="round" fill="none"><path d="M730 120 L772 84"/><path d="M730 120 L778 120"/><path d="M730 120 L772 156"/></g>' +
      '<g data-el="bulbs" fill="#cdeedd" stroke="#2f9e6e" stroke-width="3"><circle cx="782" cy="80" r="10"/><circle cx="790" cy="120" r="10"/><circle cx="782" cy="160" r="10"/></g>' +
      '<rect data-el="target" x="832" y="56" width="44" height="128" rx="16" fill="#eef6ff" stroke="#3b82c4" stroke-width="3"/>' +
      /* الکترود ثبت */
      '<path d="M190 52V104" stroke="#3b82c4" stroke-width="3"/><circle cx="190" cy="48" r="6" fill="#3b82c4"/>' +
      /* برچسب‌ها */
      '<text class="n-label" x="190" y="30" text-anchor="middle">الکترود ثبت</text>' +
      '<text class="n-label" x="60" y="218" text-anchor="middle">دندریت‌ها</text>' +
      '<text class="n-label" x="130" y="190" text-anchor="middle">جسم سلولی</text>' +
      '<text class="n-label" x="770" y="204" text-anchor="middle">پایانهٔ آکسون</text>' +
      '<text class="n-label" x="848" y="44" text-anchor="middle">سلول هدف</text>' +
      /* نمودار */
      '<text class="n-label n-title" x="' + GX0 + '" y="' + (GY0 - 10) + '">نمودار پتانسیل غشا در محل الکترود</text>' +
      '<rect x="' + GX0 + '" y="' + GY0 + '" width="' + (GX1 - GX0) + '" height="' + (GY1 - GY0) + '" fill="#fff" stroke="#d6e0db"/>' +
      '<path d="M' + GX0 + ' ' + vy(0).toFixed(1) + 'H' + GX1 + '" stroke="#e3e9e6"/>' +
      '<path d="M' + GX0 + ' ' + vy(REST).toFixed(1) + 'H' + GX1 + '" stroke="#5b6b64" stroke-dasharray="6 5"/>' +
      '<path d="M' + GX0 + ' ' + vy(THRESH).toFixed(1) + 'H' + GX1 + '" stroke="#e0932c" stroke-dasharray="6 5" stroke-width="2"/>' +
      yLabels +
      '<text class="n-tick" x="' + (GX1 - 6) + '" y="' + (vy(THRESH) - 5).toFixed(1) + '" text-anchor="end" fill="#b26f10">آستانه</text>' +
      '<text class="n-tick" x="' + (GX1 - 6) + '" y="' + (vy(REST) + 15).toFixed(1) + '" text-anchor="end">پتانسیل استراحت</text>' +
      '<text class="n-tick" x="14" y="' + ((GY0 + GY1) / 2) + '" text-anchor="middle" transform="rotate(-90 14 ' + ((GY0 + GY1) / 2) + ')">میلی‌ولت (mV)</text>' +
      '<text class="n-tick" x="' + ((GX0 + GX1) / 2) + '" y="418" text-anchor="middle">زمان (نمایش کندشده) ←</text>' +
      '<path data-el="trace" fill="none" stroke="#1d7a52" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle data-el="now" cx="' + GX1 + '" cy="' + vy(REST).toFixed(1) + '" r="5" fill="#1d7a52" stroke="#fff" stroke-width="2"/>' +
      '</svg></div>' +
      '<ul class="neuron-legend" aria-label="راهنمای رنگ‌ها">' +
      '<li><i style="background:#f97316"></i>بالا رفتن پتانسیل</li>' +
      '<li><i style="background:#facc15"></i>بازگشت پتانسیل</li>' +
      '<li><i style="background:#93c5fd"></i>بازیابی (تحریک‌ناپذیر)</li>' +
      '<li><i style="background:#b9dccb"></i>استراحت</li></ul>' +
      '<p class="stage-hint">اگر صفحه کوچک است، نمودار را به چپ و راست بکشید.</p>';

    const q = function (sel) { return stage.querySelector(sel); };
    const somaEl = q('[data-el="soma"]');
    const bulbsEl = q('[data-el="bulbs"]');
    const targetEl = q('[data-el="target"]');
    const traceEl = q('[data-el="trace"]');
    const nowEl = q('[data-el="now"]');
    const gMyelin = q('[data-g="myelin"]');
    const gBare = q('[data-g="bare"]');
    const nodeEls = Array.prototype.slice.call(stage.querySelectorAll('[data-node]'));
    const segEls = Array.prototype.slice.call(stage.querySelectorAll('[data-seg]'));
    const cellEls = Array.prototype.slice.call(stage.querySelectorAll('[data-cell]'));

    controls.innerHTML =
      '<div class="control">' +
      '<label for="stim-range">شدت محرک: <output id="stim-out" for="stim-range"></output></label>' +
      '<div class="range-row"><span>ضعیف</span>' +
      '<input type="range" id="stim-range" min="0" max="100" step="1" value="70" aria-label="شدت محرک">' +
      '<span>قوی</span></div>' +
      '<p class="control-hint" data-r="stim-hint"></p>' +
      '</div>' +
      '<div class="control">' +
      '<label for="axon-type">نوع آکسون</label>' +
      '<select id="axon-type"><option value="myelin">دارای غلاف میلین (هدایت جهشی)</option><option value="bare">بدون غلاف میلین (هدایت پیوسته)</option></select>' +
      '</div>' +
      '<div class="control-row">' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="stim">' + B.icon('nerve') + ' اعمال یک محرک</button>' +
      '</div>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric metric-wide"><span class="metric-label">پتانسیل غشا در محل الکترود</span><strong data-r="v"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">مرحله</span><strong data-r="phase"></strong></div>' +
      '<div class="metric"><span class="metric-label">کانال‌های سدیمی</span><strong data-r="na"></strong></div>' +
      '<div class="metric"><span class="metric-label">کانال‌های پتاسیمی</span><strong data-r="k"></strong></div>' +
      '<div class="metric"><span class="metric-label">پیام‌های ایجادشده</span><strong data-r="count"></strong></div>' +
      '<div class="metric"><span class="metric-label">موقعیت پیام در آکسون</span><strong data-r="pos"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">زمان رسیدن پیام به پایانه (نمایشی)</span><strong data-r="travel"></strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">زمان و سرعت‌ها برای دیدن کند شده‌اند. در واقعیت یک پتانسیل عمل حدود ۱ تا ۲ هزارم ثانیه طول می‌کشد.</p>';

    const slider = controls.querySelector('#stim-range');
    const stimOut = controls.querySelector('#stim-out');
    const stimHint = controls.querySelector('[data-r="stim-hint"]');
    const typeSelect = controls.querySelector('#axon-type');
    const R = {};
    ['v', 'phase', 'na', 'k', 'count', 'pos', 'travel', 'msg'].forEach(function (k) {
      R[k] = results.querySelector('[data-r="' + k + '"]');
    });
    const cache = {};
    function setHtml(key, html) {
      if (cache[key] !== html) { cache[key] = html; R[key].innerHTML = html; }
    }

    /* --- وضعیت --- */
    let type = 'myelin';
    let clock = 0;
    let impulses = [];
    let subs = [];
    let hist = [];
    let lastBorn = -99;
    let fired = 0;
    let lastTravel = null;
    let auto = false;
    let autoAcc = 0;
    let message = 'محرکی اعمال نشده است. شدت محرک را تنظیم کنید و «اعمال یک محرک» را بزنید.';

    function stimMv() { return Number(slider.value) * 0.3; }

    function updateHint() {
      const A = stimMv();
      stimOut.textContent = fa(Number(slider.value));
      stimHint.innerHTML = 'تغییر پتانسیل ناشی از محرک: ' + plus(A) + ' میلی‌ولت ← پتانسیل ' + signed(REST + A) +
        ' میلی‌ولت (آستانه: ' + signed(THRESH) + ')';
    }

    function applyType() {
      gMyelin.style.display = type === 'myelin' ? '' : 'none';
      gBare.style.display = type === 'bare' ? '' : 'none';
    }

    /* پتانسیل غشا در محل الکترود (ابتدای آکسون) */
    function voltage() {
      let v = REST;
      let newest = null;
      impulses.forEach(function (imp) {
        const age = clock - imp.born;
        if (age >= 0 && age < AP_END) newest = imp;
      });
      if (newest) return apWave(clock - newest.born);
      subs.forEach(function (s) {
        const a = clock - s.born;
        if (a >= 0) v = Math.max(v, REST + s.amp * Math.exp(-a / 0.35));
      });
      return v;
    }

    function render(V) {
      const T = TRAVEL[type];

      /* شکل نورون */
      const lastImp = impulses.length ? impulses[impulses.length - 1] : null;
      const somaHot = lastImp && clock - lastImp.born >= 0 && clock - lastImp.born < 0.45;
      somaEl.setAttribute('fill', somaHot ? '#fde68a' : '#cdeedd');

      if (type === 'myelin') {
        nodeEls.forEach(function (el, i) {
          let color = null;
          impulses.forEach(function (imp) {
            const c = stateColor(clock - imp.born - nodeFrac[i] * imp.T);
            if (c) color = c;
          });
          el.setAttribute('fill', color || '#e7f3ed');
        });
        segEls.forEach(function (el, i) {
          let glow = 0;
          impulses.forEach(function (imp) {
            const prevFrac = i === 0 ? 0 : nodeFrac[i - 1];
            const tau = clock - imp.born - prevFrac * imp.T;
            if (tau >= 0 && tau < 0.45) glow = 0.5;
          });
          el.setAttribute('opacity', String(glow));
        });
      } else {
        cellEls.forEach(function (el, i) {
          const frac = (i + 0.5) / CELLS;
          let color = null;
          impulses.forEach(function (imp) {
            const c = stateColor(clock - imp.born - frac * imp.T);
            if (c) color = c;
          });
          el.setAttribute('fill', color || '#b9dccb');
        });
      }

      let atEnd = false;
      impulses.forEach(function (imp) {
        const tau = clock - imp.born - imp.T;
        if (tau >= 0 && tau < 0.5) atEnd = true;
      });
      bulbsEl.setAttribute('fill', atEnd ? '#fde68a' : '#cdeedd');
      targetEl.setAttribute('fill', atEnd ? '#bfdbfe' : '#eef6ff');

      /* نمودار */
      let d = '';
      for (let i = 0; i < hist.length; i++) {
        const x = GX0 + (hist[i][0] - (clock - WINDOW)) / WINDOW * (GX1 - GX0);
        if (x < GX0) continue;
        d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + vy(hist[i][1]).toFixed(1);
      }
      traceEl.setAttribute('d', d);
      nowEl.setAttribute('cy', vy(V).toFixed(1));

      /* نتایج زنده */
      setHtml('v', signed(V) + ' میلی‌ولت');
      let newest = null;
      impulses.forEach(function (imp) {
        const age = clock - imp.born;
        if (age >= 0 && age < AP_END) newest = imp;
      });
      if (newest) {
        const ph = phaseOf(clock - newest.born);
        setHtml('phase', ph.name);
        setHtml('na', ph.na);
        setHtml('k', ph.k);
      } else if (V > REST + 0.3) {
        setHtml('phase', 'تغییر کوچک و موقت (زیر آستانه)');
        setHtml('na', 'بسته');
        setHtml('k', 'بسته');
      } else {
        setHtml('phase', 'استراحت');
        setHtml('na', 'بسته');
        setHtml('k', 'بسته');
      }
      let posHtml = '—';
      if (impulses.length) {
        const imp = impulses[impulses.length - 1];
        const f = clamp((clock - imp.born) / imp.T, 0, 1);
        posHtml = f >= 1 ? 'به پایانه رسید' : fa(Math.round(f * 100)) + '٪';
      }
      setHtml('pos', posHtml);
      setHtml('count', fa(fired));
      setHtml('travel', lastTravel === null ? '—' : fa(lastTravel, 1) + ' ثانیه (' + (lastTravel < 5 ? 'میلین‌دار' : 'بدون میلین') + ')');
      setHtml('msg', message);
    }

    function currentV() { return voltage(); }

    const loop = createLoop(function (dt) {
      clock += dt;
      if (auto) {
        autoAcc += dt;
        if (autoAcc >= AUTO_EVERY) { autoAcc = 0; stimulate(); }
      }
      impulses = impulses.filter(function (imp) {
        if (!imp.arrived && clock - imp.born >= imp.T) { imp.arrived = true; lastTravel = imp.T; }
        return clock - imp.born < imp.T + AP_END;
      });
      subs = subs.filter(function (s) { return clock - s.born < 2.5; });
      const V = currentV();
      hist.push([clock, V]);
      while (hist.length > 2 && hist[1][0] < clock - WINDOW - 0.2) hist.shift();
      render(V);
      return auto || impulses.length > 0 || subs.length > 0;
    }, function () {
      auto = false;
      ctx.setRunning(false);
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function stimulate() {
      const A = stimMv();
      const age = clock - lastBorn;
      if (age < ABS_REFRACT) {
        message = 'محرک در دورهٔ تحریک‌ناپذیری رسید و اثری نداشت: غشا هنوز در حال پتانسیل عمل است و پیام جدیدی ساخته نمی‌شود.';
        loop.start();
        return;
      }
      let need = THRESH - REST;
      if (age < AP_END) need += 14 * (1 - (age - ABS_REFRACT) / (AP_END - ABS_REFRACT));
      if (A >= need) {
        impulses.push({ born: clock, T: TRAVEL[type], arrived: false });
        lastBorn = clock;
        fired++;
        message = 'پتانسیل به آستانه رسید و پتانسیل عمل ایجاد شد. اوج آن همیشه حدود ' + plus(PEAK) +
          ' میلی‌ولت است، حتی اگر محرک قوی‌تر باشد (قانون همه یا هیچ).';
      } else {
        subs.push({ born: clock, amp: A });
        message = 'پتانسیل به آستانه نرسید (' + signed(REST + A) + ' میلی‌ولت). تغییر کوچک و موقت بود و پیامی ساخته نشد.' +
          (age < AP_END ? ' توجه: در دورهٔ بازیابی، آستانه بالاتر است.' : '');
      }
      loop.start();
    }

    /* --- رویدادها --- */
    slider.addEventListener('input', updateHint);
    controls.addEventListener('click', function (e) {
      if (e.target.closest('button[data-act="stim"]')) stimulate();
    });
    typeSelect.addEventListener('change', function () {
      type = typeSelect.value;
      applyType();
      clearState();
      message = type === 'myelin'
        ? 'آکسون میلین‌دار: پیام از گره‌ای به گرهٔ بعدی می‌پرد.'
        : 'آکسون بدون میلین: پیام به‌صورت پیوسته و آهسته‌تر جلو می‌رود.';
      render(REST);
    });

    function clearState() {
      impulses = [];
      subs = [];
      hist = [];
      lastBorn = -99;
      fired = 0;
      lastTravel = null;
      autoAcc = 0;
      loop.stop();
    }

    updateHint();
    applyType();
    render(REST);
    ctx.setRunning(false);

    return {
      start: function () {
        auto = true;
        autoAcc = AUTO_EVERY;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () {
        auto = false;
        ctx.setRunning(false);
      },
      reset: function () {
        auto = false;
        clearState();
        slider.value = '70';
        updateHint();
        message = 'محرکی اعمال نشده است. شدت محرک را تنظیم کنید و «اعمال یک محرک» را بزنید.';
        render(REST);
        ctx.setRunning(false);
      },
      destroy: function () { loop.stop(); }
    };
  }

  /* ==========================================================
     ۲) تنفس: دیافراگم، شش‌ها و هوای جابه‌جاشده
     ========================================================== */
  function createBreathingSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;
    const FRC = 2400;                 // حجم تقریبی هوای شش‌ها پایان بازدم آرام (mL)
    const DEFAULT_RATE = 15, DEFAULT_VOL = 500;
    const GW = 12, GH0 = 14, GH1 = 100, VMIN = 2300, VMAX = 4000;

    let rate = DEFAULT_RATE;
    let vol = DEFAULT_VOL;
    let cum = 0;
    let clockT = 0;
    let hist = [];
    let running = false;

    /* موج تنفس: دم ۴۰٪ و بازدم ۶۰٪ هر چرخه */
    function wave(p) { return p < 0.4 ? smooth(p / 0.4) : 1 - smooth((p - 0.4) / 0.6); }

    let ribs = '';
    for (let i = 0; i < 6; i++) {
      const y = 62 + i * 30;
      ribs += '<path d="M104 ' + y + ' Q200 ' + (y + 16) + ' 296 ' + y + '"/>';
    }

    stage.innerHTML =
      '<div class="breath-stage">' +
      '<svg class="breath-svg" viewBox="0 0 400 290" role="img" aria-label="مدل قفسهٔ سینه با نای، دو شش و دیافراگم که هنگام دم و بازدم حرکت می‌کنند">' +
      '<g data-el="cage"><path d="M120 40 C60 70 56 200 100 252 L300 252 C344 200 340 70 280 40 Z" fill="#fdf2ee" stroke="#d9c2b8" stroke-width="3"/>' +
      '<g fill="none" stroke="#e4d2c8" stroke-width="4" stroke-linecap="round">' + ribs + '</g></g>' +
      '<g data-el="lungL"><path d="M192 82 C150 72 100 100 96 170 C94 214 112 238 150 238 C182 238 192 218 192 190 Z" fill="#f4b6c2" stroke="#d98a9b" stroke-width="3"/>' +
      '<path d="M170 110 L150 150 M150 150 L130 190 M150 150 L166 196" stroke="#e8a0b0" stroke-width="3" fill="none" stroke-linecap="round"/></g>' +
      '<g data-el="lungR"><g transform="translate(400 0) scale(-1 1)"><path d="M192 82 C150 72 100 100 96 170 C94 214 112 238 150 238 C182 238 192 218 192 190 Z" fill="#f4b6c2" stroke="#d98a9b" stroke-width="3"/>' +
      '<path d="M170 110 L150 150 M150 150 L130 190 M150 150 L166 196" stroke="#e8a0b0" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>' +
      '<path d="M200 10 L200 92 M200 92 L156 126 M200 92 L244 126" stroke="#aebfcc" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path data-el="dia" fill="#e8a3a3" stroke="#c67b7b" stroke-width="3"/>' +
      '<g data-el="arrow" opacity="0"><path d="M190 4 L210 4 L200 24Z" fill="#3b82c4"/></g>' +
      '<text class="b-label" x="338" y="30" text-anchor="end">نای</text>' +
      '<text class="b-label" x="60" y="130" text-anchor="middle">شش</text>' +
      '<text class="b-label" x="200" y="284" text-anchor="middle">دیافراگم</text>' +
      '<text data-el="phase" class="b-phase" x="26" y="34" text-anchor="start"></text>' +
      '</svg>' +
      '<svg class="breath-graph" viewBox="0 0 400 112" role="img" aria-label="نمودار حجم هوای شش‌ها نسبت به زمان">' +
      '<rect x="8" y="' + GH0 + '" width="384" height="' + (GH1 - GH0) + '" fill="#fff" stroke="#d6e0db"/>' +
      '<path d="M8 ' + 0 + 'H8" />' +
      '<path data-el="base" stroke="#9aa9a2" stroke-dasharray="5 4"/>' +
      '<path data-el="gtrace" fill="none" stroke="#3b82c4" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<text class="b-tick" x="14" y="' + (GH0 + 12) + '">حجم هوای شش‌ها</text>' +
      '<text class="b-tick" x="386" y="108" text-anchor="end">زمان ←</text>' +
      '</svg></div>';

    const q = function (sel) { return stage.querySelector(sel); };
    const cageEl = q('[data-el="cage"]');
    const lungL = q('[data-el="lungL"]');
    const lungR = q('[data-el="lungR"]');
    const diaEl = q('[data-el="dia"]');
    const arrowEl = q('[data-el="arrow"]');
    const phaseEl = q('[data-el="phase"]');
    const gTrace = q('[data-el="gtrace"]');
    const gBase = q('[data-el="base"]');
    const gy = function (v) { return GH1 - (v - VMIN) / (VMAX - VMIN) * (GH1 - GH0); };
    gBase.setAttribute('d', 'M8 ' + gy(FRC).toFixed(1) + 'H392');

    controls.innerHTML =
      '<div class="control">' +
      '<label for="rate-range">تعداد تنفس در دقیقه: <output id="rate-out" for="rate-range"></output></label>' +
      '<div class="range-row"><span>' + fa(8) + '</span><input type="range" id="rate-range" min="8" max="40" step="1" value="' + DEFAULT_RATE + '" aria-label="تعداد تنفس در دقیقه"><span>' + fa(40) + '</span></div>' +
      '</div>' +
      '<div class="control">' +
      '<label for="vol-range">عمق تنفس (حجم هر دم): <output id="vol-out" for="vol-range"></output></label>' +
      '<div class="range-row"><span>' + fa(300) + '</span><input type="range" id="vol-range" min="300" max="1500" step="50" value="' + DEFAULT_VOL + '" aria-label="حجم هر دم به میلی‌لیتر"><span>' + fa(1500) + '</span></div>' +
      '</div>' +
      '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
      '<button type="button" class="btn btn-soft btn-sm" data-rate="15" data-vol="500">استراحت</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-rate="22" data-vol="750">راه رفتن تند</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-rate="35" data-vol="1200">ورزش شدید</button>' +
      '</div>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">مرحله</span><strong data-r="phase"></strong></div>' +
      '<div class="metric"><span class="metric-label">حجم هوای شش‌ها (تقریبی)</span><strong data-r="lung"></strong></div>' +
      '<div class="metric"><span class="metric-label">تعداد تنفس در دقیقه</span><strong data-r="rate"></strong></div>' +
      '<div class="metric"><span class="metric-label">حجم هر دم</span><strong data-r="vol"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">هوای جابه‌جاشده در دقیقه (تعداد × حجم)</span><strong data-r="mv"></strong></div>' +
      '<div class="metric"><span class="metric-label">تنفس‌های انجام‌شده</span><strong data-r="count"></strong></div>' +
      '<div class="metric"><span class="metric-label">زمان هر تنفس</span><strong data-r="cycle"></strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">هوای دم حدود ۲۱٪ اکسیژن دارد؛ هوای بازدم حدود ۱۶٪ اکسیژن و ۴٪ دی‌اکسیدکربن. اعداد این شبیه‌سازی تقریبی و آموزشی‌اند.</p>';

    const slRate = controls.querySelector('#rate-range');
    const slVol = controls.querySelector('#vol-range');
    const outRate = controls.querySelector('#rate-out');
    const outVol = controls.querySelector('#vol-out');
    const R = {};
    ['phase', 'lung', 'rate', 'vol', 'mv', 'count', 'cycle', 'msg'].forEach(function (k) {
      R[k] = results.querySelector('[data-r="' + k + '"]');
    });
    const cache = {};
    function setText(k, t) { if (cache[k] !== t) { cache[k] = t; R[k].textContent = t; } }

    function describe() {
      const mv = rate * vol / 1000;
      let kind;
      if (rate < 12) kind = 'تنفس آهسته؛ کمتر از تعداد معمول استراحت.';
      else if (rate <= 20) kind = 'تعداد تنفس در محدودهٔ معمول استراحت است.';
      else kind = 'تنفس تند، مانند هنگام فعالیت بدنی.';
      return kind + ' هوای جابه‌جاشده در هر دقیقه حدود ' + fa(mv, 1) + ' لیتر است.';
    }

    function update() {
      const p = cum - Math.floor(cum);
      const s = wave(p);
      const inhale = p < 0.4;
      cageEl.setAttribute('transform', 'translate(200 150) scale(' + (1 + 0.035 * s).toFixed(4) + ' ' + (1 + 0.02 * s).toFixed(4) + ') translate(-200 -150)');
      const sx = 1 + 0.07 + 0.1 * s * (vol / 1500 + 0.5);
      const sy = 1 + 0.05 + 0.08 * s * (vol / 1500 + 0.5);
      lungL.setAttribute('transform', 'translate(150 165) scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ') translate(-150 -165)');
      lungR.setAttribute('transform', 'translate(250 165) scale(' + sx.toFixed(4) + ' ' + sy.toFixed(4) + ') translate(-250 -165)');
      const cy = 196 + 44 * s;
      diaEl.setAttribute('d', 'M96 252 Q200 ' + cy.toFixed(1) + ' 304 252 L304 266 L96 266 Z');
      arrowEl.setAttribute('transform', inhale ? '' : 'rotate(180 200 14)');
      arrowEl.setAttribute('opacity', running ? '0.9' : '0');
      phaseEl.textContent = inhale ? 'دم' : 'بازدم';
      phaseEl.setAttribute('fill', inhale ? '#1d7a52' : '#3b82c4');

      const lungVol = FRC + vol * s;
      setText('phase', inhale ? 'دم (دیافراگم به پایین می‌آید)' : 'بازدم (دیافراگم به بالا برمی‌گردد)');
      setText('lung', fa(Math.round(lungVol / 10) * 10) + ' mL');
      setText('count', fa(Math.floor(cum)));

      /* نمودار */
      let d = '';
      for (let i = 0; i < hist.length; i++) {
        const x = 8 + (hist[i][0] - (clockT - GW)) / GW * 384;
        if (x < 8) continue;
        d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + gy(hist[i][1]).toFixed(1);
      }
      gTrace.setAttribute('d', d);
    }

    function updateInfo() {
      outRate.textContent = fa(rate);
      outVol.textContent = fa(vol) + ' mL';
      setText('rate', fa(rate));
      setText('vol', fa(vol) + ' mL');
      setText('mv', fa(rate * vol / 1000, 1) + ' لیتر در دقیقه');
      setText('cycle', fa(60 / rate, 1) + ' ثانیه');
      setText('msg', describe());
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      clockT += dt;
      cum += dt * rate / 60;
      const p = cum - Math.floor(cum);
      hist.push([clockT, FRC + vol * wave(p)]);
      while (hist.length > 2 && hist[1][0] < clockT - GW - 0.2) hist.shift();
      update();
      return true;
    }, function () {
      running = false;
      ctx.setRunning(false);
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function setValues(r, v) {
      rate = clamp(Math.round(r), 8, 40);
      vol = clamp(Math.round(v / 50) * 50, 300, 1500);
      slRate.value = String(rate);
      slVol.value = String(vol);
      updateInfo();
      update();
    }

    slRate.addEventListener('input', function () { setValues(Number(slRate.value), vol); });
    slVol.addEventListener('input', function () { setValues(rate, Number(slVol.value)); });
    controls.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-rate]');
      if (btn) setValues(Number(btn.dataset.rate), Number(btn.dataset.vol));
    });

    updateInfo();
    update();
    ctx.setRunning(false);

    return {
      start: function () { running = true; ctx.setRunning(true); loop.start(); update(); },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); update(); },
      reset: function () {
        running = false;
        loop.stop();
        cum = 0;
        clockT = 0;
        hist = [];
        setValues(DEFAULT_RATE, DEFAULT_VOL);
        ctx.setRunning(false);
      },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  /* ==========================================================
     ۳) زمان واکنش
     ========================================================== */
  function createReactionSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;
    const MAX_ATTEMPTS = 10;

    let mode = 'visual';
    let state = 'idle';       // idle | waiting | go | early | result
    let timer = 0;
    let t0 = 0;
    let attempts = [];        // { ms, mode }
    let earlies = 0;
    let lastHandled = 0;
    let audioCtx = null;

    stage.classList.add('stage-reaction');
    stage.innerHTML =
      '<button type="button" class="rt-pad" id="rt-pad" data-state="idle">' +
      '<span class="rt-title" data-el="title"></span><span class="rt-sub" data-el="sub"></span></button>';

    controls.innerHTML =
      '<div class="control">' +
      '<label for="rt-mode">نوع محرک</label>' +
      '<select id="rt-mode"><option value="visual">دیداری: صفحه سبز می‌شود</option><option value="audio">شنیداری: صدای بوق می‌آید</option></select>' +
      '</div>' +
      '<p class="control-hint">روی صفحهٔ بزرگ کلیک کنید (یا کلید Space) تا دور شروع شود. وقتی محرک آمد، هرچه سریع‌تر دوباره کلیک کنید. اگر زودتر کلیک کنید، دور باطل می‌شود.</p>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">آخرین زمان</span><strong data-r="last"></strong></div>' +
      '<div class="metric"><span class="metric-label">میانگین</span><strong data-r="avg"></strong></div>' +
      '<div class="metric"><span class="metric-label">بهترین زمان</span><strong data-r="best"></strong></div>' +
      '<div class="metric"><span class="metric-label">کلیک زودهنگام</span><strong data-r="early"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">میانگین به تفکیک نوع محرک</span><strong data-r="split"></strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<div class="records"><h3>دورهای شما</h3><ul class="rt-list" data-r="list"></ul></div>' +
      '<p class="notice">نتیجه به تمرکز، خستگی و تأخیر دستگاه شما بستگی دارد و ابزار اندازه‌گیری سلامت یا توانایی نیست.</p>';

    const pad = stage.querySelector('#rt-pad');
    const titleEl = stage.querySelector('[data-el="title"]');
    const subEl = stage.querySelector('[data-el="sub"]');
    const modeSel = controls.querySelector('#rt-mode');
    const R = {};
    ['last', 'avg', 'best', 'early', 'split', 'msg', 'list'].forEach(function (k) {
      R[k] = results.querySelector('[data-r="' + k + '"]');
    });

    function avgOf(list) {
      return list.length ? list.reduce(function (s, a) { return s + a.ms; }, 0) / list.length : null;
    }
    function fmt(ms) { return ms === null ? '—' : fa(Math.round(ms)) + ' ms'; }

    function rating(ms) {
      if (ms < 200) return 'بسیار سریع! (کمتر از ۲۰۰ میلی‌ثانیه)';
      if (ms <= 300) return 'در محدودهٔ معمول: حدود ۲۰۰ تا ۳۰۰ میلی‌ثانیه.';
      if (ms <= 450) return 'کمی بیشتر از معمول؛ تمرکز بیشتر یا چند دور دیگر کمک می‌کند.';
      return 'زمان نسبتاً زیاد است. شاید حواستان پرت شده باشد؛ دوباره امتحان کنید.';
    }

    function renderResults(extraMsg) {
      const last = attempts.length ? attempts[attempts.length - 1] : null;
      R.last.textContent = last ? fmt(last.ms) : '—';
      R.avg.textContent = fmt(avgOf(attempts));
      R.best.textContent = attempts.length ? fmt(Math.min.apply(null, attempts.map(function (a) { return a.ms; }))) : '—';
      R.early.textContent = fa(earlies);
      const v = attempts.filter(function (a) { return a.mode === 'visual'; });
      const a = attempts.filter(function (x) { return x.mode === 'audio'; });
      R.split.textContent = 'نور: ' + fmt(avgOf(v)) + '  |  صدا: ' + fmt(avgOf(a));
      R.msg.textContent = extraMsg || (last ? rating(last.ms) : 'هنوز دوری انجام نشده است.');
      R.list.innerHTML = attempts.length ? attempts.map(function (x, i) {
        const w = clamp(x.ms / 600 * 100, 4, 100);
        return '<li><span class="rt-n">' + fa(i + 1) + '</span><span class="rt-kind">' + (x.mode === 'audio' ? 'صدا' : 'نور') +
          '</span><span class="rt-bar"><i style="width:' + w.toFixed(0) + '%"></i></span><span class="rt-ms">' + fa(Math.round(x.ms)) + '</span></li>';
      }).join('') : '<li class="empty-row">هنوز دوری ثبت نشده است.</li>';
    }

    function setPad(st, title, sub) {
      state = st;
      pad.dataset.state = (st === 'go' && mode === 'audio') ? 'go-audio' : st;
      titleEl.textContent = title;
      subEl.textContent = sub;
      ctx.setRunning(st === 'waiting' || st === 'go');
    }

    function beep() {
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return;
        if (!audioCtx) audioCtx = new AC();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.value = 0.15;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
      } catch (err) {
        console.error('BioLab (صدا):', err);
      }
    }

    function startRound() {
      clearTimeout(timer);
      if (mode === 'audio') {
        // ساخت صدا باید پس از کنش کاربر باشد؛ این‌جا آماده می‌شود
        try {
          const AC = global.AudioContext || global.webkitAudioContext;
          if (AC && !audioCtx) audioCtx = new AC();
          if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        } catch (err) { console.error(err); }
        setPad('waiting', 'منتظر صدا باشید…', 'با شنیدن بوق، سریع کلیک کنید');
      } else {
        setPad('waiting', 'صبر کنید…', 'تا صفحه سبز شود کلیک نکنید');
      }
      timer = setTimeout(function () {
        if (mode === 'audio') {
          beep();
          setPad('go', 'الان!', 'کلیک کنید');
        } else {
          setPad('go', 'الان کلیک کنید!', '');
        }
        t0 = performance.now();
      }, 1500 + Math.random() * 3000);
    }

    function respond() {
      const stamp = performance.now();
      if (state === 'waiting') {
        clearTimeout(timer);
        earlies++;
        setPad('early', 'زود بود!', 'برای دور جدید دوباره کلیک کنید');
        renderResults('پیش از محرک کلیک کردید و دور باطل شد.');
      } else if (state === 'go') {
        const ms = stamp - t0;
        attempts.push({ ms: ms, mode: mode });
        if (attempts.length > MAX_ATTEMPTS) attempts.shift();
        setPad('result', fa(Math.round(ms)) + ' میلی‌ثانیه', 'برای دور بعد کلیک کنید');
        renderResults();
      } else {
        startRound();
      }
    }

    /* برای دقت بیشتر از pointerdown و keydown استفاده می‌شود؛ click فقط برای فناوری‌های کمکی است */
    pad.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      lastHandled = performance.now();
      respond();
    });
    pad.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        lastHandled = performance.now();
        respond();
      }
    });
    pad.addEventListener('click', function () {
      if (performance.now() - lastHandled < 400) return;
      respond();
    });
    modeSel.addEventListener('change', function () {
      mode = modeSel.value;
      clearTimeout(timer);
      setPad('idle', 'آماده‌اید؟', mode === 'audio' ? 'برای شروع کلیک کنید و منتظر صدا باشید' : 'برای شروع اینجا کلیک کنید');
    });

    setPad('idle', 'آماده‌اید؟', 'برای شروع اینجا کلیک کنید');
    renderResults();

    return {
      start: function () { startRound(); },
      stop: function () {
        clearTimeout(timer);
        setPad('idle', 'دور متوقف شد', 'برای شروع دوباره کلیک کنید');
      },
      reset: function () {
        clearTimeout(timer);
        attempts = [];
        earlies = 0;
        setPad('idle', 'آماده‌اید؟', 'برای شروع اینجا کلیک کنید');
        renderResults();
      },
      destroy: function () {
        clearTimeout(timer);
        try { if (audioCtx && audioCtx.close) audioCtx.close(); } catch (err) { /* بی‌اهمیت */ }
      }
    };
  }

  /* ==========================================================
     ۴) آنزیم بزاق و تجزیهٔ نشاسته (اثر دما)
     ========================================================== */
  function createEnzymeSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;
    const DURATION = 10;        // دقیقه
    const SEC_PER_MIN = 0.9;    // هر دقیقهٔ آزمایش چند ثانیهٔ واقعی طول بکشد
    const K = 0.4;              // ثابت سرعت (۱/دقیقه) در دمای بهینه
    const MAX_ROWS = 8;
    const GX0 = 40, GX1 = 380, GY0 = 14, GY1 = 120;

    let temp = 37;
    let agent = 'saliva';
    let tmin = 0;
    let S = 1;                  // کسر نشاستهٔ باقی‌مانده
    let denatured = false;
    let running = false;
    let hist = [[0, 1]];
    let rows = [];

    function activity() {
      if (agent !== 'saliva' || denatured) return 0;
      if (temp <= 37) return Math.exp(-Math.pow((37 - temp) / 20, 2));
      return Math.exp(-Math.pow((temp - 37) / 8, 2));
    }
    function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
    function mix(a, b, t) {
      const x = hex(a), y = hex(b);
      return 'rgb(' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); }).join(',') + ')';
    }
    function iodineColor(s) {
      return s >= 0.5 ? mix('#6b3f8f', '#1b1f4d', (s - 0.5) / 0.5) : mix('#c98a2b', '#6b3f8f', s / 0.5);
    }
    function colorName(s) {
      if (s > 0.75) return 'آبی تیره، تقریباً سیاه (نشاسته زیاد)';
      if (s > 0.45) return 'آبی–بنفش (نشاسته متوسط)';
      if (s > 0.2) return 'بنفش–قهوه‌ای (نشاستهٔ کم)';
      return 'قهوه‌ای–نارنجی، رنگ خود ید (نشاسته تقریباً تمام شده)';
    }
    const gx = function (m) { return GX0 + m / DURATION * (GX1 - GX0); };
    const gy = function (s) { return GY1 - s * (GY1 - GY0); };

    stage.innerHTML =
      '<div class="enzyme-stage">' +
      '<svg class="enz-svg" viewBox="0 0 400 262" role="img" aria-label="لولهٔ آزمایش در حمام آب با دماسنج؛ رنگ محلول ید نشان‌دهندهٔ مقدار نشاسته است">' +
      '<path d="M60 70 L60 224 Q60 234 70 234 L240 234 Q250 234 250 224 L250 70" fill="none" stroke="#6b8a99" stroke-width="4" stroke-linecap="round"/>' +
      '<rect data-el="water" x="63" y="108" width="184" height="124" rx="6" opacity="0.55"/>' +
      '<path d="M137 38 L137 172 Q137 206 155 206 Q173 206 173 172 L173 38" fill="#fff" fill-opacity="0.5" stroke="#8aa0a8" stroke-width="3"/>' +
      '<path data-el="liquid" d="M140 88 L140 170 Q140 203 155 203 Q170 203 170 170 L170 88 Z"/>' +
      '<rect x="294" y="52" width="12" height="150" rx="6" fill="#fff" stroke="#8aa0a8" stroke-width="3"/>' +
      '<circle cx="300" cy="206" r="13" fill="#e5484d" stroke="#8aa0a8" stroke-width="3"/>' +
      '<rect data-el="merc" x="297" y="150" width="6" height="56" fill="#e5484d"/>' +
      '<text class="e-label" x="155" y="26" text-anchor="middle">لولهٔ آزمایش</text>' +
      '<text class="e-label" x="155" y="254" text-anchor="middle">حمام آب</text>' +
      '<text data-el="temp" class="e-temp" direction="ltr" x="300" y="34" text-anchor="middle"></text>' +
      '</svg>' +
      '<svg class="enz-graph" viewBox="-8 0 416 158" role="img" aria-label="نمودار مقدار نشاسته باقی‌مانده نسبت به زمان">' +
      '<path d="M' + GX0 + ' ' + GY0 + 'V' + GY1 + 'H' + GX1 + '" fill="none" stroke="#9aa9a2" stroke-width="2"/>' +
      '<path data-el="gtrace" fill="none" stroke="#3b82c4" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle data-el="gdot" r="5" fill="#1d7a52" stroke="#fff" stroke-width="2"/>' +
      '<g class="e-tick" text-anchor="middle">' +
      '<text x="' + gx(0) + '" y="136">' + fa(0) + '</text><text x="' + gx(5) + '" y="136">' + fa(5) + '</text><text x="' + gx(10) + '" y="136">' + fa(10) + '</text>' +
      '<text x="210" y="152">زمان (دقیقه)</text>' +
      '<text x="34" y="' + (gy(1) + 4) + '" text-anchor="end">' + fa(100) + '</text>' +
      '<text x="34" y="' + (gy(0.5) + 4) + '" text-anchor="end">' + fa(50) + '</text>' +
      '<text x="34" y="' + (gy(0) + 4) + '" text-anchor="end">' + fa(0) + '</text>' +
      '<text x="12" y="67" transform="rotate(-90 12 67)">نشاستهٔ باقی‌مانده (٪)</text>' +
      '</g></svg></div>';

    const q = function (sel) { return stage.querySelector(sel); };
    const waterEl = q('[data-el="water"]');
    const liquidEl = q('[data-el="liquid"]');
    const mercEl = q('[data-el="merc"]');
    const tempEl = q('[data-el="temp"]');
    const gTrace = q('[data-el="gtrace"]');
    const gDot = q('[data-el="gdot"]');

    controls.innerHTML =
      '<div class="control">' +
      '<label for="temp-range">دمای حمام آب: <output id="temp-out" for="temp-range"></output></label>' +
      '<div class="range-row"><span>' + fa(0) + '</span><input type="range" id="temp-range" min="0" max="100" step="1" value="37" aria-label="دمای حمام آب"><span>' + fa(100) + '</span></div>' +
      '</div>' +
      '<div class="control-row" role="group" aria-label="دماهای آماده">' +
      '<button type="button" class="btn btn-soft btn-sm" data-temp="4">یخچال (۴)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-temp="25">اتاق (۲۵)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-temp="37">بدن (۳۷)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-temp="100">جوش (۱۰۰)</button>' +
      '</div>' +
      '<div class="control">' +
      '<label for="agent">مادهٔ افزوده‌شده به نشاسته</label>' +
      '<select id="agent"><option value="saliva">بزاق (دارای آنزیم آمیلاز)</option><option value="water">آب مقطر (آزمایش شاهد)</option></select>' +
      '</div>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">زمان آزمایش</span><strong data-r="time"></strong></div>' +
      '<div class="metric"><span class="metric-label">دما</span><strong data-r="temp"></strong></div>' +
      '<div class="metric"><span class="metric-label">فعالیت آنزیم (نسبی)</span><strong data-r="act"></strong></div>' +
      '<div class="metric"><span class="metric-label">نشاستهٔ باقی‌مانده</span><strong data-r="starch"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">رنگ آزمایش ید</span><strong data-r="color"></strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<div class="records"><h3>جدول نتایج دورهای کامل</h3>' +
      '<div class="table-wrap"><table><thead><tr><th>#</th><th>ماده</th><th>دما</th><th>نشاسته پس از ۱۰ دقیقه</th></tr></thead><tbody data-r="rows"></tbody></table></div></div>' +
      '<p class="notice">مدل ساده‌شده است؛ دمای بهینه و سرعت واقعی به نوع آنزیم، اسیدیته و غلظت بستگی دارد.</p>';

    const slider = controls.querySelector('#temp-range');
    const tempOut = controls.querySelector('#temp-out');
    const agentSel = controls.querySelector('#agent');
    const R = {};
    ['time', 'temp', 'act', 'starch', 'color', 'msg', 'rows'].forEach(function (k) {
      R[k] = results.querySelector('[data-r="' + k + '"]');
    });

    function message() {
      if (agent === 'water') return 'در لولهٔ شاهد آنزیمی وجود ندارد؛ نشاسته تجزیه نمی‌شود و رنگ ید تغییر نمی‌کند.';
      if (denatured) return 'دمای بالا ساختار آنزیم را تخریب (واسرشته) کرده است؛ حتی با کاهش دما دیگر کار نمی‌کند.';
      if (temp >= 55) return 'این دما برای آنزیم خطرناک است و با شروع واکنش آنزیم واسرشته می‌شود.';
      if (S < 0.05) return 'نشاسته تقریباً به‌طور کامل تجزیه شده است.';
      if (temp <= 10) return 'در دمای کم، حرکت مولکول‌ها کند است و آنزیم بسیار آهسته کار می‌کند.';
      if (temp >= 30 && temp <= 42) return 'نزدیک به دمای بدن، آنزیم بهترین کارایی را دارد و نشاسته سریع تجزیه می‌شود.';
      return 'آنزیم در این دما کار می‌کند اما به‌اندازهٔ دمای بدن سریع نیست.';
    }

    function render() {
      const act = activity();
      waterEl.setAttribute('fill', mix('#bfe3f5', '#f7b99a', temp / 100));
      liquidEl.setAttribute('fill', iodineColor(S));
      const h = 4 + 146 * (temp / 100);
      mercEl.setAttribute('y', (206 - h).toFixed(1));
      mercEl.setAttribute('height', h.toFixed(1));
      tempEl.textContent = fa(temp) + ' °C';
      tempOut.textContent = fa(temp) + ' °C';

      R.time.textContent = fa(tmin, 1) + ' از ' + fa(DURATION) + ' دقیقه';
      R.temp.textContent = fa(temp) + ' °C';
      R.act.textContent = agent === 'water' ? 'ندارد (شاهد)' : fa(Math.round(act * 100)) + '٪';
      R.starch.textContent = fa(Math.round(S * 100)) + '٪';
      R.color.textContent = colorName(S);
      R.msg.textContent = message();

      let d = '';
      hist.forEach(function (p, i) { d += (i ? 'L' : 'M') + gx(p[0]).toFixed(1) + ' ' + gy(p[1]).toFixed(1); });
      gTrace.setAttribute('d', d);
      gDot.setAttribute('cx', gx(tmin).toFixed(1));
      gDot.setAttribute('cy', gy(S).toFixed(1));
    }

    function renderRows() {
      R.rows.innerHTML = rows.length ? rows.map(function (r, i) {
        return '<tr><td>' + fa(i + 1) + '</td><td>' + (r.agent === 'saliva' ? 'بزاق' : 'آب (شاهد)') + '</td><td>' +
          fa(r.temp) + ' °C</td><td>' + fa(Math.round(r.S * 100)) + '٪</td></tr>';
      }).join('') : '<tr><td class="empty-row" colspan="4">هنوز دور کاملی انجام نشده است.</td></tr>';
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      const dm = dt / SEC_PER_MIN;
      if (agent === 'saliva' && temp >= 55) denatured = true;
      const step = Math.min(dm, DURATION - tmin);
      S *= Math.exp(-K * activity() * step);
      tmin += step;
      hist.push([tmin, S]);
      render();
      if (tmin >= DURATION - 1e-9) {
        running = false;
        ctx.setRunning(false);
        rows.push({ agent: agent, temp: temp, S: S });
        if (rows.length > MAX_ROWS) rows.shift();
        renderRows();
        ctx.notify('آزمایش ۱۰ دقیقه‌ای کامل شد.');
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
      tmin = 0;
      S = 1;
      denatured = false;
      hist = [[0, 1]];
      ctx.setRunning(false);
      render();
    }

    slider.addEventListener('input', function () { temp = Number(slider.value); render(); });
    controls.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-temp]');
      if (btn) { temp = Number(btn.dataset.temp); slider.value = String(temp); render(); }
    });
    agentSel.addEventListener('change', function () { agent = agentSel.value; resetRun(); });

    renderRows();
    render();
    ctx.setRunning(false);

    return {
      start: function () {
        if (tmin >= DURATION - 1e-9) resetRun();
        running = true;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () { running = false; loop.stop(); ctx.setRunning(false); },
      reset: function () {
        rows = [];
        renderRows();
        temp = 37;
        slider.value = '37';
        resetRun();
      },
      destroy: function () { running = false; loop.stop(); }
    };
  }

  B.registerSimulation('nerve-impulse', createNeuronSimulation);
  B.registerSimulation('breathing', createBreathingSimulation);
  B.registerSimulation('reaction-time', createReactionSimulation);
  B.registerSimulation('enzyme', createEnzymeSimulation);
})(window);
