export type NewcomerStage = 'before_move' | 'first_days' | 'housing_residency' | 'school_health';

export interface NewcomerTaskDef {
  id: string;
  stage: NewcomerStage;
  title: string;
  description: string;
  scope: 'general' | 'city_local';
  onlyFamily?: boolean;
  onlyChildren?: boolean;
  onlyTalabeh?: boolean;
  relatedRoute: string;
  relatedLabel: string;
  orderNote: string;
}

export const NEWCOMER_STAGES: { id: NewcomerStage; title: string; subtitle: string }[] = [
  {
    id: 'before_move',
    title: 'مرحله ۱ — پیش از حرکت از ایران',
    subtitle: 'آماده‌سازی مدارک هویتی، تحصیلی و برآورد اولیه هزینه پیش از خروج',
  },
  {
    id: 'first_days',
    title: 'مرحله ۲ — روزهای اول پس از ورود',
    subtitle: 'کنترل مهر ورود، ارتباطات، تبدیل ارز و برنامه‌ریزی مالی',
  },
  {
    id: 'housing_residency',
    title: 'مرحله ۳ — خانه، قرارداد و اقامت',
    subtitle: 'اجاره و تحویل منزل، تایید سکونت محله و تشکیل پرونده اقامت',
  },
  {
    id: 'school_health',
    title: 'مرحله ۴ — مدرسه، درمان و امور اداری بعدی',
    subtitle: 'ثبت‌نام مدارس فرزندان، شناخت مراکز درمانی، بانک و گواهینامه',
  },
];

