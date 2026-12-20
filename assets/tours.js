/* X2 guided tours — each one lights up where to press */
(() => {
'use strict';
const N = window.N, R = N.R;
const S = () => N.store.S;
const closeAll = () => N.$$('.sheet.on [data-x], .modal.on [data-n]').forEach(b => b.click());
const anyActive = () => S().members.find(m => m.b === N.branchId && R.status(m).k === 'active' && m.photo && R.freezeInfo(R.status(m).sub).leftDays > 0);
N.TOURS.push(
  { en: 'New member', ar: 'تسجيل عضو جديد', icon: 'userplus', perm: 'member_create', steps: [
    { go: '#/desk', before: closeAll, sel: '[data-q="join"]', t: 'عضو جديد', d: 'من هنا أو F2 من أي مكان في السيستم. التسجيل 4 خطوات بس.' },
    { before: () => N.join(), sel: '.sheet [name=name]', t: 'الاسم رباعي', d: 'ومعاه رقم التليفون وتاريخ الميلاد والعنوان والوظيفة. لو الرقم متسجل قبل كده السيستم بيقولك فوراً.' },
    { sel: '.sheet [data-g]', t: 'رجالة ولا سيدات', d: 'دي اللي بتحدد دور العضو، والبوابة بترفض الدور الغلط.' },
    { sel: '.sheet [data-next]', t: 'وبعدين الباقة والإقرار والدفع', d: 'الخطوات اللي جاية: اختيار الباقة، الإمضاء على الإقرار، والدفع كاش أو فيزا أو إنستاباي أو جزء متأخر.' },
  ] },
  { en: 'Freeze a membership', ar: 'تجميد اشتراك', icon: 'snow', perm: 'freeze', steps: [
    { before: () => { closeAll(); const m = anyActive(); if (m) N.go('#/member/' + m.id); }, sel: '.prof-h [data-more]', t: 'من ملف العضو', d: 'التجميد والنقل والتمديد والإلغاء كلهم في الزرار ده.' },
    { before: () => { const m = anyActive(); if (m) N.freezeFlow(m); }, sel: '.sheet .grid.g3', t: 'المسموح في الباقة', d: 'السيستم بيحسب الأيام والمرات اللي فاضلة. لو طلبت أكتر بيطلب موافقة مدير.' },
    { sel: '.sheet .tl', t: 'التواريخ بتتحسب لوحدها', d: 'بيوريك الاشتراك هيرجع إمتى وهيخلص إمتى بعد التجميد، قبل ما تأكد.' },
  ] },
  { en: 'Book a class', ar: 'حجز كلاس', icon: 'zap', perm: 'bookings', steps: [
    { before: closeAll, go: '#/classes', sel: '#wk', t: 'جدول الأسبوع', d: 'كل كلاس بلونه، وعليه الحاجزين من السعة، والانتظار لو كامل.' },
    { before: () => { const b = N.$('#wk .slot:not(.past):not(.cancel)'); if (b) b.click(); }, sel: '.sheet [data-pick]', t: 'احجز لعضو', d: 'دوّر بالاسم. لو الكلاس كامل بيدخل الانتظار، ولما حد يلغي أول واحد بيطلع لوحده.' },
  ] },
  { en: 'Close your shift', ar: 'تقفيل الوردية', icon: 'cash', perm: 'sell', steps: [
    { before: closeAll, go: '#/money/shift', sel: '[data-close], [data-open]', t: 'الوردية باسمك', d: 'كل فلوس بتدخل بتتسجل على ورديتك. في الآخر بتعد الدرج بالفئات.' },
    { sel: '#view .sum, #view [data-open]', t: 'تقفيل أعمى', d: 'الاستقبال مش بيشوف المبلغ المتوقع. بيعد بس، والفرق بيظهر بعد التأكيد، ولو أكبر من الحد لازم موافقة مدير.' },
  ] },
  { en: 'Who owes money', ar: 'المتأخرات', icon: 'wallet', perm: 'sell', steps: [
    { before: closeAll, go: '#/money/debts', sel: '#view .grid.g3', t: 'كل المتأخرات في مكان', d: 'إجمالي اللي على الأعضاء واللي فات ميعاده.' },
    { sel: '[data-remind]', t: 'فكّره بضغطة', d: 'واتساب بيفتح والرسالة مكتوبة بالمبلغ والميعاد. «حصّل» بيسجل الفلوس على الفواتير الأقدم الأول.' },
  ] },
  { en: 'Security log', ar: 'السجل والأمان', icon: 'shield', perm: 'security', steps: [
    { before: closeAll, go: '#/security', sel: '[data-verify]', t: 'افحص السجل', d: 'كل عملية متربطة باللي قبلها ببصمة. لو حد عدّل أو مسح سطر، الفحص بيقول عند أنهي رقم.' },
    { sel: '#al', t: 'مين عمل إيه وإمتى', d: 'كل بيع وخصم ودخول استثنائي وتصدير، وباسم المدير اللي وافق. «الحساس بس» بيفلتر المهم.' },
  ] },
);
})();
