/* إعدادات الموقع. كل ما يتغير مع الوقت موجود هنا فقط. */
export const WHATSAPP = '966537145298';

/* مصدر الأيام المحجوزة: ملف يحدّثه الروبوت من تقويم قوقل، وفيه تواريخ فقط بدون أي أسماء. */
export const BOOKED_SOURCES = window.SAR_PREVIEW
  ? ['booked.json']
  : ['https://raw.githubusercontent.com/sarshaleeh/sarshaleeh.github.io/main/booked.json', 'booked.json'];

/* السعر لليوم الواحد بالريال. 0 الأحد … 6 السبت */
export const PRICES = { default: 1200, 4: 1300, 5: 1500 };

/* أيام العيد: عدّل تاريخ أول يوم بعد الإعلان الرسمي، واجعل confirmed: true */
export const EIDS = [
  { name: 'الفطر', first: '2027-03-09', confirmed: false },
  { name: 'الأضحى', first: '2027-05-16', confirmed: false },
];
export const EID_PRICES = [5000, 4000, 3500, 3000, 2000];

export const DEPOSIT = 500;
export const INSURANCE = 500;
export const MAX_DAYS = 14;      // أقصى مدة للطلب الواحد
export const MONTHS_AHEAD = 12;  // كم شهر قدام يفتح التقويم
