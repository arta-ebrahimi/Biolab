/* ==========================================================
   BioLab – app.js
   منطق برنامه: مسیریابی، صفحه اصلی، صفحه آزمایش و رویدادها.
   مسیرها (مبتنی بر hash تا بدون سرور هم کار کند):
     #/                       صفحه اصلی
     #/experiment/<id>        صفحه یک آزمایش
   ========================================================== */
(function (global) {
  'use strict';

  const B = global.BioLab;
  if (!B || !B.getExperiments || !B.getSimulation) {
    console.error('BioLab: فایل‌های experiments.js و simulations.js باید پیش از app.js بارگذاری شوند.');
    return;
  }

  /* ---------- ابزارهای کوچک ---------- */
  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.from((root || document).querySelectorAll(sel)); };

  const homeView = $('#home-view');
  const expView = $('#experiment-view');
  const toastEl = $('#toast');
  B.toast = function (m) { toast(m); };
  const navEl = $('#main-nav');
  const navToggle = $('#nav-toggle');

  const state = { query: '', category: 'all' };
  let currentSim = null;
  let pendingScroll = null;
  let toastTimer = 0;

  const prefersReducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';

  /* آزمایش‌های انجام‌شده (فقط ترجیح محلی؛ بدون آن هم همه‌چیز کار می‌کند) */
  const VKEY = 'biolab-visited';
  function getVisited() {
    try { return JSON.parse(localStorage.getItem(VKEY) || '[]'); } catch (e) { return []; }
  }
  function markVisited(id) {
    try {
      const v = getVisited();
      if (v.indexOf(id) < 0) { v.push(id); localStorage.setItem(VKEY, JSON.stringify(v)); }
    } catch (e) { /* ذخیره‌سازی در دسترس نیست */ }
  }

  /** نمایش پیام کوتاه */
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, 3200);
  }

  /** یکسان‌سازی متن فارسی برای جست‌وجو (ی/ک عربی، نیم‌فاصله، ارقام) */
  function normalize(text) {
    return String(text || '')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[‌‏‎]/g, ' ')
      .replace(/[ً-ٰٟ]/g, '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /** پر کردن عناصر دارای data-icon با آیکون SVG */
  function fillIcons(root) {
    $$('[data-icon]', root).forEach(function (el) {
      if (!el.firstElementChild) el.innerHTML = B.icon(el.dataset.icon);
    });
  }

  /* ==========================================================
     صفحه اصلی
     ========================================================== */
  function matchesFilters(exp) {
    if (state.category !== 'all' && exp.categoryId !== state.category) return false;
    const words = normalize(state.query).split(' ').filter(Boolean);
    if (!words.length) return true;
    const cat = B.getCategory(exp.categoryId);
    const haystack = normalize([exp.title, exp.summary, (exp.keywords || []).join(' '), cat ? cat.name : ''].join(' '));
    return words.every(function (w) { return haystack.indexOf(w) !== -1; });
  }

  function cardHTML(exp, index) {
    const cat = B.getCategory(exp.categoryId);
    return '<article class="exp-card" style="animation-delay:' + (index * 60) + 'ms">' +
      '<div class="exp-card-top">' +
      '<span class="exp-icon">' + B.icon(exp.icon) + '</span>' +
      '<span class="tag">' + (cat ? cat.name : '') + '</span>' +
      '</div>' +
      '<h3>' + exp.title + (getVisited().indexOf(exp.id) >= 0 ? ' <span class="done-badge" title="انجام داده‌اید">' + B.icon('check') + ' انجام شد</span>' : '') + '</h3>' +
      '<p>' + exp.summary + '</p>' +
      '<ul class="exp-meta">' +
      '<li>' + B.icon('clock') + exp.duration + '</li>' +
      '<li>' + B.icon('target') + 'سطح ' + exp.level + '</li>' +
      '</ul>' +
      '<a class="btn btn-primary" href="#/experiment/' + exp.id + '">شروع آزمایش ' + B.icon('arrow-left') + '</a>' +
      '</article>';
  }

  function renderStats() {
    $('#stat-experiments').textContent = B.fa(B.getExperiments().length);
    $('#stat-categories').textContent = B.fa(B.getCategories().length);
    $('#stat-sections').textContent = B.fa(6);
  }

  function renderCategories() {
    const exps = B.getExperiments();
    $('#category-grid').innerHTML = B.getCategories().map(function (cat) {
      const count = exps.filter(function (e) { return e.categoryId === cat.id; }).length;
      return '<button type="button" class="cat-card" data-category="' + cat.id + '">' +
        '<span class="cat-icon">' + B.icon(cat.icon) + '</span>' +
        '<h3>' + cat.name + '</h3>' +
        '<p>' + cat.description + '</p>' +
        '<span class="cat-count">' + B.fa(count) + ' آزمایش</span>' +
        '</button>';
    }).join('');
  }


  function renderOrganRail() {
    const host = $('#organ-rail');
    if (!host || !B.getOrgans) return;
    const symbols = {
      brain:'🧠', eyes:'👁️', 'spinal-cord':'🧬', trachea:'🫁', lungs:'🫁',
      diaphragm:'〰️', heart:'❤️', liver:'🟤', stomach:'🟠', kidneys:'🫘',
      'large-intestine':'〰️', 'small-intestine':'🌀', bladder:'💧',
      ears:'👂', nose:'👃', mouth:'🦷', esophagus:'↕️', pancreas:'🧪'
    };
    host.innerHTML = B.getOrgans().map(function (organ) {
      const labs = B.labsForOrgan ? B.labsForOrgan(organ.id) : [];
      return '<a class="organ-rail-card" href="#/organ/' + organ.id + '">' +
        '<span class="organ-rail-icon organ-icon-' + organ.id + '" aria-hidden="true">' + (symbols[organ.id] || '🔬') + '</span>' +
        '<strong>' + organ.name + '</strong>' +
        '<small>' + (labs.length ? B.fa(labs.length) + ' آزمایش' : 'معرفی اندام') + '</small>' +
        '</a>';
    }).join('');
    // حرکت خودکار نوار؛ با تعامل کاربر متوقف می‌شود و پس از مکث کوتاه ادامه می‌یابد.
    if (!host.dataset.autoBound) {
      host.dataset.autoBound = '1';
      let paused = false, direction = 1, frame = 0, resumeTimer;
      const pause = function () { paused = true; clearTimeout(resumeTimer); };
      const resume = function () { clearTimeout(resumeTimer); resumeTimer = setTimeout(function () { paused = false; }, 1800); };
      host.addEventListener('mouseenter', pause);
      host.addEventListener('mouseleave', resume);
      host.addEventListener('focusin', pause);
      host.addEventListener('focusout', resume);
      host.addEventListener('pointerdown', pause);
      host.addEventListener('pointerup', resume);
      host.addEventListener('wheel', pause, { passive: true });
      const tick = function () {
        if (!paused && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const end = host.scrollWidth - host.clientWidth;
          if (end > 0) {
            host.scrollLeft += direction * 0.55;
            if (host.scrollLeft >= end - 1) direction = -1;
            if (host.scrollLeft <= 1) direction = 1;
          }
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      window.addEventListener('pagehide', function () { cancelAnimationFrame(frame); clearTimeout(resumeTimer); }, { once: true });
    }
  }

  function renderFeatured() {
    const featured = B.getExperiments().filter(function (e) { return e.featured; });
    $('#featured-grid').innerHTML = featured.map(cardHTML).join('');
  }

  function renderChips() {
    const chips = [{ id: 'all', name: 'همه' }].concat(B.getCategories());
    $('#filter-chips').innerHTML = chips.map(function (c) {
      return '<button type="button" class="chip" data-filter="' + c.id + '" aria-pressed="' +
        (state.category === c.id) + '">' + c.name + '</button>';
    }).join('');
  }

  function renderExperimentGrid() {
    const all = B.getExperiments();
    const list = all.filter(matchesFilters);
    $('#experiment-grid').innerHTML = list.map(cardHTML).join('');
    $('#empty-state').hidden = list.length > 0;
    $('#results-count').textContent = list.length === all.length
      ? B.fa(list.length) + ' آزمایش در دسترس است'
      : B.fa(list.length) + ' آزمایش از ' + B.fa(all.length) + ' آزمایش یافت شد';
  }

  function renderFooter() {
    $('#footer-experiments').innerHTML = B.getExperiments().map(function (e) {
      return '<li><a href="#/experiment/' + e.id + '">' + e.title + '</a></li>';
    }).join('');
    // سال شمسی
    $('#footer-year').textContent = new Date().toLocaleDateString('fa-IR', { year: 'numeric' });
  }

  function setCategory(id) {
    state.category = id;
    renderChips();
    renderExperimentGrid();
  }

  function clearFilters() {
    state.query = '';
    $('#search-input').value = '';
    setCategory('all');
  }

  /* ==========================================================
     صفحه آزمایش
     ========================================================== */
  function listHTML(tag, items) {
    return '<' + tag + '>' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</' + tag + '>';
  }

  function lessonHTML(lesson) {
    const cards = [
      { n: 1, title: 'هدف آزمایش', icon: 'target', body: '<p>' + lesson.goal + '</p>' },
      {
        n: 2, title: 'وسایل و متغیرهای مورد بررسی', icon: 'flask',
        body: '<dl class="var-list">' + lesson.variables.map(function (v) {
          return '<div><dt>' + v.name + '</dt><dd>' + v.text + '</dd></div>';
        }).join('') + '</dl>'
      },
      { n: 3, title: 'روش انجام آزمایش مجازی', icon: 'list', body: listHTML('ol', lesson.method) },
      { n: 4, title: 'مشاهده نتایج', icon: 'eye', body: listHTML('ul', lesson.observation) },
      {
        n: 5, title: 'توضیح علمی', icon: 'book', cls: 'lesson-science wide',
        body: lesson.explanation.map(function (p) { return '<p>' + p + '</p>'; }).join('')
      },
      { n: 6, title: 'جمع‌بندی', icon: 'check', cls: 'wide', body: '<p>' + lesson.conclusion + '</p>' }
    ];
    return cards.map(function (c) {
      return '<article class="lesson-card ' + (c.cls || '') + '">' +
        '<h3><span class="lesson-num">' + B.fa(c.n) + '</span>' + c.title + '</h3>' + c.body + '</article>';
    }).join('');
  }


  /* ---------- خودآزمایی ---------- */
  function quizHTML(quiz) {
    return '<section class="container quiz-section" aria-labelledby="quiz-title">' +
      '<h2 id="quiz-title">خودآزمایی</h2><div class="quiz-list">' +
      quiz.map(function (item, qi) {
        return '<article class="quiz-card" data-q="' + qi + '"><h3><span class="lesson-num">' + B.fa(qi + 1) + '</span>' + item.q + '</h3>' +
          '<div class="quiz-options" role="group" aria-label="گزینه‌ها">' +
          item.options.map(function (o, oi) {
            return '<button type="button" class="quiz-opt" data-o="' + oi + '">' + o + '</button>';
          }).join('') + '</div><p class="quiz-feedback" aria-live="polite"></p></article>';
      }).join('') +
      '</div><div class="quiz-footer"><p class="quiz-score" aria-live="polite"></p>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="quiz-reset">شروع دوباره</button></div></section>';
  }

  function bindQuiz(root, quiz) {
    const section = $('.quiz-section', root);
    if (!section || !quiz) return;
    const scoreEl = $('.quiz-score', section);
    let score = 0;
    let answered = 0;

    function reset() {
      score = 0;
      answered = 0;
      $$('.quiz-opt', section).forEach(function (b) {
        b.disabled = false;
        b.classList.remove('is-correct', 'is-wrong');
      });
      $$('.quiz-feedback', section).forEach(function (p) { p.textContent = ''; });
      scoreEl.textContent = '';
    }

    section.addEventListener('click', function (e) {
      if (e.target.closest('[data-act="quiz-reset"]')) { reset(); return; }
      const opt = e.target.closest('.quiz-opt');
      if (!opt) return;
      const card = opt.closest('.quiz-card');
      const item = quiz[Number(card.dataset.q)];
      const chosen = Number(opt.dataset.o);
      const ok = chosen === item.answer;
      $$('.quiz-opt', card).forEach(function (b) {
        b.disabled = true;
        if (Number(b.dataset.o) === item.answer) b.classList.add('is-correct');
      });
      if (!ok) opt.classList.add('is-wrong');
      $('.quiz-feedback', card).textContent = (ok ? 'درست است! ' : 'نادرست. ') + item.explain;
      if (ok) score++;
      answered++;
      if (answered === quiz.length) {
        scoreEl.textContent = 'امتیاز شما: ' + B.fa(score) + ' از ' + B.fa(quiz.length);
      }
    });
  }

  function neighborLink(exp, direction) {
    if (!exp) return '<span></span>';
    return direction === 'prev'
      ? '<a class="btn btn-outline" href="#/experiment/' + exp.id + '">' + B.icon('arrow-right') + ' ' + exp.title + '</a>'
      : '<a class="btn btn-outline" href="#/experiment/' + exp.id + '">' + exp.title + ' ' + B.icon('arrow-left') + '</a>';
  }

  /* نوار آزمایشگاه اندام: همهٔ آزمایش‌های آن اندام در یک آزمایشگاه، به‌صورت زبانه */
  function organBannerHTML(exp, organId) {
    const o = B.getOrgans().filter(function (x) { return x.id === (organId || exp.organId); })[0];
    if (!o) return '';
    const labs = B.labsForOrgan(o.id);
    const tabs = labs.length > 1 ? '<div class="organ-tabs" role="tablist" aria-label="آزمایش‌های ' + o.name + '">' +
      labs.map(function (e) {
        const on = e.id === exp.id;
        return '<a class="organ-tab' + (on ? ' is-active' : '') + '" role="tab" aria-selected="' + on + '"' + (on ? ' aria-current="page"' : '') +
          ' href="#/organ/' + o.id + '/' + e.id + '">' + B.icon(e.icon) + ' ' + e.title + '</a>';
      }).join('') + '</div>' : '';
    return '<div class="organ-banner"><div class="organ-banner-top"><span class="organ-dot" aria-hidden="true"></span>' +
      '<span>آزمایشگاه <strong>' + o.name + '</strong> <span class="organ-sub">— ' + B.fa(labs.length) + ' آزمایش</span></span>' +
      '<a class="chip" href="#/" data-scroll="top">بازگشت به بدن انسان</a></div>' + tabs +
      '<p class="organ-role">' + o.role + '</p></div>';
  }

  function experimentHTML(exp, organId) {
    const cat = B.getCategory(exp.categoryId);
    const all = B.getExperiments();
    const idx = all.indexOf(exp);
    return '' +
      '<section class="exp-header"><div class="container">' +
      '<nav class="breadcrumb" aria-label="مسیر صفحه">' +
      '<a href="#/" data-scroll="top">خانه</a><span aria-hidden="true">/</span>' +
      '<a href="#/" data-scroll="experiments">آزمایش‌ها</a><span aria-hidden="true">/</span>' +
      '<span aria-current="page">' + exp.title + '</span></nav>' +
      '<div class="exp-title-row"><span class="exp-icon">' + B.icon(exp.icon) + '</span>' +
      '<div><h1 id="exp-title" tabindex="-1">' + exp.title + '</h1><p>' + exp.summary + '</p></div></div>' +
      ((organId || exp.organId) && B.getOrgans ? organBannerHTML(exp, organId) : '') +
      '<div class="exp-tags"><span class="tag">' + (cat ? cat.name : '') + '</span>' +
      '<span class="tag">' + exp.duration + '</span><span class="tag">سطح ' + exp.level + '</span></div>' +
      '</div></section>' +

      '<section class="container lab-layout" aria-label="میز آزمایش">' +
      '<div class="panel lab-main">' +
      '<div class="lab-toolbar"><h2>میز آزمایش</h2><div class="toolbar-actions">' +
      '<button type="button" class="btn btn-primary" id="btn-run" aria-pressed="false"></button>' +
      '<button type="button" class="btn btn-outline" id="btn-reset">' + B.icon('reset') + ' بازنشانی</button>' +
      '</div></div>' +
      '<div class="lab-stage" id="lab-stage"></div>' +
      '<div class="lab-controls" id="lab-controls"></div>' +
      '</div>' +
      '<aside class="panel lab-results" aria-label="نتایج آزمایش"><h2>نتایج آزمایش</h2><div id="lab-results"></div></aside>' +
      '</section>' +

      '<section class="container lesson" aria-labelledby="lesson-title">' +
      '<h2 id="lesson-title">بخش آموزشی</h2><div class="lesson-grid">' + lessonHTML(exp.lesson) + '</div></section>' +

      (exp.quiz && exp.quiz.length ? quizHTML(exp.quiz) : '') +

      '<nav class="container exp-nav" aria-label="آزمایش‌های دیگر">' +
      neighborLink(all[idx - 1], 'prev') + neighborLink(all[idx + 1], 'next') + '</nav>';
  }

  function destroyCurrentSimulation() {
    if (currentSim && typeof currentSim.destroy === 'function') {
      try { currentSim.destroy(); } catch (err) { console.error('BioLab:', err); }
    }
    currentSim = null;
  }

  function showNotFound() {
    expView.innerHTML =
      '<section class="container section"><div class="empty-state">' +
      '<span>' + B.icon('info') + '</span><h1>این آزمایش پیدا نشد</h1>' +
      '<p>ممکن است نشانی را اشتباه وارد کرده باشید.</p>' +
      '<a class="btn btn-primary" href="#/">بازگشت به صفحه اصلی</a></div></section>';
    document.title = 'آزمایش پیدا نشد | BioLab';
  }

  function showExperiment(id, organId) {
    homeView.hidden = true;
    expView.hidden = false;

    const exp = B.getExperiment(id);
    if (!exp) { showNotFound(); return; }

    document.title = exp.title + ' | BioLab';
    expView.innerHTML = experimentHTML(exp, organId);

    bindQuiz(expView, exp.quiz);
    markVisited(exp.id);

    const runBtn = $('#btn-run', expView);
    const resetBtn = $('#btn-reset', expView);
    let running = false;

    function setRunning(value) {
      running = !!value;
      const label = running ? exp.runLabel.stop : exp.runLabel.start;
      runBtn.innerHTML = B.icon(running ? 'pause' : 'play') + ' ' + label;
      runBtn.setAttribute('aria-pressed', String(running));
    }
    setRunning(false);

    const ctx = {
      stage: $('#lab-stage', expView),
      controls: $('#lab-controls', expView),
      results: $('#lab-results', expView),
      setRunning: setRunning,
      notify: toast,
      experiment: exp
    };

    const factory = B.getSimulation(exp.id);
    if (!factory) {
      ctx.stage.innerHTML = '<div class="error-box">شبیه‌سازی این آزمایش هنوز ثبت نشده است.</div>';
      runBtn.disabled = true;
      resetBtn.disabled = true;
    } else {
      try {
        currentSim = factory(ctx);
      } catch (err) {
        console.error('BioLab:', err);
        ctx.stage.innerHTML = '<div class="error-box">متأسفانه اجرای این شبیه‌سازی با خطا روبه‌رو شد. صفحه را دوباره بارگذاری کنید.</div>';
        runBtn.disabled = true;
        resetBtn.disabled = true;
      }
    }

    runBtn.addEventListener('click', function () {
      if (!currentSim) return;
      try { running ? currentSim.stop() : currentSim.start(); } catch (err) { console.error(err); toast('مشکلی پیش آمد.'); }
    });
    resetBtn.addEventListener('click', function () {
      if (!currentSim) return;
      try { currentSim.reset(); toast('آزمایش بازنشانی شد.'); } catch (err) { console.error(err); toast('مشکلی پیش آمد.'); }
    });

    if (currentSim && exp.autoStart) {
      try { currentSim.start(); } catch (err) { console.error(err); }
    }

    window.scrollTo(0, 0);
    const title = $('#exp-title', expView);
    if (title) title.focus({ preventScroll: true });
  }

  /* ==========================================================
     مسیریابی
     ========================================================== */
  function scrollToSection(name) {
    if (name === 'top') {
      global.scrollTo({ top: 0, behavior: scrollBehavior });
      return;
    }
    const target = document.getElementById(name);
    if (target) target.scrollIntoView({ behavior: scrollBehavior, block: 'start' });
  }

  function showHome() {
    expView.hidden = true;
    expView.innerHTML = '';
    homeView.hidden = false;
    document.title = 'BioLab | آزمایشگاه مجازی زیست‌شناسی';
    if (pendingScroll) {
      const target = pendingScroll;
      pendingScroll = null;
      scrollToSection(target);
    } else {
      global.scrollTo(0, 0);
    }
  }

  function route() {
    destroyCurrentSimulation();
    closeNav();
    const hash = global.location.hash || '#/';
    const match = hash.match(/^#\/experiment\/([\w-]+)/);
    const om = hash.match(/^#\/organ\/([\w-]+)(?:\/([\w-]+))?/);
    if (match) showExperiment(match[1]);
    else if (om) {
      const labs = B.labsForOrgan ? B.labsForOrgan(om[1]) : [];
      const target = labs.filter(function (e) { return e.id === om[2]; })[0] || labs[0];
      if (target) showExperiment(target.id, om[1]); else showNotFound();
    } else showHome();

    // مشخص کردن بخش فعال در منو
    $$('.main-nav a').forEach(function (a) {
      if (a.dataset.scroll === 'experiments' && (match || om)) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* ---------- منوی موبایل ---------- */
  function closeNav() {
    navEl.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  }

  /* ==========================================================
     رویدادها
     ========================================================== */
  function bindEvents() {
    // لینک‌های اسکرول (ناوبری، فوتر، لوگو، مسیر صفحه)
    document.addEventListener('click', function (e) {
      const link = e.target.closest('[data-scroll]');
      if (!link) return;
      e.preventDefault();
      const target = link.dataset.scroll;
      closeNav();
      if (!homeView.hidden) {
        scrollToSection(target);
      } else {
        pendingScroll = target;
        if (global.location.hash === '#/') route(); else global.location.hash = '#/';
      }
    });

    navToggle.addEventListener('click', function () {
      const open = navEl.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeNav();
    });

    // جست‌وجو
    const input = $('#search-input');
    input.addEventListener('input', function () {
      state.query = input.value;
      renderExperimentGrid();
    });
    $('#search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.query = input.value;
      renderExperimentGrid();
      scrollToSection('experiments');
    });

    // دسته‌بندی‌ها و فیلترها
    $('#category-grid').addEventListener('click', function (e) {
      const card = e.target.closest('[data-category]');
      if (!card) return;
      setCategory(card.dataset.category);
      scrollToSection('experiments');
    });
    $('#filter-chips').addEventListener('click', function (e) {
      const chip = e.target.closest('[data-filter]');
      if (chip) setCategory(chip.dataset.filter);
    });
    $('#clear-filters').addEventListener('click', clearFilters);

    global.addEventListener('hashchange', route);

    // مدیریت خطاهای پیش‌بینی‌نشده
    global.addEventListener('error', function (e) {
      console.error('BioLab:', e.error || e.message);
      toast('مشکلی پیش آمد. اگر ادامه داشت، صفحه را دوباره بارگذاری کنید.');
    });
    global.addEventListener('unhandledrejection', function (e) {
      console.error('BioLab:', e.reason);
    });
  }

  /* ---------- شروع برنامه ---------- */
  function init() {
    fillIcons(document);
    renderStats();
    renderCategories();
    renderFeatured();
    renderOrganRail();
    renderChips();
    renderExperimentGrid();
    renderFooter();
    bindEvents();
    try {
      if (B.mountAnatomy) B.mountAnatomy($('#hero-anatomy'));
    } catch (err) {
      console.error('BioLab:', err);
    }
    route();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