export const NEWCOMER_TASKS: NewcomerTaskDef[] = [
  // Stage 1: Before move
  {
    id: 'nc-1',
    stage: 'before_move',
    title: 'بررسی اعتبار گذرنامه‌ها و تفکیک نوع ورود (سفر یا سکونت)',
    description: 'اعتبار گذرنامه هر عضو و حداقل اعتبار موردنیاز در مسیر ورود انتخابی را از مرجع رسمی بررسی کنید؛ نوع ورود را با هدف سکونت یا تحصیل تطبیق دهید.',
    scope: 'general',
    relatedRoute: '#/guide/23',
    relatedLabel: 'راهنمای مدارک ورود',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-2',
    stage: 'before_move',
    title: 'آماده‌سازی سند ازدواج، شناسنامه‌ها و عکس پرسنلی',
    description: 'نسخه اصلی مدارک هویتی خانواده و عکس با زمینه سفید برای پرونده اقامت و مدرسه همراه داشته باشید.',
    scope: 'general',
    onlyFamily: true,
    relatedRoute: '#/guide/23',
    relatedLabel: 'چک‌لیست مدارک ورود',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-3',
    stage: 'before_move',
    title: 'دریافت پرونده تحصیلی، کارنامه و کارت واکسیناسیون فرزندان',
    description: 'پیش از خروج از ایران کارنامه‌های تاییدشده و گواهی انتقال تحصیلی را برای ثبت‌نام در مدرسه ایرانی یا عراقی تهیه کنید.',
    scope: 'general',
    onlyChildren: true,
    relatedRoute: '#/directory/29',
    relatedLabel: 'مدارس ایرانی و عراقی',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-4',
    stage: 'before_move',
    title: 'برآورد نقدینگی ماه اول (خرید اولیه + ودیعه + یک ماه هزینه)',
    description: 'هزینه شروع زندگی، ودیعه منزل و خرج ماهانه خانواده را بدون دوباره‌شماری محاسبه کنید.',
    scope: 'general',
    relatedRoute: '#/tool/25',
    relatedLabel: 'برآوردگر بودجه زندگی',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-5',
    stage: 'before_move',
    title: 'بررسی وضعیت پذیرش یا معرفی‌نامه مدرسه علمیه مقصد',
    description: 'پیش از جابه‌جایی خانواده، شرایط پذیرش دوره، معرفی‌نامه اقامت حوزوی و تقویم شروع دروس را استعلام کنید.',
    scope: 'city_local',
    onlyTalabeh: true,
    relatedRoute: '#/directory/30',
    relatedLabel: 'حوزه‌های ایرانی در عراق',
    orderNote: 'وابسته به شهر و مدرسه مقصد',
  },

  // Stage 2: First days
  {
    id: 'nc-6',
    stage: 'first_days',
    title: 'ثبت تاریخ مهر ورود و مهلت قانونی اقامت همه اعضا',
    description: 'تاریخ انقضای ویزا/اقامت و گذرنامه را با نام مستعار در یادآور محلی ثبت کنید تا جریمه تاخیر ایجاد نشود.',
    scope: 'general',
    relatedRoute: '#/tool/39',
    relatedLabel: 'یادآور گذرنامه و اقامت',
    orderNote: 'پیشنهادی — برای جلوگیری از جریمه تاخیر',
  },
  {
    id: 'nc-7',
    stage: 'first_days',
    title: 'تنظیم نرخ صرافی محلی و محاسبه هزینه‌های روز اول',
    description: 'نرخ واقعی صرافی شهر محل سکونت را در مبدل چهارارزی وارد کنید تا قیمت‌ها به تومان و دینار شفاف شود.',
    scope: 'general',
    relatedRoute: '#/tool/1',
    relatedLabel: 'مبدل چهارارزی',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-8',
    stage: 'first_days',
    title: 'آشنایی با تعطیلات رسمی عراق، ساعات کاری کنسولگری و پیوندهای رسمی',
    description: 'برای روز مراجعه، تعطیلی رسمی و ساعت کاری همان اداره یا کنسولگری را جداگانه بررسی کنید؛ تقویم اداری جای برنامه کاری هر مرکز نیست.',
    scope: 'city_local',
    relatedRoute: '#/tool/11',
    relatedLabel: 'تقویم مشترک ایران و عراق',
    orderNote: 'وابسته به شهر محل سکونت',
  },

  // Stage 3: Housing & Residency
  {
    id: 'nc-9',
    stage: 'housing_residency',
    title: 'مقایسه دو گزینه منزل با لحاظ دلال، مولّده و رفت‌وآمد',
    description: 'پیش از عقد قرارداد اجاره، مجموع هزینه ماهانه و سالانه گزینه‌های نزدیک و دور را مقایسه کنید.',
    scope: 'city_local',
    relatedRoute: '#/tool/25',
    relatedLabel: 'مقایسه دو خانه',
    orderNote: 'وابسته به محله و شهر انتخابی',
  },
  {
    id: 'nc-10',
    stage: 'housing_residency',
    title: 'بازدید فنی و تکمیل چک‌لیست تحویل منزل و کنتورها',
    description: 'وضعیت آب، برق، اسپلیت، کنتورها، رسید ودیعه و کلیدها را پیش از امضای قرارداد و تحویل ثبت کنید.',
    scope: 'city_local',
    relatedRoute: '#/tool/26',
    relatedLabel: 'راهنما و چک‌لیست تحویل منزل',
    orderNote: 'پیشنهادی برای برنامه‌ریزی',
  },
  {
    id: 'nc-11',
    stage: 'housing_residency',
    title: 'تهیه ضروریات اولیه خانه، اشتراک مولّده، آب شرب RO و گاز',
    description: 'فهرست لوازم ضروری خواب، آشپزی، آب شرب و خدمات محله را همراه با هزینه واقعی پیگیری کنید.',
    scope: 'city_local',
    relatedRoute: '#/tool/27',
    relatedLabel: 'چک‌لیست تشکیل خانه جدید',
    orderNote: 'وابسته به محله سکونت',
  },
  {
    id: 'nc-12',
    stage: 'housing_residency',
    title: 'استعلام تایید سکونت نزد مختار محله / جایگزین کارت سکن',
    description: 'پس از عقد قرارداد اجاره، از اداره اقامت یا مدرسه بپرسید آیا تاییدیه مختار (تأييد سكن) برای پرونده لازم است.',
    scope: 'city_local',
    relatedRoute: '#/guide/38',
    relatedLabel: 'راهنمای کارت سکن و مختار',
    orderNote: 'وابسته به محله و مرجع شهر انتخابی',
  },
  {
    id: 'nc-13',
    stage: 'housing_residency',
    title: 'بررسی الزام آزمایش سلامت بدو اقامت در مرکز مجاز شهر',
    description: 'پیش از مراجعه به آزمایشگاه، ضرورت آزمایش برای خودتان و همراهان و مرکز مورد قبول اداره اقامت را استعلام کنید.',
    scope: 'city_local',
    relatedRoute: '#/guide/28',
    relatedLabel: 'راهنمای سلامت بدو اقامت',
    orderNote: 'وابسته به دستورالعمل اقامت شهر',
  },
  {
    id: 'nc-14',
    stage: 'housing_residency',
    title: 'تشکیل پرونده اقامت حوزوی (نخست / تمدید و همراهان)',
    description: 'معرفی‌نامه مدرسه علمیه، مدارک همراهان و رسید پیگیری اداره اقامت را مرحله‌به‌مرحله تکمیل کنید.',
    scope: 'city_local',
    onlyTalabeh: true,
    relatedRoute: '#/guide/24',
    relatedLabel: 'راهنمای اقامت حوزوی',
    orderNote: 'وابسته به اداره اقامت شهر',
  },

  // Stage 4: School, Healthcare & Admin
  {
    id: 'nc-15',
    stage: 'school_health',
    title: 'استعلام و ثبت‌نام مدرسه فرزندان (ایرانی یا عراقی)',
    description: 'ظرفیت پایه، مدارک معادل‌سازی کارنامه و شهریه سال تحصیلی جاری را در شهر مقصد بررسی کنید.',
    scope: 'city_local',
    onlyChildren: true,
    relatedRoute: '#/directory/29',
    relatedLabel: 'دایرکتوری مدارس',
    orderNote: 'وابسته به شهر محل سکونت',
  },
  {
    id: 'nc-16',
    stage: 'school_health',
    title: 'شناسایی نزدیک‌ترین مرکز درمانی و استعلام تسهیلات درمانی طلاب',
    description: 'بیمارستان‌های دولتی/ایرانی شهر و شرایط دقیق و مستند طرح‌های درمانی عتبات (حسینی، عباسی، علوی) را بررسی کنید.',
    scope: 'city_local',
    relatedRoute: '#/directory/34',
    relatedLabel: 'درمان و تسهیلات طلاب',
    orderNote: 'وابسته به شهر محل سکونت',
  },
  {
    id: 'nc-17',
    stage: 'school_health',
    title: 'بررسی شرایط حساب بانکی، کارت بانکی و گواهینامه در عراق',
    description: 'در صورت نیاز به حساب بانکی یا رانندگی، شرایط واقعی شعبه بانک و سه مسیر گواهینامه را پیش از اقدام استعلام کنید.',
    scope: 'general',
    relatedRoute: '#/guide/37',
    relatedLabel: 'راهنمای بانک و کارت',
    orderNote: 'پیشنهادی برای استقرار بلندمدت',
  },
];
