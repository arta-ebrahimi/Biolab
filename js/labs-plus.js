/* ==========================================================
   BioLab – labs-plus.js
   موتور مشترک «آزمایشگاه مدل‌محور» + آزمایش‌های تازهٔ اندام‌ها.
   هر آزمایش: لغزنده‌ها ← مدل ریاضی ← تصویر زندهٔ اندام، نوار نتایج،
   ثبت داده در جدول، نمودار و اجرای خودکار (جاروب متغیر اول).
   افزودن آزمایش جدید: یک شیء به آرایهٔ LABS اضافه کنید.
   ========================================================== */
(function (global) {
  'use strict';
  const B = global.BioLab;
  if (!B || !B.registerExperiment || !B.simUtils) { console.error('BioLab: labs-plus به هستهٔ برنامه نیاز دارد.'); return; }
  const fa = B.fa;
  const clamp = B.simUtils.clamp;
  const ex = function (x) { return Math.exp(x); };

  [{ id: 'support', name: 'استخوان و ماهیچه', icon: 'user', description: 'ساختار و حرکت بدن: استخوان‌ها و ماهیچه‌ها.' },
   { id: 'endocrine', name: 'غدد و ایمنی', icon: 'flask', description: 'هورمون‌ها و دفاع بدن: تیروئید و طحال.' }].forEach(function (c) {
    try { B.registerCategory(c); } catch (e) { console.error('BioLab:', e); }
  });

  /* ---------- تعریف آزمایش‌ها ---------- */
  // v: لغزنده‌ها [id,برچسب,min,max,step,پیش‌فرض]  o: خروجی‌ها [id,برچسب,واحد,max,رقم اعشار,تابع]
  const LABS = [
    { id: 'hearing', organ: 'ear', cat: 'senses', icon: 'eye', title: 'شنوایی و شدت صدا',
      summary: 'فرکانس و شدت صدا را تغییر دهید و ببینید گوش کدام صداها را می‌شنود و کی در خطر است.',
      v: [['f', 'فرکانس صدا (هرتز)', 100, 16000, 100, 1000], ['db', 'شدت صدا (دسی‌بل)', 0, 120, 1, 50]],
      o: [['th', 'کمترین شدت قابل شنیدن', 'dB', 60, 0, function (x) { return -5 + 25 * Math.pow(Math.log10(x.f / 3000), 2); }],
          ['margin', 'حاشیهٔ شنیدن', 'dB', 120, 0, function (x, p) { return Math.max(0, x.db - p.th); }],
          ['drum', 'ارتعاش پردهٔ صماخ', '٪', 100, 0, function (x, p) { return clamp(p.margin / 90 * 100, 0, 100); }]],
      st: function (x, p) { return x.db >= 85 ? ['هشدار: شدت بالای ۸۵ دسی‌بل در درازمدت به سلول‌های مویی حلزون آسیب می‌زند.', 'warn'] : p.margin > 0 ? ['صدا شنیده می‌شود.', 'ok'] : ['این صدا برای گوش خیلی ضعیف است و شنیده نمی‌شود.', 'info']; },
      fx: function (x, p) { return { pulse: p.margin > 0 ? 0.35 - 0.25 * p.drum / 100 : 0, amp: 0.02 + p.drum / 100 * 0.1, glow: x.db >= 85 ? 1 : 0, color: '#e8a03c' }; },
      goal: 'بررسی می‌کنیم گوش به چه فرکانس‌ها و شدت‌هایی حساس است.',
      obs: ['در حدود ۲۰۰۰ تا ۴۰۰۰ هرتز، گوش با کمترین شدت صدا را می‌شنود.', 'صدای بسیار کم‌بسامد یا پربسامد باید شدیدتر باشد تا شنیده شود.'],
      expl: ['موج صوتی پردهٔ صماخ را می‌لرزاند، سه استخوانچه ارتعاش را تقویت می‌کنند و سلول‌های مویی حلزون آن را به پیام عصبی تبدیل می‌کنند.', 'سلول‌های مویی آسیب‌دیده بازسازی نمی‌شوند؛ پس از صدای بلند محافظت کنید. منحنی مدل ساده‌شده است.'],
      concl: 'گوش بیشترین حساسیت را در میانهٔ فرکانس‌ها دارد و صدای بلند به آن آسیب می‌زند.',
      q: [['کدام استخوانچه‌ها در گوش میانی‌اند؟', ['چکشی، سندانی، رکابی', 'ران، ساق، بازو', 'جمجمه و فک', 'مهره‌ها'], 0, 'سه استخوانچهٔ گوش میانی ارتعاش را تقویت می‌کنند.'], ['سلول‌های مویی در کدام بخش گوش‌اند؟', ['پردهٔ صماخ', 'حلزون', 'نرمهٔ گوش', 'مجرای بیرونی'], 1, 'گیرنده‌های شنوایی در حلزون‌اند.']] },
    { id: 'taste', organ: 'tongue', cat: 'senses', icon: 'droplet', title: 'چشایی و غلظت',
      summary: 'غلظت ماده و دمای غذا را تغییر دهید و شدت طعم را روی زبان ببینید.',
      v: [['c', 'غلظت ماده شیرین (٪)', 0, 10, 0.5, 2], ['t', 'دمای نوشیدنی (°C)', 5, 60, 1, 25]],
      o: [['fac', 'اثر دما بر حس طعم', '٪', 100, 0, function (x) { return clamp(100 - Math.pow((x.t - 30) / 30, 2) * 70, 20, 100); }],
          ['int', 'شدت طعم احساس‌شده', '٪', 100, 0, function (x, p) { return 100 * (1 - ex(-x.c / 2.5)) * p.fac / 100; }],
          ['buds', 'جوانه‌های چشایی فعال', 'عدد', 100, 0, function (x, p) { return Math.round(p.int); }]],
      st: function (x, p) { return p.int < 8 ? ['طعم تقریباً حس نمی‌شود؛ غلظت از «آستانهٔ چشایی» کمتر است.', 'info'] : x.t > 50 ? ['نوشیدنی خیلی داغ است؛ علاوه بر کم شدن حس چشایی، به دهان آسیب می‌زند.', 'warn'] : ['طعم به‌خوبی حس می‌شود.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: p.int / 100, color: '#ff7aa0' }; },
      goal: 'بررسی می‌کنیم غلظت و دما چطور بر شدت طعم اثر می‌گذارند.',
      obs: ['با زیاد شدن غلظت، شدت طعم زیاد می‌شود ولی کم‌کم به یک حد می‌رسد.', 'نوشیدنی خیلی سرد یا خیلی داغ طعم را ضعیف‌تر نشان می‌دهد.'],
      expl: ['مولکول‌های محلول در بزاق به گیرنده‌های جوانه‌های چشایی می‌رسند و پیام عصبی به مغز می‌رود.', 'زبان پنج طعم اصلی دارد: شیرین، شور، ترش، تلخ و اومامی. هر نقطهٔ زبان به همهٔ طعم‌ها حساس است.'],
      concl: 'شدت طعم به غلظت ماده و دما بستگی دارد و گیرنده‌ها اشباع می‌شوند.',
      q: [['جوانه‌های چشایی به کدام ماده برای رسیدن به گیرنده‌ها نیاز دارند؟', ['بزاق', 'خون', 'صفرا', 'مخاط معده'], 0, 'مولکول‌ها در بزاق حل می‌شوند.'], ['کدام یک طعم پایه نیست؟', ['شیرین', 'تلخ', 'اومامی', 'تند و سوزان'], 3, 'تندی بیشتر حس درد/دماست.']] },
    { id: 'skin-temp', organ: 'skin', cat: 'senses', icon: 'sun', title: 'پوست و تنظیم دما',
      summary: 'دمای محیط را تغییر دهید و ببینید پوست با عرق و تغییر جریان خون دمای بدن را چطور ثابت نگه می‌دارد.',
      v: [['T', 'دمای محیط (°C)', 0, 45, 1, 25]],
      o: [['flow', 'جریان خون پوست', '٪', 100, 0, function (x) { return clamp(10 + (x.T - 10) * 3, 10, 100); }],
          ['sweat', 'میزان تعریق', 'mL/h', 600, 0, function (x) { return Math.max(0, (x.T - 28) * 30); }],
          ['shiver', 'لرزش ماهیچه‌ها', '٪', 100, 0, function (x) { return Math.max(0, (15 - x.T) * 6); }]],
      st: function (x) { return x.T < 15 ? ['سرد است: رگ‌های پوست تنگ و ماهیچه‌ها می‌لرزند تا گرما تولید شود.', 'info'] : x.T > 33 ? ['گرم است: رگ‌ها گشاد و عرق ترشح می‌شود تا با تبخیر بدن خنک شود.', 'warn'] : ['دمای راحت؛ دمای مرکز بدن حدود ۳۷ درجه می‌ماند.', 'ok']; },
      fx: function (x, p) { return { pulse: p.shiver > 0 ? 0.12 : 0, amp: 0.02, glow: p.sweat / 600, color: '#5aa7ff' }; },
      goal: 'بررسی می‌کنیم پوست چگونه با تغییر دمای محیط، دمای بدن را ثابت نگه می‌دارد.',
      obs: ['در هوای گرم جریان خون پوست و تعریق زیاد می‌شود.', 'در هوای سرد جریان خون پوست کم می‌شود و لرزش آغاز می‌شود.'],
      expl: ['پوست با گشاد و تنگ کردن رگ‌ها گرما را از دست می‌دهد یا نگه می‌دارد؛ تبخیر عرق بدن را خنک می‌کند.', 'مرکز تنظیم دما در مغز (هیپوتالاموس) است. پوست همچنین سد محافظ، گیرندهٔ لمس و درد و سازندهٔ ویتامین D است.'],
      concl: 'پوست با کمک مغز دمای بدن را در حدود ۳۷ درجه ثابت نگه می‌دارد.',
      q: [['در هوای گرم کدام اتفاق می‌افتد؟', ['رگ‌های پوست تنگ می‌شوند', 'تعریق زیاد می‌شود', 'لرزش شروع می‌شود', 'قلب می‌ایستد'], 1, 'تبخیر عرق بدن را خنک می‌کند.'], ['مرکز تنظیم دمای بدن کجاست؟', ['کبد', 'مغز', 'کلیه', 'شش'], 1, 'هیپوتالاموس در مغز.']] },
    { id: 'smell', organ: 'nose', cat: 'senses', icon: 'lung', title: 'بویایی و عادت حسی',
      summary: 'غلظت بو و مدت مواجهه را عوض کنید و ببینید چرا کم‌کم بو را حس نمی‌کنیم.',
      v: [['c', 'غلظت بو', 0, 100, 1, 40], ['t', 'مدت مواجهه (ثانیه)', 0, 60, 1, 0]],
      o: [['sig', 'پیام گیرنده‌ها', '٪', 100, 0, function (x) { return 100 * (1 - ex(-x.c / 20)); }],
          ['ad', 'سازگاری (کاهش حس)', '٪', 100, 0, function (x) { return 85 * (1 - ex(-x.t / 15)); }],
          ['pr', 'بوی حس‌شده', '٪', 100, 0, function (x, p) { return p.sig * (1 - p.ad / 100); }]],
      st: function (x, p) { return p.pr < 10 ? ['بو تقریباً حس نمی‌شود؛ یا غلظت کم است یا بدن به آن عادت کرده.', 'info'] : ['بو حس می‌شود.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: p.pr / 100, color: '#b98cff' }; },
      goal: 'بررسی می‌کنیم چرا بعد از مدتی بوی یکنواخت را حس نمی‌کنیم.',
      obs: ['با ثابت ماندن غلظت، با گذشت زمان بوی حس‌شده کم می‌شود.', 'غلظت بیشتر پیام قوی‌تر می‌فرستد.'],
      expl: ['مولکول‌های بو در مخاط سقف بینی حل می‌شوند و به گیرنده‌های بویایی می‌چسبند.', 'گیرنده‌ها با مواجههٔ طولانی کم‌حساس می‌شوند (سازگاری حسی)؛ برای همین بوی خانهٔ خودمان را نمی‌فهمیم.'],
      concl: 'بویایی به غلظت بو و مدت مواجهه بستگی دارد و بدن به بوهای ثابت عادت می‌کند.',
      q: [['گیرنده‌های بویایی کجا هستند؟', ['سقف حفرهٔ بینی', 'نای', 'زبان', 'پرده صماخ'], 0, 'در مخاط سقف حفرهٔ بینی.'], ['به عادت کردن به یک بو چه می‌گویند؟', ['سازگاری حسی', 'بازتاب', 'انعکاس', 'تنفس'], 0, 'گیرنده‌ها کم‌حساس می‌شوند.']] },
    { id: 'swallow', organ: 'esophagus', cat: 'digestion', icon: 'timer', title: 'بلع و حرکات مری',
      summary: 'اندازهٔ لقمه و غلظت غذا را تغییر دهید و زمان عبور از مری را ببینید.',
      v: [['s', 'اندازهٔ لقمه (mL)', 2, 20, 1, 8], ['visc', 'غلظت غذا (۱ آب تا ۱۰ نان خشک)', 1, 10, 1, 3]],
      o: [['time', 'زمان عبور از مری', 's', 15, 1, function (x) { return 3 + x.visc * 0.55 + x.s * 0.12; }],
          ['force', 'قدرت انقباض موجی', '٪', 100, 0, function (x) { return clamp(20 + x.visc * 5 + x.s * 2, 0, 100); }]],
      st: function (x, p) { return p.time > 9 ? ['لقمهٔ بزرگ و خشک دیر پایین می‌رود؛ خوب بجوید و آب بنوشید.', 'warn'] : ['بلع طبیعی: مری با حرکات موجی غذا را پایین می‌برد.', 'ok']; },
      fx: function (x, p) { return { pulse: p.time / 8, amp: 0.04, glow: 0, color: '#f0a070' }; },
      goal: 'بررسی می‌کنیم غذا با چه سرعتی از مری عبور می‌کند.',
      obs: ['غذای غلیظ و لقمهٔ بزرگ‌تر زمان عبور بیشتری می‌خواهد.', 'انقباض موجی برای غذای سفت قوی‌تر است.'],
      expl: ['ماهیچه‌های مری موجی از انقباض را از بالا به پایین می‌فرستند (حرکات دودی) و غذا حتی در حالت وارونه هم پایین می‌رود.', 'در انتهای مری بندآورندهٔ معده برگشت غذا را می‌گیرد.'],
      concl: 'غذا با حرکات موجی ماهیچه‌های مری پایین می‌رود و زمان عبور به اندازه و غلظت لقمه بستگی دارد.',
      q: [['به حرکات موجی مری چه می‌گویند؟', ['حرکات دودی', 'تنفس', 'سکسکه', 'انعکاس'], 0, 'حرکات دودی (پریستالسیس).'], ['مری غذا را به کجا می‌رساند؟', ['معده', 'نای', 'کبد', 'شش'], 0, 'به معده.']] },
    { id: 'dental', organ: 'teeth', cat: 'digestion', icon: 'check', title: 'دندان و خوراکی شیرین',
      summary: 'تعداد دفعات خوردن شیرینی و مسواک زدن را تغییر دهید و ببینید اسیدیتهٔ دهان و خطر پوسیدگی چه می‌شود.',
      v: [['sn', 'خوراکی شیرین در روز (بار)', 0, 8, 1, 2], ['br', 'مسواک در روز (بار)', 0, 3, 1, 2]],
      o: [['ph', 'کمترین pH پلاک', '', 7, 1, function (x) { return clamp(6.9 - 0.32 * x.sn + 0.25 * x.br, 4.5, 7); }],
          ['acid', 'زمان تماس با اسید', 'min', 240, 0, function (x) { return Math.max(0, x.sn * 30 - x.br * 18); }],
          ['risk', 'خطر پوسیدگی مینا', '٪', 100, 0, function (x, p) { return clamp(p.acid / 2.2, 0, 100); }]],
      st: function (x, p) { return p.ph < 5.5 ? ['زیر pH ‏۵٫۵ مینا شروع به حل شدن می‌کند.', 'warn'] : ['اسیدیته در محدودهٔ امن است.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: p.risk / 100, color: '#ff5a4a' }; },
      goal: 'بررسی می‌کنیم رفتار غذایی چطور به دندان‌ها آسیب می‌زند.',
      obs: ['هر بار خوردن شیرینی pH دهان را مدتی پایین می‌آورد.', 'مسواک زدن زمان تماس با اسید را کم می‌کند.'],
      expl: ['باکتری‌های پلاک قند را به اسید تبدیل می‌کنند و اسید مینای دندان را حل می‌کند (پوسیدگی).', 'تعداد دفعات خوردن از مقدار آن مهم‌تر است؛ بزاق به خنثی شدن اسید کمک می‌کند.'],
      concl: 'کم کردن دفعات شیرینی و مسواک منظم خطر پوسیدگی را کم می‌کند.',
      q: [['اسید پلاک از چه چیزی ساخته می‌شود؟', ['قند', 'آب', 'نمک', 'کلسیم'], 0, 'باکتری‌ها قند را به اسید تبدیل می‌کنند.'], ['کدام بخش دندان سخت‌ترین است؟', ['مینا', 'عصب', 'پالپ', 'لثه'], 0, 'مینا سخت‌ترین بافت بدن است.']] },
    { id: 'bone-density', organ: 'bone', cat: 'support', icon: 'user', title: 'استخوان، کلسیم و ورزش',
      summary: 'مصرف کلسیم و ورزش را تغییر دهید و تراکم و استحکام استخوان را ببینید.',
      v: [['ca', 'کلسیم مصرفی (mg در روز)', 200, 1500, 50, 800], ['ex', 'ورزش (ساعت در هفته)', 0, 10, 1, 3]],
      o: [['den', 'تراکم استخوان', '٪', 100, 0, function (x) { return clamp(30 + 35 * (1 - ex(-x.ca / 600)) + x.ex * 3.5, 0, 100); }],
          ['str', 'مقاومت در برابر شکستگی', '٪', 100, 0, function (x, p) { return p.den * 0.95; }]],
      st: function (x, p) { return p.den < 55 ? ['تراکم کم؛ خطر پوکی استخوان بیشتر است.', 'warn'] : ['استخوان‌ها محکم‌اند.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: p.den / 100, color: '#f5e6b0' }; },
      goal: 'بررسی می‌کنیم کلسیم و ورزش چطور استخوان را محکم می‌کنند.',
      obs: ['با کلسیم بیشتر تراکم بالا می‌رود ولی اثرش به یک حد می‌رسد.', 'ورزش سنگین و فشار روی استخوان تراکم را افزایش می‌دهد.'],
      expl: ['استخوان بافت زنده است و مدام ساخته و بازسازی می‌شود. کلسیم و فسفر مادهٔ معدنی آن را می‌سازند و ویتامین D جذب کلسیم را بهتر می‌کند.', 'ورزش و فشار روی استخوان آن را تحریک می‌کند تا محکم‌تر شود.'],
      concl: 'کلسیم کافی، ویتامین D و ورزش استخوان‌ها را محکم نگه می‌دارند.',
      q: [['کدام ماده استخوان را سخت می‌کند؟', ['کلسیم', 'آهن', 'سدیم', 'ید'], 0, 'کلسیم و فسفر.'], ['ویتامین D چه کمکی می‌کند؟', ['جذب کلسیم', 'انعقاد خون', 'دید در شب', 'ساخت انسولین'], 0, 'جذب کلسیم را بهتر می‌کند.']] },
    { id: 'muscle-force', organ: 'muscle', cat: 'support', icon: 'heart', title: 'ماهیچه، تحریک و نیرو',
      summary: 'بسامد تحریک عصبی و تعداد رشته‌های فعال را تغییر دهید و جمع‌شدن انقباض‌ها تا کزاز را ببینید.',
      v: [['f', 'بسامد تحریک (هرتز)', 1, 60, 1, 5], ['mu', 'رشته‌های فعال (٪)', 10, 100, 5, 50]],
      o: [['tet', 'اثر جمع‌شدن انقباض', '٪', 100, 0, function (x) { return 100 * (1 - ex(-x.f / 12)); }],
          ['force', 'نیروی ماهیچه', '٪', 100, 0, function (x, p) { return x.mu * (0.25 + 0.75 * p.tet / 100); }]],
      st: function (x, p) { return x.f >= 35 ? ['انقباض پیوسته (کزاز فیزیولوژیک): نیرو به بیشینه می‌رسد.', 'ok'] : x.f >= 12 ? ['انقباض‌ها روی هم جمع می‌شوند و نیرو بیشتر می‌شود.', 'info'] : ['انقباض‌های جداگانه (تک‌انقباض)؛ نیرو کم است.', 'info']; },
      fx: function (x, p) { return { pulse: clamp(1 / (x.f * 0.5), 0.1, 1), amp: 0.03 + p.force / 100 * 0.12, glow: 0, color: '#ff6a5a' }; },
      goal: 'بررسی می‌کنیم ماهیچه چگونه نیرو را زیاد می‌کند.',
      obs: ['با تند شدن تحریک، انقباض‌ها روی هم جمع می‌شوند.', 'با فعال شدن رشته‌های بیشتر، نیرو زیاد می‌شود.'],
      expl: ['ماهیچه با پیام عصبی منقبض می‌شود: رشته‌های اکتین و میوزین روی هم می‌لغزند.', 'ماهیچه‌ها فقط می‌کشند، نه می‌رانند؛ برای همین جفت‌جفت (مخالف هم) کار می‌کنند.'],
      concl: 'نیروی ماهیچه با بسامد تحریک و تعداد رشته‌های فعال زیاد می‌شود.',
      q: [['کدام رشته‌ها در انقباض ماهیچه روی هم می‌لغزند؟', ['اکتین و میوزین', 'کلاژن و کراتین', 'هموگلوبین', 'انسولین'], 0, 'اکتین و میوزین.'], ['ماهیچه‌ها چطور کار می‌کنند؟', ['فقط می‌کشند', 'فقط می‌رانند', 'هر دو', 'هیچ‌کدام'], 0, 'فقط می‌کشند؛ برای برگشتن ماهیچهٔ مخالف لازم است.']] },
    { id: 'blood-altitude', organ: 'blood', cat: 'circulation', icon: 'droplet', title: 'خون و ارتفاع',
      summary: 'ارتفاع و روزهای سازگاری را تغییر دهید و تعداد گلبول‌های قرمز و اکسیژن خون را ببینید.',
      v: [['alt', 'ارتفاع (متر)', 0, 5000, 250, 0], ['d', 'روزهای سازگاری', 0, 30, 1, 0]],
      o: [['rbc', 'گلبول قرمز (میلیون در µL)', '', 8, 1, function (x) { return 5 + x.alt / 1000 * 0.35 * (1 - ex(-x.d / 10)); }],
          ['sat', 'اشباع اکسیژن خون', '٪', 100, 0, function (x) { return 98 - x.alt / 1000 * 3.5 + x.alt / 1000 * 2.4 * (1 - ex(-x.d / 10)); }]],
      st: function (x, p) { return p.sat < 88 ? ['اکسیژن خون کم است؛ سرگیجه و تنگی نفس ممکن است.', 'warn'] : x.d > 5 && x.alt > 1500 ? ['بدن با ساختن گلبول‌های قرمز بیشتر سازگار می‌شود.', 'ok'] : ['اکسیژن خون در محدودهٔ طبیعی است.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: (100 - p.sat) / 20, color: '#4a7cff' }; },
      goal: 'بررسی می‌کنیم بدن در ارتفاع زیاد چگونه با کمبود اکسیژن کنار می‌آید.',
      obs: ['در ارتفاع زیاد اشباع اکسیژن کم می‌شود.', 'با گذشت روزها گلبول‌های قرمز زیاد و اشباع بهتر می‌شود.'],
      expl: ['هموگلوبین گلبول‌های قرمز اکسیژن را حمل می‌کند. در ارتفاع زیاد فشار اکسیژن کم است و کلیه‌ها هورمونی می‌فرستند که مغز استخوان را به ساخت گلبول بیشتر وادار می‌کند.', 'گلبول قرمز هسته ندارد و حدود ۱۲۰ روز عمر می‌کند.'],
      concl: 'بدن با افزایش گلبول‌های قرمز به کمبود اکسیژن در ارتفاع سازگار می‌شود.',
      q: [['اکسیژن را کدام ماده در خون حمل می‌کند؟', ['هموگلوبین', 'انسولین', 'صفرا', 'کلسیم'], 0, 'هموگلوبین گلبول قرمز.'], ['گلبول‌های قرمز در کجا ساخته می‌شوند؟', ['مغز استخوان', 'کبد', 'معده', 'مثانه'], 0, 'در مغز استخوان.']] },
    { id: 'spleen-defense', organ: 'spleen', cat: 'endocrine', icon: 'flask', title: 'طحال و دفاع بدن',
      summary: 'میزان عفونت و فرسودگی گلبول‌ها را تغییر دهید و پاسخ طحال را ببینید.',
      v: [['inf', 'شدت عفونت (٪)', 0, 100, 5, 20], ['old', 'گلبول‌های فرسوده (٪)', 0, 100, 5, 20]],
      o: [['clear', 'گلبول‌های فرسودهٔ پاکسازی‌شده', '٪', 100, 0, function (x) { return Math.min(100, x.old * 0.9 + 5); }],
          ['imm', 'فعالیت سلول‌های ایمنی', '٪', 100, 0, function (x) { return clamp(15 + x.inf * 0.85, 0, 100); }],
          ['size', 'اندازهٔ طحال', '٪', 160, 0, function (x, p) { return 100 + p.imm * 0.4; }]],
      st: function (x, p) { return x.inf > 70 ? ['عفونت شدید: طحال بزرگ می‌شود و سلول‌های ایمنی فعال‌تر می‌شوند.', 'warn'] : ['طحال در حالت عادی کار می‌کند.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: 0, glow: p.imm / 100, color: '#d65aa6' }; },
      goal: 'بررسی می‌کنیم طحال چه نقشی در پاکسازی خون و دفاع دارد.',
      obs: ['با شدیدتر شدن عفونت، فعالیت ایمنی بالا می‌رود.', 'گلبول‌های فرسوده بیشتر باشند، پاکسازی بیشتر انجام می‌شود.'],
      expl: ['طحال گلبول‌های قرمز فرسوده را از خون جدا می‌کند و بخشی از خون را ذخیره می‌کند.', 'در طحال لنفوسیت‌ها و درشت‌خوارها با میکروب‌های خون مقابله می‌کنند.'],
      concl: 'طحال خون را پاک می‌کند و در ایمنی بدن نقش دارد.',
      q: [['کدام کار از طحال است؟', ['پاکسازی گلبول‌های فرسوده', 'ساخت صفرا', 'ساخت ادرار', 'تبادل گاز'], 0, 'پاکسازی خون و ایمنی.'], ['طحال در کدام سمت شکم است؟', ['چپ', 'راست', 'پایین‌ترین', 'پشت سر'], 0, 'سمت چپ بالای شکم.']] },
    { id: 'thyroid-iodine', organ: 'thyroid', cat: 'endocrine', icon: 'flask', title: 'تیروئید و ید',
      summary: 'میزان ید دریافتی را تغییر دهید و ساخت هورمون و سوخت‌وساز بدن را ببینید.',
      v: [['iod', 'ید دریافتی (µg در روز)', 0, 300, 10, 150]],
      o: [['hor', 'هورمون تیروئید', '٪', 100, 0, function (x) { return 100 * (1 - ex(-x.iod / 60)); }],
          ['bmr', 'سوخت‌وساز پایه', 'kcal/h', 100, 0, function (x, p) { return 55 + p.hor * 0.35; }],
          ['goit', 'خطر بزرگ شدن غده (گواتر)', '٪', 100, 0, function (x) { return clamp((60 - x.iod) * 1.6, 0, 100); }]],
      st: function (x, p) { return x.iod < 50 ? ['ید کم است: غده برای جبران بزرگ می‌شود (گواتر).', 'warn'] : ['ید کافی است و هورمون به اندازه ساخته می‌شود.', 'ok']; },
      fx: function (x, p) { return { pulse: 0, amp: p.goit / 100 * 0.18, glow: p.hor / 100, color: '#ff8a6a' }; },
      goal: 'بررسی می‌کنیم تیروئید برای ساخت هورمون به چه چیزی نیاز دارد.',
      obs: ['با کم شدن ید، هورمون کم می‌شود.', 'کمبود ید خطر بزرگ شدن غده را زیاد می‌کند.'],
      expl: ['تیروئید با ید هورمون‌هایی می‌سازد که سرعت سوخت‌وساز سلول‌ها را تنظیم می‌کنند.', 'نمک یددار ید لازم را تأمین می‌کند. مدل ساده است و تشخیص پزشکی نیست.'],
      concl: 'تیروئید برای ساخت هورمون به ید نیاز دارد و کمبود آن سوخت‌وساز و اندازهٔ غده را به هم می‌زند.',
      q: [['تیروئید برای ساخت هورمون به چه چیزی نیاز دارد؟', ['ید', 'آهن', 'کلسیم', 'نمک طعام'], 0, 'به ید.'], ['هورمون تیروئید چه چیزی را تنظیم می‌کند؟', ['سوخت‌وساز', 'قند خون', 'فشار نور', 'شنوایی'], 0, 'سرعت سوخت‌وساز.']] }
  ];

  /* ---------- موتور شبیه‌سازی ---------- */
  function slider(id, label, min, max, step, val) {
    return '<div class="control"><label for="' + id + '">' + label + ': <output id="' + id + '-out" for="' + id + '"></output></label><div class="range-row"><span>' + fa(min) + '</span>' +
      '<input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" aria-label="' + label + '"><span>' + fa(max) + '</span></div></div>';
  }

  function makeSim(cfg) {
    return function (ctx) {
      const stage = ctx.stage, controls = ctx.controls, results = ctx.results;
      const vals = {}; cfg.v.forEach(function (s) { vals[s[0]] = s[5]; });
      let rows = [], timer = 0, raf = 0;
      const first = cfg.v[0], out0 = cfg.o[0];

      stage.innerHTML = '<div class="ml-stage"><div class="ml-art" data-el="art">' + B.organArt(cfg.organ, 'ml-svg') + '</div>' +
        '<div class="ml-bars">' + cfg.o.map(function (o, i) { return '<div class="ml-meter"><span>' + o[1] + ': <b data-el="v' + i + '"></b></span><div class="ml-track"><i data-el="b' + i + '"></i></div></div>'; }).join('') + '</div></div>';
      controls.innerHTML = cfg.v.map(function (s) { return slider('ml-' + s[0], s[1], s[2], s[3], s[4], s[5]); }).join('') +
        '<div class="control-row"><button type="button" class="btn btn-primary btn-sm" data-act="rec">' + B.icon('plus') + ' ثبت نتیجه</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-act="clr">' + B.icon('trash') + ' پاک کردن جدول</button></div>' +
        '<p class="control-hint">«اجرای خودکار» متغیر «' + first[1] + '» را از کم به زیاد می‌برد و نتیجه‌ها را در جدول و نمودار ثبت می‌کند.</p>';
      results.innerHTML = '<div class="metrics">' + cfg.o.map(function (o, i) { return '<div class="metric"><span class="metric-label">' + o[1] + '</span><strong data-r="m' + i + '"></strong></div>'; }).join('') + '</div>' +
        '<p class="result-message" data-r="msg" aria-live="polite"></p>' +
        '<div class="ml-chart-wrap"><svg class="ml-chart" viewBox="0 0 300 170" role="img" aria-label="نمودار ' + out0[1] + ' بر حسب ' + first[1] + '" data-el="chart"></svg></div>' +
        '<div class="ml-table-wrap"><table class="ml-table"><caption>داده‌های ثبت‌شده</caption><thead><tr>' + cfg.v.map(function (s) { return '<th>' + s[1].split('(')[0] + '</th>'; }).join('') + cfg.o.map(function (o) { return '<th>' + o[1] + '</th>'; }).join('') + '</tr></thead><tbody data-el="tb"></tbody></table></div>' +
        '<p class="notice">مدل آموزشی و ساده‌شده است و جایگزین راهنمای پزشکی نیست.</p>';

      const q = function (r, s) { return r.querySelector(s); };
      const art = q(stage, '[data-el="art"]'), msg = q(results, '[data-r="msg"]');
      const chart = q(results, '[data-el="chart"]'), tb = q(results, '[data-el="tb"]');

      function calc() { const p = {}; cfg.o.forEach(function (o) { p[o[0]] = o[5](vals, p); }); return p; }
      function fmt(o, n) { return fa(n, o[4]) + (o[2] ? ' ' + o[2] : ''); }

      function drawChart() {
        const X = function (v) { return 34 + (v - first[2]) / (first[3] - first[2]) * 250; }, Y = function (v) { return 140 - clamp(v / out0[3], 0, 1) * 120; };
        let s = '<path d="M34 20V140H284" stroke="#9db3a8" fill="none"/>';
        [0, 0.5, 1].forEach(function (k) { s += '<text x="30" y="' + (144 - k * 120) + '" text-anchor="end" font-size="9" fill="#55655d">' + fa(Math.round(out0[3] * k)) + '</text>'; });
        s += '<text x="159" y="162" text-anchor="middle" font-size="9" fill="#55655d">' + first[1] + '</text><text x="10" y="80" font-size="9" fill="#55655d" transform="rotate(-90 10 80)" text-anchor="middle">' + out0[1] + '</text>';
        const pts = rows.map(function (r) { return [r.v[first[0]], r.p[out0[0]]]; }).sort(function (a, b) { return a[0] - b[0]; });
        if (pts.length > 1) s += '<polyline fill="none" stroke="#1f7a45" stroke-width="2" points="' + pts.map(function (p) { return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' ') + '"/>';
        pts.forEach(function (p) { s += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="3.5" fill="#fff" stroke="#1f7a45" stroke-width="2"/>'; });
        s += '<circle cx="' + X(vals[first[0]]).toFixed(1) + '" cy="' + Y(calc()[out0[0]]).toFixed(1) + '" r="5" fill="#e8a03c" opacity=".9"><title>وضعیت فعلی</title></circle>';
        chart.innerHTML = s;
      }
      function drawTable() {
        tb.innerHTML = rows.length ? rows.map(function (r) {
          return '<tr>' + cfg.v.map(function (s) { return '<td>' + fa(r.v[s[0]], s[4] < 1 ? 1 : 0) + '</td>'; }).join('') + cfg.o.map(function (o) { return '<td>' + fa(r.p[o[0]], o[4]) + '</td>'; }).join('') + '</tr>';
        }).join('') : '<tr><td colspan="' + (cfg.v.length + cfg.o.length) + '">هنوز نتیجه‌ای ثبت نشده است.</td></tr>';
      }
      function render() {
        const p = calc(), st = cfg.st(vals, p), fx = cfg.fx(vals, p);
        cfg.v.forEach(function (s) { controls.querySelector('#ml-' + s[0] + '-out').textContent = fa(vals[s[0]], s[4] < 1 ? 1 : 0); });
        cfg.o.forEach(function (o, i) {
          q(results, '[data-r="m' + i + '"]').textContent = fmt(o, p[o[0]]);
          q(stage, '[data-el="v' + i + '"]').textContent = fmt(o, p[o[0]]);
          q(stage, '[data-el="b' + i + '"]').style.width = (clamp(p[o[0]] / o[3], 0, 1) * 100).toFixed(0) + '%';
        });
        msg.textContent = st[0]; msg.className = 'result-message tone-' + st[1];
        art.style.setProperty('--spd', fx.pulse ? fx.pulse.toFixed(2) + 's' : '0s');
        art.style.setProperty('--amp', (1 + fx.amp).toFixed(3));
        art.style.filter = fx.glow > 0.05 ? 'drop-shadow(0 0 ' + (4 + fx.glow * 16).toFixed(0) + 'px ' + fx.color + ')' : 'none';
        art.classList.toggle('is-pulsing', !!fx.pulse);
        drawChart();
      }
      function record() {
        const key = JSON.stringify(vals);
        if (rows.some(function (r) { return r.key === key; })) return;
        rows.push({ key: key, v: Object.assign({}, vals), p: calc() });
        if (rows.length > 10) rows.shift();
        drawTable(); drawChart();
      }
      function bind(s) {
        const el = controls.querySelector('#ml-' + s[0]);
        el.addEventListener('input', function () { vals[s[0]] = parseFloat(el.value); render(); });
      }
      cfg.v.forEach(bind);
      controls.addEventListener('click', function (e) {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'rec') { record(); ctx.notify('نتیجه ثبت شد.'); }
        else { rows = []; drawTable(); drawChart(); }
      });
      function setVar(s, v) { vals[s[0]] = v; controls.querySelector('#ml-' + s[0]).value = v; }

      function sweep() {
        const steps = 8, span = first[3] - first[2];
        let i = 0;
        timer = setInterval(function () {
          if (i > steps) { halt(); ctx.notify('اجرای خودکار تمام شد؛ نمودار را ببینید.'); return; }
          setVar(first, Math.round((first[2] + span * i / steps) / first[4]) * first[4]); render(); record(); i++;
        }, 700);
      }
      function halt() { clearInterval(timer); timer = 0; ctx.setRunning(false); }
      render(); drawTable();
      return {
        start: function () { rows = []; drawTable(); ctx.setRunning(true); sweep(); },
        stop: function () { halt(); },
        reset: function () { halt(); rows = []; cfg.v.forEach(function (s) { setVar(s, s[5]); }); drawTable(); render(); },
        destroy: function () { clearInterval(timer); }
      };
    };
  }

  function makeExp(c) {
    return {
      id: c.id, title: c.title, categoryId: c.cat, icon: c.icon, organId: c.organ, featured: false, summary: c.summary,
      keywords: [c.title, B.getOrgans().filter(function (o) { return o.id === c.organ; }).map(function (o) { return o.name; })[0] || ''].concat(c.title.split(' ')),
      duration: 'حدود ۵ دقیقه', level: 'مقدماتی', runLabel: { start: 'اجرای خودکار', stop: 'توقف' },
      lesson: {
        goal: c.goal,
        variables: [{ name: 'متغیرهای مستقل', text: c.v.map(function (s) { return s[1]; }).join('، ') + '.' },
          { name: 'متغیرهای وابسته', text: c.o.map(function (o) { return o[1]; }).join('، ') + '.' },
          { name: 'وسایل مجازی', text: 'تصویر زندهٔ اندام، لغزنده‌ها، نوار نتایج، جدول داده و نمودار.' }],
        method: ['لغزنده‌ها را جابه‌جا کنید و تغییر نتایج را ببینید.', 'با «ثبت نتیجه» چند حالت مختلف را در جدول ثبت کنید.', 'یا «اجرای خودکار» را بزنید تا نمودار خودش رسم شود.', 'نمودار را بخوانید و رابطهٔ متغیرها را توضیح دهید.'],
        observation: c.obs, explanation: c.expl, conclusion: c.concl
      },
      quiz: c.q.map(function (x) { return { q: x[0], options: x[1], answer: x[2], explain: x[3] }; })
    };
  }

  LABS.forEach(function (c) {
    try { B.registerExperiment(makeExp(c)); B.registerSimulation(c.id, makeSim(c)); } catch (err) { console.error('BioLab:', err); }
  });
})(window);
