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
    { id: 'excretory', name: 'دستگاه دفع ادرار' },
    { id: 'endocrine', name: 'غدد درون‌ریز' },
    { id: 'skin', name: 'پوست و پوشش' },
    { id: 'skeletal', name: 'استخوان و ماهیچه' }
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
    }
    ,{ id: 'ear', name: 'گوش', system: 'senses', location: 'دو طرف سر؛ بخش اصلی آن درون استخوان گیجگاهی است.', role: 'موج‌های صوتی از مجرای گوش به پردهٔ صماخ می‌رسند و سه استخوانچه آن‌ها را تقویت می‌کنند. حلزون گوش ارتعاش را به پیام عصبی تبدیل می‌کند و مجاری نیم‌دایره‌ای تعادل بدن را حس می‌کنند.', fact: 'کوچک‌ترین استخوان بدن، یعنی رکاب، در گوش میانی است و کمتر از ۴ میلی‌متر اندازه دارد.', shape: '' }
    ,{ id: 'nose', name: 'بینی', system: 'respiratory', location: 'در میانهٔ صورت، بالای دهان.', role: 'هوای دمی را گرم، مرطوب و تمیز می‌کند. گیرنده‌های بویایی در سقف حفرهٔ بینی مولکول‌های بو را تشخیص می‌دهند و پیام را به مغز می‌فرستند.', fact: 'انسان می‌تواند هزاران بوی مختلف را از هم تشخیص دهد.', shape: '' }
    ,{ id: 'tongue', name: 'زبان', system: 'digestive', location: 'در کف دهان.', role: 'ماهیچه‌ای است که غذا را هنگام جویدن جابه‌جا می‌کند و به بلع و تکلم کمک می‌کند. جوانه‌های چشایی روی آن طعم‌های شیرین، شور، ترش، تلخ و اومامی را حس می‌کنند.', fact: 'جوانه‌های چشایی تقریباً هر ۱۰ تا ۱۴ روز تجدید می‌شوند.', shape: '' }
    ,{ id: 'skin', name: 'پوست', system: 'skin', location: 'سراسر سطح بدن.', role: 'بزرگ‌ترین اندام بدن است. بیرونی‌ترین لایه (اپیدرم) سد محافظ است، لایهٔ درم گیرنده‌های لمس و درد، رگ و غدهٔ عرق دارد و لایهٔ زیرین چربی ذخیره می‌کند. پوست دمای بدن را نیز تنظیم می‌کند.', fact: 'سلول‌های بیرونی پوست مدام می‌ریزند و تقریباً هر یک ماه پوست تازه جایگزین می‌شود.', shape: '' }
    ,{ id: 'esophagus', name: 'مری', system: 'digestive', location: 'پشت نای، از گلو تا معده.', role: 'لولهٔ ماهیچه‌ای که غذای جویده‌شده را با حرکات موجی (حرکات دودی) به معده می‌رساند؛ حتی در حالت وارونه هم غذا را پایین می‌برد.', fact: 'طول مری حدود ۲۵ سانتی‌متر است و غذا چند ثانیه‌ای در آن حرکت می‌کند.', shape: '' }
    ,{ id: 'pancreas', name: 'لوزالمعده', system: 'digestive', location: 'پشت معده، کنار ابتدای روده باریک.', role: 'شیرهٔ گوارشی پر از آنزیم برای گوارش کربوهیدرات، پروتئین و چربی به روده می‌ریزد. جزایر آن هورمون‌های انسولین و گلوکاگون را می‌سازند که قند خون را تنظیم می‌کنند.', fact: 'لوزالمعده هم غدهٔ برون‌ریز است و هم درون‌ریز.', shape: '' }
    ,{ id: 'gallbladder', name: 'کیسهٔ صفرا', system: 'digestive', location: 'زیر کبد، سمت راست شکم.', role: 'صفرای ساخته‌شده در کبد را ذخیره و غلیظ می‌کند. هنگام ورود غذای چرب به روده، صفرا را آزاد می‌کند تا چربی‌ها را به قطره‌های ریز تبدیل کند.', fact: 'کیسهٔ صفرا حدود ۵۰ میلی‌لیتر ظرفیت دارد.', shape: '' }
    ,{ id: 'spleen', name: 'طحال', system: 'circulatory', location: 'سمت چپ بالای شکم، پشت معده.', role: 'گلبول‌های قرمز فرسوده را از خون جدا می‌کند، بخشی از خون را ذخیره می‌کند و با سلول‌های ایمنی در مقابله با میکروب‌ها کمک می‌کند.', fact: 'زندگی بدون طحال ممکن است، اما بدن در برابر برخی عفونت‌ها آسیب‌پذیرتر می‌شود.', shape: '' }
    ,{ id: 'thyroid', name: 'تیروئید', system: 'endocrine', location: 'جلوی گردن، زیر حنجره.', role: 'غده‌ای پروانه‌ای‌شکل که هورمون‌هایی می‌سازد که سرعت سوخت‌وساز سلول‌ها را تنظیم می‌کنند. برای ساخت این هورمون‌ها به ید نیاز دارد.', fact: 'نمک یددار برای پیشگیری از کم‌کاری تیروئید مصرف می‌شود.', shape: '' }
    ,{ id: 'bone', name: 'استخوان', system: 'skeletal', location: 'اسکلت بدن؛ مثلاً استخوان ران در پا.', role: 'بدن را نگه می‌دارد، از اندام‌های درونی محافظت می‌کند، با ماهیچه‌ها حرکت می‌سازد، کلسیم ذخیره می‌کند و در مغز استخوان گلبول‌های خون می‌سازد.', fact: 'استخوان ران قوی‌ترین و بلندترین استخوان بدن است.', shape: '' }
    ,{ id: 'muscle', name: 'ماهیچه', system: 'skeletal', location: 'سراسر بدن؛ مثلاً ماهیچهٔ دوسر بازو.', role: 'با انقباض نیرو تولید می‌کند و استخوان‌ها را حرکت می‌دهد. ماهیچه‌ها فقط می‌کشند و برای برگشتن، ماهیچهٔ مخالف لازم است.', fact: 'حدود ۴۰ درصد وزن بدن را ماهیچه‌ها تشکیل می‌دهند.', shape: '' }
    ,{ id: 'blood', name: 'خون', system: 'circulatory', location: 'درون رگ‌ها و قلب، در سراسر بدن.', role: 'گلبول‌های قرمز اکسیژن، گلبول‌های سفید دفاع و پلاکت‌ها انعقاد را انجام می‌دهند. پلاسما مواد مغذی و هورمون‌ها را حمل می‌کند.', fact: 'در بدن بزرگسال حدود ۵ لیتر خون جریان دارد.', shape: '' }
    ,{ id: 'teeth', name: 'دندان', system: 'digestive', location: 'در دهان، درون فک بالا و پایین.', role: 'غذا را برش می‌دهند و خرد می‌کنند. مینای سخت روی دندان را می‌پوشاند و زیر آن عاج و پالپ (عصب و رگ) قرار دارد.', fact: 'مینای دندان سخت‌ترین بافت بدن انسان است.', shape: '' }
  ];

  const organById = function (id) {
    return ORGANS.find(function (o) { return o.id === id; }) || null;
  };
  B.getOrgans = function () { return ORGANS.slice(); };

  /* ---------- تصویر اندام‌ها (SVG با سایه‌روشن و برجستگی) ---------- */
  const W = '#fff';
  const ART = {
    brain: ['#f7c1c9', '#c26b7c', '<path d="M50 19C38 11 19 19 18 38c-1 8 3 14 8 17-1 9 7 15 15 13 3 6 12 9 18 5 6 4 15 1 18-5 8 2 16-4 15-13 5-3 9-9 8-17C81 19 62 11 50 19Z" fill="url(#F)"/><path d="M50 20v46M30 30c6 4 10 2 14 8M70 30c-6 4-10 2-14 8M26 48c7-2 11 2 17 0M74 48c-7-2-11 2-17 0M36 60c5-3 8 0 12-2M64 60c-5-3-8 0-12-2" stroke="#a84e63" stroke-width="2" fill="none" stroke-linecap="round" opacity=".75"/><path d="M42 74c4 8 12 8 16 0v10c0 4-16 4-16 0Z" fill="#e8a0ae" stroke="#a84e63" stroke-width="1"/><ellipse cx="38" cy="28" rx="10" ry="5" fill="' + W + '" opacity=".3"/>'],
    eyes: ['#ffffff', '#cfd8dc', '<circle cx="50" cy="50" r="31" fill="url(#F)"/><path d="M21 44c8-10 18-13 29-13" stroke="#d96a6a" stroke-width=".8" fill="none" opacity=".6"/><circle cx="50" cy="50" r="17" fill="#2f8f6a"/><circle cx="50" cy="50" r="15" fill="none" stroke="#1d6a4c" stroke-width="2.5" stroke-dasharray="1.5 2"/><circle cx="50" cy="50" r="7.5" fill="#101820"/><ellipse cx="43" cy="42" rx="5" ry="3.2" fill="' + W + '" opacity=".85"/>'],
    'spinal-cord': ['#fdf3d4', '#d9b45a', '<g fill="url(#F)" stroke="#b3903f" stroke-width="1">' + [8, 22, 36, 50, 64, 78].map(function (y) { return '<rect x="32" y="' + y + '" width="36" height="11" rx="5"/>'; }).join('') + '</g><rect x="45" y="6" width="10" height="88" rx="5" fill="#f1d77a" stroke="#b3903f"/><path d="M45 20h-14M55 34h14M45 48h-14M55 62h14M45 76h-14" stroke="#e0b94c" stroke-width="2.5" stroke-linecap="round"/>'],
    trachea: ['#d5e2ec', '#8fa7b8', '<path d="M50 8v36M50 44 30 66M50 44l20 22" stroke="url(#F)" stroke-width="15" stroke-linecap="round" fill="none"/><g stroke="#6e8798" stroke-width="2" stroke-linecap="round">' + [12, 20, 28, 36].map(function (y) { return '<path d="M43 ' + y + 'h14"/>'; }).join('') + '</g><path d="M46 10v32" stroke="' + W + '" stroke-width="2.5" opacity=".5"/>'],
    lungs: ['#fbc9d1', '#d97a8c', '<path d="M47 24C32 18 17 36 15 62c-1 17 5 27 17 25 10-2 15-10 15-22Z" fill="url(#F)"/><path d="M53 24c15-6 30 12 32 38 1 17-5 27-17 25-10-2-15-10-15-22Z" fill="url(#F)"/><path d="M50 10v30M50 30 36 44M50 30l14 14M36 44l-9 14M64 44l9 14" stroke="#b9c8d3" stroke-width="3.5" stroke-linecap="round" fill="none"/><ellipse cx="30" cy="46" rx="6" ry="12" fill="' + W + '" opacity=".28"/>'],
    diaphragm: ['#e9a0a0', '#a74a4a', '<path d="M10 70C16 30 84 30 90 70C70 58 30 58 10 70Z" fill="url(#F)"/><path d="M22 62c14-8 42-8 56 0" stroke="#fff" stroke-width="2" opacity=".35" fill="none"/><path d="M50 40v18M36 44l4 14M64 44l-4 14" stroke="#8c3737" stroke-width="1.5" opacity=".6"/><path d="M10 70C30 58 70 58 90 70L88 80C70 70 30 70 12 80Z" fill="#c26a6a"/>'],
    heart: ['#f0757b', '#a8232e', '<path d="M38 24c0-9 8-12 12-8l6 10c8-6 18-4 20 6 4 16-10 40-30 58C30 80 12 58 18 40c3-8 14-10 20-16Z" fill="url(#F)"/><path d="M38 24c-4-12-1-18 4-18M56 26c4-8 10-12 14-10" stroke="#d94b58" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M42 6c-3-1-6 0-6 3M70 16c3 1 5 3 5 6" stroke="#5b8bd9" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M30 44c0 12 8 22 14 28" stroke="#fff" stroke-width="3" opacity=".3" fill="none" stroke-linecap="round"/><path d="M55 40c4 8 3 18-3 28" stroke="#8c1b25" stroke-width="2" opacity=".5" fill="none"/>'],
    liver: ['#c9755f', '#7a2e22', '<path d="M8 40C26 22 62 20 90 36c4 16-8 36-30 40C40 80 14 68 8 40Z" fill="url(#F)"/><path d="M52 24c2 12 0 30-6 50" stroke="#6a241a" stroke-width="2" opacity=".6" fill="none"/><path d="M20 38c14-8 30-10 44-8" stroke="' + W + '" stroke-width="3" opacity=".3" fill="none" stroke-linecap="round"/><ellipse cx="66" cy="66" rx="8" ry="6" fill="#5c8a3c"/>'],
    stomach: ['#f2b38f', '#c4705a', '<path d="M40 12c6-4 12 0 11 8l-2 10c18 2 36 14 36 36 0 14-12 22-28 22-22 0-38-16-34-40 1-10 8-16 14-18Z" fill="url(#F)"/><path d="M40 12c-3 10-3 18 0 28" stroke="#d98a73" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M30 50c6-8 22-10 36-4M30 62c12-6 30-6 44 2" stroke="#9c4a38" stroke-width="1.6" opacity=".45" fill="none"/><path d="M30 38c8-6 16-6 24-4" stroke="' + W + '" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>'],
    kidneys: ['#b8525c', '#6e1f2a', '<g fill="url(#F)"><path d="M32 12C14 12 8 34 14 54c4 14 16 20 24 14 4-4 0-10-3-16-2-6 0-12 4-16 4-6 2-20-7-24Z"/><path d="M68 12c18 0 24 22 18 42-4 14-16 20-24 14-4-4 0-10 3-16 2-6 0-12-4-16-4-6-2-20 7-24Z"/></g><path d="M36 38c-6 2-6 6-3 8M64 38c6 2 6 6 3 8" stroke="#e3c34f" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M36 50v36M64 50v36" stroke="#e3c34f" stroke-width="3" stroke-linecap="round"/><ellipse cx="22" cy="32" rx="4" ry="9" fill="' + W + '" opacity=".25"/>'],
    'large-intestine': ['#e1a98a', '#a8664a', '<path d="M26 86V30c0-10 6-16 14-16h20c8 0 14 6 14 16v56" stroke="url(#F)" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g stroke="#8a4f38" stroke-width="2" opacity=".5">' + [26, 40, 54, 68].map(function (y) { return '<path d="M19 ' + y + 'h14M67 ' + y + 'h14"/>'; }).join('') + '<path d="M40 14v0M48 10h8M58 10h6"/></g>'],
    'small-intestine': ['#f7bcae', '#d4796a', '<path d="M22 28C46 12 74 20 78 32c4 12-40 8-48 20-6 12 40 6 44 18 2 10-30 14-50 6" stroke="url(#F)" stroke-width="12" stroke-linecap="round" fill="none"/><path d="M22 28C46 12 74 20 78 32c4 12-40 8-48 20-6 12 40 6 44 18 2 10-30 14-50 6" stroke="' + W + '" stroke-width="2" stroke-linecap="round" fill="none" opacity=".35" transform="translate(0 -3)"/>'],
    bladder: ['#f3d98a', '#c9a032', '<path d="M50 14c20 0 32 20 28 40-3 16-14 26-28 26S25 70 22 54C18 34 30 14 50 14Z" fill="url(#F)"/><path d="M40 14c-4-8-4-12-2-14M60 14c4-8 4-12 2-14" stroke="#e9c15a" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M50 80v14" stroke="#e9c15a" stroke-width="6" stroke-linecap="round"/><ellipse cx="38" cy="38" rx="6" ry="12" fill="' + W + '" opacity=".35"/>'],
    ear: ['#f6cdb0', '#c98a68', '<path d="M52 8C26 6 14 28 22 50c4 10 10 14 8 26-2 10 10 18 20 12 8-5 4-14 12-22 14-14 18-42-10-58Z" fill="url(#F)"/><path d="M48 24C34 24 28 38 34 50c3 6 8 8 6 16" stroke="#b3704f" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M50 40c-6 0-8 8-4 12" stroke="#8c5238" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="62" cy="62" rx="3" ry="6" fill="#8c5238" opacity=".5"/>'],
    nose: ['#f6cdb0', '#c98a68', '<path d="M50 10c-3 18-5 34-10 46-6 4-10 8-8 14 2 8 10 10 18 8 8 2 16 0 18-8 2-6-2-10-8-14-5-12-7-28-10-46Z" fill="url(#F)"/><ellipse cx="42" cy="72" rx="5" ry="3.5" fill="#6e3a28"/><ellipse cx="58" cy="72" rx="5" ry="3.5" fill="#6e3a28"/><path d="M48 14c-2 18-4 30-9 42" stroke="' + W + '" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>'],
    tongue: ['#ee8f9a', '#b8404f', '<path d="M12 24c14-10 62-10 76 0 6 4 4 14 0 24-6 22-20 38-38 38S18 70 12 48C8 38 6 28 12 24Z" fill="url(#F)"/><path d="M50 22v50" stroke="#8c2f3b" stroke-width="2.5" stroke-linecap="round"/><g fill="#f9c1c8" opacity=".85">' + [[34, 38], [46, 34], [60, 38], [70, 46], [28, 52], [40, 50], [58, 52], [66, 60], [38, 62], [52, 64]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.4"/>'; }).join('') + '</g>'],
    skin: ['#f6d4b8', '#d9a07a', '<rect x="8" y="14" width="84" height="16" rx="3" fill="#f2c4a2"/><rect x="8" y="30" width="84" height="32" fill="url(#F)"/><rect x="8" y="62" width="84" height="26" rx="3" fill="#f6e3a0"/><path d="M30 6v60" stroke="#6b4a2c" stroke-width="2"/><path d="M62 30v14c0 6 8 6 8 12s-8 6-8 12" stroke="#4a79c4" stroke-width="3" fill="none"/><circle cx="76" cy="48" r="6" fill="#e8d36a" stroke="#c4aa3a"/><path d="M20 30v30" stroke="#e0a94a" stroke-width="2"/><path d="M8 14c10-6 20 6 30 0s20-6 30 0 16 4 24 0" stroke="#d9966c" stroke-width="2" fill="none"/>'],
    esophagus: ['#f1b7a1', '#c0705a', '<path d="M50 6v22c0 8 12 10 12 22v36" stroke="url(#F)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M50 6v22c0 8 12 10 12 22v36" stroke="#a95a46" stroke-width="2" stroke-dasharray="2 6" fill="none"/><path d="M45 10v18" stroke="' + W + '" stroke-width="3" opacity=".4" stroke-linecap="round"/><circle cx="54" cy="44" r="5" fill="#d9a05c"/>'],
    pancreas: ['#f4cf8f', '#cf9a46', '<path d="M8 52C20 34 46 28 66 38c12-6 24-2 26 10 0 10-14 12-26 8-20 4-40 20-58 20-6-2-4-14 0-24Z" fill="url(#F)"/><path d="M16 56c20-10 44-14 70-8M24 62c18-8 36-12 52-8" stroke="#b5802e" stroke-width="1.6" opacity=".5" fill="none"/><g fill="#e87a3c" opacity=".85"><circle cx="40" cy="48" r="2.6"/><circle cx="58" cy="46" r="2.6"/><circle cx="74" cy="46" r="2.6"/></g><path d="M20 48c14-8 30-10 46-4" stroke="' + W + '" stroke-width="3" opacity=".4" fill="none" stroke-linecap="round"/>'],
    gallbladder: ['#8fc46a', '#3f7a2a', '<path d="M50 10c18 0 28 20 22 40-4 14-14 26-22 26S32 64 28 50C22 30 32 10 50 10Z" fill="url(#F)"/><path d="M50 76v14l10 8" stroke="#6aa84a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><ellipse cx="40" cy="34" rx="5" ry="12" fill="' + W + '" opacity=".35"/>'],
    spleen: ['#a85a8c', '#5e2250', '<path d="M30 18C60 6 82 28 78 56c-4 22-20 34-34 28C30 78 24 56 24 40c0-10 2-18 6-22Z" fill="url(#F)"/><path d="M34 30c10-4 22 2 28 14" stroke="' + W + '" stroke-width="3" opacity=".3" fill="none" stroke-linecap="round"/><path d="M40 70c6 4 14 2 20-6" stroke="#401636" stroke-width="2" opacity=".5" fill="none"/>'],
    thyroid: ['#f0a5a0', '#bb5a58', '<path d="M50 40C42 14 14 14 14 44c0 18 14 28 24 22 4-4 4-12 12-12s8 8 12 12c10 6 24-4 24-22 0-30-28-30-36-4Z" fill="url(#F)"/><path d="M50 44v44" stroke="#aebfcc" stroke-width="12" stroke-linecap="round" opacity=".7"/><path d="M26 34c6-6 14-4 18 2" stroke="' + W + '" stroke-width="3" opacity=".4" fill="none" stroke-linecap="round"/>'],
    bone: ['#f8f1de', '#bfae82', '<g fill="url(#F)"><circle cx="40" cy="16" r="11"/><circle cx="60" cy="16" r="11"/><circle cx="40" cy="84" r="11"/><circle cx="60" cy="84" r="11"/><rect x="40" y="18" width="20" height="64" rx="9"/></g><path d="M44 30c4 6 8 6 12 0M44 50c4 6 8 6 12 0M44 70c4 6 8 6 12 0" stroke="#a89466" stroke-width="1.6" fill="none" opacity=".6"/><rect x="44" y="20" width="4" height="60" rx="2" fill="' + W + '" opacity=".5"/>'],
    muscle: ['#e5737a', '#8a2430', '<path d="M6 50c22-30 66-30 88 0-22 30-66 30-88 0Z" fill="url(#F)"/><g stroke="#6e1b25" stroke-width="1.5" fill="none" opacity=".5"><path d="M16 50c20-14 48-14 68 0M20 42c18-8 42-8 60 0M20 58c18 8 42 8 60 0M28 36c14-4 30-4 44 0"/></g><rect x="0" y="45" width="10" height="10" rx="3" fill="#efe3c8"/><rect x="90" y="45" width="10" height="10" rx="3" fill="#efe3c8"/><path d="M26 38c16-8 36-8 50-2" stroke="' + W + '" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>'],
    blood: ['#f05a64', '#a0222c', '<g fill="url(#F)"><ellipse cx="34" cy="38" rx="21" ry="17" transform="rotate(-20 34 38)"/><ellipse cx="68" cy="66" rx="21" ry="17" transform="rotate(25 68 66)"/><ellipse cx="30" cy="74" rx="14" ry="11" transform="rotate(10 30 74)"/></g><g fill="#7e1520" opacity=".55"><ellipse cx="34" cy="38" rx="9" ry="6" transform="rotate(-20 34 38)"/><ellipse cx="68" cy="66" rx="9" ry="6" transform="rotate(25 68 66)"/><ellipse cx="30" cy="74" rx="6" ry="4" transform="rotate(10 30 74)"/></g><circle cx="74" cy="28" r="13" fill="#b9a2e8" stroke="#7d62c0" stroke-width="2"/><g fill="#6d52b0"><circle cx="70" cy="26" r="3"/><circle cx="78" cy="30" r="3"/><circle cx="73" cy="33" r="2.4"/></g>'],
    teeth: ['#ffffff', '#cfc8b0', '<path d="M24 26c0-12 12-14 20-9 4 2 8 2 12 0 8-5 20-3 20 9 0 20-8 24-8 44 0 8-4 18-9 18-6 0-5-16-11-16s-5 16-11 16c-5 0-9-10-9-18 0-20-4-24-4-44Z" fill="url(#F)"/><path d="M32 24c0-6 6-8 12-4" stroke="' + W + '" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8"/><path d="M42 54c4 4 12 4 16 0" stroke="#d6cdb0" stroke-width="2" fill="none"/>']
  };
  let uidN = 0;
  /** رسم تصویر یک اندام؛ هر SVG گرادیان و سایهٔ مخصوص خودش را دارد */
  function organArt(id, cls) {
    const a = ART[id];
    if (!a) return '';
    const u = 'oa' + (++uidN);
    return '<svg class="' + (cls || 'oa-svg') + '" viewBox="0 0 100 100" role="img" aria-label="تصویر ' + organById(id).name + '" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><radialGradient id="' + u + 'g" gradientUnits="userSpaceOnUse" cx="38" cy="30" r="90"><stop offset="0" stop-color="' + a[0] + '"/><stop offset="1" stop-color="' + a[1] + '"/></radialGradient>' +
      '<filter id="' + u + 's" filterUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="125"><feDropShadow dx="0" dy="3" stdDeviation="2.6" flood-color="#2a1a14" flood-opacity=".32"/></filter></defs>' +
      '<g filter="url(#' + u + 's)">' + a[2].replace(/url\(#F\)/g, 'url(#' + u + 'g)') + '</g></svg>';
  }
  B.organArt = organArt;

  /* آزمایشگاه‌های هر اندام */
  const EXTRA_LABS = { trachea: ['breathing'], diaphragm: ['breathing'], lungs: ['breathing'], gallbladder: ['bile-fat'], pancreas: ['enzyme'], nose: ['breathing'], esophagus: ['stomach-ph'] };
  function labsFor(o) {
    const ids = {};
    B.getExperiments().forEach(function (e) { if (e.organId === o.id && e.id !== 'anatomy') ids[e.id] = true; });
    (EXTRA_LABS[o.id] || []).forEach(function (id) { ids[id] = true; });
    return Object.keys(ids).map(B.getExperiment).filter(Boolean);
  }
  B.labsForOrgan = function (id) { const o = organById(id); return o ? labsFor(o) : []; };

  /* ---------- کارت اندام و پنجرهٔ معرفی ---------- */
  function cardHTML(o, tag) {
    const n = labsFor(o).length;
    return '<' + (tag || 'button type="button"') + ' class="organ-card" data-organ="' + o.id + '" data-system="' + o.system + '">' +
      '<span class="oc-icon">' + organArt(o.id, 'oc-svg') + '</span><span class="oc-name">' + o.name + '</span>' +
      '<span class="oc-sys">' + systemName(o.system) + '</span><span class="oc-labs">' + (n ? B.fa(n) + ' آزمایش' : 'معرفی اندام') + '</span></' + (tag || 'button') + '>';
  }

  let dlg = null;
  B.openOrgan = function (id) {
    const o = organById(id);
    if (!o) return;
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'organ-dialog';
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
    }
    const labs = labsFor(o);
    dlg.innerHTML = '<div class="od-art">' + organArt(o.id, 'od-svg') + '</div><div class="od-body">' +
      '<button type="button" class="od-close" data-close aria-label="بستن">✕</button>' +
      '<span class="tag">' + systemName(o.system) + '</span><h2>' + o.name + '</h2>' +
      '<p><strong>جایگاه:</strong> ' + o.location + '</p><p><strong>کار اصلی:</strong> ' + o.role + '</p>' +
      '<p class="organ-fact"><strong>آیا می‌دانید؟</strong> ' + o.fact + '</p>' +
      (labs.length ? '<div class="od-labs"><strong>آزمایشگاه‌ها</strong>' + labs.map(function (e) {
        return '<a class="btn btn-primary btn-sm" data-close href="#/organ/' + o.id + '/' + e.id + '">' + e.title + '</a>';
      }).join('') + '</div>' : '<p class="control-hint">آزمایش تعاملی این اندام به‌زودی اضافه می‌شود.</p>') + '</div>';
    if (dlg.showModal) { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
  };

  /* ---------- بخش اندام‌ها در صفحهٔ اصلی ---------- */
  B.mountAnatomy = function (host) {
    if (!host) return null;
    host.innerHTML = '<div class="chips" data-an="chips" role="group" aria-label="فیلتر اندام‌ها بر اساس دستگاه"></div>' +
      '<div class="organ-card-grid" data-an="grid">' + ORGANS.map(function (o) { return cardHTML(o); }).join('') + '</div>';
    const chipsHost = host.querySelector('[data-an="chips"]');
    const grid = host.querySelector('[data-an="grid"]');
    chipsHost.innerHTML = [{ id: 'all', name: 'همه' }].concat(SYSTEMS).map(function (c, i) {
      return '<button type="button" class="chip" data-sys="' + c.id + '" aria-pressed="' + (i === 0) + '">' + c.name + '</button>';
    }).join('');
    chipsHost.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-sys]');
      if (!btn) return;
      chipsHost.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
      grid.querySelectorAll('.organ-card').forEach(function (c) { c.hidden = btn.dataset.sys !== 'all' && c.dataset.system !== btn.dataset.sys; });
    });
    grid.addEventListener('click', function (e) {
      const c = e.target.closest('.organ-card');
      if (c) B.openOrgan(c.dataset.organ);
    });
    return { grid: grid };
  };

  /** موزاییک تزئینی بالای صفحه */
  B.mountHeroMosaic = function (host) {
    if (!host) return;
    host.innerHTML = '<div class="hero-mosaic">' + ['brain', 'heart', 'lungs', 'eyes', 'liver', 'kidneys', 'stomach', 'ear', 'pancreas'].map(function (id) {
      return '<button type="button" class="hm-cell" data-organ="' + id + '" aria-label="' + organById(id).name + '">' + organArt(id, 'hm-svg') + '<span>' + organById(id).name + '</span></button>';
    }).join('') + '</div>';
    host.addEventListener('click', function (e) { const c = e.target.closest('[data-organ]'); if (c) B.openOrgan(c.dataset.organ); });
  };

  /* ---------- آزمایش «شناخت اندام‌ها»: آزمون با کارت (بدون پیکر انسان) ---------- */
  function createAnatomySimulation(ctx) {
    ctx.stage.innerHTML = '<div class="an-quiz-stage"><div class="an-prompt" data-an="prompt" aria-live="polite">«شروع آزمون» را بزنید؛ توضیح یک اندام نمایش داده می‌شود و باید کارت درست را پیدا کنید. یا برای مطالعه روی هر کارت کلیک کنید.</div><div class="organ-card-grid" data-an="grid"></div></div>';
    ctx.controls.innerHTML = '<p class="control-hint">آزمون از توضیح کار اندام شروع می‌شود؛ نام اندام را از روی کارت‌ها انتخاب کنید.</p>';
    ctx.results.innerHTML = '<div data-an="score"><p class="control-hint">هنوز آزمونی شروع نشده است.</p></div>';
    const grid = ctx.stage.querySelector('[data-an="grid"]');
    const prompt = ctx.stage.querySelector('[data-an="prompt"]');
    const scoreEl = ctx.results.querySelector('[data-an="score"]');
    grid.innerHTML = ORGANS.map(function (o) { return cardHTML(o); }).join('');
    let queue = [], index = 0, score = 0, playing = false, locked = false, timer = 0;

    function shuffle(l) { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
    function flash(id, cls) { const el = grid.querySelector('[data-organ="' + id + '"]'); if (!el) return; el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, 1100); }
    function ask() {
      const o = organById(queue[index]);
      prompt.innerHTML = '<span class="quiz-progress">سؤال ' + fa(index + 1) + ' از ' + fa(queue.length) + '</span>کدام اندام؟ «' + o.role.split('.')[0] + '.»';
      scoreEl.innerHTML = '<p class="quiz-progress">امتیاز: ' + fa(score) + ' از ' + fa(index) + '</p>';
    }
    function finish() {
      playing = false; ctx.setRunning(false);
      const pct = Math.round(score / queue.length * 100);
      prompt.textContent = 'آزمون تمام شد.';
      scoreEl.innerHTML = '<p class="quiz-ask">امتیاز شما: <strong>' + fa(score) + ' از ' + fa(queue.length) + '</strong> (' + fa(pct) + '٪)</p><p class="control-hint">' + (pct >= 80 ? 'آفرین! اندام‌ها را خوب می‌شناسید.' : 'کارت‌ها را بخوانید و دوباره امتحان کنید.') + '</p>';
    }
    grid.addEventListener('click', function (e) {
      const c = e.target.closest('.organ-card');
      if (!c) return;
      if (!playing) { B.openOrgan(c.dataset.organ); return; }
      if (locked) return;
      locked = true;
      const id = c.dataset.organ, target = queue[index];
      if (id === target) { score++; flash(id, 'is-correct'); ctx.notify('درست است!'); }
      else { flash(id, 'is-wrong'); flash(target, 'is-correct'); ctx.notify('پاسخ درست: «' + organById(target).name + '».'); }
      timer = setTimeout(function () { locked = false; index++; if (index >= queue.length) finish(); else ask(); }, 1200);
    });
    function halt() { clearTimeout(timer); playing = false; locked = false; ctx.setRunning(false); }
    return {
      start: function () { clearTimeout(timer); locked = false; queue = shuffle(ORGANS.map(function (o) { return o.id; })).slice(0, 10); index = 0; score = 0; playing = true; ctx.setRunning(true); ask(); },
      stop: function () { halt(); prompt.textContent = 'آزمون متوقف شد.'; },
      reset: function () { halt(); prompt.textContent = '«شروع آزمون» را بزنید یا روی هر کارت کلیک کنید.'; scoreEl.innerHTML = '<p class="control-hint">هنوز آزمونی شروع نشده است.</p>'; },
      destroy: function () { clearTimeout(timer); }
    };
  }

  B.registerSimulation('anatomy', createAnatomySimulation);
})(window);
