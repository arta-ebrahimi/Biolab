/* ==========================================================
   BioLab – simulations.js
   شبیه‌سازی‌های تعاملی. هر شبیه‌سازی یک تابع سازنده است که
   با BioLab.registerSimulation(id, factory) ثبت می‌شود.

   قرارداد هر شبیه‌سازی:
     factory(ctx) ← ctx شامل:
        ctx.stage      عنصر صحنه (نمایش گرافیکی)
        ctx.controls   عنصر کنترل‌ها (اسلایدر، دکمه‌های اضافی)
        ctx.results    عنصر نتایج زنده
        ctx.setRunning(bool)  اعلام وضعیت «در حال اجرا» برای دکمه شروع/توقف
        ctx.notify(msg)       نمایش پیام کوتاه به کاربر
     مقدار بازگشتی: { start(), stop(), reset(), destroy() }
   ========================================================== */
(function (global) {
  'use strict';

  const BioLab = global.BioLab;
  if (!BioLab) {
    console.error('BioLab: ابتدا باید experiments.js بارگذاری شود.');
    return;
  }
  const fa = BioLab.fa;

  /* ---------- ثبت شبیه‌سازی‌ها ---------- */
  const registry = {};
  BioLab.registerSimulation = function (id, factory) {
    if (typeof factory !== 'function') throw new Error('شبیه‌سازی «' + id + '» باید یک تابع باشد.');
    registry[id] = factory;
  };
  BioLab.getSimulation = function (id) { return registry[id] || null; };

  /* ---------- ابزارهای کمکی مشترک ---------- */
  const clamp = function (v, min, max) { return Math.min(max, Math.max(min, v)); };
  const bump = function (x, center, width) { return Math.exp(-Math.pow((x - center) / width, 2)); };
  const easeInOut = function (t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };

  /**
   * حلقه انیمیشن مبتنی بر requestAnimationFrame.
   * تابع step(dt) زمان سپری‌شده را به ثانیه می‌گیرد؛ اگر false برگرداند حلقه متوقف می‌شود.
   * خطاها گرفته می‌شوند تا صفحه از کار نیفتد.
   */
  function createLoop(step, onError) {
    let id = 0;
    let last = 0;
    let active = false;

    function frame(now) {
      if (!active) return;
      const dt = Math.min(0.1, (now - last) / 1000 || 0);
      last = now;
      let keepGoing = true;
      try {
        keepGoing = step(dt) !== false;
      } catch (err) {
        active = false;
        console.error('BioLab (حلقه انیمیشن):', err);
        if (onError) onError(err);
        return;
      }
      if (keepGoing) {
        id = requestAnimationFrame(frame);
      } else {
        active = false;
      }
    }

    return {
      start: function () {
        if (active) return;
        active = true;
        last = performance.now();
        id = requestAnimationFrame(frame);
      },
      stop: function () {
        active = false;
        cancelAnimationFrame(id);
      }
    };
  }

  /* ==========================================================
     شبیه‌سازی ۱: واکنش مردمک چشم (با نمودار و تأخیر واکنش)
     ========================================================== */
  function createPupilSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;
    const MAX_RECORDS = 8;
    const EYE_PATH = 'M30 170 Q200 0 370 170 Q200 340 30 170Z';
    const PUPIL_MIN_R = 14;   // مردمک تنگ (نور زیاد)
    const PUPIL_MAX_R = 46;   // مردمک گشاد (نور کم)
    const DIAM_MIN_MM = 2;    // قطر تقریبی در نور زیاد
    const DIAM_MAX_MM = 8;    // قطر تقریبی در نور کم
    const LATENCY = 0.25;     // تأخیر واکنش مردمک (ثانیه، تقریبی)
    const CX0 = 44, CX1 = 284, CY0 = 12, CY1 = 132; // ابعاد نمودار

    /* منحنی S شکل: نزدیک به رفتار واقعی مردمک (نرمال‌شده بین ۰ و ۱) */
    const sigmoid = function (x) { return 1 / (1 + Math.exp(8 * (x - 0.5))); };
    function openness(L) { return (sigmoid(L) - sigmoid(1)) / (sigmoid(0) - sigmoid(1)); }
    function pupilRadius(L) { return PUPIL_MIN_R + (PUPIL_MAX_R - PUPIL_MIN_R) * openness(L); }
    function pupilDiameterMm(L) { return DIAM_MIN_MM + (DIAM_MAX_MM - DIAM_MIN_MM) * openness(L); }
    const chartX = function (L) { return CX0 + (CX1 - CX0) * L; };
    const chartY = function (d) { return CY0 + (DIAM_MAX_MM - d) / (DIAM_MAX_MM - DIAM_MIN_MM) * (CY1 - CY0); };

    let target = 0.5;      // شدت نور انتخاب‌شده (۰ تا ۱)
    let lightShown = 0.5;  // نور نمایش‌داده‌شده در صحنه (تقریباً فوری)
    let pupilLight = 0.5;  // نوری که مردمک به آن پاسخ داده (با تأخیر)
    let now = 0;
    let history = [];
    let auto = false;
    let phase = 0;
    let records = [];
    let looping = false;

    /* --- ساخت صحنه --- */
    stage.innerHTML =
      '<svg class="eye-svg" viewBox="0 0 400 300" role="img" aria-label="مدل گرافیکی چشم که اندازه مردمک آن با شدت نور تغییر می‌کند">' +
      '<defs>' +
      '<radialGradient id="iris-grad" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0" stop-color="#8fd3b2"/><stop offset="0.6" stop-color="#2f9e6e"/><stop offset="1" stop-color="#1b5c43"/>' +
      '</radialGradient>' +
      '<clipPath id="eye-clip"><path d="' + EYE_PATH + '"/></clipPath>' +
      '</defs>' +
      '<g data-el="sun">' +
      '<g data-el="rays" stroke="#f2a93b" stroke-width="4" stroke-linecap="round"></g>' +
      '<circle data-el="sun-core" cx="200" cy="42" r="12" fill="#f7c948"/>' +
      '</g>' +
      '<path d="' + EYE_PATH + '" fill="#ffffff"/>' +
      '<g clip-path="url(#eye-clip)">' +
      '<circle cx="200" cy="170" r="72" fill="url(#iris-grad)"/>' +
      '<g data-el="iris-lines" stroke="#ffffff" stroke-opacity="0.2" stroke-width="2"></g>' +
      '<circle data-el="pupil" cx="200" cy="170" r="30" fill="#0b1210"/>' +
      '<circle cx="176" cy="146" r="10" fill="#ffffff" fill-opacity="0.85"/>' +
      '</g>' +
      '<path d="' + EYE_PATH + '" fill="none" stroke="#124e35" stroke-width="5" stroke-linejoin="round"/>' +
      '</svg>';

    const pupilEl = stage.querySelector('[data-el="pupil"]');
    const raysEl = stage.querySelector('[data-el="rays"]');
    const sunEl = stage.querySelector('[data-el="sun"]');
    const sunCoreEl = stage.querySelector('[data-el="sun-core"]');
    const irisLinesEl = stage.querySelector('[data-el="iris-lines"]');

    /* بافت عنبیه: خطوط شعاعی */
    (function buildIrisLines() {
      const NS = 'http://www.w3.org/2000/svg';
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', (200 + Math.cos(a) * 48).toFixed(1));
        line.setAttribute('y1', (170 + Math.sin(a) * 48).toFixed(1));
        line.setAttribute('x2', (200 + Math.cos(a) * 71).toFixed(1));
        line.setAttribute('y2', (170 + Math.sin(a) * 71).toFixed(1));
        irisLinesEl.appendChild(line);
      }
      for (let i = 0; i < 8; i++) {
        raysEl.appendChild(document.createElementNS(NS, 'line'));
      }
    })();
    const rayLines = raysEl.querySelectorAll('line');

    controls.innerHTML =
      '<div class="control">' +
      '<label for="light-range">شدت نور: <output id="light-out" for="light-range">۵۰٪</output></label>' +
      '<div class="range-row"><span>تاریک</span>' +
      '<input type="range" id="light-range" min="0" max="100" step="1" value="50" aria-label="شدت نور">' +
      '<span>روشن</span></div>' +
      '</div>' +
      '<div class="control-row" role="group" aria-label="حالت‌های آماده نور">' +
      '<button type="button" class="btn btn-soft btn-sm" data-light="0">اتاق تاریک</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-light="40">نور ملایم</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-light="100">نور شدید</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-act="flash">' + BioLab.icon('sun') + ' ناگهان نور بتابان</button>' +
      '</div>' +
      '<div class="control-row">' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="record">' + BioLab.icon('plus') + ' ثبت نتیجه در جدول</button>' +
      '</div>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">شدت نور</span><strong data-r="light"></strong></div>' +
      '<div class="metric"><span class="metric-label">قطر تقریبی مردمک</span><strong data-r="diam"></strong></div>' +
      '<div class="metric"><span class="metric-label">وضعیت مردمک</span><strong data-r="state"></strong></div>' +
      '<div class="metric"><span class="metric-label">تأخیر واکنش (تقریبی)</span><strong>' + fa(LATENCY, 2) + ' ثانیه</strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<div class="chart-box"><h3>نمودار: قطر مردمک و شدت نور</h3>' +
      '<svg class="chart-svg" viewBox="0 0 300 172" role="img" aria-label="نمودار نزولی قطر مردمک نسبت به شدت نور">' +
      '<path d="M' + CX0 + ' ' + CY0 + ' V' + CY1 + ' H' + CX1 + '" fill="none" stroke="#9aa9a2" stroke-width="2"/>' +
      '<path data-el="curve" fill="none" stroke="#3b82c4" stroke-width="3" stroke-linecap="round"/>' +
      '<g data-el="dots" fill="#e0932c" stroke="#fff" stroke-width="1.5"></g>' +
      '<circle data-el="marker" r="6" fill="#1d7a52" stroke="#fff" stroke-width="2"/>' +
      '<g class="chart-text" text-anchor="middle">' +
      '<text x="' + chartX(0) + '" y="148">' + fa(0) + '</text>' +
      '<text x="' + chartX(0.5) + '" y="148">' + fa(50) + '</text>' +
      '<text x="' + chartX(1) + '" y="148">' + fa(100) + '</text>' +
      '<text x="164" y="166">شدت نور (٪)</text>' +
      '<text x="38" y="' + (chartY(8) + 4) + '" text-anchor="end">' + fa(8) + '</text>' +
      '<text x="38" y="' + (chartY(5) + 4) + '" text-anchor="end">' + fa(5) + '</text>' +
      '<text x="38" y="' + (chartY(2) + 4) + '" text-anchor="end">' + fa(2) + '</text>' +
      '<text x="12" y="72" transform="rotate(-90 12 72)">قطر مردمک (mm)</text>' +
      '</g></svg>' +
      '<p class="control-hint">نقطهٔ سبز وضعیت فعلی است. هنگام تغییر ناگهانی نور، نقطه از منحنی فاصله می‌گیرد؛ چون مردمک با تأخیر واکنش نشان می‌دهد. نقطه‌های نارنجی مشاهدات ثبت‌شده‌اند.</p></div>' +
      '<div class="records">' +
      '<h3>جدول مشاهدات</h3>' +
      '<div class="table-wrap"><table>' +
      '<thead><tr><th>#</th><th>نور</th><th>قطر مردمک</th><th>وضعیت</th></tr></thead>' +
      '<tbody data-r="rows"></tbody></table></div>' +
      '<div class="control-row" style="margin-top:.6rem">' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="clear">' + BioLab.icon('trash') + ' پاک کردن جدول</button>' +
      '</div></div>';

    const slider = controls.querySelector('#light-range');
    const lightOut = controls.querySelector('#light-out');
    const rLight = results.querySelector('[data-r="light"]');
    const rDiam = results.querySelector('[data-r="diam"]');
    const rState = results.querySelector('[data-r="state"]');
    const rMsg = results.querySelector('[data-r="msg"]');
    const rRows = results.querySelector('[data-r="rows"]');
    const curveEl = results.querySelector('[data-el="curve"]');
    const dotsEl = results.querySelector('[data-el="dots"]');
    const markerEl = results.querySelector('[data-el="marker"]');

    /* رسم منحنی نظری نمودار */
    (function drawCurve() {
      let d = '';
      for (let i = 0; i <= 50; i++) {
        const L = i / 50;
        d += (i ? 'L' : 'M') + chartX(L).toFixed(1) + ' ' + chartY(pupilDiameterMm(L)).toFixed(1);
      }
      curveEl.setAttribute('d', d);
    })();

    function describe(Lp) {
      const d = pupilDiameterMm(Lp);
      let out;
      if (d >= 6) {
        out = { state: 'گشاد (باز)', msg: 'نور کم است؛ ماهیچه‌های شعاعی عنبیه جمع می‌شوند و مردمک باز می‌شود تا نور بیشتری جذب شود.' };
      } else if (d > 3.5) {
        out = { state: 'متوسط', msg: 'نور در حد متوسط است و مردمک اندازه‌ای میان تنگ و گشاد دارد.' };
      } else {
        out = { state: 'تنگ (بسته)', msg: 'نور زیاد است. ماهیچه‌های حلقوی عنبیه منقبض می‌شوند و مردمک تنگ می‌شود تا نور کمتری وارد چشم شود.' };
      }
      if (Math.abs(target - pupilLight) > 0.04) {
        out.msg = 'مردمک در حال واکنش به تغییر نور است… ' + out.msg;
      }
      return out;
    }

    /* --- رسم هر فریم --- */
    function render() {
      const Ls = clamp(lightShown, 0, 1);
      const Lp = clamp(pupilLight, 0, 1);
      pupilEl.setAttribute('r', pupilRadius(Lp).toFixed(2));

      // رنگ پس‌زمینه صحنه: از اتاق تاریک تا نور روشن
      stage.style.background = 'hsl(150 18% ' + (10 + 84 * Ls).toFixed(1) + '%)';

      // خورشید و پرتوها
      const coreR = 8 + 8 * Ls;
      sunCoreEl.setAttribute('r', coreR.toFixed(1));
      sunEl.setAttribute('opacity', (0.3 + 0.7 * Ls).toFixed(2));
      rayLines.forEach(function (line, i) {
        const a = (i / 8) * Math.PI * 2;
        const r1 = coreR + 6;
        const r2 = r1 + 4 + 12 * Ls;
        line.setAttribute('x1', (200 + Math.cos(a) * r1).toFixed(1));
        line.setAttribute('y1', (42 + Math.sin(a) * r1).toFixed(1));
        line.setAttribute('x2', (200 + Math.cos(a) * r2).toFixed(1));
        line.setAttribute('y2', (42 + Math.sin(a) * r2).toFixed(1));
      });

      // نشانگر نمودار
      markerEl.setAttribute('cx', chartX(Ls).toFixed(1));
      markerEl.setAttribute('cy', chartY(pupilDiameterMm(Lp)).toFixed(1));

      // نتایج زنده
      const d = describe(Lp);
      rLight.textContent = fa(Math.round(Ls * 100)) + '٪';
      rDiam.textContent = fa(pupilDiameterMm(Lp), 1) + ' میلی‌متر';
      if (rState.textContent !== d.state) rState.textContent = d.state;
      if (rMsg.textContent !== d.msg) rMsg.textContent = d.msg;
    }

    function renderTable() {
      if (!records.length) {
        rRows.innerHTML = '<tr><td class="empty-row" colspan="4">هنوز مشاهده‌ای ثبت نشده است.</td></tr>';
      } else {
        rRows.innerHTML = records.map(function (r, i) {
          return '<tr><td>' + fa(i + 1) + '</td><td>' + fa(r.light) + '٪</td><td>' +
            fa(r.diam, 1) + ' mm</td><td>' + r.state + '</td></tr>';
        }).join('');
      }
      dotsEl.innerHTML = records.map(function (r) {
        return '<circle cx="' + chartX(r.light / 100).toFixed(1) + '" cy="' + chartY(r.diam).toFixed(1) + '" r="4.5"/>';
      }).join('');
    }

    /* --- حلقه انیمیشن: فقط وقتی لازم است اجرا می‌شود --- */
    const loop = createLoop(function (dt) {
      now += dt;
      if (auto) {
        phase += dt * (Math.PI * 2 / 10); // هر دور ۱۰ ثانیه
        target = 0.5 + 0.5 * Math.sin(phase);
        slider.value = String(Math.round(target * 100));
        lightOut.textContent = fa(Math.round(target * 100)) + '٪';
      }
      lightShown += (target - lightShown) * (1 - Math.exp(-dt * 14));
      history.push({ t: now, v: lightShown });
      const cutoff = now - LATENCY;
      while (history.length > 2 && history[1].t <= cutoff) history.shift();
      const lagged = history[0].v;
      pupilLight += (lagged - pupilLight) * (1 - Math.exp(-dt * 6));
      render();
      const busy = auto ||
        Math.abs(target - lightShown) > 0.0005 ||
        Math.abs(lagged - pupilLight) > 0.0005 ||
        Math.abs(history[history.length - 1].v - history[0].v) > 0.0005;
      if (!busy) looping = false;
      return busy;
    }, function () {
      auto = false;
      looping = false;
      ctx.setRunning(false);
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function kick() {
      if (looping) return;
      looping = true;
      history = [{ t: now - 1, v: lightShown }];
      loop.start();
    }

    function setLight(percent) {
      target = clamp(percent, 0, 100) / 100;
      slider.value = String(Math.round(target * 100));
      lightOut.textContent = fa(Math.round(target * 100)) + '٪';
      kick();
    }

    function userAdjusted() {
      if (auto) {
        auto = false;
        ctx.setRunning(false);
      }
    }

    /* --- رویدادها --- */
    slider.addEventListener('input', function () {
      userAdjusted();
      setLight(Number(slider.value));
    });

    controls.addEventListener('click', function (e) {
      const btn = e.target.closest('button');
      if (!btn) return;
      if (btn.dataset.light !== undefined) {
        userAdjusted();
        setLight(Number(btn.dataset.light));
      } else if (btn.dataset.act === 'flash') {
        userAdjusted();
        setLight(100);
        ctx.notify('نور ناگهان روشن شد؛ ببینید مردمک با کمی تأخیر تنگ می‌شود.');
      } else if (btn.dataset.act === 'record') {
        if (records.length >= MAX_RECORDS) {
          ctx.notify('حداکثر ' + fa(MAX_RECORDS) + ' مشاهده را می‌توان ثبت کرد. جدول را پاک کنید.');
          return;
        }
        const Lp = clamp(pupilLight, 0, 1);
        records.push({ light: Math.round(clamp(lightShown, 0, 1) * 100), diam: pupilDiameterMm(Lp), state: describe(Lp).state });
        renderTable();
        ctx.notify('مشاهده در جدول ثبت شد.');
      }
    });

    results.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-act="clear"]');
      if (!btn) return;
      records = [];
      renderTable();
    });

    /* --- مقداردهی اولیه --- */
    lightOut.textContent = fa(50) + '٪';
    render();
    renderTable();
    ctx.setRunning(false);

    return {
      start: function () {
        auto = true;
        phase = Math.asin(clamp(target * 2 - 1, -1, 1));
        ctx.setRunning(true);
        kick();
      },
      stop: function () {
        auto = false;
        ctx.setRunning(false);
      },
      reset: function () {
        auto = false;
        records = [];
        target = lightShown = pupilLight = 0.5;
        slider.value = '50';
        lightOut.textContent = fa(50) + '٪';
        history = [];
        render();
        renderTable();
        ctx.setRunning(false);
      },
      destroy: function () { loop.stop(); }
    };
  }

  /* ==========================================================
     شبیه‌سازی ۲: ضربان قلب (نمادین و آموزشی)، با نوار قلب نمادین و تمرین نبض‌گیری
     ========================================================== */
  function createHeartSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;
    const DEFAULT_BPM = 72;
    const ECG_WINDOW = 3;   // ثانیه
    const ECG_PTS = 200;
    const TAP_SECONDS = 15;

    let bpm = DEFAULT_BPM;
    let cum = 0;            // مجموع ضربان‌ها (بخش اعشاری = فاز ضربان)
    let clockT = 0;
    let samples = [];       // [زمان، cum]
    let running = false;
    let tap = { active: false, count: 0, endAt: 0, modelStart: 0, timer: 0 };

    stage.innerHTML =
      '<div class="heart-stage">' +
      '<svg class="heart-svg" viewBox="0 0 200 200" role="img" aria-label="مدل شماتیک و نمادین قلب در حال ضربان">' +
      '<defs><radialGradient id="heart-grad" cx="38%" cy="32%" r="80%">' +
      '<stop offset="0" stop-color="#f58a8e"/><stop offset="1" stop-color="#d63b43"/></radialGradient></defs>' +
      '<circle data-el="ring" cx="100" cy="102" r="60" fill="none" stroke="#e5484d" stroke-width="3" opacity="0"/>' +
      '<g data-el="pulse"><g transform="translate(20 24) scale(1.6)">' +
      '<path d="M50 90C18 66 4 48 4 31C4 17 15 8 28 8C38 8 46 13 50 21C54 13 62 8 72 8C85 8 96 17 96 31C96 48 82 66 50 90Z" fill="url(#heart-grad)"/>' +
      '<path d="M18 30C18 21 25 16 33 17" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="4" stroke-linecap="round"/>' +
      '</g></g></svg>' +
      '<div class="bpm-badge"><strong data-el="badge"></strong><span>ضربان در دقیقه</span></div>' +
      '<svg class="ecg-svg" viewBox="0 0 400 90" role="img" aria-label="نوار نمادین قلب که با آهنگ ضربان کشیده می‌شود">' +
      '<path data-el="ecg-grid" fill="none" stroke="#f3c9cc" stroke-width="1"/>' +
      '<path data-el="ecg" fill="none" stroke="#c0262d" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>' +
      '</svg>' +
      '<p class="stage-label">مدل شماتیک و نمادین؛ نمایش واقعی قلب یا نوار قلب انسان نیست</p>' +
      '</div>';

    const pulseEl = stage.querySelector('[data-el="pulse"]');
    const ringEl = stage.querySelector('[data-el="ring"]');
    const badgeEl = stage.querySelector('[data-el="badge"]');
    const ecgEl = stage.querySelector('[data-el="ecg"]');

    (function drawGrid() {
      let d = '';
      for (let x = 0; x <= 400; x += 20) d += 'M' + x + ' 0V90';
      for (let y = 0; y <= 90; y += 18) d += 'M0 ' + y + 'H400';
      stage.querySelector('[data-el="ecg-grid"]').setAttribute('d', d);
    })();

    controls.innerHTML =
      '<div class="control">' +
      '<label for="bpm-range">تعداد ضربان در دقیقه: <output id="bpm-out" for="bpm-range"></output></label>' +
      '<div class="range-row"><span>۴۰</span>' +
      '<input type="range" id="bpm-range" min="40" max="180" step="1" value="' + DEFAULT_BPM + '" aria-label="تعداد ضربان در دقیقه">' +
      '<span>۱۸۰</span></div>' +
      '</div>' +
      '<div class="control-row" role="group" aria-label="حالت‌های آماده">' +
      '<button type="button" class="btn btn-soft btn-sm" data-bpm="72">استراحت (۷۲)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-bpm="100">فعالیت سبک (۱۰۰)</button>' +
      '<button type="button" class="btn btn-soft btn-sm" data-bpm="150">ورزش شدید (۱۵۰)</button>' +
      '</div>' +
      '<div class="control tap-box">' +
      '<span class="control-label">تمرین نبض‌گیری (' + fa(TAP_SECONDS) + ' ثانیه)</span>' +
      '<p class="control-hint">دکمهٔ شروع را بزنید و در ' + fa(TAP_SECONDS) + ' ثانیه، با هر ضربان مدل یک بار روی «ضربان» کلیک کنید. سپس عدد را در ۴ ضرب کنید تا ضربان در دقیقه به دست آید.</p>' +
      '<div class="control-row">' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="tap-start">شروع شمارش</button>' +
      '<button type="button" class="btn btn-primary btn-sm" data-act="tap" disabled>' + BioLab.icon('heart') + ' ضربان</button>' +
      '</div>' +
      '<p class="control-hint" data-r="tap-info" aria-live="polite"></p>' +
      '</div>';

    results.innerHTML =
      '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">ضربان در دقیقه</span><strong data-r="bpm"></strong></div>' +
      '<div class="metric"><span class="metric-label">فاصله بین دو ضربان</span><strong data-r="interval"></strong></div>' +
      '<div class="metric"><span class="metric-label">ضربان‌های شمرده‌شده</span><strong data-r="beats"></strong></div>' +
      '<div class="metric"><span class="metric-label">شمارش نبض در ۱۵ ثانیه</span><strong data-r="count15"></strong></div>' +
      '<div class="metric metric-wide"><span class="metric-label">وضعیت</span><strong data-r="zone"></strong></div>' +
      '</div>' +
      '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
      '<p class="notice">این بخش فقط یک شبیه‌سازی آموزشی است؛ عملکرد واقعی قلب را نشان نمی‌دهد و برای بررسی سلامت نیست.</p>';

    const slider = controls.querySelector('#bpm-range');
    const bpmOut = controls.querySelector('#bpm-out');
    const tapBtn = controls.querySelector('[data-act="tap"]');
    const tapStartBtn = controls.querySelector('[data-act="tap-start"]');
    const tapInfo = controls.querySelector('[data-r="tap-info"]');
    const rBpm = results.querySelector('[data-r="bpm"]');
    const rInterval = results.querySelector('[data-r="interval"]');
    const rBeats = results.querySelector('[data-r="beats"]');
    const rCount15 = results.querySelector('[data-r="count15"]');
    const rZone = results.querySelector('[data-r="zone"]');
    const rMsg = results.querySelector('[data-r="msg"]');

    function describe(v) {
      if (v < 60) {
        return { zone: 'کمتر از محدودهٔ معمول استراحت', msg: 'این مقدار پایین‌تر از ضربان معمول در حال استراحت است. در برخی افراد ورزشکار، ضربان استراحت کمتر هم دیده می‌شود.' };
      }
      if (v <= 100) {
        return { zone: 'محدودهٔ معمول استراحت', msg: 'قلب فردی که آرام نشسته معمولاً در دقیقه بین ۶۰ تا ۱۰۰ بار می‌زند.' };
      }
      if (v <= 140) {
        return { zone: 'فعالیت بدنی متوسط', msg: 'هنگام راه رفتن تند یا دویدن آرام، ماهیچه‌ها اکسیژن بیشتری می‌خواهند و قلب تندتر می‌زند.' };
      }
      return { zone: 'فعالیت بدنی شدید', msg: 'در ورزش شدید، نیاز بدن به اکسیژن و مواد مغذی زیاد است و ضربان قلب بالا می‌رود.' };
    }

    /* تعداد ضربان‌های شمرده‌شده: هر بار که فاز از موج اصلی (۰٫۱۹) می‌گذرد */
    function beatCount() { return Math.floor(cum + 0.81); }

    function updateInfo() {
      const d = describe(bpm);
      bpmOut.textContent = fa(bpm);
      badgeEl.textContent = fa(bpm);
      rBpm.textContent = fa(bpm);
      rInterval.textContent = fa(60 / bpm, 2) + ' ثانیه';
      rBeats.textContent = fa(beatCount());
      rCount15.textContent = 'حدود ' + fa(Math.round(bpm / 4));
      if (rZone.textContent !== d.zone) rZone.textContent = d.zone;
      if (rMsg.textContent !== d.msg) rMsg.textContent = d.msg;
    }

    /* شکل انقباض نمادین: انقباض کوچک دهلیزها و سپس انقباض بزرگ‌تر بطن‌ها */
    function pulseShape(p) { return 0.5 * bump(p, 0.12, 0.035) + bump(p, 0.24, 0.06); }

    /* موج نمادین نوار قلب (فاز ۰ تا ۱) */
    function ecgWave(p) {
      return 0.12 * bump(p, 0.09, 0.03) - 0.10 * bump(p, 0.17, 0.009) +
        1.0 * bump(p, 0.19, 0.012) - 0.22 * bump(p, 0.215, 0.010) + 0.26 * bump(p, 0.40, 0.04);
    }

    function draw() {
      const phase = cum - Math.floor(cum);
      const s = 1 + 0.13 * pulseShape(phase);
      pulseEl.setAttribute('transform', 'translate(100 102) scale(' + s.toFixed(4) + ') translate(-100 -102)');
      const t = clamp((phase - 0.2) / 0.45, 0, 1);
      ringEl.setAttribute('r', (60 + 40 * t).toFixed(1));
      ringEl.setAttribute('opacity', phase < 0.2 ? '0' : (0.5 * (1 - t)).toFixed(2));
      drawEcg();
    }

    function drawEcg() {
      if (samples.length < 2) {
        ecgEl.setAttribute('d', 'M0 55H400');
        return;
      }
      let d = '';
      let j = 0;
      for (let i = 0; i < ECG_PTS; i++) {
        const tt = clockT - ECG_WINDOW + (i / (ECG_PTS - 1)) * ECG_WINDOW;
        let c;
        if (tt <= samples[0][0]) {
          c = null;
        } else {
          while (j < samples.length - 2 && samples[j + 1][0] < tt) j++;
          const a = samples[j], b = samples[j + 1];
          const k = b[0] > a[0] ? clamp((tt - a[0]) / (b[0] - a[0]), 0, 1) : 1;
          c = a[1] + (b[1] - a[1]) * k;
        }
        const w = c === null ? 0 : ecgWave(c - Math.floor(c));
        d += (i ? 'L' : 'M') + (i / (ECG_PTS - 1) * 400).toFixed(1) + ' ' + (55 - 38 * w).toFixed(1);
      }
      ecgEl.setAttribute('d', d);
    }

    const loop = createLoop(function (dt) {
      if (!running) return false;
      clockT += dt;
      cum += dt * (bpm / 60);
      samples.push([clockT, cum]);
      while (samples.length > 2 && samples[1][0] < clockT - ECG_WINDOW - 0.2) samples.shift();
      rBeats.textContent = fa(beatCount());
      draw();
      return true;
    }, function () {
      running = false;
      ctx.setRunning(false);
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function setBpm(value) {
      bpm = clamp(Math.round(value), 40, 180);
      slider.value = String(bpm);
      updateInfo();
    }

    /* --- تمرین نبض‌گیری --- */
    function tapFinish() {
      clearInterval(tap.timer);
      tap.active = false;
      tapBtn.disabled = true;
      tapStartBtn.disabled = false;
      const est = tap.count * 4;
      const modelBeats = beatCount() - tap.modelStart;
      tapInfo.textContent = 'شمارش شما: ' + fa(tap.count) + ' ضربان در ' + fa(TAP_SECONDS) + ' ثانیه ← حدود ' + fa(est) +
        ' ضربان در دقیقه. مدل در این مدت ' + fa(modelBeats) + ' ضربان زد (حدود ' + fa(modelBeats * 4) + ' در دقیقه).';
    }

    function tapStart() {
      if (!running) api.start();
      tap.active = true;
      tap.count = 0;
      tap.modelStart = beatCount();
      tap.endAt = performance.now() + TAP_SECONDS * 1000;
      tapBtn.disabled = false;
      tapStartBtn.disabled = true;
      tapInfo.textContent = 'شمارش شروع شد: ' + fa(TAP_SECONDS) + ' ثانیه مانده، ' + fa(0) + ' ضربان';
      clearInterval(tap.timer);
      tap.timer = setInterval(function () {
        const left = Math.ceil((tap.endAt - performance.now()) / 1000);
        if (left <= 0) { tapFinish(); return; }
        tapInfo.textContent = fa(left) + ' ثانیه مانده، ' + fa(tap.count) + ' ضربان شمرده شد';
      }, 200);
    }

    slider.addEventListener('input', function () { setBpm(Number(slider.value)); });
    controls.addEventListener('click', function (e) {
      const preset = e.target.closest('button[data-bpm]');
      if (preset) { setBpm(Number(preset.dataset.bpm)); return; }
      const act = e.target.closest('button[data-act]');
      if (!act) return;
      if (act.dataset.act === 'tap-start') tapStart();
      else if (act.dataset.act === 'tap' && tap.active) tap.count++;
    });

    updateInfo();
    draw();
    ctx.setRunning(false);

    const api = {
      start: function () {
        running = true;
        ctx.setRunning(true);
        loop.start();
      },
      stop: function () {
        running = false;
        loop.stop();
        ctx.setRunning(false);
      },
      reset: function () {
        running = false;
        loop.stop();
        clearInterval(tap.timer);
        tap.active = false;
        tapBtn.disabled = true;
        tapStartBtn.disabled = false;
        tapInfo.textContent = '';
        cum = 0;
        clockT = 0;
        samples = [];
        setBpm(DEFAULT_BPM);
        draw();
        ctx.setRunning(false);
      },
      destroy: function () { running = false; loop.stop(); clearInterval(tap.timer); }
    };
    return api;
  }

  /* ==========================================================
     شبیه‌سازی ۳: قوس انعکاسی (مسیر پیام عصبی)
     ========================================================== */
  function createNerveSimulation(ctx) {
    const stage = ctx.stage;
    const controls = ctx.controls;
    const results = ctx.results;

    /* دو سناریو؛ ترتیب مراحل در هر دو یکسان است */
    const SCENARIOS = {
      hot: {
        label: 'لمس جسم داغ با انگشت',
        stimulus: 'جسم داغ',
        receptor: 'دما و درد پوست',
        effector: 'ماهیچه‌های بازو',
        texts: [
          'جسم داغ با پوست انگشت تماس پیدا می‌کند. این تغییر محیط، «محرک» است.',
          'گیرنده‌های دما و درد در پوست، محرک را دریافت می‌کنند و آن را به پیام عصبی تبدیل می‌کنند.',
          'پیام عصبی از راه عصب حسی به سمت مرکز عصبی (نخاع و مغز) حرکت می‌کند.',
          'مرکز عصبی پیام را دریافت و پردازش می‌کند و فرمان پاسخ را صادر می‌کند. در انعکاس‌هایی مانند این، نخاع فرمان را بسیار سریع می‌دهد.',
          'فرمان از راه عصب حرکتی از مرکز عصبی به سمت اندام پاسخ‌دهنده می‌رود.',
          'ماهیچه‌های بازو منقبض می‌شوند و دست را از روی جسم داغ عقب می‌کشند. پاسخ کامل شد.'
        ]
      },
      light: {
        label: 'تابش نور شدید به چشم',
        stimulus: 'نور شدید',
        receptor: 'نوری شبکیه',
        effector: 'ماهیچه‌های عنبیه',
        texts: [
          'نور شدید به چشم می‌تابد. این تغییر محیط، «محرک» است.',
          'گیرنده‌های نوری در شبکیه، نور را دریافت می‌کنند و آن را به پیام عصبی تبدیل می‌کنند.',
          'پیام عصبی از راه عصب حسی (عصب بینایی) به سمت مرکز عصبی حرکت می‌کند.',
          'مرکز عصبی (مغز) پیام را پردازش می‌کند و فرمان تنگ شدن مردمک را صادر می‌کند.',
          'فرمان از راه عصب حرکتی به سمت ماهیچه‌های عنبیه می‌رود.',
          'ماهیچه‌های حلقوی عنبیه منقبض می‌شوند و مردمک تنگ می‌شود. پاسخ کامل شد.'
        ]
      }
    };

    /* مراحل: نوع node = روشن شدن یک جزء، path = حرکت پیام روی مسیر (دوره‌ها به ثانیه) */
    const STEPS = [
      { id: 'stimulus', type: 'node', dur: 1.4, title: 'محرک' },
      { id: 'receptor', type: 'node', dur: 1.4, title: 'گیرنده حسی' },
      { id: 'sensory', type: 'path', dur: 2.2, title: 'عصب حسی' },
      { id: 'cns', type: 'node', dur: 1.8, title: 'مرکز عصبی (مغز و نخاع)' },
      { id: 'motor', type: 'path', dur: 2.2, title: 'عصب حرکتی' },
      { id: 'effector', type: 'node', dur: 1.6, title: 'اندام پاسخ‌دهنده' }
    ];
    const LAST = STEPS.length - 1;
    const INITIAL_TEXT = 'برای شروع، دکمهٔ «شروع شبیه‌سازی» یا «مرحلهٔ بعد» را بزنید.';

    let scenarioKey = 'hot';
    let step = -1;          // مرحله جاری (−۱ یعنی هنوز شروع نشده)
    let t = 0;              // زمان سپری‌شده در مرحله جاری
    let stepActive = false; // آیا انیمیشن مرحله جاری در حال اجراست؟
    let auto = false;       // اجرای خودکار پشت سر هم
    let playing = false;    // ساعت انیمیشن روشن است؟

    const sensoryD = 'M690 168C640 70 570 70 522 150';
    const motorD = 'M380 192C330 300 250 300 178 262';

    stage.classList.add('stage-nerve');
    stage.innerHTML =
      '<div class="nerve-wrap">' +
      '<svg class="nerve-svg" viewBox="0 0 900 380" role="img" aria-label="نمودار مسیر پیام عصبی از گیرنده حسی تا مرکز عصبی و از آن‌جا تا اندام پاسخ‌دهنده">' +
      '<line class="link-dash" x1="800" y1="226" x2="742" y2="190"/>' +
      '<path class="nerve-base" data-path="sensory" d="' + sensoryD + '"/>' +
      '<path class="nerve-active" data-active="sensory" d="' + sensoryD + '"/>' +
      '<path class="nerve-base" data-path="motor" d="' + motorD + '"/>' +
      '<path class="nerve-active" data-active="motor" d="' + motorD + '"/>' +
      '<text class="path-label" x="606" y="62">۳ عصب حسی</text>' +
      '<text class="path-label" x="285" y="326">۵ عصب حرکتی</text>' +

      '<g class="node node-stimulus" data-node="stimulus" transform="translate(820 250)">' +
      '<circle r="36"/><text class="node-num">۱</text>' +
      '<text class="node-title" y="62">محرک</text>' +
      '<text class="node-sub" y="86" data-el="stimulus-sub"></text></g>' +

      '<g class="node" data-node="receptor" transform="translate(720 168)">' +
      '<circle r="32"/><text class="node-num">۲</text>' +
      '<text class="node-title" x="104" y="-14">گیرنده حسی</text>' +
      '<text class="node-sub" x="104" y="10" data-el="receptor-sub"></text></g>' +

      '<g class="node" data-node="cns" transform="translate(450 190)">' +
      '<rect x="-70" y="-60" width="140" height="120" rx="24"/>' +
      '<text class="node-num" y="-28">۴</text>' +
      '<text class="node-title" y="6">مرکز عصبی</text>' +
      '<text class="node-sub" y="32">مغز و نخاع</text></g>' +

      '<g class="node" data-node="effector" transform="translate(140 262)">' +
      '<circle r="38"/><text class="node-num">۶</text>' +
      '<text class="node-title" y="64">اندام پاسخ‌دهنده</text>' +
      '<text class="node-sub" y="88" data-el="effector-sub"></text></g>' +

      '<circle class="impulse" data-el="dot" r="11" cx="-50" cy="-50" opacity="0"/>' +
      '</svg></div>' +
      '<p class="stage-hint">اگر صفحه کوچک است، نمودار را به چپ و راست بکشید.</p>';

    controls.innerHTML =
      '<div class="control">' +
      '<label for="scenario-select">نوع محرک</label>' +
      '<select id="scenario-select">' +
      Object.keys(SCENARIOS).map(function (k) {
        return '<option value="' + k + '">' + SCENARIOS[k].label + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="control-row">' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="next">' + BioLab.icon('step') + ' مرحلهٔ بعد</button>' +
      '</div>' +
      '<p class="control-hint">سرعت حرکت پیام در این شبیه‌سازی برای آموزش بسیار کندتر از واقعیت است.</p>';

    results.innerHTML =
      '<div class="progress" role="progressbar" aria-label="پیشرفت شبیه‌سازی" aria-valuemin="0" aria-valuemax="' + STEPS.length + '" aria-valuenow="0">' +
      '<span class="progress-bar" data-r="bar"></span></div>' +
      '<ol class="step-list" data-r="list">' +
      STEPS.map(function (s, i) {
        return '<li data-state="pending"><span class="step-num">' + fa(i + 1) + '</span><span>' + s.title + '</span></li>';
      }).join('') +
      '</ol>' +
      '<p class="result-message" data-r="desc" aria-live="polite"></p>';

    const q = function (sel) { return stage.querySelector(sel); };
    const nodeEl = function (id) { return q('[data-node="' + id + '"]'); };
    const dotEl = q('[data-el="dot"]');
    const basePath = { sensory: q('[data-path="sensory"]'), motor: q('[data-path="motor"]') };
    const activePath = { sensory: q('[data-active="sensory"]'), motor: q('[data-active="motor"]') };
    const lengths = {};
    Object.keys(activePath).forEach(function (k) {
      lengths[k] = activePath[k].getTotalLength() || 300;
      activePath[k].style.strokeDasharray = String(lengths[k]);
      activePath[k].style.strokeDashoffset = String(lengths[k]);
    });

    const select = controls.querySelector('#scenario-select');
    const bar = results.querySelector('[data-r="bar"]');
    const progress = results.querySelector('.progress');
    const items = results.querySelectorAll('.step-list li');
    const desc = results.querySelector('[data-r="desc"]');

    function setText(selector, text) { q(selector).textContent = text; }
    function applyScenarioLabels() {
      const sc = SCENARIOS[scenarioKey];
      setText('[data-el="stimulus-sub"]', sc.stimulus);
      setText('[data-el="receptor-sub"]', sc.receptor);
      setText('[data-el="effector-sub"]', sc.effector);
    }

    function syncButton() { ctx.setRunning(auto && playing); }

    /* به‌روزرسانی ظاهر بر اساس مرحله جاری و پیشرفت p (۰ تا ۱) */
    function applyVisuals(p) {
      let done = 0;
      STEPS.forEach(function (s, i) {
        let state = 'pending';
        if (i < step) state = 'done';
        else if (i === step) state = stepActive ? 'active' : 'done';
        if (state === 'done') done++;

        items[i].dataset.state = state;
        if (s.type === 'node') {
          const n = nodeEl(s.id);
          n.classList.toggle('is-active', state === 'active');
          n.classList.toggle('is-done', state === 'done');
        } else {
          const len = lengths[s.id];
          const fill = state === 'done' ? 1 : state === 'active' ? easeInOut(p) : 0;
          activePath[s.id].style.strokeDashoffset = String(len * (1 - fill));
          basePath[s.id].classList.toggle('is-active', state === 'active');
        }
      });

      // نقطه درخشان پیام فقط روی مسیرها دیده می‌شود
      const cur = STEPS[step];
      if (cur && cur.type === 'path' && stepActive) {
        const pt = activePath[cur.id].getPointAtLength(lengths[cur.id] * easeInOut(p));
        dotEl.setAttribute('cx', pt.x.toFixed(1));
        dotEl.setAttribute('cy', pt.y.toFixed(1));
        dotEl.setAttribute('opacity', '1');
      } else {
        dotEl.setAttribute('opacity', '0');
      }

      const total = done + (stepActive ? p : 0);
      bar.style.width = ((total / STEPS.length) * 100).toFixed(1) + '%';
      progress.setAttribute('aria-valuenow', String(done));
    }

    function beginStep(i) {
      step = i;
      t = 0;
      stepActive = true;
      playing = true;
      desc.textContent = SCENARIOS[scenarioKey].texts[i];
      applyVisuals(0);
    }

    function showDone() {
      desc.textContent = SCENARIOS[scenarioKey].texts[LAST] + ' شبیه‌سازی کامل شد.';
      ctx.notify('شبیه‌سازی کامل شد.');
    }

    function finishStep() {
      stepActive = false;
      applyVisuals(1);
      if (step < LAST) {
        if (auto) {
          beginStep(step + 1);
        } else {
          playing = false;
        }
      } else {
        auto = false;
        playing = false;
        showDone();
      }
      syncButton();
    }

    const loop = createLoop(function (dt) {
      if (!playing || !stepActive) return false;
      t += dt;
      const p = Math.min(1, t / STEPS[step].dur);
      applyVisuals(p);
      if (p >= 1) finishStep();
      return playing && stepActive;
    }, function () {
      auto = false;
      playing = false;
      syncButton();
      ctx.notify('در شبیه‌سازی خطایی رخ داد. دکمه بازنشانی را بزنید.');
    });

    function resetState() {
      loop.stop();
      auto = false;
      playing = false;
      stepActive = false;
      step = -1;
      t = 0;
      desc.textContent = INITIAL_TEXT;
      applyVisuals(0);
      syncButton();
    }

    function nextStep() {
      auto = false;
      if (stepActive) {
        // مرحله جاری را فوراً کامل کن و منتظر کلیک بعدی بمان
        playing = false;
        stepActive = false;
        applyVisuals(1);
        if (step === LAST) showDone();
        syncButton();
        return;
      }
      if (step === LAST) {
        ctx.notify('شبیه‌سازی پایان یافته است. برای تکرار، بازنشانی کنید.');
        return;
      }
      beginStep(step + 1);
      syncButton();
      loop.start();
    }

    select.addEventListener('change', function () {
      scenarioKey = select.value;
      applyScenarioLabels();
      resetState();
    });
    controls.addEventListener('click', function (e) {
      if (e.target.closest('button[data-act="next"]')) nextStep();
    });

    applyScenarioLabels();
    resetState();

    return {
      start: function () {
        if (step === LAST && !stepActive) resetState(); // اجرای مجدد بعد از پایان
        auto = true;
        if (stepActive) {
          playing = true;       // ادامه از جایی که متوقف شده بود
        } else {
          beginStep(step + 1);  // از مرحله بعدی (یا اول) شروع کن
        }
        syncButton();
        loop.start();
      },
      stop: function () {
        auto = false;
        playing = false;
        loop.stop();
        syncButton();
      },
      reset: resetState,
      destroy: function () { loop.stop(); }
    };
  }

  /* ---------- ابزارهای مشترک برای فایل‌های شبیه‌سازی دیگر ---------- */
  BioLab.simUtils = { clamp: clamp, bump: bump, easeInOut: easeInOut, createLoop: createLoop };

  /* ---------- ثبت شبیه‌سازی‌ها ---------- */
  BioLab.registerSimulation('pupil', createPupilSimulation);
  BioLab.registerSimulation('vision', createPupilSimulation);
  BioLab.registerSimulation('heartbeat', createHeartSimulation);
  BioLab.registerSimulation('reflex-arc', createNerveSimulation);
})(window);
