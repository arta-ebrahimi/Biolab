/* ==========================================================
   BioLab – anatomy.js
   اناتومی تعاملی: پیکر شماتیک انسان با اندام‌های قابل کلیک.

   دو استفاده دارد:
   1) BioLab.mountAnatomy(container, {compact:true}) ← نمایش در صفحه اصلی
   2) شبیه‌سازی آزمایش «anatomy» با آزمون شناسایی اندام

   افزودن اندام جدید: یک آیتم به آرایهٔ ORGANS اضافه کنید (شکل SVG در فیلد shape).
   ========================================================== */
(function (global) {
  'use strict';

  const B = global.BioLab;
  if (!B || !B.registerSimulation) {
    console.error('BioLab: ابتدا باید experiments.js و simulations.js بارگذاری شوند.');
    return;
  }
  const fa = B.fa;

  /* ---------- دستگاه‌های بدن ---------- */
  const SYSTEMS = [
    { id: 'nervous', name: 'دستگاه عصبی' },
    { id: 'senses', name: 'حواس' },
    { id: 'respiratory', name: 'دستگاه تنفس' },
    { id: 'circulatory', name: 'دستگاه گردش خون' },
    { id: 'digestive', name: 'دستگاه گوارش' },
    { id: 'excretory', name: 'دستگاه دفع ادرار' }
  ];
  const systemName = function (id) {
    const s = SYSTEMS.find(function (x) { return x.id === id; });
    return s ? s.name : '';
  };

  /* ---------- اندام‌ها: داده‌های علمی و شکل SVG ---------- */
  const ORGANS = [
    {
      id: 'brain', name: 'مغز', system: 'nervous',
      location: 'درون جمجمه، بالای بدن.',
      role: 'مرکز فرماندهی بدن است: پیام‌های حسی را دریافت و تحلیل می‌کند، به ماهیچه‌ها فرمان حرکت می‌دهد و کارهایی مانند یادگیری، حافظه، تفکر و احساسات را انجام می‌دهد. جمجمه و پرده‌های مننژ از آن محافظت می‌کنند.',
      fact: 'در مغز یک انسان بزرگسال تقریباً ۸۶ میلیارد سلول عصبی هست و هر کدام با هزاران سلول دیگر در تماس است.',
      shape: '<ellipse class="shape" cx="130" cy="30" rx="21" ry="16" fill="#f4b6c2"/><ellipse class="shape" cx="130" cy="47" rx="10" ry="4.5" fill="#e79aac"/>' +
        '<path d="M115 30 Q122 24 130 30 Q138 24 145 30 M121 22 Q130 17 139 22" fill="none" stroke="#d98a9b" stroke-width="1.6" stroke-linecap="round"/>'
    },
    {
      id: 'eyes', name: 'چشم‌ها', system: 'senses',
      location: 'در کاسهٔ چشم، در جلوی سر.',
      role: 'نور از قرنیه و عدسی عبور می‌کند و روی شبکیه تصویر می‌سازد. گیرنده‌های نوری شبکیه پیام را از راه عصب بینایی به مغز می‌فرستند. مردمک اندازهٔ ورود نور را تنظیم می‌کند.',
      fact: 'تصویری که روی شبکیه می‌افتد وارونه است و مغز آن را به شکل درست تفسیر می‌کند.',
      shape: '<circle class="shape" cx="120" cy="56" r="5.5" fill="#ffffff"/><circle cx="120" cy="56" r="2.6" fill="#2f9e6e"/>' +
        '<circle class="shape" cx="140" cy="56" r="5.5" fill="#ffffff"/><circle cx="140" cy="56" r="2.6" fill="#2f9e6e"/>' +
        '<circle cx="120" cy="56" r="10" fill="transparent"/><circle cx="140" cy="56" r="10" fill="transparent"/>'
    },
    {
      id: 'spinal-cord', name: 'نخاع', system: 'nervous',
      location: 'درون ستون مهره‌ها در پشت بدن (در این تصویر شماتیک، در وسط بدن نشان داده شده است).',
      role: 'مسیر عبور پیام‌ها بین مغز و بقیهٔ بدن است و مرکز بسیاری از انعکاس‌ها (مثل عقب کشیدن دست از جسم داغ) است.',
      fact: 'طول نخاع بزرگسال حدود ۴۵ سانتی‌متر است و ستون مهره‌ها از آن محافظت می‌کنند.',
      shape: '<path class="line-shape" d="M130 76 V298" fill="none" stroke="#e0c25a" stroke-width="5" stroke-linecap="round"/>' +
        '<path d="M130 76 V298" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>'
    },
    {
      id: 'trachea', name: 'نای', system: 'respiratory',
      location: 'در گردن و بالای قفسهٔ سینه، جلوی مری.',
      role: 'مسیر اصلی هواست و گلو را به شش‌ها وصل می‌کند. حلقه‌های غضروفی دیواره‌اش را باز نگه می‌دارند و مژک‌های داخل آن ذره‌های گردوغبار را به سمت گلو می‌برند. انتهای آن دو شاخه می‌شود و به نایژه‌ها می‌رسد.',
      fact: 'مژک‌های نای مثل جارو، گردوغبار و میکروب‌ها را به سمت گلو می‌رانند تا با سرفه یا بلع خارج شوند.',
      shape: '<path class="line-shape" d="M130 80 V126 M130 126 L113 140 M130 126 L147 140" fill="none" stroke="#aebfcc" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M130 80 V126" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>'
    },
    {
      id: 'lungs', name: 'شش‌ها', system: 'respiratory',
      location: 'درون قفسهٔ سینه، دو طرف قلب.',
      role: 'تبادل گازها در کیسه‌های ریز هوایی (حبابک‌ها) انجام می‌شود: اکسیژن از هوا وارد خون می‌شود و دی‌اکسیدکربن از خون به هوا می‌آید و با بازدم خارج می‌شود.',
      fact: 'شش راست سه بخش (لوب) و شش چپ دو بخش دارد؛ چون قلب کمی در سمت چپ جا گرفته است.',
      shape: '<path class="shape" d="M124 120 C108 114 94 130 92 160 C90 188 96 206 110 208 C122 209 126 198 126 184 Z" fill="#f4b6c2"/>' +
        '<path class="shape" d="M136 120 C152 114 166 130 168 160 C170 188 164 206 150 208 C138 209 134 198 134 184 Z" fill="#f4b6c2"/>'
    },
    {
      id: 'diaphragm', name: 'دیافراگم', system: 'respiratory',
      location: 'ماهیچهٔ گنبدی زیر شش‌ها که قفسهٔ سینه را از شکم جدا می‌کند.',
      role: 'ماهیچهٔ اصلی دم است. وقتی منقبض می‌شود، گنبدش پایین می‌آید و فضای قفسهٔ سینه بزرگ‌تر می‌شود، پس هوا به شش‌ها می‌رود. وقتی شل شود، دوباره بالا می‌آید و هوا بیرون می‌رود.',
      fact: 'سکسکه وقتی رخ می‌دهد که دیافراگم ناگهان و غیرارادی منقبض شود.',
      shape: '<path class="line-shape" d="M92 210 Q130 194 168 210" fill="none" stroke="#d98b8b" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M92 210 Q130 194 168 210" fill="none" stroke="transparent" stroke-width="14" pointer-events="stroke"/>'
    },
    {
      id: 'heart', name: 'قلب', system: 'circulatory',
      location: 'میان دو شش در قفسهٔ سینه، کمی متمایل به سمت چپ بدن.',
      role: 'پمپی ماهیچه‌ای که مدام منقبض و شل می‌شود تا خون در رگ‌ها جریان داشته باشد. دو دهلیز در بالا و دو بطن در پایین دارد. بطن چپ خون را با فشار زیاد به سراسر بدن می‌فرستد.',
      fact: 'قلب تقریباً به اندازهٔ مشت صاحبش است و در یک شبانه‌روز حدود ۱۰۰ هزار بار می‌زند.',
      shape: '<g transform="translate(4 0)"><path class="shape heart-beat" d="M143 190 C124 176 120 158 131 152 C137 149 142 152 143 157 C144 152 150 149 156 152 C167 158 163 176 143 190Z" fill="#d9434b"/></g>'
    },
    {
      id: 'liver', name: 'کبد', system: 'digestive',
      location: 'سمت راست بدن، زیر دیافراگم (در تصویر، سمت چپ بیننده).',
      role: 'بزرگ‌ترین غدهٔ بدن است. صفرا می‌سازد که به گوارش چربی‌ها کمک می‌کند، مواد مغذی را ذخیره می‌کند و مواد زیان‌آور را در خون بی‌اثر می‌کند.',
      fact: 'کبد توانایی بازسازی دارد و پس از آسیب یا برداشتن بخشی از آن، می‌تواند دوباره رشد کند.',
      shape: '<path class="shape" d="M90 214 C110 208 136 211 148 217 C150 236 138 250 120 252 C104 254 92 240 90 214Z" fill="#a4503d"/>'
    },
    {
      id: 'stomach', name: 'معده', system: 'digestive',
      location: 'سمت چپ بالای شکم، زیر دیافراگم.',
      role: 'غذا را با حرکات ماهیچه‌ای و شیرهٔ معده (اسید و آنزیم) مخلوط می‌کند. گوارش پروتئین‌ها در معده آغاز می‌شود و غذا به صورت مایع غلیظی به روده باریک می‌رود.',
      fact: 'مخاط ضخیم دیوارهٔ معده آن را از اسید خودش محافظت می‌کند.',
      shape: '<path class="shape" d="M140 218 C160 214 174 228 168 246 C162 262 142 260 140 248 C138 240 146 236 150 233 C142 230 138 224 140 218Z" fill="#e8a07c"/>'
    },
    {
      id: 'kidneys', name: 'کلیه‌ها', system: 'excretory',
      location: 'در پشت حفرهٔ شکم، دو طرف ستون مهره‌ها.',
      role: 'خون را پالایش می‌کنند: مواد زائد و آب اضافه را جدا می‌کنند و در قالب ادرار بیرون می‌فرستند، و همزمان میزان آب و نمک خون را در حد مناسب نگه می‌دارند. ادرار از راه دو لولهٔ میزنای به مثانه می‌رسد.',
      fact: 'هر کلیه حدود یک میلیون واحد صافی‌کننده به نام نفرون دارد.',
      shape: '<ellipse class="shape" cx="101" cy="268" rx="6.5" ry="12" transform="rotate(-12 101 268)" fill="#9b3d45"/>' +
        '<ellipse class="shape" cx="159" cy="268" rx="6.5" ry="12" transform="rotate(12 159 268)" fill="#9b3d45"/>'
    },
    {
      id: 'large-intestine', name: 'روده بزرگ', system: 'digestive',
      location: 'دور تا دور روده باریک، در پایین حفرهٔ شکم.',
      role: 'آب و نمک‌های باقی‌ماندهٔ غذا را جذب می‌کند و مواد گوارش‌نیافته را به صورت مدفوع فشرده می‌کند تا دفع شود.',
      fact: 'در روده بزرگ میلیاردها باکتری مفید زندگی می‌کنند که به سلامت بدن کمک می‌کنند.',
      shape: '<path class="line-shape" d="M112 310 L112 278 Q112 268 122 268 L138 268 Q148 268 148 278 L148 310" fill="none" stroke="#c98a6b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'small-intestine', name: 'روده باریک', system: 'digestive',
      location: 'در میانهٔ شکم، به صورت لولهٔ پیچ‌خورده.',
      role: 'جای اصلی گوارش شیمیایی و جذب مواد غذایی است. دیواره‌اش پر از چین و پرزهای ریز است که سطح تماس با غذا را چندین برابر می‌کنند و مواد مغذی از آنجا به خون می‌روند.',
      fact: 'طول روده باریک حدود ۶ متر است؛ بسیار درازتر از قد بیشتر آدم‌ها.',
      shape: '<path class="line-shape" d="M118 280 Q130 274 142 280 Q146 286 138 289 Q130 292 120 289 Q114 294 120 297 Q130 301 140 297 Q146 302 138 305 Q130 307 120 305" fill="none" stroke="#f0a592" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'bladder', name: 'مثانه', system: 'excretory',
      location: 'در پایین شکم، پشت استخوان‌های لگن.',
      role: 'ادرار را موقتاً نگه می‌دارد. دیوارهٔ ماهیچه‌ای و کشسان آن با پر شدن بزرگ می‌شود و هنگام ادرار کردن منقبض می‌شود.',
      fact: 'ظرفیت مثانهٔ بزرگسال حدود ۴۰۰ تا ۶۰۰ میلی‌لیتر است.',
      shape: '<ellipse class="shape" cx="130" cy="322" rx="11" ry="9" fill="#e6c35c"/>'
    },
    {
      id: 'ears', name: 'گوش‌ها', system: 'senses',
      location: 'دو طرف سر.',
      role: 'صدا را دریافت می‌کنند. گوش بیرونی و میانی لرزش‌ها را منتقل می‌کنند و در گوش داخلی، حلزون آن‌ها را به پیام عصبی تبدیل می‌کند.',
      fact: 'بخش‌هایی از گوش داخلی در حفظ تعادل بدن هم نقش دارند.',
      shape: '<path class="line-shape" d="M104 35 Q92 31 94 47 Q95 58 104 55 M156 35 Q168 31 166 47 Q165 58 156 55" fill="none" stroke="#d99aa8" stroke-width="4" stroke-linecap="round"/>'
    },
    {
      id: 'nose', name: 'بینی', system: 'senses',
      location: 'در مرکز صورت.',
      role: 'هوا را عبور می‌دهد، آن را گرم و مرطوب می‌کند و ذره‌های درشت را می‌گیرد. گیرنده‌های بویایی در بخش بالایی حفرهٔ بینی بوها را تشخیص می‌دهند.',
      fact: 'بویایی و چشایی با همکاری یکدیگر در تشخیص مزهٔ غذا نقش دارند.',
      shape: '<path class="line-shape" d="M130 42 L125 58 Q130 63 135 58" fill="none" stroke="#c58f80" stroke-width="3" stroke-linecap="round"/>'
    },
    {
      id: 'mouth', name: 'دهان', system: 'digestive',
      location: 'در بخش پایینی صورت.',
      role: 'غذا را با دندان‌ها خرد می‌کند و با بزاق مخلوط می‌کند. گوارش نشاسته با کمک آنزیم آمیلاز بزاق آغاز می‌شود.',
      fact: 'زبان به جابه‌جایی غذا و تشخیص مزه‌ها کمک می‌کند.',
      shape: '<path class="line-shape" d="M120 68 Q130 73 140 68" fill="none" stroke="#c95e6a" stroke-width="3" stroke-linecap="round"/>'
    },
    {
      id: 'esophagus', name: 'مری', system: 'digestive',
      location: 'از حلق تا معده، پشت نای.',
      role: 'با حرکت‌های موجی ماهیچه‌ای (حرکات کرمی)، لقمه را به سمت معده می‌راند.',
      fact: 'برای انتقال غذا در مری، نیروی جاذبه به‌تنهایی کافی نیست؛ حرکات ماهیچه‌ای نقش اصلی دارند.',
      shape: '<path class="line-shape" d="M130 105 Q127 145 130 176" fill="none" stroke="#d6a06d" stroke-width="5" stroke-linecap="round"/>'
    },
    {
      id: 'pancreas', name: 'لوزالمعده', system: 'digestive',
      location: 'پشت معده و نزدیک ابتدای رودهٔ باریک.',
      role: 'آنزیم‌های گوارشی به رودهٔ باریک می‌فرستد و هورمون‌هایی مانند انسولین و گلوکاگون در تنظیم قند خون نقش دارند.',
      fact: 'لوزالمعده هم در گوارش و هم در تنظیم قند خون نقش دارد.',
      shape: '<path class="shape" d="M105 245 Q118 236 132 241 Q145 237 157 245 Q145 253 130 250 Q116 255 105 245Z" fill="#d9a36c"/>'
    }
  ];

  const organById = function (id) {
    return ORGANS.find(function (o) { return o.id === id; }) || null;
  };
  B.getOrgans = function () { return ORGANS.slice(); };

  /* ---------- رسم بدن ---------- */
  function bodySvg() {
    const limb = function (d, w) {
      return '<path d="' + d + '" fill="none" stroke="#c9d6d0" stroke-width="' + (w + 3) + '" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="' + d + '" fill="none" stroke="#f4f7f6" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
    };
    const organs = ORGANS.map(function (o) {
      return '<g class="organ" data-organ="' + o.id + '" data-system="' + o.system + '" tabindex="0" role="button" aria-label="' + o.name + '">' +
        '<title>' + o.name + '</title>' + o.shape + '</g>';
    }).join('');

    return '<svg class="body-svg" viewBox="0 0 260 560" role="group" aria-label="پیکر شماتیک انسان؛ روی هر اندام کلیک کنید">' +
      limb('M82 112 L60 200 L50 286', 22) + limb('M178 112 L200 200 L210 286', 22) +
      '<circle cx="49" cy="298" r="10" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/><circle cx="211" cy="298" r="10" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/>' +
      limb('M114 326 L110 440 L108 530', 34) + limb('M146 326 L150 440 L152 530', 34) +
      '<ellipse cx="100" cy="542" rx="17" ry="7" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/><ellipse cx="160" cy="542" rx="17" ry="7" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/>' +
      '<rect x="118" y="72" width="24" height="32" rx="8" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/>' +
      '<path d="M84 104 Q104 96 120 98 L140 98 Q156 96 176 104 Q188 110 188 128 L186 250 Q186 292 176 316 Q170 336 160 338 L100 338 Q90 336 84 316 Q74 292 74 250 L72 128 Q72 110 84 104Z" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/>' +
      '<ellipse cx="130" cy="42" rx="27" ry="33" fill="#f4f7f6" stroke="#c9d6d0" stroke-width="2.5"/>' +
      '<path d="M101 316 Q104 300 124 316 M159 316 Q156 300 136 316" fill="none" stroke="#e6c35c" stroke-width="2.5" stroke-linecap="round" pointer-events="none" transform="translate(0 0)"/>' +
      '<path d="M101 280 Q104 300 124 314 M159 280 Q156 300 136 314" fill="none" stroke="#e6c35c" stroke-width="2.5" stroke-linecap="round" pointer-events="none"/>' +
      organs + '</svg>';
  }

  /* آزمایشگاه‌های هر اندام: از organId آزمایش‌ها + نگاشت اندام‌های هم‌خانواده */
  const EXTRA_LABS = {
    trachea: ['breathing'], diaphragm: ['breathing'], lungs: ['breathing'],
    ears: ['hearing'], nose: ['smell'], mouth: ['mouth-digestion'],
    esophagus: ['peristalsis'], pancreas: ['pancreas-enzymes']
  };
  function labsFor(o) {
    const ids = {};
    B.getExperiments().forEach(function (e) { if (e.organId === o.id && e.id !== 'anatomy') ids[e.id] = true; });
    (EXTRA_LABS[o.id] || []).forEach(function (id) { ids[id] = true; });
    return Object.keys(ids).map(B.getExperiment).filter(Boolean);
  }
  B.labsForOrgan = function (id) { const o = organById(id); return o ? labsFor(o) : []; };

  /* ---------- هستهٔ اناتومی (قابل استفادهٔ مجدد) ---------- */
  /**
   * opts: { svgHost, chipsHost, infoHost, onPick(id) → true یعنی کلیک مصرف شد }
   */
  function createAnatomy(opts) {
    const svgHost = opts.svgHost;
    const infoHost = opts.infoHost;
    let selected = null;
    let system = 'all';
    let picker = opts.onPick || null;
    let previewId = null;

    svgHost.innerHTML = bodySvg();
    const organEls = Array.prototype.slice.call(svgHost.querySelectorAll('.organ'));

    if (opts.chipsHost) {
      const chips = [{ id: 'all', name: 'همهٔ اندام‌ها' }].concat(SYSTEMS);
      opts.chipsHost.innerHTML = chips.map(function (c) {
        return '<button type="button" class="chip" data-system-filter="' + c.id + '" aria-pressed="' + (c.id === 'all') + '">' + c.name + '</button>';
      }).join('');
      opts.chipsHost.addEventListener('click', function (e) {
        const chip = e.target.closest('[data-system-filter]');
        if (chip) setSystem(chip.dataset.systemFilter);
      });
    }

    function paint() {
      organEls.forEach(function (el) {
        const id = el.dataset.organ;
        el.classList.toggle('is-selected', id === selected);
        el.classList.toggle('is-dim', system !== 'all' && el.dataset.system !== system && id !== selected);
      });
    }

    function renderInfo() {
      const o = selected ? organById(selected) : null;
      if (!o) {
        infoHost.innerHTML = '<div class="organ-empty">' + B.icon('info') +
          '<p>روی یک اندام کلیک یا لمس کنید تا وارد آزمایشگاهش شوید؛ در رایانه با بردن ماوس روی اندام، معرفی آن را هم می‌بینید.</p></div>';
        return;
      }
      const labs = labsFor(o);
      infoHost.innerHTML = '<div class="organ-info">' +
        '<span class="tag">' + systemName(o.system) + '</span>' +
        '<h3>' + o.name + '</h3>' +
        '<p><strong>جایگاه:</strong> ' + o.location + '</p>' +
        '<p><strong>کار اصلی:</strong> ' + o.role + '</p>' +
        '<p class="organ-fact"><strong>آیا می‌دانید؟</strong> ' + o.fact + '</p>' +
        (labs.length ? '<div class="organ-labs"><a class="btn btn-primary" href="#/organ/' + o.id + '">ورود به آزمایشگاه ' + o.name + ' (' + B.fa(labs.length) + ' آزمایش) ' + B.icon('arrow-left') + '</a></div>'
          : '<p class="control-hint">برای این اندام هنوز آزمایشگاهی ثبت نشده است.</p>') +
        '</div>';
    }

    function renderPreview() {
      const keep = selected; selected = previewId; renderInfo(); selected = keep;
    }

    function select(id) {
      previewId = null;
      selected = organById(id) ? id : null;
      paint();
      renderInfo();
    }

    function setSystem(id) {
      system = id;
      if (opts.chipsHost) {
        Array.prototype.forEach.call(opts.chipsHost.querySelectorAll('[data-system-filter]'), function (c) {
          c.setAttribute('aria-pressed', String(c.dataset.systemFilter === id));
        });
      }
      paint();
    }

    function activate(el) {
      const id = el.dataset.organ;
      if (picker && picker(id) === true) return;
      select(id);
      if (opts.enter) {
        if (labsFor(organById(id)).length) {
          el.classList.add('is-entering');
          B.toast && B.toast('ورود به آزمایشگاه ' + organById(id).name + '…');
          setTimeout(function () { location.hash = '#/organ/' + id; }, 280);
        }
      }
    }

    /* برچسب نام اندام کنار ماوس / فوکوس */
    const tip = document.createElement('div');
    tip.className = 'organ-tip';
    tip.hidden = true;
    tip.setAttribute('aria-hidden', 'true');
    svgHost.style.position = 'relative';
    svgHost.appendChild(tip);
    function showTip(el, x, y) {
      const o = organById(el.dataset.organ);
      if (!o) return;
      tip.textContent = o.name;
      tip.hidden = false;
      const r = svgHost.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(r.width - 4, x - r.left)) + 'px';
      tip.style.top = Math.max(0, y - r.top - 14) + 'px';
    }
    svgHost.addEventListener('mousemove', function (e) {
      const el = e.target.closest && e.target.closest('.organ');
      if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true;
    });
    svgHost.addEventListener('mouseleave', function () { tip.hidden = true; });
    svgHost.addEventListener('focusin', function (e) {
      const el = e.target.closest && e.target.closest('.organ');
      if (el) { const b = el.getBoundingClientRect(); showTip(el, b.left + b.width / 2, b.top); }
    });
    svgHost.addEventListener('focusout', function () { tip.hidden = true; });

    if (opts.enter) {
      const preview = function (e) {
        const el = e.target.closest && e.target.closest('.organ');
        if (el && !selected) { previewId = el.dataset.organ; renderPreview(); }
      };
      svgHost.addEventListener('mouseover', preview);
      svgHost.addEventListener('focusin', preview);
      svgHost.addEventListener('mouseleave', function () { if (!selected) { previewId = null; renderInfo(); } });
    }

    svgHost.addEventListener('click', function (e) {
      const el = e.target.closest('.organ');
      if (el) activate(el);
    });
    svgHost.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target.closest('.organ');
      if (el) { e.preventDefault(); activate(el); }
    });

    renderInfo();

    return {
      select: select,
      setSystem: setSystem,
      setPicker: function (fn) { picker = fn; },
      flash: function (id, cls) {
        const el = svgHost.querySelector('[data-organ="' + id + '"]');
        if (!el) return;
        el.classList.add(cls);
        setTimeout(function () { el.classList.remove(cls); }, 1100);
      },
      clearSelection: function () { select(null); }
    };
  }

  /* ---------- نمایش در صفحه اصلی ---------- */
  B.mountAnatomy = function (host) {
    if (!host) return null;
    const cards = ORGANS.map(function (o) {
      const labs = labsFor(o);
      return '<a class="organ-card" href="#/organ/' + o.id + '" data-organ="' + o.id + '" data-system="' + o.system + '">' +
        '<span class="oc-icon"><svg class="oc-svg" role="img" aria-label="' + o.name + '" data-shape="' + o.id + '">' + o.shape + '</svg></span>' +
        '<span class="oc-name">' + o.name + '</span>' +
        '<span class="oc-sys">' + systemName(o.system) + '</span>' +
        '<span class="oc-labs">' + (labs.length ? B.fa(labs.length) + ' آزمایش' : 'به‌زودی') + '</span>' +
        '</a>';
    }).join('');
    host.innerHTML =
      '<div class="anatomy-card organ-cards">' +
      '<div class="chips" data-an="chips" role="group" aria-label="فیلتر اندام‌ها بر اساس دستگاه"></div>' +
      '<div class="organ-card-grid" data-an="grid">' + cards + '</div>' +
      '<p class="control-hint">یک اندام را انتخاب کنید تا وارد آزمایشگاهش شوید.</p>' +
      '</div>';

    /* هر آیکون را دور شکل خودش قاب می‌گیریم (شکل‌ها در دستگاه مختصات کل بدن کشیده شده‌اند) */
    host.querySelectorAll('svg.oc-svg').forEach(function (svg) {
      try {
        const bb = svg.getBBox();
        const side = Math.max(bb.width, bb.height, 30) + 6;
        const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
        svg.setAttribute('viewBox', (cx - side / 2) + ' ' + (cy - side / 2) + ' ' + side + ' ' + side);
      } catch (e) { svg.setAttribute('viewBox', '0 0 260 560'); }
    });

    const chipsHost = host.querySelector('[data-an="chips"]');
    const grid = host.querySelector('[data-an="grid"]');
    const chips = [{ id: 'all', name: 'همهٔ اندام‌ها' }].concat(SYSTEMS);
    chipsHost.innerHTML = chips.map(function (c, i) {
      return '<button type="button" class="chip' + (i === 0 ? ' is-active' : '') + '" data-sys="' + c.id + '" aria-pressed="' + (i === 0) + '">' + c.name + '</button>';
    }).join('');
    chipsHost.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-sys]');
      if (!btn) return;
      chipsHost.querySelectorAll('button').forEach(function (b) {
        const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on);
      });
      grid.querySelectorAll('.organ-card').forEach(function (c) {
        c.hidden = btn.dataset.sys !== 'all' && c.dataset.system !== btn.dataset.sys;
      });
    });
    return { grid: grid };
  };

  /* ---------- شبیه‌سازی آزمایش «اناتومی» با آزمون ---------- */
  function createAnatomySimulation(ctx) {
    ctx.stage.innerHTML = '<div class="an-svg an-svg-lab" data-an="svg"></div>';
    ctx.controls.innerHTML =
      '<div class="control"><span class="control-label">نمایش بر اساس دستگاه</span></div>' +
      '<div class="chips" data-an="chips" role="group" aria-label="فیلتر اندام‌ها بر اساس دستگاه"></div>' +
      '<p class="control-hint">روی اندام‌ها کلیک کنید یا با کلید Tab بین آن‌ها بروید و Enter بزنید.</p>';
    ctx.results.innerHTML =
      '<div class="an-quiz" data-an="quiz" hidden aria-live="polite"></div>' +
      '<div data-an="info" aria-live="polite"></div>';

    const quizEl = ctx.results.querySelector('[data-an="quiz"]');
    const api = createAnatomy({
      svgHost: ctx.stage.querySelector('[data-an="svg"]'),
      chipsHost: ctx.controls.querySelector('[data-an="chips"]'),
      infoHost: ctx.results.querySelector('[data-an="info"]')
    });

    let queue = [];
    let index = 0;
    let score = 0;
    let playing = false;
    let locked = false;
    let timer = 0;

    function shuffle(list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
      }
      return a;
    }

    function showQuestion() {
      const o = organById(queue[index]);
      quizEl.hidden = false;
      quizEl.innerHTML = '<p class="quiz-progress">سؤال ' + fa(index + 1) + ' از ' + fa(queue.length) + ' &nbsp;|&nbsp; امتیاز: ' + fa(score) + '</p>' +
        '<p class="quiz-ask">روی «<strong>' + o.name + '</strong>» کلیک کنید.</p>';
    }

    function finish() {
      playing = false;
      ctx.setRunning(false);
      quizEl.hidden = false;
      const pct = Math.round(score / queue.length * 100);
      quizEl.innerHTML = '<p class="quiz-ask">آزمون تمام شد: امتیاز شما <strong>' + fa(score) + ' از ' + fa(queue.length) + '</strong> (' + fa(pct) + '٪)</p>' +
        '<p class="control-hint">' + (pct >= 80 ? 'آفرین! اندام‌ها را خوب می‌شناسید.' : 'کارت‌های اطلاعات اندام‌ها را دوباره بخوانید و دوباره امتحان کنید.') + '</p>';
      api.setPicker(null);
    }

    function pick(id) {
      if (!playing) return false;
      if (locked) return true;
      const target = queue[index];
      locked = true;
      if (id === target) {
        score++;
        api.flash(id, 'is-correct');
        ctx.notify('درست است!');
      } else {
        api.flash(id, 'is-wrong');
        api.flash(target, 'is-correct');
        ctx.notify('این «' + organById(id).name + '» بود؛ پاسخ درست: «' + organById(target).name + '».');
      }
      timer = setTimeout(function () {
        locked = false;
        index++;
        if (index >= queue.length) finish(); else showQuestion();
      }, 1200);
      return true;
    }

    api.setPicker(null);

    return {
      start: function () {
        clearTimeout(timer);
        locked = false;
        queue = shuffle(ORGANS.map(function (o) { return o.id; }));
        index = 0;
        score = 0;
        playing = true;
        api.clearSelection();
        api.setSystem('all');
        api.setPicker(pick);
        ctx.setRunning(true);
        showQuestion();
      },
      stop: function () {
        clearTimeout(timer);
        playing = false;
        locked = false;
        api.setPicker(null);
        quizEl.hidden = true;
        ctx.setRunning(false);
      },
      reset: function () {
        clearTimeout(timer);
        playing = false;
        locked = false;
        api.setPicker(null);
        quizEl.hidden = true;
        api.setSystem('all');
        api.clearSelection();
        ctx.setRunning(false);
      },
      destroy: function () { clearTimeout(timer); }
    };
  }

  B.registerSimulation('anatomy', createAnatomySimulation);
})(window);
