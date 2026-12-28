/* X2 guided tours — each one lights up where to press */
(() => {
'use strict';
const N = window.N, R = N.R;
const S = () => N.store.S;
const closeAll = () => N.$$('.sheet.on [data-x], .modal.on [data-n]').forEach(b => b.click());
const anyActive = () => S().members.find(m => m.b === N.branchId && R.status(m).k === 'active' && m.photo && R.freezeInfo(R.status(m).sub).leftDays > 0);
N.TOURS.push(
  { en: 'New member', ar: 'تسجيل عضو جديد', icon: 'userplus', perm: 'member_create', steps: [
    { go: '#/desk', before: closeAll, sel: '[data-q="join"]', t: 'عضو جديد', d: 'من هنا أو F2 من أي مكان في السيستم. التسجيل 3 خطوات بس.' },
    { before: () => N.join(), sel: '.sheet [name=name]', t: 'الاسم رباعي', d: 'ومعاه رقم التليفون وتاريخ الميلاد والعنوان والوظيفة. لو الرقم متسجل قبل كده السيستم بيقولك فوراً.' },
    { sel: '.sheet [data-g]', t: 'رجالة ولا سيدات', d: 'دي اللي بتحدد دور العضو، والبوابة بترفض الدور الغلط.' },
    { sel: '.sheet [data-next]', t: 'وبعدين الباقة والدفع', d: 'اختار الباقة واليوم اللي هتبدأ فيه، ويوم النهاية بيتحسب لوحده. وبعدها الدفع كاش أو فيزا أو إنستاباي أو جزء متأخر. في البرايفت السيستم بيقولك تحط كام في الدرج وتركن كام للكابتن.' },
  ] },
  { en: 'Freeze a membership', ar: 'تجميد اشتراك', icon: 'snow', perm: 'sell', steps: [
    { before: () => { closeAll(); const m = anyActive(); if (m) N.go('#/member/' + m.id); }, sel: '.prof-h [data-more]', t: 'من ملف العضو', d: 'التجميد وتعديل البيانات في الزرار ده. التجميد للمدير والمالك، والاستقبال بيبعتلهم طلب من نفس المكان. الاسترجاع للمالك بس.' },
    { before: () => { const m = anyActive(); if (m) N.freezeFlow(m); }, sel: '.sheet .grid.g3', t: 'المسموح في الباقة', d: 'السيستم بيحسب الأيام والمرات اللي فاضلة في الباقة، وبينبّه لو أكتر من المسموح.' },
    { sel: '.sheet .tl', t: 'التواريخ بتتحسب لوحدها', d: 'بيوريك الاشتراك هيرجع إمتى وهيخلص إمتى بعد التجميد، قبل ما تجمّد.' },
  ] },
  { en: 'Fix a wrong sale', ar: 'تعديل بيعة غلط', icon: 'edit', perm: 'sell', steps: [
    { before: closeAll, go: '#/money/drawer', sel: '#tc', t: 'اللي باع هو اللي يعدّل', d: 'من ملف العضو، المزيد، «تعديل آخر بيعة»: الباقة أو البداية أو الكابتن أو طريقة الدفع. في نفس اليوم ومن نفس الحساب بس، وبعدها المدير.' },
  ] },
  { en: 'Sauna & jacuzzi', ar: 'بيع الساونا والجاكوزي', icon: 'steam', perm: 'sell', steps: [
    { before: closeAll, go: '#/spa', sel: '[data-sell]', t: 'بيع جديد', d: 'أو F4 من أي مكان. اختار الخدمة والعميل، وحدد الكابتن اللي رشّحه، وبعدها الدفع.' },
    { sel: '#spa-l', t: 'غلطت في الكابتن؟', d: 'دوس على اسم الكابتن وغيّره. الاستقبال في نفس اليوم بس، والمدير في أي وقت.' },
  ] },
  { en: 'App requests', ar: 'طلبات الأبلكيشن', icon: 'phone', perm: 'checkin', steps: [
    { before: closeAll, go: '#/requests', sel: '#rqtabs', t: 'الأقدم فوق', d: 'دوس على أي طلب يفتح كله: الإيصال، اشتراكه دلوقتي، والجديد من إمتى لإمتى. اكتب المبلغ اللي وصل فعلًا، ولو ناقص الباقي بيتسجل متأخر عليه.' },
  ] },
  { en: 'Find a member', ar: 'دوّر على مشترك', icon: 'users', perm: null, steps: [
    { before: closeAll, go: '#/members?find=1', sel: '#mq', t: 'كل المشتركين', d: 'اكتب الاسم أو الكود أو رقم التليفون. من لوحة الاستقبال زرار «المشتركين» بيجيبك هنا.' },
  ] },
  { en: 'Edit the schedule', ar: 'تعديل الكلاسات', icon: 'edit', perm: 'classes', steps: [
    { before: closeAll, go: '#/classes', sel: '[data-newslot]', t: 'كلاس جديد', d: 'اختار الكلاس والأيام والساعة والكابتن، وبينزل في الجدول وفي أبلكيشن الأعضاء.' },
    { before: () => { const b = N.$('#wk .slot:not(.past):not(.cancel)'); if (b) b.click(); }, sel: '.sheet [data-edit]', t: 'عدّل كلاس موجود', d: 'اليوم والساعة والكابتن والعدد. التعديل بيظهر في أبلكيشن الأعضاء على طول.' },
  ] },
  { en: 'The drawer', ar: 'الدرج', icon: 'cash', perm: 'sell', steps: [
    { before: closeAll, go: '#/money/drawer', sel: '[data-see], [data-hide]', t: 'كشف الدرج', d: 'المبلغ متخبي لحد ما تكتب الـ PIN بتاعك، وبيستخبى لوحده بعد دقيقة. الساعة 12 بالليل الدرج بيتصفّى واليوم بيتقفل لوحده.' },
    { sel: '#tc', t: 'كل حركة باسم صاحبها', d: 'أي بيع أو استرجاع أو صرف بيتسجل على الحساب اللي عمله. مفيش وردية تتفتح ولا تتقفل.' },
  ] },
  { en: 'Who owes money', ar: 'المتأخرات', icon: 'wallet', perm: 'sell', steps: [
    { before: closeAll, go: '#/money/debts', sel: '#view .grid.g3', t: 'كل المتأخرات في مكان', d: 'إجمالي اللي على الأعضاء واللي فات ميعاده.' },
    { sel: '[data-remind]', t: 'فكّره بضغطة', d: 'واتساب بيفتح والرسالة مكتوبة بالمبلغ والميعاد. «حصّل» بيسجل الفلوس على الفواتير الأقدم الأول.' },
  ] },
  { en: 'Payroll', ar: 'المرتبات', icon: 'wallet', perm: 'staff', steps: [
    { before: closeAll, go: '#/payroll', sel: '#view .tbl', t: 'مرتبات الشهر', d: 'دوس على أي موظف: تضيف حافز أو خصم أو سلفة، وتعدّل مرتبه، وتصرفه.' },
    { sel: '[data-all]', t: 'اصرف الكل', d: 'بيصرف كل المرتبات اللي لسه، وبيسجلها في المصروفات لوحده.' },
  ] },
  { en: 'Who did what', ar: 'سجل الحركة', icon: 'history', perm: 'security', steps: [
    { before: closeAll, go: '#/activity', sel: '#ap', t: 'كل واحد عمل كام حركة', d: 'دوس على أي حد تشوف حركاته بس. الرقم الأحمر هو الحركات الحساسة.' },
    { sel: '#ac', t: 'فلتر ودوّر', d: 'اختار الفلوس أو الأعضاء أو الكلاسات، أو اكتب اسم عضو أو رقم فاتورة فوق.' },
    { sel: '#al', t: 'افتح أي سطر', d: 'بيوريك مين وإمتى ومن أنهي جهاز ومين وافق، وكان إيه وبقى إيه.' },
  ] },
  { en: 'Security check', ar: 'فحص السجل', icon: 'shield', perm: 'security', steps: [
    { before: closeAll, go: '#/security', sel: '[data-verify]', t: 'افحص السجل', d: 'كل عملية متربطة باللي قبلها ببصمة. لو حد عدّل أو مسح سطر، الفحص بيقول عند أنهي رقم.' },
  ] },
);
})();
