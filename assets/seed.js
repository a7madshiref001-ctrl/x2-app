/* X2 seed — X2 GYM, Beni Suef: men's floor upstairs, ladies' floor downstairs, built around today's date */
(() => {
'use strict';
const N = window.N;

const MALE = ['محمد', 'أحمد', 'محمود', 'مصطفى', 'عمر', 'علي', 'يوسف', 'خالد', 'كريم', 'عمرو', 'حسن', 'حسين', 'إبراهيم', 'طارق', 'شريف', 'أيمن', 'هشام', 'وليد', 'سامح', 'ياسر', 'مازن', 'زياد', 'آدم', 'سيف', 'مروان', 'أنس', 'باسم', 'تامر', 'رامي', 'عادل', 'حازم', 'إسلام', 'نادر', 'أشرف', 'فادي', 'بيشوي', 'مينا', 'جورج', 'ماركو', 'كيرلس', 'عبد الله', 'معاذ', 'بلال', 'حمزة'];
const FEMALE = ['منى', 'سارة', 'نور', 'مريم', 'ياسمين', 'فرح', 'هبة', 'رنا', 'دينا', 'آية', 'سلمى', 'ملك', 'جنى', 'نادين', 'إسراء', 'شيماء', 'مي', 'هدى', 'ريم', 'مارينا', 'كارين', 'روان', 'حبيبة', 'لينا'];
const LAST = ['عبد الرحمن', 'السيد', 'حسن', 'فؤاد', 'الشافعي', 'منصور', 'عبد العزيز', 'رمضان', 'سليمان', 'جابر', 'النجار', 'الحداد', 'شحاتة', 'عزت', 'فاروق', 'بدوي', 'زكي', 'صبري', 'عثمان', 'مراد', 'رشدي', 'حمدي', 'لطفي', 'ناصر', 'توفيق', 'فهمي', 'عوض', 'كامل', 'يونس', 'البنا', 'الجمال', 'سعيد', 'عبد الحميد', 'المصري', 'قاسم'];
const SRC = [['instagram', 26], ['facebook', 18], ['friend', 24], ['walkin', 14], ['maps', 9], ['tiktok', 9]];
N.SRC = { instagram: 'إنستجرام', facebook: 'فيسبوك', friend: 'صاحب', walkin: 'عدّى من قدام الجيم', maps: 'جوجل ماب', tiktok: 'تيك توك', website: 'الموقع', other: 'أخرى' };
const MED = ['ديسك قطني، ممنوع ديدليفت تقيل', 'ضغط عالي', 'ربو خفيف', 'رباط صليبي قديم في الركبة الشمال', 'سكر نوع 2', 'كتف يمين متعور قبل كده', 'عملية فتق من سنة'];
const GOALS = ['تخسيس', 'تضخيم', 'لياقة', 'قوة', 'علاج طبيعي'];

N.seed = async (onProg = () => { }) => {
  const r = N.rng(20261202 ^ (N.hash32(N.today()) & 0xff));
  const rf = (a, b) => a + r() * (b - a);
  const ri = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pick = a => a[Math.floor(r() * a.length)];
  const wpick = arr => { const t = N.sum(arr, x => x[1]); let v = r() * t; for (const x of arr) { v -= x[1]; if (v <= 0) return x[0]; } return arr[0][0]; };
  const NOW = N.now(), TODAY = N.today(NOW), MIN = N.MIN, H = N.HOUR;
  const at = (dk, mins) => N.parse(dk) + mins * MIN;
  const hex = n => N.crypto.hex(N.crypto.rand(n));

  const S = {
    v: 1, meta: { created: NOW, seq: { mem: 1000, inv: 0 }, gk: hex(32), maxTs: NOW, demo: true },
    gym: { name: 'X2 GYM', ar: 'إكس تو جيم', phone: '01000000000', addr: 'بني سويف', ig: '@x2.gym' },
    branches: [
      { id: 'b1', name: 'بني سويف', en: 'Beni Suef', addr: 'بني سويف · العنوان بالتفصيل مستني التأكيد', phone: '01000000000', cap: 150, hours: [0, 1, 2, 3, 4, 5, 6].map(d => d === 5 ? [780, 1500] : [420, 1500]), periods: [], def: 'mix',
        floors: [{ id: 'm', ar: 'دور الرجالة', en: "Men's floor", loc: 'الدور الأول', cap: 90 }, { id: 'f', ar: 'دور السيدات', en: "Ladies' floor", loc: 'الدور الأرضي', cap: 60 }] },
    ],
    users: [], perms: {}, plans: [], promos: [], members: [], subs: [], ins: [], invs: [], pays: [], exps: [], shifts: [], moves: [],
    classes: [], sched: [], bks: [], cxl: [], pt: [], meas: [], progs: [], leads: [], prods: [], stock: [], lockers: [], eq: [], maint: [],
    tpls: [], sent: [], reqs: [], tasks: [], att: [], adv: [], audit: [], logins: [],
    settings: {
      rules: { expDays: 5, lowSess: 2, grace: 0, passback: 120, passbackMode: 'warn', debtDays: 7, debtMode: 'warn', genderMode: 'warn', hoursMode: 'warn', waiver: true, autoOut: 180, lockMin: 5, pinTries: 5, pinLock: 60, discMax: { owner: 100, manager: 30, reception: 10, coach: 0 }, blind: true, varMax: 50, lateCancel: 2, strikes: 3, strikeDays: 7, freezeMin: 7, transferFee: 200, regFee: 200, cancelFeePct: 10, shiftNeeded: true, autoScan: true, maskPhones: true, clearAfter: 9, refundDays: 3, ladiesPrivacy: true, floorGate: 'deny' },
      receipt: { footer: 'شكراً لزيارتك. الاشتراك شخصي.' },
      tax: { on: false, rate: 14 },
    },
  };

  /* ---- staff ---- */
  onProg(.05, 'بنأمّن أكواد الموظفين');
  const U = [
    ['u1', 'كريم منصور', 'owner', 'b1', '1234', 'av/c4.webp', 'm', 0, '', null],
    ['u2', 'محمد عادل', 'manager', 'b1', '1111', 'av/c9.webp', 'm', 12000, '', null],
    ['u3', 'يوسف حسن', 'reception', 'b1', '2222', 'av/c6.webp', 'm', 6500, 'الاستقبال · صباحي', null],
    ['u5', 'آدم ممدوح', 'reception', 'b1', '5555', 'av/c12.webp', 'm', 6000, 'الاستقبال · مسائي', null],
    ['u4', 'منة الله سامي', 'reception', 'b1', '3333', null, 'f', 6500, 'الاستقبال · صباحي', null],
    ['u6', 'ريم عادل', 'reception', 'b1', '4444', null, 'f', 6000, 'الاستقبال · مسائي', null],
    ['c1', 'عمر خالد', 'coach', 'b1', '6001', 'av/c1.webp', 'm', 6000, 'قوة وتضخيم', 'm'],
    ['c2', 'حازم رضا', 'coach', 'b1', '6002', 'av/c3.webp', 'm', 6000, 'بوكسينج', 'm'],
    ['c3', 'مصطفى جمال', 'coach', 'b1', '6003', 'av/c7.webp', 'm', 6000, 'كروس فيت', 'm'],
    ['c4', 'بلال عاطف', 'coach', 'b1', '6004', 'av/c8.webp', 'm', 5500, 'كارديو وهيت', 'm'],
    ['c5', 'سيف الدين', 'coach', 'b1', '6005', 'av/c11.webp', 'm', 5500, 'فانكشنال', 'm'],
    ['c6', 'سلمى فؤاد', 'coach', 'b1', '6006', null, 'f', 5500, 'بيلاتس وتنشيف', 'f'],
    ['c7', 'دينا حمدي', 'coach', 'b1', '6007', null, 'f', 5500, 'فانكشنال سيدات', 'f'],
    ['c8', 'هبة رأفت', 'coach', 'b1', '6008', null, 'f', 5000, 'كارديو دانس', 'f'],
  ];
  for (let i = 0; i < U.length; i++) {
    const [id, name, role, b, pin, photo, g, sal, sp, fl] = U[i];
    S.users.push({ id, name, role, b, fl, pin: await N.crypto.hashPin(pin), photo, g, sal, ptPct: role === 'coach' ? 50 : 0, salePct: role === 'reception' ? 2 : 0, sp: sp || '', on: true, ph: '010' + String(10000000 + i * 734521).slice(0, 8), since: N.addD(TODAY, -ri(90, 900)) });
    onProg(.05 + i * .02, 'بنأمّن أكواد الموظفين');
  }
  const coachesB = b => S.users.filter(u => u.role === 'coach' && u.b === b);

  /* ---- plans ---- */
  S.plans = [
    { id: 'm1', ar: 'شهر مفتوح', en: 'Monthly', k: 'time', days: 30, n: null, price: 850, fz: 7, fzn: 1, guests: 1, cls: true, color: '#E10606', pop: true, desc: 'كل يوم طول الشهر + الكلاسات' },
    { id: 's12', ar: '12 حصة', en: '12 Sessions', k: 'sess', days: 35, n: 12, price: 650, fz: 0, fzn: 0, cls: false, color: '#2F3237', desc: '12 دخلة في 35 يوم' },
    { id: 's16', ar: '16 حصة', en: '16 Sessions', k: 'sess', days: 40, n: 16, price: 750, fz: 5, fzn: 1, cls: false, color: '#545861', desc: '16 دخلة في 40 يوم' },
    { id: 'm3', ar: '3 شهور', en: 'Quarter', k: 'time', days: 90, price: 2300, fz: 14, fzn: 2, guests: 3, cls: true, color: '#B00505', desc: 'وفّر 250 جنيه عن الشهري' },
    { id: 'm6', ar: '6 شهور', en: 'Half year', k: 'time', days: 180, price: 4200, fz: 30, fzn: 3, guests: 6, cls: true, color: '#7A1218', desc: 'تجميد لحد 30 يوم' },
    { id: 'y1', ar: 'سنة', en: 'Annual', k: 'time', days: 365, price: 7800, fz: 60, fzn: 4, guests: 12, cls: true, color: '#141413', desc: 'تجميد 60 يوم + 12 ضيف' },
    { id: 'off', ar: 'صباحي', en: 'Morning', k: 'time', days: 30, price: 600, win: [420, 840], fz: 0, fzn: 0, cls: false, color: '#C08A00', desc: 'من 7 الصبح لـ 2 الضهر' },
    { id: 'stu', ar: 'طلبة', en: 'Student', k: 'time', days: 30, price: 650, fz: 7, fzn: 1, cls: true, tag: 'student', color: '#3F6E6E', desc: 'بالكارنيه' },
    { id: 'vip', ar: 'VIP شهر', en: 'VIP', k: 'time', days: 30, price: 1500, fz: 7, fzn: 1, guests: 4, cls: true, color: '#8A6A3B', desc: 'لوكر + فوطة + الكلاسات' },
    { id: 'day', ar: 'يوم واحد', en: 'Day pass', k: 'pass', days: 1, n: 1, price: 100, cls: false, color: '#7E7A70', desc: 'دخلة واحدة' },
    { id: 'c10', ar: '10 كلاسات', en: 'Class pack', k: 'cls', days: 45, n: 10, price: 700, color: '#A3201B', desc: 'أي كلاس في دورك' },
    { id: 'pt8', ar: 'برايفت 8', en: 'PT × 8', k: 'pt', days: 45, n: 8, price: 1800, color: '#141413', desc: '8 حصص مع كابتن' },
    { id: 'pt12', ar: 'برايفت 12', en: 'PT × 12', k: 'pt', days: 60, n: 12, price: 2500, color: '#141413', desc: '12 حصة مع كابتن' },
  ].map(p => Object.assign({ on: true, demo: true, hist: [{ at: NOW - 200 * N.DAY, price: p.price }] }, p));
  S.plans.find(p => p.id === 'm1').hist.push({ at: NOW - 40 * N.DAY, price: 850, from: 800, by: 'u1' });
  S.promos = [
    { id: 'pr1', code: 'FRIEND10', kind: 'pct', v: 10, on: true, used: 31, ar: 'خصم الصحاب' },
    { id: 'pr2', code: 'X2OPEN', kind: 'pct', v: 20, on: true, plans: ['m3', 'm6', 'y1'], used: 9, ar: 'عرض الافتتاح' },
    { id: 'pr3', code: 'NEWYEAR', kind: 'fixed', v: 400, on: true, f: N.addD(TODAY, -6), t: '2027-01-10', plans: ['y1'], max: 50, used: 4, ar: 'السنة الجديدة' },
    { id: 'pr4', code: 'RAMADAN', kind: 'pct', v: 15, on: false, f: '2026-02-18', t: '2026-03-19', used: 64, ar: 'رمضان' },
  ];

  /* ---- classes & weekly schedule ---- */
  const CL = [
    ['k1', 'سبينينج', 'Spinning', '#E10606', 45, 'cls/1.webp'], ['k2', 'بوكسينج', 'Boxing', '#C42F27', 60, 'cls/2.webp'], ['k3', 'كروس فيت', 'CrossFit', '#141413', 60, 'cls/3.webp'],
    ['k4', 'روينج', 'Row Burn', '#3F6E6E', 45, 'cls/4.webp'], ['k5', 'فانكشنال', 'Functional', '#4F6B4E', 50, 'cls/5.webp'], ['k6', 'موبيليتي', 'Mobility', '#8A6A3B', 40, 'cls/6.webp'],
    ['k7', 'نادي القوة', 'Strength Club', '#5B4E7A', 60, 'cls/7.webp'], ['k8', 'هيت', 'HIIT', '#B8571B', 40, 'cls/8.webp'], ['k9', 'بيلاتس', 'Pilates', '#B5446E', 50, 'cls/9.webp'],
    ['k10', 'كارديو دانس', 'Dance cardio', '#E10606', 45, 'cls/b9.webp'], ['k11', 'تنشيف سيدات', 'Ladies burn', '#9C3D5E', 45, 'cls/b5.webp'],
  ];
  S.classes = CL.map(([id, ar, en, color, dur, img]) => ({ id, ar, en, color, dur, img }));
  const slot = (c, dws, tm, coach, cap, fl, room) => dws.forEach(dw => S.sched.push({ id: 'sl' + (S.sched.length + 1), c, dw, tm, dur: S.classes.find(x => x.id === c).dur, coach, cap, g: fl, fl, b: 'b1', room: (fl === 'f' ? 'دور السيدات' : 'دور الرجالة') + (room ? ' · ' + room : '') }));
  const SAT_THU = [6, 0, 1, 2, 3, 4];
  slot('k8', SAT_THU, 450, 'c4', 16, 'm');
  slot('k1', SAT_THU, 1080, 'c4', 20, 'm', 'السبينينج');
  slot('k3', [6, 1, 3], 1140, 'c3', 14, 'm');
  slot('k2', [0, 2, 4], 1140, 'c2', 14, 'm', 'البوكس');
  slot('k5', [6, 1, 3], 1230, 'c5', 18, 'm');
  slot('k7', [0, 2, 4], 1230, 'c1', 12, 'm');
  slot('k6', [0, 3], 1290, 'c3', 15, 'm');
  slot('k4', [5], 1020, 'c4', 12, 'm');
  slot('k3', [5], 1110, 'c3', 14, 'm');
  slot('k9', SAT_THU, 600, 'c6', 14, 'f', 'الاستوديو');
  slot('k11', [6, 1, 3], 720, 'c7', 16, 'f');
  slot('k8', [0, 2, 4], 1020, 'c8', 16, 'f');
  slot('k10', [6, 1, 3], 1080, 'c8', 20, 'f', 'الاستوديو');
  slot('k6', [0, 4], 660, 'c6', 14, 'f', 'الاستوديو');
  slot('k5', [0, 2], 1170, 'c7', 14, 'f');
  slot('k9', [5], 900, 'c6', 14, 'f', 'الاستوديو');

  /* ---- products ---- */
  const PR = [['whey', 'واي بروتين', 'Whey protein', 'مكملات', 3600, 2900, 6, 3], ['crea', 'كرياتين', 'Creatine', 'مكملات', 1450, 1100, 4, 2], ['pre', 'بري وورك أوت', 'Pre-workout', 'مكملات', 1250, 950, 2, 3], ['water', 'مياه', 'Water', 'مشروبات', 15, 8, 46, 24], ['bar', 'بروتين بار', 'Protein bar', 'سناكس', 85, 55, 17, 12], ['shaker', 'شيكر', 'Shaker', 'إكسسوارات', 250, 120, 9, 4], ['towel', 'فوطة', 'Towel', 'إكسسوارات', 300, 160, 14, 5], ['gloves', 'جوانتي', 'Gloves', 'إكسسوارات', 450, 260, 5, 3], ['belt', 'حزام ظهر', 'Lifting belt', 'إكسسوارات', 900, 560, 1, 2]];
  S.prods = PR.map(([id, n, en, cat, price, cost, qty, min], i) => ({ id, n, en, cat, price, cost, qty, min, img: 'shop/' + (i + 1) + '.webp', on: true }));

  /* ---- equipment ---- */
  const EQ = [['تريدميل', 'Treadmill', 'كارديو', 1, 8], ['ركّ سكوات', 'Squat rack', 'أوزان حرة', 2, 6], ['كابل كروس أوفر', 'Cable crossover', 'أجهزة', 3, 2], ['رف دمبلز', 'Dumbbell rack', 'أوزان حرة', 4, 3], ['بنش متغيّر', 'Adjustable bench', 'أوزان حرة', 5, 10], ['ليج برس', 'Leg press', 'أجهزة', 6, 2], ['روينج', 'Rower', 'كارديو', 7, 6], ['عجلة سبينينج', 'Spin bike', 'كارديو', 8, 20], ['سميث ماشين', 'Smith machine', 'أجهزة', 9, 2]];
  EQ.forEach(([n, en, cat, img, cnt]) => ['m', 'f'].forEach(fl => {
    const c = fl === 'm' ? cnt : Math.max(1, Math.round(cnt * (img === 8 ? .5 : img === 2 || img === 9 ? .34 : .6)));
    for (let i = 1; i <= c; i++) S.eq.push({ id: 'e' + (S.eq.length + 1), n: n + ' ' + i + (fl === 'f' ? ' · سيدات' : ''), base: n, en, cat, img: 'eq/' + img + '.webp', st: 'ok', b: 'b1', fl, bought: N.addD(TODAY, -ri(200, 1100)), last: N.addD(TODAY, -ri(5, 80)), next: N.addD(TODAY, ri(-3, 70)) });
  }));
  const tm2 = S.eq.find(e => e.base === 'تريدميل' && e.fl === 'm' && e.n.endsWith(' 3'));
  tm2.st = 'svc'; S.maint.push({ id: 'mt1', eq: tm2.id, at: NOW - 2 * N.DAY, k: 'issue', d: 'السير بيقف لوحده بعد 10 دقايق', by: 'u3' }, { id: 'mt2', eq: tm2.id, at: NOW - N.DAY, k: 'svc', d: 'الفني خده يغيّر الموتور، راجع خلال 3 أيام', by: 'u2', cost: 1800 });
  const cab = S.eq.find(e => e.base === 'كابل كروس أوفر' && e.fl === 'f');
  cab.st = 'down'; S.maint.push({ id: 'mt3', eq: cab.id, at: NOW - 5 * H, k: 'issue', d: 'السلك اليمين مقطوع، اتقفل لحد التغيير', by: 'u4' });
  S.maint.push({ id: 'mt4', eq: S.eq[12].id, at: NOW - 12 * N.DAY, k: 'fix', d: 'تزييت وشد مسامير', by: 'u2', cost: 250 });

  /* ---- lockers ---- */
  for (let i = 1; i <= 60; i++) S.lockers.push({ id: 'lm' + i, no: i, z: 'm', b: 'b1', st: 'free' });
  for (let i = 1; i <= 45; i++) S.lockers.push({ id: 'lf' + i, no: i, z: 'f', b: 'b1', st: 'free' });
  S.lockers.find(l => l.id === 'lm17').st = 'broken';
  S.lockers.find(l => l.id === 'lf8').st = 'broken';

  /* ---- message templates ---- */
  S.tpls = [
    { id: 't1', k: 'welcome', n: 'ترحيب', t: 'أهلاً يا {name} في {gym}. رقم عضويتك {no}، واشتراكك {plan} شغال لحد {end}. أي حاجة تحتاجها كلمنا على {phone}.' },
    { id: 't2', k: 'expiring', n: 'قرّب يخلص', t: 'يا {name}، اشتراكك في {gym} بيخلص {end}. تحب نجدده لك من دلوقتي عشان متقطعش؟' },
    { id: 't3', k: 'expired', n: 'خلص', t: 'وحشتنا يا {name}. اشتراكك خلص إمبارح. عدّي علينا وجدّد في دقيقة.' },
    { id: 't4', k: 'debt', n: 'فلوس متأخرة', t: 'يا {name}، فاضل عليك {amount} من آخر اشتراك وكان ميعادها {due}. ممكن تدفعها في الاستقبال أو إنستاباي.' },
    { id: 't5', k: 'bday', n: 'عيد ميلاد', t: 'كل سنة وانت طيب يا {name}. من كل فريق {gym}.' },
    { id: 't6', k: 'away', n: 'غايب', t: 'يا {name}، بقالنا {days} مش شايفينك. كله تمام؟ الجيم مستنيك.' },
    { id: 't7', k: 'freeze', n: 'التجميد بيخلص', t: 'يا {name}، التجميد بيخلص وهترجع تبدأ يوم {date}. مستنيينك.' },
    { id: 't8', k: 'receipt', n: 'إيصال', t: 'إيصال {gym} رقم {inv}: {total}. شكراً يا {name}.' },
    { id: 't9', k: 'class', n: 'تأكيد حجز', t: 'يا {name}، حجزك في {class} يوم {date} الساعة {time} اتأكد.' },
    { id: 't10', k: 'classcxl', n: 'كلاس اتلغى', t: 'يا {name}، كلاس {class} النهارده اتلغى. آسفين جداً، والحجز اترجع لك.' },
  ];

  /* ---- shifts (last 45 days) ---- */
  onProg(.35, 'بنبني الورديات');
  const SHIFT_DAYS = 45;
  const shiftDefs = [['b1', 'u3', 420, 900, 'm'], ['b1', 'u5', 900, 1500, 'm'], ['b1', 'u4', 540, 1020, 'f'], ['b1', 'u6', 1020, 1500, 'f']];
  for (let d = SHIFT_DAYS; d >= 0; d--) {
    const dk = N.addD(TODAY, -d);
    for (const [b, u, f, t, flr] of shiftDefs) {
      const o = at(dk, f + ri(-8, 6)), c = at(dk, t + ri(-5, 15));
      if (o > NOW) continue;
      S.shifts.push({ id: 'h' + (S.shifts.length + 1), u, b, flr, o, fl: 500, c: c < NOW ? c : null, _t: at(dk, t) });
    }
  }
  const shiftAt = (b, ts, flr) => { for (let i = S.shifts.length - 1; i >= 0; i--) { const h = S.shifts[i]; if (h.b === b && (!flr || h.flr === flr) && h.o <= ts && ts < (h.c || h._t)) return h; } if (flr) return shiftAt(b, ts); return null; };
  const recAt = (b, ts, flr) => { const h = shiftAt(b, ts, flr); return h ? h.u : 'u2'; };

  /* ---- members, subscriptions, invoices, payments ---- */
  onProg(.45, 'بنسجّل الأعضاء والاشتراكات');
  const WIN = 100; const WSTART = N.addD(TODAY, -WIN);
  const photosM = []; for (let i = 1; i <= 18; i++) photosM.push('av/m' + i + '.webp');
  const photosO = []; for (let i = 1; i <= 18; i++) if (i !== 6 && i !== 16) photosO.push('av/o' + i + '.webp');
  const teen = ['av/o6.webp', 'av/o16.webp'];
  const invQ = [];
  const mkInv = (m, dk, lines, ts, opt = {}) => {
    const tot = N.sum(lines, l => l.t) - (opt.disc || 0) - (opt.prAmt || 0);
    const inv = { id: 'v' + (invQ.length + 1) + N.uid(), at: ts, m: m ? m.id : null, name: opt.name || null, lines, sub: N.sum(lines, l => l.t), disc: opt.disc || 0, prAmt: opt.prAmt || 0, promo: opt.promo || null, tot: Math.max(0, tot), dd: null, st: 'ok', by: recAt('b1', ts, m ? m.g : 'm'), b: 'b1', note: '' };
    invQ.push(inv);
    return inv;
  };
  const mtPick = () => wpick([['cash', 54], ['insta', 19], ['card', 15], ['vf', 12]]);
  const payInv = (inv, amt, ts, mt) => { const h = shiftAt(inv.b, ts, (R1u(inv.by) || {}).fl); S.pays.push({ id: N.uid('p'), inv: inv.id, at: ts, a: Math.round(amt), mt: mt || mtPick(), by: h ? h.u : inv.by, sh: h ? h.id : null, b: inv.b }); };
  const R1u = id => S.users.find(u => u.id === id);
  const planW = (g, age) => [['m1', 28], ['s12', 14], ['s16', 10], ['m3', 16], ['m6', 6], ['y1', 3], ['off', g === 'f' ? 12 : age > 30 ? 7 : 3], ['stu', age < 24 ? 15 : 0], ['vip', 2.5]];
  const hourW = [.35, 0, 0, 0, 0, 0, 0, .9, .8, .6, .55, .5, .45, .4, .45, .6, .8, 1.2, 1.6, 1.8, 1.6, 1.3, .9, .6];
  const hourWF = [.05, 0, 0, 0, 0, 0, 0, .5, .8, 1, 1.2, 1.2, 1, .7, .6, .7, .9, 1.2, 1.3, 1.1, .9, .6, .3, .1];

  const TOTAL = 440;
  let pM = 0, pO = 0, pT = 0;
  for (let i = 0; i < TOTAL; i++) {
    const b = 'b1';
    const g = r() < .57 ? 'm' : 'f';
    let age = Math.round(rf(17, 52) + (r() < .15 ? rf(0, 12) : 0));
    let photo = null;
    if (g === 'm') {
      if (pT < teen.length && i % 61 === 7) { photo = teen[pT++]; age = ri(15, 17); }
      else if (pO < photosO.length && i % 9 === 3) { photo = photosO[pO++]; age = ri(38, 63); }
      else if (pM < photosM.length && i % 4 === 0) { photo = photosM[pM++]; age = ri(19, 34); }
    }
    const first = g === 'm' ? pick(MALE) : pick(FEMALE);
    const name = first + ' ' + pick(LAST);
    const dob = N.addD(TODAY, -Math.round(age * 365.25 + ri(0, 360)));
    const joinedAgo = Math.floor(Math.pow(r(), 1.35) * 520);
    const jdk = N.addD(TODAY, -joinedAgo);
    const pref = wpick((g === 'f' ? hourWF : hourW).map((w, j) => [j, w]));
    const m = {
      id: 'm' + (i + 1) + 'x' + N.hash32(name + i).toString(36).slice(0, 3), no: 1001 + i, name, ph: '01' + pick(['0', '1', '2', '5']) + String(ri(10000000, 99999999)),
      g, dob, b, joined: at(jdk, ri(600, 1300)), src: wpick(SRC), tags: [], notes: [], card: r() < .06 ? 2 : 1, qs: hex(16), photo,
      em: r() < .7 ? { n: pick(MALE) + ' (' + pick(['أخوه', 'أبوه', 'صاحبه', 'جوزها', 'أخوها', 'والدتها']) + ')', p: '01' + pick(['0', '1', '2']) + String(ri(10000000, 99999999)) } : null,
      goal: pick(GOALS), _f: rf(1.4, 5.4), _loyal: r() < .84 ? rf(.74, .93) : rf(.25, .5), _pref: pref,
    };
    if (r() < .11) m.med = pick(MED);
    if (age < 24 && r() < .5) m.tags.push('student');
    if (r() < .05) m.tags.push('corporate');
    if (r() < .5) m.nid = (age >= 26 ? '2' : '3') + dob.slice(2, 4) + dob.slice(5, 7) + dob.slice(8, 10) + String(ri(1, 35)).padStart(2, '0') + String(ri(100, 999)) + (g === 'm' ? pick([1, 3, 5, 7, 9]) : pick([2, 4, 6, 8])) + ri(1, 9);
    if (m.src === 'friend' && S.members.length > 5 && r() < .6) m.ref = pick(S.members).id;
    if (r() > .025) m.waiver = { at: m.joined + 5 * MIN };
    S.members.push(m);

    // subscription chain
    let cur = jdk, first1 = true;
    for (let guard = 0; guard < 40 && cur <= TODAY; guard++) {
      const pid = wpick(planW(g, age).filter(x => x[1] > 0));
      const p = S.plans.find(x => x.id === pid);
      const s = cur, e = N.addD(cur, p.days - 1);
      const ts = Math.min(at(s, ri(600, 1320)), s === TODAY ? NOW - ri(10, 300) * MIN : Infinity);
      const lines = [{ k: 'sub', ref: p.id, d: p.ar, q: 1, p: p.price, t: p.price }];
      if (first1) lines.push({ k: 'fee', d: 'رسوم تسجيل', q: 1, p: 200, t: r() < .25 ? 0 : 200 });
      lines.forEach(l => l.p = l.t);
      let disc = 0, prAmt = 0, promo = null;
      if (r() < .12) disc = Math.round(p.price * pick([.05, .1]) / 10) * 10;
      else if (r() < .06) { promo = 'FRIEND10'; prAmt = Math.round(p.price * .1); }
      const inv = mkInv(m, s, lines.filter(l => l.t > 0), ts, { disc, prAmt, promo });
      const sub = { id: 's' + (S.subs.length + 1) + 'x' + N.hash32(m.id + s).toString(36).slice(0, 3), m: m.id, p: p.id, k: p.k, s, e, n: p.n ?? null, u: 0, price: p.price - disc - prAmt, list: p.price, inv: inv.id, st: 'ok', fz: [], b: p.br === 'all' ? null : b, at: ts, by: inv.by, g: p.guests || 0 };
      S.subs.push(sub); inv.lines[0].sub = sub.id;
      // payment
      const ended = e < TODAY;
      if (inv.tot > 900 && r() < .09) {
        const part = Math.round(inv.tot * pick([.5, .6, .7]) / 50) * 50;
        payInv(inv, part, ts);
        inv.dd = N.addD(s, 14);
        if (ended || r() < .35) { const lt = Math.min(NOW - 3 * H, at(N.addD(s, ri(5, 20)), ri(600, 1300))); if (r() < .88 && lt > ts) payInv(inv, inv.tot - part, lt); }
      } else payInv(inv, inv.tot, ts);
      // past freezes for long plans
      if (p.fz && p.days >= 90 && r() < .14 && e < N.addD(TODAY, 200)) {
        const fs = N.addD(s, ri(10, Math.max(11, p.days - 30))); const days = ri(7, Math.min(p.fz, 21));
        if (fs < TODAY) { const ft = N.addD(fs, days - 1); sub.fz.push({ f: fs, t: ft, days, why: pick(['سفر', 'امتحانات', 'إصابة', 'شغل']), by: recAt(b, at(fs, 700), g), at: at(fs, 700) }); sub.e = N.addD(sub.e, days); }
      }
      first1 = false;
      const after = sub.e;
      if (r() > m._loyal) { if (after >= TODAY) break; break; }
      const gap = r() < .58 ? 0 : ri(1, 24);
      cur = N.addD(after, 1 + gap);
    }
  }
  // pre-renewals and specific showcase states
  onProg(.6, 'بنظبط الحالات الخاصة');
  const actives = () => S.members.filter(m => { const ss = S.subs.filter(x => x.m === m.id && x.st === 'ok' && R0.acc(x)); return ss.some(x => x.s <= TODAY && TODAY <= x.e); });
  const R0 = { acc: x => ['time', 'sess', 'pass'].includes(x.k), main: m => S.subs.filter(x => x.m === m.id && x.st === 'ok' && R0.acc(x) && x.s <= TODAY && TODAY <= x.e).sort(N.by('e'))[0] };
  // currently frozen (5)
  actives().filter(m => { const s = R0.main(m); return s && s.k === 'time' && N.diffD(s.s, s.e) >= 89; }).slice(0, 5).forEach((m, i) => {
    const s = R0.main(m); const f = N.addD(TODAY, -ri(2, 9)); const days = [14, 10, 21, 7, 30][i];
    s.fz = s.fz.filter(z => z.t < f); s.fz.push({ f, t: N.addD(f, days - 1), days, why: ['سفر', 'إصابة في الكتف', 'امتحانات', 'شغل برّه بني سويف', 'عملية بسيطة'][i], by: m.g === 'f' ? 'u4' : 'u3', at: at(f, 640) }); s.e = N.addD(s.e, days);
  });

  /* ---- check-ins over the last 100 days ---- */
  onProg(.66, 'بنسجّل الحضور');
  const okTime = (m, dk, mn) => { if (mn < 420 || mn >= 1500) return false; if (N.wd(dk) === 5 && mn < 780) return false; return true; };
  const subsByM = N.groupBy(S.subs, x => x.m);
  for (const m of S.members) {
    for (const sub of (subsByM.get(m.id) || [])) {
      if (!R0.acc(sub)) continue;
      const p = S.plans.find(x => x.id === sub.p);
      if (sub.e < WSTART) { if (sub.n) sub.u = Math.max(0, sub.n - ri(0, 3)); continue; }
      let used = 0;
      if (sub.n && sub.s < WSTART) used = Math.round(sub.n * N.diffD(sub.s, WSTART) / N.diffD(sub.s, sub.e) * .9);
      const from = sub.s < WSTART ? WSTART : sub.s, to = sub.e > TODAY ? TODAY : sub.e;
      for (let dk = from; dk <= to; dk = N.addD(dk, 1)) {
        if (sub.fz.some(z => z.f <= dk && dk <= z.t)) continue;
        if (sub.n && used >= sub.n) break;
        const wdf = N.wd(dk) === 5 ? .55 : 1;
        const prob = m._f / 7 * wdf * (sub.n ? 1.15 : 1);
        if (r() > prob) continue;
        let mn = null;
        for (let k = 0; k < 8; k++) {
          const h = r() < .72 ? (m._pref + ri(-1, 1) + 24) % 24 : wpick((m.g === 'f' ? hourWF : hourW).map((w, j) => [j, w]));
          let cand = h * 60 + ri(0, 59);
          if (p.win && (cand < p.win[0] || cand >= p.win[1])) continue;
          if (cand < N.dayStart * 60) cand += 1440;
          if (!okTime(m, dk, cand % 1440)) continue;
          mn = cand; break;
        }
        if (mn == null) continue;
        const t = at(dk, mn);
        if (t > NOW - 2 * MIN) continue;
        used++;
        const gate = r() < .46;
        const rec = { id: 'i' + S.ins.length.toString(36) + N.uid().slice(-3), m: m.id, t, b: 'b1', fl: m.g, by: gate ? 'gate' : recAt('b1', t, m.g), s: sub.id };
        if (gate) rec.src = r() < .7 ? 'phone' : 'card';
        const stay = ri(55, 125) * MIN;
        if (r() < .62 && t + stay < NOW) rec.o = t + stay;
        S.ins.push(rec);
      }
      if (sub.n) sub.u = Math.min(sub.n, used);
    }
  }
  // a couple of override entries and a voided check-in for the audit trail
  const someIns = S.ins.filter(x => x.t > NOW - 3 * N.DAY && x.by !== 'gate');
  if (someIns[3]) someIns[3].ov = { by: 'u2', why: 'نسي الكارت والاشتراك بيتجدد بكرة' };
  if (someIns[9]) someIns[9].v = { at: someIns[9].t + 4 * MIN, by: someIns[9].by };

  /* ---- day passes (walk-ins) ---- */
  onProg(.74, 'بنضيف الزوار');
  for (let k = 0; k < 34; k++) {
    const dk = N.addD(TODAY, -ri(0, 60)); const g = r() < .7 ? 'm' : 'f';
    const m = { id: 'mw' + k + 'x' + ri(100, 999), no: 1001 + S.members.length, name: (g === 'm' ? pick(MALE) : pick(FEMALE)) + ' ' + pick(LAST), ph: '01' + pick(['0', '1', '2', '5']) + String(ri(10000000, 99999999)), g, dob: N.addD(TODAY, -ri(18, 40) * 365), b: 'b1', joined: at(dk, ri(700, 1260)), src: 'walkin', tags: ['day'], notes: [], card: 1, qs: hex(16), waiver: { at: at(dk, 700) } };
    if (m.joined > NOW) m.joined = NOW - ri(20, 200) * MIN;
    S.members.push(m);
    const p = S.plans.find(x => x.id === 'day');
    const inv = mkInv(m, dk, [{ k: 'day', ref: 'day', d: p.ar, q: 1, p: 100, t: 100 }], m.joined);
    const sub = { id: 'sd' + k + 'x' + ri(100, 999), m: m.id, p: 'day', k: 'pass', s: N.today(m.joined), e: N.today(m.joined), n: 1, u: 1, price: 100, list: 100, inv: inv.id, st: 'ok', fz: [], b: 'b1', at: m.joined, by: inv.by };
    S.subs.push(sub); inv.lines[0].sub = sub.id; payInv(inv, 100, m.joined, 'cash');
    S.ins.push({ id: 'iw' + k, m: m.id, t: m.joined + 2 * MIN, b: 'b1', fl: m.g, by: inv.by, s: sub.id, o: m.joined + 90 * MIN < NOW ? m.joined + 90 * MIN : undefined });
  }

  /* ---- shop sales ---- */
  for (let d = 60; d >= 0; d--) {
    const dk = N.addD(TODAY, -d);
    const n = ri(4, 12);
    for (let k = 0; k < n; k++) {
      const ts = at(dk, ri(420, 1380)); if (ts > NOW) continue;
      const pr = wpick([['water', 50], ['bar', 26], ['shaker', 3], ['towel', 4], ['whey', 2.4], ['crea', 2], ['pre', 1.6], ['gloves', 2], ['belt', .6]]);
      const P = S.prods.find(x => x.id === pr); const q = pr === 'water' ? ri(1, 2) : 1;
      const mem = r() < .55 ? pick(S.members.slice(0, 200)) : null;
      const inv = mkInv(mem, dk, [{ k: 'prod', ref: P.id, d: P.n, q, p: P.price, t: P.price * q }], ts, { name: mem ? null : 'عميل' });
      if (!mem) inv.b = 'b1';
      payInv(inv, inv.tot, ts, r() < .8 ? 'cash' : 'insta');
      S.stock.push({ id: N.uid('k'), p: P.id, at: ts, q: -q, k: 'sale', ref: inv.id, by: inv.by });
    }
  }
  S.prods.forEach(P => S.stock.push({ id: N.uid('k'), p: P.id, at: NOW - 61 * N.DAY, q: P.qty + Math.abs(N.sum(S.stock.filter(x => x.p === P.id), x => x.q)), k: 'buy', by: 'u2', cost: P.cost }));

  /* ---- PT packages + sessions ---- */
  onProg(.8, 'بنجدول البرايفت والكلاسات');
  const ptCand = actives().slice(10, 90).filter(() => r() < .3).slice(0, 18);
  ptCand.forEach((m, i) => {
    const p = S.plans.find(x => x.id === (i % 3 ? 'pt8' : 'pt12'));
    const coach = m.g === 'f' ? pick(['c6', 'c7', 'c6', 'c8']) : pick(['c1', 'c2', 'c3', 'c1', 'c5']);
    const s = N.addD(TODAY, -ri(3, Math.round(p.days * .7)));
    const ts = at(s, ri(800, 1260));
    const inv = mkInv(m, s, [{ k: 'pt', ref: p.id, d: p.ar + ' · ' + S.users.find(u => u.id === coach).name, q: 1, p: p.price, t: p.price }], ts);
    const sub = { id: 'sp' + i + 'x' + ri(100, 999), m: m.id, p: p.id, k: 'pt', s, e: N.addD(s, p.days - 1), n: p.n, u: 0, price: p.price, list: p.price, inv: inv.id, st: 'ok', fz: [], b: m.b, coach, at: ts, by: inv.by };
    S.subs.push(sub); inv.lines[0].sub = sub.id;
    if (i === 4 || i === 11) { payInv(inv, 1200, ts); inv.dd = N.addD(s, 10); } else payInv(inv, p.price, ts);
    const hh = ri(16, 21) * 60 + pick([0, 30]);
    const days = N.diffD(s, TODAY);
    let done = 0;
    for (let d = 0; d <= days && done < p.n - 1; d += ri(2, 4)) {
      const t = at(N.addD(s, d), hh); if (t > NOW - 70 * MIN) break;
      S.pt.push({ id: 'pt' + S.pt.length, sub: sub.id, m: m.id, coach, at: t, st: r() < .93 ? 'done' : 'no', done: t + 60 * MIN, by: coach }); done++;
    }
    sub.u = done;
    const left = p.n - done;
    for (let k = 0, d = 0; k < Math.min(left, 3); k++) { d += k === 0 ? (i % 4 === 0 ? 0 : 1) : ri(2, 3); let t = at(N.addD(TODAY, d), hh); if (t < NOW) t = at(N.addD(TODAY, d + 1), hh); S.pt.push({ id: 'pt' + S.pt.length, sub: sub.id, m: m.id, coach, at: t, st: 'plan', by: coach }); }
    // measurements + program
    const w0 = rf(78, 112); const goal = m.goal;
    for (let k = 0; k < ri(3, 6); k++) { const t = at(N.addD(s, -60 + k * 21), 1100); if (t > NOW) break; const w = w0 + (goal === 'تضخيم' ? k * .9 : -k * 1.6) + rf(-.4, .4); S.meas.push({ id: N.uid('q'), m: m.id, at: t, w: Math.round(w * 10) / 10, fat: Math.round((24 - k * (goal === 'تخسيس' ? 1.3 : .5) + rf(-.5, .5)) * 10) / 10, mus: Math.round((36 + k * (goal === 'تضخيم' ? .8 : .3)) * 10) / 10, waist: Math.round(96 - k * 1.5), by: coach }); }
    S.progs.push({ id: N.uid('g'), m: m.id, coach, at: ts, name: goal === 'تضخيم' ? 'تضخيم 4 أيام' : 'نزول وزن 3 أيام', days: goal === 'تضخيم' ? [
      { n: 'صدر وتراي', ex: [['بنش برس', 4, '8–10'], ['إنكلاين دمبل', 3, '10'], ['كابل فلاي', 3, '12'], ['ديبس', 3, 'لحد الفشل'], ['تراي بوش داون', 3, '12']] },
      { n: 'ضهر وباي', ex: [['ديدليفت', 4, '5'], ['لات بول داون', 4, '10'], ['سيتد رو', 3, '10'], ['باي باربل', 3, '10']] },
      { n: 'رجل', ex: [['سكوات', 5, '5'], ['ليج برس', 4, '10'], ['ليج كيرل', 3, '12'], ['سمانة', 4, '15']] },
      { n: 'كتف وبطن', ex: [['أوفرهيد برس', 4, '8'], ['لاترال ريز', 4, '15'], ['فيس بول', 3, '15'], ['بلانك', 3, '60 ث']] },
    ] : [
      { n: 'جسم كامل A', ex: [['جوبلت سكوات', 4, '12'], ['بوش أب', 3, '12'], ['رو بالدمبل', 3, '12'], ['تريدميل مايل', 1, '20 د']] },
      { n: 'كارديو وبطن', ex: [['روينج', 5, '500م'], ['بايك', 1, '20 د'], ['دد باج', 3, '12'], ['بلانك', 3, '45 ث']] },
      { n: 'جسم كامل B', ex: [['رومانيان ديدليفت', 4, '10'], ['لات بول داون', 3, '12'], ['لانجز', 3, '10'], ['فارمر ووك', 4, '40م']] },
    ] });
  });

  /* ---- class bookings (3 weeks back, 1 week ahead) ---- */
  const eligible = S.members.filter(m => { const s = R0.main(m); if (!s) return false; const p = S.plans.find(x => x.id === s.p); return p.cls; });
  for (let d = -21; d <= 6; d++) {
    const dk = N.addD(TODAY, d), wd = N.wd(dk);
    for (const sl of S.sched.filter(x => x.dw === wd)) {
      const pool = eligible.filter(m => sl.g === 'any' || sl.g === m.g);
      const start = at(dk, sl.tm);
      const fill = sl.tm >= 1080 ? rf(.7, 1.25) : rf(.4, .9);
      const n = Math.min(pool.length, Math.round(sl.cap * fill * (d > 0 ? Math.max(.35, 1 - d * .12) : 1)));
      const chosen = new Set(); while (chosen.size < n && chosen.size < pool.length) chosen.add(pick(pool));
      let k = 0;
      for (const m of chosen) {
        const bat = Math.min(start - ri(2, 70) * H, NOW - ri(1, 50) * MIN);
        let st = k < sl.cap ? 'in' : 'wait';
        if (start + sl.dur * MIN < NOW) st = st === 'wait' ? 'cxl' : (r() < .87 ? 'came' : r() < .6 ? 'no' : 'late');
        S.bks.push({ id: 'b' + S.bks.length.toString(36), sl: sl.id, d: dk, m: m.id, at: bat, st, by: r() < .6 ? 'app' : recAt('b1', bat, sl.fl) });
        k++;
      }
    }
  }
  const cxDay = N.addD(TODAY, -4); const cxSl = S.sched.find(x => x.dw === N.wd(cxDay) && x.c === 'k8');
  if (cxSl) { S.cxl.push({ id: 'x1', sl: cxSl.id, d: cxDay, why: 'الكابتن تعبان', by: 'u2', at: at(cxDay, 300) }); S.bks.filter(x => x.sl === cxSl.id && x.d === cxDay).forEach(x => { x.st = 'cxl'; x.byGym = 1; }); }

  /* ---- lockers in use ---- */
  const lockM = actives().filter(() => r() < .28);
  for (const m of lockM) {
    const lk = S.lockers.find(l => l.st === 'free' && l.z === m.g);
    if (!lk) continue;
    lk.st = 'used'; lk.m = m.id; lk.at = NOW - ri(3, 40) * N.DAY; lk.until = N.addD(TODAY, ri(-6, 28));
  }

  /* ---- expenses (6 months) ---- */
  for (let mo = 5; mo >= 0; mo--) {
    const d0 = new Date(); d0.setDate(1); d0.setMonth(d0.getMonth() - mo); const first = N.dk(d0.getTime());
    const E = (dOff, cat, a, b, mt, why) => { const dk = N.addD(first, dOff); const ts = at(dk, ri(600, 1100)); if (ts > NOW) return; const h = mt === 'cash' ? shiftAt(b, ts) : null; S.exps.push({ id: N.uid('e'), at: ts, cat, a, mt, why, by: b === 'b1' ? 'u2' : 'u5', sh: h ? h.id : null, b }); };
    E(0, 'rent', 30000, 'b1', 'bank', 'إيجار الدورين');
    E(27, 'salary', 82000, 'b1', 'bank', 'مرتبات');
    E(9, 'power', ri(9000, 12500), 'b1', 'card', 'كهربا ومياه');
    E(4, 'clean', ri(1800, 2600), 'b1', 'cash', 'منظفات ومناديل'); E(15, 'ads', 4500, 'b1', 'card', 'إعلانات إنستجرام');
    E(18, 'stock', ri(2400, 6000), 'b1', 'cash', 'مياه وبروتين بار');
    if (mo % 2 === 0) E(21, 'maint', ri(900, 3200), 'b1', 'cash', 'صيانة أجهزة');
  }
  // drawer moves
  const openSh = S.shifts.filter(h => !h.c);
  openSh.forEach(h => S.moves.push({ id: N.uid('c'), sh: h.id, k: 'out', a: 120, why: 'بنزين للمندوب', at: Math.max(h.o + 50 * MIN, NOW - 60 * MIN), by: h.u, b: h.b }));

  /* ---- leads ---- */
  const LST = [['new', 9], ['contact', 8], ['trial', 6], ['tried', 5], ['won', 4], ['lost', 3]];
  for (let k = 0; k < 35; k++) {
    const g = r() < .62 ? 'm' : 'f'; const ago = ri(0, 25);
    const st = wpick(LST);
    const L = { id: 'ld' + k, n: (g === 'm' ? pick(MALE) : pick(FEMALE)) + ' ' + pick(LAST), ph: '01' + pick(['0', '1', '2', '5']) + String(ri(10000000, 99999999)), g, src: wpick([['instagram', 40], ['facebook', 20], ['walkin', 15], ['friend', 15], ['tiktok', 10]]), int: pick(['m1', 'm3', 'pt8', 'm1', 's12', 'y1']), st, at: NOW - ago * N.DAY - ri(0, 600) * MIN, by: pick(['u3', 'u4']), b: 'b1', notes: [] };
    if (!['won', 'lost'].includes(st)) L.nx = N.addD(TODAY, ri(-2, 4));
    if (st === 'trial') L.trial = N.addD(TODAY, ri(0, 3));
    if (st === 'lost') L.why = pick(['السعر عالي', 'بعيد عن البيت', 'اشترك في جيم تاني']);
    if (ago < 2) L.notes.push({ at: L.at, u: L.by, t: pick(['سأل على السعر في الماسدج', 'عايز يجرب يوم الأول', 'سألت على دور السيدات']) });
    S.leads.push(L);
  }
  S.leads.slice(0, 4).forEach(l => { l.nx = TODAY; if (l.st === 'won' || l.st === 'lost') l.st = 'contact'; });

  /* ---- portal requests, tasks, advances, staff attendance ---- */
  const act = actives();
  S.reqs.push({ id: 'rq1', m: act[5].id, k: 'freeze', d: 'مسافر أسبوعين من السبت الجاي', at: NOW - 3 * H, st: 'new' });
  S.reqs.push({ id: 'rq2', m: act[17].id, k: 'renew', d: 'عايز أجدد 3 شهور وأدفع إنستاباي', at: NOW - 70 * MIN, st: 'new' });
  S.reqs.push({ id: 'rq3', m: act[29].id, k: 'pt', d: 'عايز أعرف أسعار البرايفت مع كابتن عمر', at: NOW - 26 * H, st: 'done', by: 'u3' });
  S.tasks.push({ id: 'tk1', t: 'كلّم الفني بخصوص تريدميل 3', due: TODAY, u: 'u2', done: false }, { id: 'tk2', t: 'اطلب 2 كرتونة مياه', due: N.addD(TODAY, 1), u: 'u3', done: false }, { id: 'tk3', t: 'جهّز عرض الشركات لشركة الاتصالات', due: N.addD(TODAY, 3), u: 'u1', done: false });
  S.adv.push({ id: 'ad1', u: 'u3', at: NOW - 9 * N.DAY, a: 1500, why: 'سلفة', by: 'u2' }, { id: 'ad2', u: 'c4', at: NOW - 4 * N.DAY, a: 1000, why: 'سلفة', by: 'u2' });
  for (let d = 30; d >= 0; d--) {
    const dk = N.addD(TODAY, -d);
    for (const [b, u, f, t] of shiftDefs) { const i = at(dk, f - ri(0, 15)); if (i > NOW) continue; const o = at(dk, t + ri(0, 20)); S.att.push({ id: N.uid('a'), u, i, o: o < NOW ? o : null, b }); }
    for (const c of S.users.filter(u => u.role === 'coach')) { if (r() < .15) continue; const i = at(dk, ri(960, 1030)); if (i > NOW) continue; const o = at(dk, ri(1320, 1400)); S.att.push({ id: N.uid('a'), u: c.id, i, o: o < NOW ? o : null, b: c.b }); }
  }

  /* ---- exercise library, program templates, workout logs (coach + client apps) ---- */
  const EXL = { 'صدر': ['بنش برس', 'إنكلاين دمبل', 'كابل فلاي', 'ديبس', 'بوش أب', 'بيك ديك'], 'ضهر': ['لات بول داون', 'سيتد رو', 'ديدليفت', 'بول أب', 'رو بالدمبل', 'تي بار رو'], 'رجل': ['سكوات', 'ليج برس', 'لانجز', 'ليج إكستنشن', 'ليج كيرل', 'سمانة', 'هيب ثرست', 'رومانيان ديدليفت', 'أبدكتور'], 'كتف': ['أوفرهيد برس', 'لاترال ريز', 'فيس بول', 'ريير دلت', 'أرنولد برس'], 'ذراع': ['باي باربل', 'هامر', 'باي كابل', 'تراي بوش داون', 'سكال كراشر', 'تراي أوفرهيد'], 'بطن': ['بلانك', 'كرانش', 'رشن تويست', 'ليج ريز', 'دد باج'], 'كارديو': ['تريدميل', 'بايك', 'روينج', 'إليبتيكال', 'نط حبل', 'ستير ماستر'] };
  S.exlib = []; Object.entries(EXL).forEach(([g, xs]) => xs.forEach(n => S.exlib.push({ id: 'x' + (S.exlib.length + 1), n, g })));
  S.ptpl = [
    { id: 'tp1', name: 'مبتدئ · جسم كامل 3 أيام', by: 'c1', days: [{ n: 'يوم A', ex: [['جوبلت سكوات', 3, '12'], ['بوش أب', 3, '10'], ['لات بول داون', 3, '12'], ['بلانك', 3, '30 ث']] }, { n: 'يوم B', ex: [['ليج برس', 3, '12'], ['إنكلاين دمبل', 3, '10'], ['سيتد رو', 3, '12'], ['كرانش', 3, '15']] }, { n: 'يوم C', ex: [['لانجز', 3, '10'], ['أوفرهيد برس', 3, '10'], ['رو بالدمبل', 3, '12'], ['تريدميل', 1, '15 د']] }] },
    { id: 'tp2', name: 'تضخيم 4 أيام', by: 'c1', days: [{ n: 'صدر وتراي', ex: [['بنش برس', 4, '8'], ['إنكلاين دمبل', 3, '10'], ['كابل فلاي', 3, '12'], ['تراي بوش داون', 3, '12']] }, { n: 'ضهر وباي', ex: [['ديدليفت', 4, '5'], ['لات بول داون', 4, '10'], ['سيتد رو', 3, '10'], ['باي باربل', 3, '10']] }, { n: 'رجل', ex: [['سكوات', 5, '5'], ['ليج برس', 4, '10'], ['ليج كيرل', 3, '12'], ['سمانة', 4, '15']] }, { n: 'كتف وبطن', ex: [['أوفرهيد برس', 4, '8'], ['لاترال ريز', 4, '15'], ['فيس بول', 3, '15'], ['ليج ريز', 3, '12']] }] },
    { id: 'tp3', name: 'نزول وزن 3 أيام', by: 'c4', days: [{ n: 'جسم كامل', ex: [['سكوات', 3, '15'], ['بوش أب', 3, '12'], ['رو بالدمبل', 3, '12'], ['روينج', 1, '10 د']] }, { n: 'كارديو وبطن', ex: [['تريدميل', 1, '25 د'], ['بايك', 1, '15 د'], ['دد باج', 3, '12'], ['بلانك', 3, '45 ث']] }, { n: 'دواير', ex: [['لانجز', 3, '12'], ['أوفرهيد برس', 3, '12'], ['رشن تويست', 3, '20'], ['نط حبل', 5, '1 د']] }] },
    { id: 'tp4', name: 'سيدات · تنشيف وشد 3 أيام', by: 'c6', days: [{ n: 'جلوت ورجل', ex: [['هيب ثرست', 4, '12'], ['رومانيان ديدليفت', 3, '12'], ['أبدكتور', 3, '15'], ['لانجز', 3, '10']] }, { n: 'جزء علوي وبطن', ex: [['لات بول داون', 3, '12'], ['سيتد رو', 3, '12'], ['لاترال ريز', 3, '15'], ['بلانك', 3, '30 ث']] }, { n: 'كارديو', ex: [['ستير ماستر', 1, '15 د'], ['إليبتيكال', 1, '20 د'], ['كرانش', 3, '20'], ['ليج ريز', 3, '12']] }] },
  ];
  S.wlogs = [];
  S.progs.forEach(pg => {
    if (S.members.find(m => m.id === pg.m).g === 'f') { pg.name = S.ptpl[3].name; pg.days = JSON.parse(JSON.stringify(S.ptpl[3].days)); }
    const done = S.pt.filter(x => x.m === pg.m && x.st === 'done').slice(-5);
    done.forEach((x, i) => { const d = i % pg.days.length; S.wlogs.push({ id: 'wl' + S.wlogs.length, m: pg.m, at: x.at + 55 * MIN, prog: pg.id, day: d, by: 'coach', ex: pg.days[d].ex.map(e => { const base = /د|ث/.test(e[2]) ? 0 : (5 * ri(2, 16) + i * 2.5); return { n: e[0], sets: Array.from({ length: Math.min(5, +e[1] || 1) }, (_, j) => ({ w: base ? base + (j >= 2 ? 2.5 : 0) : 0, r: parseInt(e[2]) || 10, ok: 1 })) }; }) }); });
  });

  /* ---- number invoices chronologically ---- */
  onProg(.88, 'بنرقّم الفواتير');
  invQ.sort(N.by('at')).forEach((v, i) => { v.no = i + 1; });
  S.meta.seq.inv = invQ.length;
  S.invs = invQ;
  S.meta.seq.mem = 1000 + S.members.length;
  // a voided invoice + a refund for the trail
  const vInv = invQ.filter(v => v.lines[0].k === 'prod' && v.at > NOW - 5 * N.DAY)[0];
  if (vInv) { vInv.st = 'void'; vInv.vd = { at: vInv.at + 3 * MIN, by: vInv.by, why: 'اتسجلت مرتين', ok: 'u2' }; const pp = S.pays.find(p => p.inv === vInv.id); if (pp) S.pays.push({ id: N.uid('p'), inv: vInv.id, at: vInv.at + 3 * MIN, a: -pp.a, mt: 'cash', by: vInv.by, sh: pp.sh, b: vInv.b, kind: 'refund', why: 'إلغاء فاتورة', ok: 'u2' }); }
  const cxSub = S.subs.find(x => x.k === 'time' && x.s > N.addD(TODAY, -20) && x.s < N.addD(TODAY, -10) && x.p === 'm1');
  if (cxSub) { cxSub.st = 'cxl'; cxSub.cx = { at: N.parse(N.addD(cxSub.s, 2)) + 12 * H, why: 'اتنقل من المنطقة', by: 'u3', ok: 'u2' }; const ci = S.invs.find(v => v.id === cxSub.inv); S.pays.push({ id: N.uid('p'), inv: ci.id, at: cxSub.cx.at, a: -700, mt: 'cash', by: 'u3', sh: (shiftAt('b1', cxSub.cx.at) || {}).id || null, b: 'b1', kind: 'refund', why: 'اتنقل من المنطقة', ok: 'u2' }); }

  /* ---- close past shifts with realistic variance ---- */
  for (const h of S.shifts) {
    const pays = S.pays.filter(p => p.sh === h.id && p.mt === 'cash');
    const exp = h.fl + N.sum(pays, p => p.a) - N.sum(S.exps.filter(e => e.sh === h.id), e => e.a) - N.sum(S.moves.filter(x => x.sh === h.id && x.k === 'out'), x => x.a);
    if (h.c) { h.exp = exp; const v = r() < .78 ? 0 : pick([-50, -20, -10, 10, 5, -100, 20]); h.cnt = exp + v; h.var = v; if (Math.abs(v) > 50) { h.ok = h.b === 'b1' ? 'u2' : 'u5'; h.cn = 'فكة ناقصة اتراجعت'; } }
    delete h._t;
  }
  S.members.forEach(m => { delete m._f; delete m._loyal; delete m._pref; });

  /* ---- sent messages, logins and the audit trail ---- */
  onProg(.92, 'بنكتب سجل العمليات');
  S.members.filter(m => N.diffD(N.today(m.joined), TODAY) < 6).forEach(m => S.sent.push({ id: N.uid('w'), m: m.id, k: 'welcome', at: m.joined + 15 * MIN, by: 'u3' }));
  const AU = [];
  const au = (t, u, a, tt, id, d, x, ok) => AU.push({ at: t, u, a, t: tt, id, d, x, ok });
  for (let d = 7; d >= 0; d--) {
    const dk = N.addD(TODAY, -d);
    for (const [b, u, f] of shiftDefs) { const t = at(dk, f - 3); if (t < NOW) { S.logins.push({ at: t, u, ok: true, dev: 'Reception' }); au(t, u, 'login', 'user', u, R1(u) + ' دخل'); } }
    const t2 = at(dk, 540); if (t2 < NOW) { S.logins.push({ at: t2, u: 'u1', ok: true, dev: 'Phone' }); au(t2, 'u1', 'login', 'user', 'u1', 'كريم منصور دخل'); }
  }
  function R1(id) { return (S.users.find(u => u.id === id) || {}).name; }
  const f2 = NOW - 2 * N.DAY + 3 * H;
  for (let k = 0; k < 3; k++) { S.logins.push({ at: f2 + k * 9000, u: 'u4', ok: false, dev: 'Reception PC', why: 'PIN غلط' }); au(f2 + k * 9000, 'u4', 'login.fail', 'user', 'u4', 'PIN غلط'); }
  S.logins.push({ at: NOW - 9 * H, u: 'u6', ok: false, dev: 'Reception', why: 'PIN غلط' });
  S.invs.filter(v => v.at > NOW - 2.5 * N.DAY).forEach(v => { const m = v.m && S.members.find(x => x.id === v.m); au(v.at, v.by, 'sale', 'invoice', v.id, '#' + v.no + ' · ' + (m ? m.name : 'عميل') + ' · ' + v.lines.map(l => l.d).join(' + ') + ' · ' + N.mt(v.tot), (v.disc || v.prAmt) ? { disc: v.disc, promo: v.promo } : null); });
  S.ins.filter(x => x.t > NOW - 1.2 * N.DAY).forEach(x => { const m = S.members.find(y => y.id === x.m); au(x.t, x.by, x.ov ? 'checkin.override' : 'checkin', 'member', x.m, m.name + (x.ov ? ' · ' + x.ov.why : ''), null, x.ov && x.ov.by); if (x.v) au(x.v.at, x.v.by, 'checkin.undo', 'member', x.m, m.name); });
  S.shifts.filter(h => h.o > NOW - 2.5 * N.DAY).forEach(h => { au(h.o, h.u, 'shift.open', 'shift', h.id, 'عهدة ' + N.mt(h.fl)); if (h.c) au(h.c, h.u, 'shift.close', 'shift', h.id, 'المتوقع ' + N.mt(h.exp) + ' · المعدود ' + N.mt(h.cnt) + ' · الفرق ' + N.mt(h.var), null, h.ok); });
  if (vInv) au(vInv.vd.at, vInv.by, 'invoice.void', 'invoice', vInv.id, '#' + vInv.no + ' · اتسجلت مرتين', null, 'u2');
  au(NOW - 40 * N.DAY, 'u1', 'plan.price', 'plan', 'm1', 'شهر مفتوح من 850 لـ 950');
  au(NOW - 6 * N.DAY, 'u1', 'promo.add', 'promo', 'pr3', 'NEWYEAR · 500 ج.م على السنة');
  au(NOW - 20 * H, 'u2', 'settings', 'settings', null, 'الدخول المتكرر: تحذير بعد 120 دقيقة');
  S.subs.filter(x => x.fz.length).forEach(x => x.fz.forEach(z => { if (z.at > NOW - 8 * N.DAY) au(z.at, z.by, 'freeze', 'member', x.m, S.members.find(m => m.id === x.m).name + ' · ' + N.days(z.days) + ' · ' + z.why); }));
  AU.sort(N.by('at')).forEach((e, i) => { const o = { i: i + 1, at: e.at, u: e.u, a: e.a, t: e.t, id: e.id || null, d: e.d || '' }; if (e.x) o.x = e.x; if (e.ok) o.ok = e.ok; S.audit.push(o); });
  S.logins.sort(N.by('at'));
  S.ins.sort(N.by('t'));
  onProg(.96, 'بنقفل السجل بالتشفير');
  await N.audit.chain(S);
  N.audit.add(S, 'system.seed', 'system', null, 'اتجهّز جيم تجريبي: ' + S.members.length + ' عضو');
  await N.audit.chain(S);
  onProg(1, 'جاهز');
  return S;
};

/* Start clean: keep setup, drop every transaction */
N.cleanState = (S0) => {
  const keep = ['gym', 'branches', 'users', 'perms', 'plans', 'promos', 'classes', 'sched', 'prods', 'eq', 'tpls', 'settings', 'exlib', 'ptpl'];
  const S = { v: 1, meta: { created: N.now(), seq: { mem: 1000, inv: 0 }, gk: S0.meta.gk, maxTs: N.now() } };
  keep.forEach(k => S[k] = JSON.parse(JSON.stringify(S0[k])));
  ['members', 'subs', 'ins', 'invs', 'pays', 'exps', 'shifts', 'moves', 'bks', 'cxl', 'pt', 'meas', 'progs', 'leads', 'stock', 'maint', 'sent', 'reqs', 'tasks', 'att', 'adv', 'audit', 'logins', 'wlogs'].forEach(k => S[k] = []);
  S.lockers = S0.lockers.map(l => ({ id: l.id, no: l.no, z: l.z, b: l.b, st: l.st === 'broken' ? 'broken' : 'free' }));
  S.prods.forEach(p => { p.qty = 0; });
  S.eq.forEach(e => { e.st = 'ok'; });
  S.promos.forEach(p => p.used = 0);
  return S;
};
})();
