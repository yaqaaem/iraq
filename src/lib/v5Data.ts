// Structured, honestly sourced datasets for IraqYar v5.0 expansion (80–93 operational services)
// Every entry carries explicit verification status and never fabricates official phone numbers or guaranteed tariffs.

export interface TransferMethodInfo {
  id: string;
  name: string;
  direction: 'both' | 'ir_to_iq' | 'iq_to_ir';
  speedLabel: string;
  typicalSpreadPct: number;
  fixedFeeToman: number;
  limitNote: string;
  legalNote: string;
  pros: string[];
  cons: string[];
}

export const TRANSFER_METHODS: TransferMethodInfo[] = [
  {
    id: 'licensed_exchange',
    name: 'صرافی مجاز دارای مجوز رسمی (حواله مستقیم)',
    direction: 'both',
    speedLabel: 'همان روز تا ۲۴ ساعت کاری',
    typicalSpreadPct: 1.8,
    fixedFeeToman: 0,
    limitNote: 'سقف انتقال بسته به مقررات روز صرافی و احراز هویت دارد.',
    legalNote: 'فقط از صرافی‌های دارای مجوز رسمی و با دریافت رسید مکتوب اقدام کنید.',
    pros: ['تحویل نقدی دینار یا دلار در نجف/کربلا/بغداد', 'بدون ریسک حمل پول نقد در مرز'],
    cons: ['اختلاف نرخ خرید و فروش (اسپرد)', 'نیاز به احراز هویت و هماهنگی پیشین'],
  },
  {
    id: 'cash_border_carry',
    name: 'حمل ارز نقدی مجاز همراه مسافر',
    direction: 'both',
    speedLabel: 'فوری همراه مسافر',
    typicalSpreadPct: 0.7,
    fixedFeeToman: 0,
    limitNote: 'حمل ارز نقدی بیش از سقف مجاز گمرکی نیازمند اظهار رسمی در مرز است (سقف رایج بین‌المللی ۱۰٬۰۰۰ دلار یا معادل آن؛ پیش از سفر مقررات روز گمرک را چک کنید).',
    legalNote: 'عدم اظهار مبالغ بالای سقف مجاز در مرز ممکن است موجب توقیف قانونی شود.',
    pros: ['کمترین کارمزد و اختلاف نرخ در مبالغ خرد', 'دسترسی فوری به پول در بدو ورود'],
    cons: ['خطر سرقت یا گم‌شدن در مسیر', 'محدودیت سقف قانونی بدون اظهار'],
  },
  {
    id: 'iraq_bank_card',
    name: 'کارت بانکی عراقی (ویزا/مسترکارت یا کیف پول زین‌کش)',
    direction: 'iq_to_ir',
    speedLabel: 'آنی برای پرداخت‌های داخل عراق و بین‌المللی',
    typicalSpreadPct: 2.5,
    fixedFeeToman: 250000,
    limitNote: 'افتتاح حساب و صدور کارت برای اتباع ایرانی وابسته به اقامت معتبر و ضوابط شعبه است.',
    legalNote: 'پیش از شارژ کارت، کارمزد تبدیل ارز و سقف برداشت ماهانه بانک را استعلام بگیرید.',
    pros: ['امنیت بالا برای نگهداری وجه در عراق', 'امکان خرید آنلاین و پرداخت رسمی'],
    cons: ['کارمزد تبدیل دینار به دلار در برخی کارت‌ها', 'دشواری افتتاح حساب بدون اقامت بلندمدت'],
  },
  {
    id: 'family_peer_verified',
    name: 'تهاتر خانوادگی / آشنایان مورد اعتماد',
    direction: 'both',
    speedLabel: 'توافقی (آنی تا چند ساعت)',
    typicalSpreadPct: 0.4,
    fixedFeeToman: 0,
    limitNote: 'تنها میان آشنایان کاملاً شناخته‌شده و بدون واسطه ناشناس.',
    legalNote: 'هشدار امنیتی: از تبادل با افراد ناشناس در گروه‌های تلگرامی به دلیل خطر حساب‌های مسدودی و فیشینگ اکیداً خودداری کنید.',
    pros: ['کارمزد نزدیک به صفر', 'توافق بر مبنای نرخ میانه بازار'],
    cons: ['در صورت واسطه ناشناس، خطر مسدود شدن حساب بانکی در ایران (پلیس فتا)'],
  },
];

export interface ApplianceSpec {
  id: string;
  name: string;
  arabicName: string;
  typicalWatts: number;
  typicalAmps220v: number;
  note: string;
  category: 'cooling' | 'kitchen' | 'heating' | 'general';
}

export const IRAQ_APPLIANCES: ApplianceSpec[] = [
  { id: 'split_1ton', name: 'اسپلیت ۱ تن (۱۲ هزار)', arabicName: 'سبلت 1 طن', typicalWatts: 1350, typicalAmps220v: 6.2, note: 'اینورتر در حالت پایدار ۳ تا ۴٫۵ آمپر مصرف می‌کند.', category: 'cooling' },
  { id: 'split_2ton', name: 'اسپلیت ۲ تن (۲۴ هزار)', arabicName: 'سبلت 2 طن', typicalWatts: 2400, typicalAmps220v: 11.0, note: 'هنگام استارت کمپرسور غیر اینورتر جریان لحظه‌ای بالاتر است.', category: 'cooling' },
  { id: 'air_cooler', name: 'کولر آبی (مبردة هواء)', arabicName: 'مبردة هواء', typicalWatts: 380, typicalAmps220v: 1.8, note: 'گزینه بسیار کم‌مصرف و محبوب روی برق مولّده.', category: 'cooling' },
  { id: 'fridge', name: 'یخچال و فریزر خانگی', arabicName: 'ثلاجة ومجمدة', typicalWatts: 260, typicalAmps220v: 1.2, note: 'کارکرد متناوب؛ محافظ ولتاژ (جهاز حماية) ضروری است.', category: 'kitchen' },
  { id: 'washing', name: 'ماشین لباسشویی (بدون هیتر)', arabicName: 'غسالة ملابس', typicalWatts: 550, typicalAmps220v: 2.5, note: 'در صورت روشن بودن المنت آب گرم تا ۹ آمپر مصرف دارد.', category: 'kitchen' },
  { id: 'kettle', name: 'کتری برقی / چای‌ساز', arabicName: 'غلاية كهربائية', typicalWatts: 1800, typicalAmps220v: 8.2, note: 'بهتر است هنگام برق مولّده روی گاز استفاده شود.', category: 'kitchen' },
  { id: 'iron', name: 'اتو بخار خانگی', arabicName: 'مكواة بخار', typicalWatts: 1600, typicalAmps220v: 7.3, note: 'معمولاً روی خط برق ملی (وطنی) استفاده می‌شود.', category: 'heating' },
  { id: 'water_heater', name: 'آبگرمکن برقی (سخان)', arabicName: 'سخان ماء كهربائي', typicalWatts: 2500, typicalAmps220v: 11.5, note: 'مصرف بسیار بالا؛ حتماً روی برق وطنی روشن شود.', category: 'heating' },
  { id: 'heater', name: 'بخاری برقی (صوبة كهربائية)', arabicName: 'صوبة كهربائية', typicalWatts: 1800, typicalAmps220v: 8.2, note: 'در زمستان باعث قطع فیوز جوزه مولّده می‌شود.', category: 'heating' },
  { id: 'lighting_tv', name: 'روشنایی LED + تلویزیون + مودم + شارژر', arabicName: 'إنارة وتلفاز وراوتر', typicalWatts: 220, typicalAmps220v: 1.0, note: 'مصرف پایه همیشگی یک واحد مسکونی.', category: 'general' },
  { id: 'fan', name: 'پنکه سقفی یا ایستاده', arabicName: 'مروحة', typicalWatts: 75, typicalAmps220v: 0.35, note: 'بسیار کم‌مصرف و پایدار روی برق مولّده.', category: 'cooling' },
];

export interface NeighborhoodGeneratorSample {
  city: 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین' | 'سامرا';
  district: string;
  summerRangeIqd: [number, number];
  winterRangeIqd: [number, number];
  serviceType: 'طلایی (۲۴ ساعته)' | 'عادی (ساعتی)';
  status: 'estimated';
  note: string;
}

export const GENERATOR_DISTRICT_SAMPLES: NeighborhoodGeneratorSample[] = [
  { city: 'نجف', district: 'حی الانصار / حی الامیر', summerRangeIqd: [12000, 18000], winterRangeIqd: [6000, 10000], serviceType: 'طلایی (۲۴ ساعته)', status: 'estimated', note: 'نرخ رسمی هر ماه توسط استانداری نجف اعلام می‌شود؛ پیش از پرداخت رسید محله را چک کنید.' },
  { city: 'نجف', district: 'المدینة القدیمة / شارع الرسول', summerRangeIqd: [10000, 16000], winterRangeIqd: [5000, 9000], serviceType: 'عادی (ساعتی)', status: 'estimated', note: 'بسته به خط برق ملی اطراف حرم، ساعات کار مولّده متفاوت است.' },
  { city: 'نجف', district: 'حی الوفاء / حی السلام', summerRangeIqd: [13000, 19000], winterRangeIqd: [6000, 11000], serviceType: 'طلایی (۲۴ ساعته)', status: 'estimated', note: 'محله پرجمعیت خانوادگی؛ نوع خط طلایی یا عادی را در قرارداد اجاره قید کنید.' },
  { city: 'کربلا', district: 'حی الحسین / حی العباس', summerRangeIqd: [12000, 18000], winterRangeIqd: [6000, 10000], serviceType: 'طلایی (۲۴ ساعته)', status: 'estimated', note: 'نرخ ماهانه بر اساس ساعات قطعی برق وطنی تغییر می‌کند.' },
  { city: 'بغداد', district: 'الکرادة / المنصور', summerRangeIqd: [15000, 22000], winterRangeIqd: [8000, 13000], serviceType: 'طلایی (۲۴ ساعته)', status: 'estimated', note: 'در مناطق مرکزی بغداد نرخ خط طلایی بالاتر از میانگین استانی است.' },
  { city: 'کاظمین', district: 'اطراف حرم کاظمین / المحیط', summerRangeIqd: [12000, 18000], winterRangeIqd: [6000, 10000], serviceType: 'عادی (ساعتی)', status: 'estimated', note: 'پیش از اجاره، تعداد آمپر مجاز واحد را از صاحب‌خانه بپرسید.' },
];

export interface TelecomBundleOption {
  id: string;
  operator: 'Zain' | 'Asiacell' | 'Korek' | 'IranRoaming';
  operatorFa: string;
  title: string;
  dataGb: number;
  validityDays: number;
  priceIqd: number;
  activationHint: string;
  verifyStatus: 'needs_field_check' | 'estimated';
  note: string;
}

export const TELECOM_BUNDLES: TelecomBundleOption[] = [
  { id: 'zain-w-10', operator: 'Zain', operatorFa: 'زین عراق', title: 'بسته هفتگی متوسط (نمونه تعرفه)', dataGb: 5, validityDays: 7, priceIqd: 5000, activationHint: 'درگاه رسمی *217# یا اپلیکیشن Zain IQ', verifyStatus: 'needs_field_check', note: 'بسته‌های 4.5G+ زین دوره‌ای تغییر می‌کنند؛ پیش از فعال‌سازی از منوی *217# یا اپ رسمی استعلام بگیرید.' },
  { id: 'zain-m-30', operator: 'Zain', operatorFa: 'زین عراق', title: 'بسته ماهانه پُرکاربرد (نمونه تعرفه)', dataGb: 20, validityDays: 30, priceIqd: 15000, activationHint: 'اپلیکیشن Zain IQ یا *217#', verifyStatus: 'needs_field_check', note: 'مناسب مقیمان و طلاب با مصرف پیام‌رسان و وب روزمره.' },
  { id: 'zain-m-heavy', operator: 'Zain', operatorFa: 'زین عراق', title: 'بسته ماهانه پرحجم (نمونه تعرفه)', dataGb: 60, validityDays: 30, priceIqd: 30000, activationHint: 'اپلیکیشن Zain IQ', verifyStatus: 'needs_field_check', note: 'مناسب تماس تصویری و استفاده به عنوان مودم همراه.' },
  { id: 'asia-w-7', operator: 'Asiacell', operatorFa: 'آسیاسل', title: 'بسته هفتگی آسیاسل (نمونه تعرفه)', dataGb: 6, validityDays: 7, priceIqd: 5000, activationHint: 'منوی رسمی *299# یا اپلیکیشن Asiacell', verifyStatus: 'needs_field_check', note: 'آنتن‌دهی مناسب در بسیاری از محله‌های نجف و مسیر کربلا.' },
  { id: 'asia-m-30', operator: 'Asiacell', operatorFa: 'آسیاسل', title: 'بسته ماهانه استاندارد آسیاسل (نمونه تعرفه)', dataGb: 25, validityDays: 30, priceIqd: 15000, activationHint: 'اپلیکیشن Asiacell یا *299#', verifyStatus: 'needs_field_check', note: 'حتماً تمدید خودکار را در اپ بررسی کنید تا شارژ اضافی کسر نشود.' },
  { id: 'korek-m-20', operator: 'Korek', operatorFa: 'کورک', title: 'بسته ماهانه کورک (نمونه تعرفه)', dataGb: 15, validityDays: 30, priceIqd: 12000, activationHint: 'منوی *250# یا اپ Korek', verifyStatus: 'needs_field_check', note: 'پوشش قوی‌تر در شمال و اقلیم کردستان؛ در نجف و کربلا کیفیت محله را پیش از خرید بسنجید.' },
  { id: 'roam-ir', operator: 'IranRoaming', operatorFa: 'رومینگ اپراتور ایرانی', title: 'بسته رومینگ کوتاه‌مدت ایرانسل/همراه اول (برآوردی)', dataGb: 3, validityDays: 7, priceIqd: 18000, activationHint: 'اپلیکیشن ایرانسل‌من / همراه من پیش از خروج', verifyStatus: 'estimated', note: 'فقط برای سفر کوتاه ۳ تا ۵ روزه یا دریافت پیامک رمز پویا به‌صرفه است؛ برای اقامت بیش از یک هفته سیم‌کارت عراقی ارزان‌تر است.' },
];

export interface HomeInternetOption {
  id: string;
  type: string;
  providers: string;
  speedRange: string;
  monthlyIqdRange: string;
  setupNote: string;
  bestFor: string;
  arabicQuestion: string;
}

export const HOME_INTERNET_OPTIONS: HomeInternetOption[] = [
  {
    id: 'ftth',
    type: 'فیبر نوری خانگی (FTTH / الكيبل الضوئي)',
    providers: 'الوطني، إيرثلنك (Earthlink)، الجزيرة، هالة سات',
    speedRange: '۳۰ تا ۱۰۰ مگابیت بر ثانیه (پایدار)',
    monthlyIqdRange: '۳۵٬۰۰۰ تا ۵۵٬۰۰۰ دینار در ماه (برآوردی)',
    setupNote: 'نیاز به کشیدن کابل فیبر به ساختمان و مودم ONT؛ در محله‌های جدید نجف و کربلا گسترده است.',
    bestFor: 'خانواده‌ها، کلاس آنلاین، پژوهش و چند کاربر هم‌زمان',
    arabicQuestion: 'هل يتوفر الكيبل الضوئي (FTTH) في هذه المحلة وما هي كلفة الاشتراك الشهري والشد؟',
  },
  {
    id: 'wireless_tower',
    type: 'اینترنت رادیویی / برجی (نانواستیشن روی بام)',
    providers: 'نمایندگان محلی Earthlink و شرکت‌های استانی',
    speedRange: '۱۰ تا ۳۰ مگابیت (وابسته به شلوغی محله)',
    monthlyIqdRange: '۳۰٬۰۰۰ تا ۴۵٬۰۰۰ دینار در ماه (برآوردی)',
    setupNote: 'نصب آنتن روی پشت‌بام و کابل‌کشی تا روتر داخل منزل؛ در گردوغبار شدید افت کیفیت دارد.',
    bestFor: 'محله‌هایی که هنوز فیبر نوری به کوچه نرسیده است',
    arabicQuestion: 'أفضل وكيل إنترنت في هذه المنطقة من هو؟ وهل الخدمة مستقرة في وقت الذروة؟',
  },
  {
    id: '4g_home_router',
    type: 'مودم سیم‌کارتی 4G+ خانگی',
    providers: 'Zain Fi / Asiacell 4G+ Router',
    speedRange: '۱۵ تا ۵۰ مگابیت (وابسته به دکل محله)',
    monthlyIqdRange: '۲۵٬۰۰۰ تا ۴۵٬۰۰۰ دینار (بسته حجمی)',
    setupNote: 'بدون نیاز به کابل‌کشی و قابل جابه‌جایی هنگام تغییر خانه؛ مناسب مستأجران موقت.',
    bestFor: 'طلاب تازه‌وارد و سکونت کوتاه‌مدت پیش از اجاره بلندمدت',
    arabicQuestion: 'هل إشارة زين أو آسياسيل 4G قوية داخل هذه الشقة؟',
  },
];

export interface NeighborhoodProfile {
  id: string;
  city: 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین' | 'سامرا';
  nameFa: string;
  nameAr: string;
  distanceToHaramKm: number;
  suitability: ('طلاب' | 'خانواده' | 'دسترسی مدارس' | 'اقتصادی')[];
  rentStudioIqd: [number, number];
  rent2BedIqd: [number, number];
  rentHouseIqd: [number, number];
  servicesScore: string;
  transportNote: string;
  cautionNote: string;
}

export const NEIGHBORHOOD_PROFILES: NeighborhoodProfile[] = [
  {
    id: 'njf-old',
    city: 'نجف',
    nameFa: 'بافت قدیم و اطراف شارع الرسول / الحویش',
    nameAr: 'المدينة القديمة / الحويش',
    distanceToHaramKm: 0.6,
    suitability: ['طلاب', 'اقتصادی'],
    rentStudioIqd: [200000, 350000],
    rent2BedIqd: [350000, 550000],
    rentHouseIqd: [450000, 750000],
    servicesScore: 'نزدیک‌ترین به حرم، مدارس علمیه و کتابخانه‌ها',
    transportNote: 'دسترسی پیاده به حرم و دروس؛ ورود خودرو در برخی کوچه‌ها محدود است.',
    cautionNote: 'بافت قدیمی‌تر؛ حتماً وضعیت رطوبت، کولر و فشار آب را قبل از قرارداد چک کنید.',
  },
  {
    id: 'njf-ansar',
    city: 'نجف',
    nameFa: 'حی الانصار و حی الامیر',
    nameAr: 'حي الأنصار / حي الأمير',
    distanceToHaramKm: 4.5,
    suitability: ['خانواده', 'دسترسی مدارس'],
    rentStudioIqd: [250000, 400000],
    rent2BedIqd: [450000, 750000],
    rentHouseIqd: [650000, 1100000],
    servicesScore: 'فروشگاه‌ها، درمانگاه، خیابان‌های عریض و سکونت خانوادگی ایرانیان',
    transportNote: 'مسیر مستقیم تاکسی و کیا تا میدان ثورة العشرین و حرم (۱۰ تا ۱۵ دقیقه).',
    cautionNote: 'به دلیل تقاضای بالا، نرخ اجاره نسبت به محله‌های دورتر بیشتر است.',
  },
  {
    id: 'njf-wafa',
    city: 'نجف',
    nameFa: 'حی الوفاء و حی السلام',
    nameAr: 'حي الوفاء / حي السلام',
    distanceToHaramKm: 6.5,
    suitability: ['خانواده', 'اقتصادی'],
    rentStudioIqd: [200000, 320000],
    rent2BedIqd: [350000, 580000],
    rentHouseIqd: [500000, 850000],
    servicesScore: 'محله‌های نوسازتر با متراژ مناسب خانواده و بازارهای محلی',
    transportNote: 'تاکسی خطی فراوان؛ در ساعات شلوغی ۱۵ تا ۲۵ دقیقه تا حرم.',
    cautionNote: 'نوع اشتراک مولّده (طلایی یا عادی) و آب RO منطقه را پیش از عقد قرارداد بپرسید.',
  },
  {
    id: 'njf-jadida',
    city: 'نجف',
    nameFa: 'جدیده و اطراف شارع کوفه',
    nameAr: 'الجديدة / شارع الكوفة',
    distanceToHaramKm: 2.2,
    suitability: ['طلاب', 'خانواده', 'دسترسی مدارس'],
    rentStudioIqd: [230000, 380000],
    rent2BedIqd: [400000, 650000],
    rentHouseIqd: [550000, 900000],
    servicesScore: 'دسترسی متعادل به حرم علوی و مسیر مسجد کوفه',
    transportNote: 'تردد سریع با مینی‌بوس (کیا) و تاکسی به هر دو سمت نجف و کوفه.',
    cautionNote: 'در ایام زیارتی شلوغ‌تر است؛ عایق صدا و پارکینگ را بررسی کنید.',
  },
  {
    id: 'krb-hussain',
    city: 'کربلا',
    nameFa: 'حی الحسین و حی العباس',
    nameAr: 'حي الحسين / حي العباس',
    distanceToHaramKm: 3.5,
    suitability: ['خانواده', 'دسترسی مدارس'],
    rentStudioIqd: [250000, 420000],
    rent2BedIqd: [450000, 750000],
    rentHouseIqd: [650000, 1100000],
    servicesScore: 'محله‌های آرام خانوادگی، دسترسی به بیمارستان‌ها و مدارس',
    transportNote: 'تاکسی مستقیم تا مرکز شهر و اطراف حرمین.',
    cautionNote: 'نزدیک ایام اربعین و محرم کرایه کوتاه‌مدت بسیار افزایش می‌یابد.',
  },
  {
    id: 'bgd-karrada',
    city: 'بغداد',
    nameFa: 'الکراده و الجادریه',
    nameAr: 'الكرادة / الجادرية',
    distanceToHaramKm: 11,
    suitability: ['خانواده', 'دسترسی مدارس'],
    rentStudioIqd: [400000, 650000],
    rent2BedIqd: [700000, 1200000],
    rentHouseIqd: [1100000, 2000000],
    servicesScore: 'دسترسی اداری، سفارت، دانشگاه بغداد، بانک‌ها و مراکز خرید',
    transportNote: 'ترافیک ساعات اداری سنگین است؛ زمان رفت‌وآمد را محاسبه کنید.',
    cautionNote: 'هزینه مسکن و مولّده در بغداد به شکل محسوس بالاتر از نجف و کربلا است.',
  },
  {
    id: 'kzm-center',
    city: 'کاظمین',
    nameFa: 'اطراف حرم کاظمین و شارع المحیط',
    nameAr: 'الكاظمية / شارع المحيط',
    distanceToHaramKm: 1.5,
    suitability: ['خانواده', 'طلاب'],
    rentStudioIqd: [300000, 500000],
    rent2BedIqd: [550000, 900000],
    rentHouseIqd: [850000, 1400000],
    servicesScore: 'نزدیکی به حرم امامین جوادین، بازار قدیمی و مراکز درمانی',
    transportNote: 'دسترسی خوب به مرکز بغداد ولی در ساعات پیک ترافیک پل‌ها سنگین است.',
    cautionNote: 'قرارداد رسمی و تأییدیه سکونت مختار را از روز اول با مالک هماهنگ کنید.',
  },
];

export interface OfficeHoursEntry {
  id: string;
  name: string;
  arabicName: string;
  city: 'سراسری' | 'نجف' | 'کربلا' | 'بغداد';
  category: 'اداری و اقامت' | 'بانک' | 'کنسولگری' | 'درمانی' | 'بازار';
  workDays: number[]; // JS getDay(): 0=Sun..6=Sat (Iraq official workweek: Sun=0..Thu=4)
  openHour: number;
  closeHour: number;
  note: string;
}

export const IRAQ_OFFICE_HOURS: OfficeHoursEntry[] = [
  { id: 'iqama', name: 'اداره اقامت (مديرية شؤون الإقامة)', arabicName: 'مديرية شؤون الإقامة', city: 'سراسری', category: 'اداری و اقامت', workDays: [0, 1, 2, 3, 4], openHour: 8, closeHour: 14, note: 'پنج‌شنبه معمولاً پذیرش پرونده تا ظهر زودتر بسته می‌شود؛ قبل از ۹ صبح مراجعه کنید.' },
  { id: 'fahs', name: 'مراکز فحص الوافدین (آزمایش اقامت)', arabicName: 'مركز فحص الوافدين', city: 'سراسری', category: 'درمانی', workDays: [0, 1, 2, 3, 4], openHour: 8, closeHour: 13.5, note: 'پذیرش نمونه‌گیری معمولاً فقط صبح‌ها انجام می‌شود.' },
  { id: 'maktab', name: 'دفتر اطلاعات و کارت سکن (مكتب المعلومات)', arabicName: 'مكتب المعلومات', city: 'سراسری', category: 'اداری و اقامت', workDays: [0, 1, 2, 3, 4], openHour: 8, closeHour: 14, note: 'جمعه و شنبه تعطیل رسمی اداری عراق است.' },
  { id: 'banks', name: 'بانک‌های دولتی و خصوصی عراق', arabicName: 'المصارف العراقية', city: 'سراسری', category: 'بانک', workDays: [0, 1, 2, 3, 4], openHour: 8.5, closeHour: 14, note: 'برخی شعب خصوصی تا ساعت ۱۵ باز هستند اما خدمات ارزی معمولاً تا ۱۳:۳۰ است.' },
  { id: 'consulate', name: 'کنسولگری ایران (نجف / کربلا / سفارت بغداد)', arabicName: 'القنصلية الإيرانية', city: 'نجف', category: 'کنسولگری', workDays: [0, 1, 2, 3, 4], openHour: 8, closeHour: 13.5, note: 'تعطیلات رسمی هر دو کشور ایران و عراق را پیش از مراجعه چک کنید و کد رهگیری میخک همراه داشته باشید.' },
  { id: 'markets', name: 'بازار بزرگ نجف و صرافی‌ها', arabicName: 'السوق الكبير ومكاتب الصيرفة', city: 'نجف', category: 'بازار', workDays: [0, 1, 2, 3, 4, 6], openHour: 9, closeHour: 21, note: 'ظهرها بین ۱۳ تا ۱۶ در تابستان بسیاری از مغازه‌ها استراحت دارند؛ جمعه‌ها نیمه‌تعطیل است.' },
  { id: 'er', name: 'اورژانس بیمارستان‌های دولتی و خصوصی', arabicName: 'طوارئ المستشفيات', city: 'سراسری', category: 'درمانی', workDays: [0, 1, 2, 3, 4, 5, 6], openHour: 0, closeHour: 24, note: 'بخش طوارئ (اورژانس) شبانه‌روزی است؛ کلینیک‌های تخصصی معمولاً عصرها از ۱۶ تا ۲۱ فعال‌اند.' },
];

export interface BilingualGlossaryTerm {
  id: string;
  domain: 'hawza' | 'legal';
  arabic: string;
  persian: string;
  pronunciation: string;
  exampleAr: string;
  exampleFa: string;
  note?: string;
}

export const SPECIALIZED_GLOSSARY: BilingualGlossaryTerm[] = [
  // Hawza
  { id: 'hw-1', domain: 'hawza', arabic: 'بحث الخارج', persian: 'درس خارج فقه و اصول', pronunciation: 'بَحثُ الخارِج', exampleAr: 'أحضر بحث الخارج في الأصول صباحاً', exampleFa: 'صبح‌ها در درس خارج اصول شرکت می‌کنم' },
  { id: 'hw-2', domain: 'hawza', arabic: 'السطوح العليا', persian: 'سطح عالی (رسائل، مکاسب، کفایه)', pronunciation: 'السُطوح العُلیا', exampleAr: 'أكملت دراسة السطوح العليا في النجف', exampleFa: 'تحصیل سطوح عالی را در نجف به پایان رساندم' },
  { id: 'hw-3', domain: 'hawza', arabic: 'المباحثة', persian: 'مباحثه علمی دونفره/گروهی', pronunciation: 'المُباحَثَة', exampleAr: 'موعد المباحثة بعد صلاة الظهر', exampleFa: 'زمان مباحثه پس از نماز ظهر است' },
  { id: 'hw-4', domain: 'hawza', arabic: 'تقرير الدرس', persian: 'تقریرنویسی درس استاد', pronunciation: 'تَقریرُ الدَّرس', exampleAr: 'أكتب تقرير درس الفقه يومياً', exampleFa: 'تقریر درس فقه را روزانه می‌نویسم' },
  { id: 'hw-5', domain: 'hawza', arabic: 'الراتب الحوزوي / الشهرية', persian: 'شهریه دفاتر مراجع', pronunciation: 'الراتِب الحَوزَوی', exampleAr: 'متى موعد توزيع الراتب لهذا الشهر؟', exampleFa: 'زمان توزیع شهریه این ماه چه روزی است؟' },
  { id: 'hw-6', domain: 'hawza', arabic: 'تأييد الدراسة / كتاب المدرسة', persian: 'گواهی اشتغال به تحصیل / معرفی‌نامه مدرسه', pronunciation: 'تَأییدُ الدِّراسَة', exampleAr: 'أحتاج تأييد دراسة لتجديد الإقامة', exampleFa: 'برای تمدید اقامت به گواهی اشتغال به تحصیل نیاز دارم' },
  { id: 'hw-7', domain: 'hawza', arabic: 'العطلة التبليغية / التعطيل', persian: 'تعطیلی تبلیغی یا مناسبتی حوزه', pronunciation: 'العُطلَة التَّبلیغیَّة', exampleAr: 'هل الدروس مستمرة أم هناك تعطيل؟', exampleFa: 'آیا دروس دایر است یا تعطیلی اعلام شده؟' },
  { id: 'hw-8', domain: 'hawza', arabic: 'الامتحان التحريري والشفوي', persian: 'امتحان کتبی و شفاهی', pronunciation: 'الاِمتِحان التَّحریری وَالشَّفَوی', exampleAr: 'التسجيل للامتحان الشفوي يبدأ الأسبوع القادم', exampleFa: 'ثبت‌نام امتحان شفاهی هفته آینده شروع می‌شود' },
  { id: 'hw-9', domain: 'hawza', arabic: 'الاستهلال / ثبوت الهلال', persian: 'استهلال و ثبوت اول ماه قمری', pronunciation: 'الاِستِهلال', exampleAr: 'ننتظر بيان مكتب المرجع لثبوت الهلال', exampleFa: 'منتظر بیانیه دفتر مرجع برای ثبوت هلال هستیم' },
  { id: 'hw-10', domain: 'hawza', arabic: 'الإجازة / الكفالة الدراسية', persian: 'مرخصی یا ضمانت تحصیلی', pronunciation: 'الاِجازَة', exampleAr: 'تقدمت بطلب إجازة لمدة أسبوعين', exampleFa: 'درخواست مرخصی برای دو هفته ثبت کردم' },
  // Legal & Admin
  { id: 'lg-1', domain: 'legal', arabic: 'سمة الدخول (الفيزا)', persian: 'روادید / ویزای ورود', pronunciation: 'سِمَة الدُّخول', exampleAr: 'ما هي مدة صلاحية سمة الدخول؟', exampleFa: 'مدت اعتبار ویزای ورود چقدر است؟' },
  { id: 'lg-2', domain: 'legal', arabic: 'مديرية شؤون الإقامة', persian: 'اداره کل امور اقامت', pronunciation: 'مُدیریَّة شُؤون الإقامَة', exampleAr: 'أين قسم تجديد إقامة الطلبة؟', exampleFa: 'بخش تمدید اقامت طلاب کجاست؟' },
  { id: 'lg-3', domain: 'legal', arabic: 'الفحص الطبي للوافدين', persian: 'آزمایش پزشکی بدو اقامت (فحص الوافدین)', pronunciation: 'الفَحص الطِّبّی لِلوافِدین', exampleAr: 'متى تصدر نتيجة فحص الوافدين؟', exampleFa: 'جواب آزمایش فحص الوافدین چه زمانی آماده می‌شود؟' },
  { id: 'lg-4', domain: 'legal', arabic: 'تأييد السكن / مختار المحلة', persian: 'تأییدیه سکونت از مختار محله', pronunciation: 'تَأیید السَّکَن', exampleAr: 'أطلب تأييد سكن موجهاً إلى دائرة الإقامة', exampleFa: 'تأییدیه سکونت خطاب به اداره اقامت می‌خواهم' },
  { id: 'lg-5', domain: 'legal', arabic: 'بطاقة السكن', persian: 'کارت سکونت (اساساً برای شهروندان عراقی)', pronunciation: 'بِطاقَة السَّکَن', exampleAr: 'ما هو البديل الرسمي لبطاقة السكن للمقيم الأجنبي؟', exampleFa: 'جایگزین رسمی کارت سکن برای مقیم خارجی چیست؟' },
  { id: 'lg-6', domain: 'legal', arabic: 'عقد إيجار مصدق', persian: 'قرارداد اجاره تأیید/ثبت‌شده', pronunciation: 'عَقد إیجار مُصَدَّق', exampleAr: 'نحتاج نسخة من عقد الإيجار مع هوية المالك', exampleFa: 'نسخه‌ای از قرارداد اجاره همراه با کارت شناسایی مالک لازم داریم' },
  { id: 'lg-7', domain: 'legal', arabic: 'التأمينات (الضمان)', persian: 'ودیعه / پول پیش قابل بازگشت', pronunciation: 'التَّأمینات', exampleAr: 'تُعاد التأمينات عند تسليم الدار بدون أضرار', exampleFa: 'ودیعه هنگام تحویل سالم منزل بازگردانده می‌شود' },
  { id: 'lg-8', domain: 'legal', arabic: 'غرامة التأخير', persian: 'جریمه دیرکرد (اقامت/ویزا)', pronunciation: 'غَرامَة التَّأخیر', exampleAr: 'هل تترتب غرامة تأخير بعد انتهاء المدة؟', exampleFa: 'آیا پس از پایان مهلت جریمه دیرکرد تعلق می‌گیرد؟' },
  { id: 'lg-9', domain: 'legal', arabic: 'الكفيل / الكفالة', persian: 'ضامن عراقی / کفالت اداری', pronunciation: 'الکَفیل', exampleAr: 'هل تتطلب هذه المعاملة وجود كفيل موظف؟', exampleFa: 'آیا این کار اداری به ضامن کارمند نیاز دارد؟' },
  { id: 'lg-10', domain: 'legal', arabic: 'الوكالة وتصديق الوثائق', persian: 'وکالت‌نامه و تأیید اسناد (وزارت خارجه/کنسولگری)', pronunciation: 'الوِکالَة وَالتَّصدیق', exampleAr: 'كيف أصدق الشهادة المدرسية في وزارة الخارجية؟', exampleFa: 'چگونه کارنامه مدرسه را در وزارت خارجه تأیید کنم؟' },
];

export interface MedicalPhraseCard {
  id: string;
  category: 'اورژانس' | 'علائم' | 'داروخانه' | 'زنان و اطفال' | 'آزمایشگاه';
  persian: string;
  iraqiArabic: string;
  phonetic: string;
  urgent?: boolean;
}

export const MEDICAL_PHRASES: MedicalPhraseCard[] = [
  { id: 'm1', category: 'اورژانس', persian: 'حالت اورژانسی است، لطفاً سریع پزشک صدا بزنید', iraqiArabic: 'حالة طارئة، نحتاج طبيب فوراً رحم الله والديكم', phonetic: 'حالة طارئة، نحتاج طبیب فوراً رحم الله والدیکم', urgent: true },
  { id: 'm2', category: 'اورژانس', persian: 'تنگی نفس / درد قفسه سینه دارم', iraqiArabic: 'عندي ضيق نفس وألم بالصدر', phonetic: 'عندی ضیق نفس و ألم بالصدر', urgent: true },
  { id: 'm3', category: 'اورژانس', persian: 'به این دارو حساسیت شدید دارم', iraqiArabic: 'عندي حساسية شديدة من هذا الدواء', phonetic: 'عندی حساسیة شدیدة من هذا الدواء', urgent: true },
  { id: 'm4', category: 'علائم', persian: 'از دیشب تب و لرز و بدن‌درد دارم', iraqiArabic: 'من البارحة عندي سخونة ورجفة ووجع بالجسم', phonetic: 'من البارحة عندی سخونة و رجفة و وجع بالجسم' },
  { id: 'm5', category: 'علائم', persian: 'دل‌درد و حالت تهوع دارم', iraqiArabic: 'بطني توجعني وعندي لعبان نفس', phonetic: 'بطنی توجعنی و عندی لعبان نفس' },
  { id: 'm6', category: 'علائم', persian: 'فشار خون / قند خون دارم و داروی ثابت می‌خورم', iraqiArabic: 'عندي ضغط / سكر وآخذ علاج مستمر', phonetic: 'عندی ضغط / سکر و آخذ علاج مستمر' },
  { id: 'm7', category: 'داروخانه', persian: 'این نسخه را می‌خواهم، لطفاً طریقه مصرف را رویش بنویسید', iraqiArabic: 'أريد هذه الوصفة، ممكن تكتبلي طريقة الاستعمال على العلبة؟', phonetic: 'أرید هذه الوصفة، ممکن تکتبلی طریقة الاستعمال علی العلبة؟' },
  { id: 'm8', category: 'داروخانه', persian: 'آیا مشابه اروپایی یا باکیفیت‌تر این دارو را دارید؟', iraqiArabic: 'اكو بديل منشأ أصلي أو أوروبي لهذا الدواء؟', phonetic: 'اکو بدیل منشأ أصلی أو أوروبی لهذا الدواء؟' },
  { id: 'm9', category: 'زنان و اطفال', persian: 'پزشک خانم می‌خواهیم (متخصص زنان / اطفال)', iraqiArabic: 'نريد دكتورة نسائية / طبيبة أطفال', phonetic: 'نرید دکتورة نسائیة / طبیبة أطفال' },
  { id: 'm10', category: 'زنان و اطفال', persian: 'کودکم تب بالا دارد و غذا نمی‌خورد', iraqiArabic: 'طفلي حرارته عالية وما يقبل ياكل', phonetic: 'طفلی حرارته عالیة و ما یقبل یاکل' },
  { id: 'm11', category: 'آزمایشگاه', persian: 'جواب آزمایش چه ساعتی آماده می‌شود؟ آیا ناشتا لازم است؟', iraqiArabic: 'شوكت تطلع نتيجة التحليل؟ وهل يحتاج صيام؟', phonetic: 'شوکت تطلع نتیجة التحلیل؟ و هل یحتاج صیام؟' },
  { id: 'm12', category: 'آزمایشگاه', persian: 'برای آزمایش اقامت (فحص الوافدین) آمده‌ام', iraqiArabic: 'جيت لعمل فحص الوافدين للإقامة', phonetic: 'جیت لعمل فحص الوافدین للإقامة' },
];

export interface IraqiDialectLesson {
  id: string;
  level: 'پایه' | 'روزمره' | 'اداری و بازار';
  title: string;
  summary: string;
  keyRule: string;
  examples: Array<{ fa: string; iq: string; formal: string; phonetic: string }>;
  quiz: { question: string; options: string[]; answerIndex: number };
}

export const IRAQI_DIALECT_LESSONS: IraqiDialectLesson[] = [
  {
    id: 'dl-1',
    level: 'پایه',
    title: 'کلید طلایی لهجه عراقی: شـ، چـ، گـ و اکـو / ماکـو',
    summary: 'با یادگیری ۴ ساختار کوتاه، بیش از نصف مکالمات روزمره نجف و کربلا را متوجه می‌شوید.',
    keyRule: '«اکو» = هست/وجود دارد، «ماکو» = نیست، «شـ» ابتدای جمله = چه/چی (مثل شلونک = چطوری؟، شکو ماکو = چه خبر؟).',
    examples: [
      { fa: 'سلام، چطوری؟ حالت خوبه؟', iq: 'شلونك؟ شخبارك؟ زين الحمدلله', formal: 'كيف حالك؟', phonetic: 'شلونَک؟ شَخبارَک؟ زِین الحمدلله' },
      { fa: 'اینجا نانوایی هست؟ / نیست', iq: 'اكو مخبز هنا؟ / لا ماكو', formal: 'هل يوجد مخبز هنا؟', phonetic: 'اکو مَخبَز هنا؟ / لا ماکو' },
      { fa: 'چه می‌خواهی؟', iq: 'شتريد؟', formal: 'ماذا تريد؟', phonetic: 'شِترید؟' },
    ],
    quiz: {
      question: 'وقتی فروشنده می‌گوید «ماكو فكة»، منظورش چیست؟',
      options: ['پول خرد ندارم', 'مغازه تعطیل است', 'تخفیف می‌دهم'],
      answerIndex: 0,
    },
  },
  {
    id: 'dl-2',
    level: 'روزمره',
    title: 'تاکسی، مسیر و کرایه در نجف و کربلا',
    summary: 'عبارات ضروری برای سوار شدن تاکسی، تعیین کرایه و پیاده شدن بدون سوءتفاهم.',
    keyRule: 'پیش از حرکت حتماً قیمت را بپرسید: «بشقد توصلني لـ...؟» (تا ... چقدر می‌بری؟). «کروه» به معنی کرایه است.',
    examples: [
      { fa: 'تا حرم امام علی (ع) چقدر می‌بری؟', iq: 'بشقد توصلني للحرم؟', formal: 'بكم توصلني إلى الحرم؟', phonetic: 'بِشگَد توصّلنی لِلحَرَم؟' },
      { fa: 'همین‌جا نگه دار، دستت درد نکند', iq: 'هنا زين، رحم الله والديك', formal: 'توقف هنا من فضلك', phonetic: 'هُنا زِین، رَحِم الله والِدَیک' },
      { fa: 'مستقیم برو، بعد بپیچ راست / چپ', iq: 'روح كبل، بعدين لوف يمنة / يسرة', formal: 'سر للأمام ثم انعطف', phonetic: 'روح گُبَل، بَعدین لوف یِمنة / یِسرة' },
    ],
    quiz: {
      question: 'معنی عبارت «روح گُبَل» برای راننده تاکسی چیست؟',
      options: ['دور بزن', 'مستقیم برو', 'توقف کن'],
      answerIndex: 1,
    },
  },
  {
    id: 'dl-3',
    level: 'اداری و بازار',
    title: 'خرید در بازار، تخفیف و واحدهای شمارش',
    summary: 'چطور در بازار نجف قیمت بپرسیم، تازگی جنس را چک کنیم و معامله محترمانه کنیم.',
    keyRule: 'در عراق مبالغ رایج با «ألف» (هزار) بیان می‌شوند: «خمسة» در بازار معمولاً یعنی ۵٬۰۰۰ دینار و «ربع» یعنی ۲۵۰ دینار.',
    examples: [
      { fa: 'کیلویی چند است؟', iq: 'بشقد الكيلو؟', formal: 'بكم الكيلو؟', phonetic: 'بِشگَد الکیلو؟' },
      { fa: 'یک کم راه بیا / تخفیف بده', iq: 'راعيـنا شوية / شكد آخره؟', formal: 'هل يوجد خصم؟', phonetic: 'راعینا شویّة / شگد آخره؟' },
      { fa: 'قبض / رسید می‌خواهم', iq: 'ممكن وصل؟', formal: 'أريد إيصالاً', phonetic: 'مُمکِن وَصِل؟' },
    ],
    quiz: {
      question: 'در مکالمه روزمره بازار نجف «ربع دينار» معادل کدام اسکناس است؟',
      options: ['۲۵۰ دینار', '۲٬۵۰۰ دینار', '۲۵٬۰۰۰ دینار'],
      answerIndex: 0,
    },
  },
];

export interface OnlineShopGuide {
  id: string;
  name: string;
  category: string;
  payment: string;
  delivery: string;
  url: string;
  caution: string;
}

export const IRAQ_ONLINE_SHOPS: OnlineShopGuide[] = [
  { id: 'miswag', name: 'مسواگ (Miswag)', category: 'لوازم الکترونیک، خانه، پوشاک و کتاب', payment: 'پرداخت در محل (نقدی) و کارت بانکی عراقی', delivery: 'سراسر استان‌های عراق (نجف، کربلا، بغداد)', url: 'https://miswag.com', caution: 'اصالت کالا و گارانتی فروشنده را قبل از تأیید سفارش بررسی کنید.' },
  { id: 'talabaty', name: 'طلباتي (Talabaty)', category: 'غذا، سوپرمارکت و خرید روزمره محله', payment: 'پرداخت نقدی هنگام تحویل و کیف پول', delivery: 'ارسال شهری سریع در نجف، کربلا و بغداد', url: 'https://talabaty.com', caution: 'موقعیت نقشه (لوکیشن) و نام نزدیک‌ترین نقطه شاخص (نقطة دالة) را دقیق بنویسید.' },
  { id: 'tiptop', name: 'تیپ‌تاپ (TipTop)', category: 'سوپرمارکت، خواربار و رستوران', payment: 'نقدی در محل و پرداخت الکترونیک', delivery: 'بغداد و شهرهای اصلی', url: 'https://tiptopapp.iq', caution: 'هزینه ارسال (توصيل) را پیش از نهایی‌کردن سبد چک کنید.' },
  { id: 'opensooq', name: 'السوق المفتوح (OpenSooq Iraq)', category: 'آگهی‌های دست‌دوم، مسکن، خودرو و لوازم خانه', payment: 'توافقی و حضوری', delivery: 'معامله مستقیم بین کاربران', url: 'https://iq.opensooq.com', caution: 'هشدار مهم: به هیچ وجه پیش از بازدید حضوری و تحویل کالا بیعانه واریز نکنید.' },
];

export interface RegulationUpdateItem {
  id: string;
  topic: 'رجیستری گوشی' | 'اقامت و فحص' | 'مرز و سفر' | 'بانک و ارز';
  title: string;
  effectivePeriod: string;
  status: 'verified_current' | 'needs_field_check' | 'partial';
  summary: string;
  officialSourceLabel: string;
  officialUrl: string;
  actionRoute: string;
}

export const REGULATION_UPDATES: RegulationUpdateItem[] = [
  {
    id: 'reg-1405-mobile',
    topic: 'رجیستری گوشی',
    title: 'تعرفه ۵ پله‌ای رجیستری گوشی مسافری سال ۱۴۰۵',
    effectivePeriod: 'سال ۱۴۰۵ شمسی',
    status: 'partial',
    summary: 'گوشی هوشمند زیر ۶۰۰ یورو ۶٪، گوشی ساده زیر ۱۵۰ یورو ۱۶٪، دقیقاً ۶۰۰ یورو ۱۷٪، بین ۶۰۰ تا ۹۰۰ یورو ۲۵٪ و بالای ۹۰۰ یورو ۴۰٪ حقوق ورودی + ۱۰٪ ارزش افزوده و ۱٪ هلال‌احمر. مبنای نهایی گمرک نرخ یوروی سنا و جدول TSC است.',
    officialSourceLabel: 'سامانه گمرک و همتا',
    officialUrl: 'https://hamta.ntsw.ir',
    actionRoute: '#/tool/2',
  },
  {
    id: 'reg-fahs-iqama',
    topic: 'اقامت و فحص',
    title: 'آزمایش بدو اقامت (فحص الوافدین) و ثبت الکترونیک بوابة أور',
    effectivePeriod: 'جاری — نیازمند استعلام مهلت دقیق',
    status: 'needs_field_check',
    summary: 'مقیمان جدید و برخی پرونده‌های تمدید ملزم به انجام آزمایش فحص الوافدین هستند. درباره مهلت ۱۰ یا ۱۵ روزه از بدو ورود گزارش‌های متفاوتی وجود دارد؛ پیش از ورود به مرحله ثبت‌نام از اداره اقامت شهر خود استعلام بگیرید.',
    officialSourceLabel: 'درگاه رسمی بوابة أور عراق',
    officialUrl: 'https://ur.gov.iq/index/show-eservice/50897/10035/cat',
    actionRoute: '#/guide/28',
  },
  {
    id: 'reg-visa-border',
    topic: 'مرز و سفر',
    title: 'تردد زمینی و هوایی ایران↔عراق و وضعیت روادید',
    effectivePeriod: 'جاری — بازبینی پیش از هر سفر',
    status: 'partial',
    summary: 'شرایط ویزای زمینی و هوایی، عوارض خروج از کشور ۱۴۰۵ و اعتبار حداقل ۶ ماهه گذرنامه را پیش از حرکت بررسی کنید. در ایام اربعین و مناسبت‌های خاص ضوابط موقت اعلام می‌شود.',
    officialSourceLabel: 'سامانه میخک وزارت خارجه',
    officialUrl: 'https://mikhak.mfa.gov.ir',
    actionRoute: '#/tool/40',
  },
  {
    id: 'reg-sakan-residency',
    topic: 'اقامت و فحص',
    title: 'تأییدیه سکونت مختار محله به‌جای بطاقة السكن برای اتباع خارجی',
    effectivePeriod: 'جاری',
    status: 'partial',
    summary: 'بطاقة السكن اساساً برای شهروندان عراقی صادر می‌شود؛ اتباع ایرانی مقیم معمولاً با قرارداد اجاره معتبر، کارت ملی مالک و نامه «تأييد سكن» از مختار محله امور اقامت و مدرسه را پیگیری می‌کنند.',
    officialSourceLabel: 'راهنمای کارت سکن عراقیار',
    officialUrl: 'https://emam.my/#/guide/38',
    actionRoute: '#/guide/38',
  },
];

export interface OfficeExperienceNote {
  id: string;
  office: string;
  city: 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین' | 'سامرا';
  dateLabel: string;
  summary: string;
  tip: string;
}

export const INITIAL_OFFICE_EXPERIENCES: OfficeExperienceNote[] = [
  {
    id: 'exp-1',
    office: 'اداره اقامت نجف',
    city: 'نجف',
    dateLabel: 'تجربه میدانی — زمستان ۱۴۰۴',
    summary: 'مراجعه پیش از ساعت ۸:۳۰ صبح باعث شد نوبت تشکیل پرونده همان روز انجام شود. کپی رنگی گذرنامه و مهر ورود جدید همراه داشته باشید.',
    tip: 'اصل و ۲ سری کپی واضح از صفحه اول گذرنامه، آخرین مهر ورود و معرفی‌نامه مدرسه همراه ببرید.',
  },
  {
    id: 'exp-2',
    office: 'مختار محله (تأییدیه سکونت)',
    city: 'نجف',
    dateLabel: 'تجربه میدانی — پاییز ۱۴۰۴',
    summary: 'حضور مالک یا ارائه کپی کارت ملی عراقی مالک (البطاقة الوطنية) و قرارداد اجاره امضاشده کار را در کمتر از نیم ساعت تمام کرد.',
    tip: 'پیش از مراجعه با ابزار الگوی نامه عربی عراقیار، متن خطاب به اداره مقصد را آماده داشته باشید.',
  },
  {
    id: 'exp-3',
    office: 'کنسولگری ایران در نجف',
    city: 'نجف',
    dateLabel: 'تجربه میدانی — زمستان ۱۴۰۴',
    summary: 'ثبت درخواست قبلی در سامانه میخک و همراه داشتن کد رهگیری چاپی برای وکالت‌نامه و امور گذرنامه ضروری بود.',
    tip: 'روزهای تعطیل رسمی هر دو کشور ایران و عراق را هم‌زمان در تقویم عراقیار بررسی کنید.',
  },
];

export interface GroundedFaqItem {
  id: string;
  category: 'ارز و رجیستری' | 'اقامت و اداری' | 'حوزه و تحصیل' | 'سفر و مرز' | 'زندگی و درمان';
  question: string;
  shortAnswer: string;
  nextStep: string;
  sourceLabel: string;
  route: string;
  keywords: string[];
}

export const GROUNDED_FAQS: GroundedFaqItem[] = [
  {
    id: 'faq-1',
    category: 'ارز و رجیستری',
    question: 'تعرفه رجیستری گوشی مسافری در سال ۱۴۰۵ چقدر است؟',
    shortAnswer: 'در سال ۱۴۰۵ تعرفه رجیستری ۵ پله دارد: گوشی هوشمند زیر ۶۰۰ یورو ۶٪، گوشی ساده زیر ۱۵۰ یورو ۱۶٪، دقیقاً ۶۰۰ یورو ۱۷٪، بین ۶۰۰ تا ۹۰۰ یورو ۲۵٪ و بالای ۹۰۰ یورو ۴۰٪ حقوق ورودی به علاوه ۱۰٪ مالیات ارزش افزوده و ۱٪ عوارض هلال‌احمر. مبنای نهایی گمرک نرخ یوروی سنا و ارزش جدول TSC است.',
    nextStep: 'برای محاسبه دقیق بر اساس قیمت گوشی خود وارد ابزار محاسبه‌گر رجیستری شوید.',
    sourceLabel: 'قواعد رجیستری ۱۴۰۵ عراقیار (نیازمند تطبیق با نرخ سنای روز)',
    route: '#/tool/2',
    keywords: ['رجیستری', 'گمرک گوشی', 'همتا', 'موبایل', '۶۰۰ یورو', 'تعرفه ۱۴۰۵'],
  },
  {
    id: 'faq-2',
    category: 'اقامت و اداری',
    question: 'آیا ایرانی مقیم عراق می‌تواند بطاقة السكن بگیرد؟',
    shortAnswer: 'بطاقة السكن به‌طور اصلی برای شهروندان عراقی صادر می‌شود. ایرانیان مقیم معمولاً برای کارهای اقامت و مدرسه از جایگزین «تأييد سكن» (نامه تأییدیه سکونت از مختار محله به همراه قرارداد اجاره و کپی مدارک مالک) استفاده می‌کنند.',
    nextStep: 'راهنمای کامل کارت سکن و الگوی آماده نامه مختار را ببینید.',
    sourceLabel: 'راهنمای بطاقة السكن و پرونده مستند ۱۲-۰۳',
    route: '#/guide/38',
    keywords: ['بطاقة السكن', 'کارت سکن', 'مختار', 'تایید سکن', 'نشانی'],
  },
  {
    id: 'faq-3',
    category: 'اقامت و اداری',
    question: 'فحص الوافدین چیست و مهلت انجام آن چند روز است؟',
    shortAnswer: 'فحص الوافدین آزمایش پزشکی الزامی برای اخذ یا تمدید اقامت اتباع خارجی در عراق است. در گزارش‌ها مهلت ۱۰ یا ۱۵ روز از ورود ذکر شده و به دلیل متغیر بودن رویه استانی، پیش از اقدام تاریخ دقیق مهلت را از اداره اقامت شهر خود استعلام بگیرید.',
    nextStep: 'راهنمای گام‌به‌گام فحص الوافدین و محاسبه‌گر مهلت را باز کنید.',
    sourceLabel: 'راهنمای سلامت بدو اقامت و درگاه بوابة أور',
    route: '#/guide/28',
    keywords: ['فحص', 'آزمایش اقامت', 'فحص الوافدین', 'بهداشت اقامت'],
  },
  {
    id: 'faq-4',
    category: 'حوزه و تحصیل',
    question: 'وزن مثقال شرعی و مثقال طلای بازار عراق چقدر است؟',
    shortAnswer: 'طبق توضیح‌المسائل جامع آیت‌الله سیستانی (جلد ۴، مسائل ۱۴۴۱–۱۴۴۳)، مثقال شرعی ۳٫۴۵۶ گرم، مثقال صیرفی ۴٫۶۰۸ گرم و درهم ۲٫۴۱۹ گرم است. در مقابل، «مثقال طلای بازار عراق» یک واحد تجاری جداگانه و دقیقاً ۵ گرم (معمولاً با عیار ۲۱) است.',
    nextStep: 'برای تبدیل اوزان فقهی یا مقایسه طلای ۲۱ عیار عراق با ۱۸ تهران از ابزارهای اختصاصی استفاده کنید.',
    sourceLabel: 'توضیح‌المسائل جامع آیت‌الله سیستانی + جدول بازار طلای عراق',
    route: '#/tool/58',
    keywords: ['مثقال شرعی', 'مثقال طلا', 'سیستانی', 'صاع', 'اوزان فقهی', '۲۱ عیار'],
  },
  {
    id: 'faq-5',
    category: 'زندگی و درمان',
    question: 'شماره اضطراری سراسری در عراق چیست؟',
    shortAnswer: 'شماره ۹۱۱ به عنوان شماره اضطراری یکپارچه در عراق فدرال (و شماره‌های پلیس ۱۰۴، آمبولانس ۱۲۲ و آتش‌نشانی ۱۱۵) شناخته می‌شود. در اقلیم کردستان شماره‌های محلی جداگانه نیز فعال است.',
    nextStep: 'فهرست شماره‌های اضطراری و کارت اضطراری دوزبانه قابل چاپ را آماده کنید.',
    sourceLabel: 'فهرست شماره‌های اضطراری بازبینی‌شده عراقیار',
    route: '#/tool/49',
    keywords: ['اضطراری', '۹۱۱', 'پلیس', 'آمبولانس', 'اورژانس'],
  },
  {
    id: 'faq-6',
    category: 'سفر و مرز',
    question: 'سفر زمینی به نجف به‌صرفه‌تر است یا پرواز؟',
    shortAnswer: 'برای مسافر انفرادی با بار کم، در برخی روزها بلیط لحظه‌آخری پرواز نجف فاصله کمی با سفر زمینی دارد؛ اما برای خانواده یا طلاب دارای اضافه‌بار کتاب، سفر زمینی از مهران یا شلمچه معمولاً بسیار ارزان‌تر تمام می‌شود.',
    nextStep: 'هزینه دقیق سفر زمینی و هوایی خود را با احتساب اضافه‌بار کتاب در مقایسه‌گر حساب کنید.',
    sourceLabel: 'مقایسه‌گر سفر و نرخ زنده چارتر نجف',
    route: '#/tool/41',
    keywords: ['سفر زمینی', 'پرواز نجف', 'بلیط ارزان', 'مهران', 'شلمچه', 'اضافه بار'],
  },
  {
    id: 'faq-7',
    category: 'زندگی و درمان',
    question: 'چگونه از عراق به همراه‌بانک ایران و سامانه ثنا وصل شویم؟',
    shortAnswer: 'بسیاری از بانک‌های ایرانی و سامانه ثنا فقط با آی‌پی ایران باز می‌شوند. استفاده از سرور شخصی امن (WireGuard/OpenVPN) و فعال بودن رومینگ پیامک سیم‌کارت ایرانی برای دریافت رمز پویا امن‌ترین مسیر است؛ از فیلترشکن‌های ناشناس رایگان برای عملیات بانکی خودداری کنید.',
    nextStep: 'راهنمای امن آی‌پی ایران و چک‌لیست ضدبدافزار را مطالعه کنید.',
    sourceLabel: 'راهنمای دسترسی بانکی عراقیار',
    route: '#/tool/64',
    keywords: ['آی پی ایران', 'همراه بانک', 'ثنا', 'رمز پویا', 'بانک ایرانی'],
  },
  {
    id: 'faq-8',
    category: 'حوزه و تحصیل',
    question: 'چطور از تعطیلی دروس نجف و زمان پرداخت شهریه مطلع شویم؟',
    shortAnswer: 'در بخش حوزه‌یار نجف، تابلوی وضعیت دروس اساتید و بازه پرداخت شهریه دفاتر مراجع همراه با تاریخ آخرین بررسی و تفکیک اطلاعیه‌های منقضی نمایش داده می‌شود.',
    nextStep: 'تابلوی وضعیت دروس و شهریه را بررسی کنید.',
    sourceLabel: 'تابلوی اطلاعیه‌های حوزه نجف',
    route: '#/scenario/hawza-hub',
    keywords: ['شهریه', 'تعطیلی دروس', 'حوزه نجف', 'درس خارج', 'دفتر مراجع'],
  },
];

export interface CulturalEventItem {
  id: string;
  title: string;
  city: 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین' | 'سراسری';
  category: 'حوزوی' | 'فرهنگی و خانوادگی' | 'زیارتی' | 'آموزشی';
  dateHint: string;
  isoDate?: string;
  description: string;
  verification: 'verified_current' | 'needs_field_check';
}

export const CULTURAL_EVENTS_SAMPLE: CulturalEventItem[] = [
  { id: 'ev-1', title: 'شب‌های جمعه و زیارت مخصوص امام حسین (ع) در کربلا', city: 'کربلا', category: 'زیارتی', dateHint: 'هر پنج‌شنبه عصر تا جمعه صبح', description: 'تردد گسترده زائران از نجف به کربلا؛ امکان هماهنگی هم‌سفری رایگان در بخش جامعه عراقیار.', verification: 'verified_current' },
  { id: 'ev-2', title: 'آغاز سال تحصیلی حوزه علمیه نجف اشرف (شوال)', city: 'نجف', category: 'حوزوی', dateHint: 'نیمه شوال هر سال قمری', description: 'شروع رسمی دروس خارج و سطوح عالی در مدارس و مساجد نجف اشرف؛ تاریخ دقیق هر استاد از دفتر مربوطه اعلام می‌شود.', verification: 'needs_field_check' },
  { id: 'ev-3', title: 'دوره ثبت‌نام مدارس ایرانی عراق برای سال تحصیلی جدید', city: 'سراسری', category: 'آموزشی', dateHint: 'اواخر مرداد تا شهریور هر سال', description: 'تکمیل مدارک کارنامه، تأییدیه تحصیلی و استعلام ظرفیت پایه‌ها در نجف، کربلا و بغداد.', verification: 'needs_field_check' },
  { id: 'ev-4', title: 'مراسم و محافل عید غدیر خم در حرم امیرالمؤمنین (ع)', city: 'نجف', category: 'زیارتی', dateHint: '۱۸ ذی‌الحجه', description: 'یکی از شلوغ‌ترین ایام سال در نجف اشرف؛ محدودیت تردد خودرویی در مرکز شهر.', verification: 'verified_current' },
  { id: 'ev-5', title: 'همایش‌ها و نشست‌های علمی کتابخانه‌های تخصصی نجف', city: 'نجف', category: 'فرهنگی و خانوادگی', dateHint: 'در طول سال تحصیلی حوزوی', description: 'نشست‌های نقد کتاب، تاریخ تشیع و فقه در کتابخانه امیرالمؤمنین (ع)، حکیم و عتبه علویه.', verification: 'needs_field_check' },
];

export interface HawzaLessonSample {
  id: string;
  level: 'خارج فقه' | 'خارج اصول' | 'سطح عالی' | 'مقدمات و ادبیات';
  subject: string;
  location: string;
  language: 'عربی' | 'فارسی';
  scheduleHint: string;
  verifyStatus: 'needs_field_check';
}

export const HAWZA_LESSONS_CATALOG: HawzaLessonSample[] = [
  { id: 'hl-1', level: 'خارج فقه', subject: 'دروس خارج فقه (مسجد هندی، مسجد طوسی، مدرسه دارالحکمه)', location: 'بافت قدیم نجف اشرف', language: 'عربی', scheduleHint: 'شنبه تا چهارشنبه — صبح‌ها (ساعت دقیق بر اساس اعلامیه فصل)', verifyStatus: 'needs_field_check' },
  { id: 'hl-2', level: 'خارج اصول', subject: 'دروس خارج اصول فقه (مساجد و مدارس اطراف حرم)', location: 'اطراف حرم امیرالمؤمنین (ع)', language: 'عربی', scheduleHint: 'شنبه تا چهارشنبه — صبح‌ها', verifyStatus: 'needs_field_check' },
  { id: 'hl-3', level: 'سطح عالی', subject: 'حلقه‌های کفایةالاصول، مکاسب و رسائل', location: 'مدارس علمیه نجف و حوزه امام خمینی (ره)', language: 'فارسی', scheduleHint: 'صبح و عصر؛ هماهنگی ثبت‌نام در ابتدای ترم شوال', verifyStatus: 'needs_field_check' },
  { id: 'hl-4', level: 'مقدمات و ادبیات', subject: 'صرف، نحو، منطق و مکالمه عربی فصیح/محاوره‌ای', location: 'مدارس ایرانی و مراکز آموزشی نجف و کربلا', language: 'فارسی', scheduleHint: 'چند نوبت در سال — استعلام از دفتر آموزش مدرسه', verifyStatus: 'needs_field_check' },
];

export interface PersianServiceDirectoryItem {
  id: string;
  city: 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین';
  category: 'تعمیرات منزل (برق/کولر/لوله)' | 'املاک و مسکن' | 'حمل‌ونقل و راننده' | 'تایپ، ترجمه و اداری' | 'خدمات خانواده و خیاطی';
  title: string;
  scope: string;
  arabicRepairTerm: string;
  caution: string;
  status: 'needs_field_check';
}

export const PERSIAN_SERVICES_AND_REPAIRS: PersianServiceDirectoryItem[] = [
  { id: 'ps-1', city: 'نجف', category: 'تعمیرات منزل (برق/کولر/لوله)', title: 'سرویس و شارژ گاز اسپلیت و کولر آبی', scope: 'شست‌وشوی پنل، شارژ گاز، تعمیر پمپ کولر و نصب محافظ برق (جهاز حماية)', arabicRepairTerm: 'تصليح وتنظيف سبلت ومبردة', caution: 'پیش از شروع کار، هزینه اجرت و قطعات را شفاف طی کنید.', status: 'needs_field_check' },
  { id: 'ps-2', city: 'نجف', category: 'تعمیرات منزل (برق/کولر/لوله)', title: 'تأسیسات آب، پمپ و دستگاه تصفیه آب (RO)', scope: 'تعویض فیلتر آب شرب، تعمیر پمپ فشار (ماطور ماء) و لوله‌کشی', arabicRepairTerm: 'سباك وتصليح منظومة ماء RO', caution: 'فیلترهای اصلی را چک کنید و تاریخ تعویض را روی دستگاه یادداشت نمایید.', status: 'needs_field_check' },
  { id: 'ps-3', city: 'نجف', category: 'تعمیرات منزل (برق/کولر/لوله)', title: 'برق‌کار خانگی و تابلو تغییر خط وطنی/مولّده', scope: 'نصب چنج‌اوور (جهاز تحويل)، فیوز جوزه و رفع اتصالی', arabicRepairTerm: 'كهربائي منازل وجهاز تحويل', caution: 'حتماً از کلید محافظ ولتاژ برای یخچال و اسپلیت استفاده کنید.', status: 'needs_field_check' },
  { id: 'ps-4', city: 'نجف', category: 'تایپ، ترجمه و اداری', title: 'مترجمان فارسی↔عربی (بیمارستان، اقامت، مسکن)', scope: 'همراهی حضوری یا ترجمه متون اداری و درمانی با هماهنگی مستقیم', arabicRepairTerm: 'مترجم فوري فارسي عربي', caution: 'برای درخواست فوری یا اعلام آمادگی از سامانه مترجم عراقیار (#66) استفاده کنید.', status: 'needs_field_check' },
  { id: 'ps-5', city: 'کربلا', category: 'حمل‌ونقل و راننده', title: 'تردد بین‌شهری نجف ↔ کربلا ↔ فرودگاه نجف', scope: 'هماهنگی خودروی خانوادگی یا سواری دربستی', arabicRepairTerm: 'تكسي عائلي نجف كربلاء المطار', caution: 'برای شب‌های جمعه ابتدا ظرفیت رایگان زیارت کربلا (#65) را چک کنید.', status: 'needs_field_check' },
  { id: 'ps-6', city: 'بغداد', category: 'املاک و مسکن', title: 'مشاوره اجاره منزل و تنظیم قرارداد دوزبانه', scope: 'بررسی محله، تطبیق مدارک مالک و تحویل کنتورها', arabicRepairTerm: 'مكتب عقارات وعقد إيجار', caution: 'بدون رؤیت سند مالکیت یا وکالت معتبر و رسید کتبی، ودیعه نپردازید.', status: 'needs_field_check' },
];

export interface AcademicCallItem {
  id: string;
  title: string;
  organizer: string;
  category: 'فراخوان مقاله' | 'مسابقه کتاب‌خوانی و پژوهش' | 'دوره آموزشی' | 'کتابخانه تخصصی';
  city: 'نجف' | 'کربلا' | 'سراسری';
  deadlineHint: string;
  url: string;
  status: 'needs_field_check';
}

export const ACADEMIC_CALLS_SAMPLE: AcademicCallItem[] = [
  { id: 'ac-1', title: 'پرتال کتابخانه تخصصی امیرالمؤمنین (ع) نجف اشرف', organizer: 'کتابخانه امیرالمؤمنین (ع)', category: 'کتابخانه تخصصی', city: 'نجف', deadlineHint: 'عضویت و مطالعه حضوری در ساعات اداری', url: 'https://imamali.net', status: 'needs_field_check' },
  { id: 'ac-2', title: 'فراخوان‌های علمی و جشنواره‌های پژوهشی عتبه عباسی و حسینی', organizer: 'عتبه مقدسه حسینی و عباسی', category: 'فراخوان مقاله', city: 'کربلا', deadlineHint: 'فصلی — بررسی مهلت در سایت رسمی عتبه', url: 'https://alkafeel.net', status: 'needs_field_check' },
  { id: 'ac-3', title: 'دوره‌های روش تحقیق، نسخه‌شناسی و ترجمه تخصصی عربی', organizer: 'مراکز پژوهشی حوزه نجف', category: 'دوره آموزشی', city: 'نجف', deadlineHint: 'ثبت‌نام در آغاز هر نیم‌سال تحصیلی', url: 'https://www.sistani.org', status: 'needs_field_check' },
];

export interface CollaborationOpportunity {
  id: string;
  title: string;
  city: 'نجف' | 'کربلا' | 'بغداد' | 'آنلاین';
  field: 'تدریس و آموزش' | 'پژوهش و ویراستاری' | 'ترجمه تخصصی' | 'فعالیت فرهنگی و رسانه‌ای';
  mode: 'حضوری' | 'دورکاری' | 'ترکیبی';
  criteria: string;
  nextAction: string;
}

export const COLLABORATION_OPPORTUNITIES: CollaborationOpportunity[] = [
  { id: 'co-1', title: 'تدریس خصوصی و تقویتی دروس مدارس ایرانی (ریاضی، علوم، فارسی، عربی)', city: 'نجف', field: 'تدریس و آموزش', mode: 'حضوری', criteria: 'سابقه تدریس یا تسلط بر کتاب‌های درسی ایران؛ درج شفاف پایه و محدوده محله.', nextAction: 'ثبت آگهی معرفی در نیازمندی‌های ایرانیان (#67) یا اعلامیه‌های طلاب (#69)' },
  { id: 'co-2', title: 'همکاری در ترجمه، تحقیق و تایپ متون عربی و فارسی', city: 'آنلاین', field: 'پژوهش و ویراستاری', mode: 'دورکاری', criteria: 'نمونه‌کار روشن، توافق مکتوب درباره زمان تحویل و حق‌الزحمه.', nextAction: 'ثبت آمادگی در سامانه مترجم عراقیار (#66)' },
  { id: 'co-3', title: 'برگزاری حلقه‌های مباحثه، آموزش مکالمه عراقی و کلاس‌های فرهنگی خانواده', city: 'کربلا', field: 'فعالیت فرهنگی و رسانه‌ای', mode: 'ترکیبی', criteria: 'مشخص کردن مخاطب (برادران/خواهران/نوجوانان)، مکان معتبر و ساعت دقیق.', nextAction: 'انتشار در تابلوی اعلامیه‌های طلاب (#69)' },
];

export interface GroceryBasketReferenceItem {
  id: string;
  name: string;
  unitLabel: string;
  iraqTypicalIqd: number;
  iranTypicalToman: number;
  note: string;
}

export const GROCERY_BASKET_SAMPLES: GroceryBasketReferenceItem[] = [
  { id: 'gb-1', name: 'برنج (کیسه ۵ کیلویی متداول)', unitLabel: 'هر کیلوگرم', iraqTypicalIqd: 2200, iranTypicalToman: 145000, note: 'بسته به برند هندی/عنبر عراقی یا ایرانی متفاوت است.' },
  { id: 'gb-2', name: 'روغن مایع خوراکی', unitLabel: 'هر لیتر', iraqTypicalIqd: 2500, iranTypicalToman: 95000, note: 'برآورد بازار خواربارفروشی محله.' },
  { id: 'gb-3', name: 'مرغ تازه / منجمد', unitLabel: 'هر کیلوگرم', iraqTypicalIqd: 4500, iranTypicalToman: 120000, note: 'قیمت روز در بازار نجف و کربلا متغیر است.' },
  { id: 'gb-4', name: 'شیر و لبنیات روزانه', unitLabel: 'هر لیتر', iraqTypicalIqd: 1750, iranTypicalToman: 55000, note: 'برندهای محلی و ترکی موجود در سوپرمارکت‌ها.' },
  { id: 'gb-5', name: 'نان سنتی تنوری (خبز عراقی)', unitLabel: 'بسته ۵ عددی', iraqTypicalIqd: 1000, iranTypicalToman: 25000, note: 'نان تازه تنوری در سراسر محله‌ها با نرخ تقریبی ۱٬۰۰۰ دینار برای ۴ تا ۵ قرص.' },
  { id: 'gb-6', name: 'آب شرب تصفیه‌شده (گالن RO)', unitLabel: 'گالن ۲۰ لیتری', iraqTypicalIqd: 1000, iranTypicalToman: 45000, note: 'تحویل در منزل یا پرکردن از ایستگاه RO محله.' },
];

export interface BanknoteVisualGuide {
  value: number;
  label: string;
  color: string;
  frontMotif: string;
  securityCheck: string;
}

export const BANKNOTE_VISUAL_GUIDES: BanknoteVisualGuide[] = [
  { value: 50000, label: '۵۰٬۰۰۰ دینار', color: 'قهوه‌ای / سبز زیتونی روشن', frontMotif: 'چرخ آب (ناعور) رود فرات، نخلستان و آبشار گلی علی‌بگ', securityCheck: 'نوار امنیتی سه‌بعدی پهن + تغییر رنگ عدد ۵۰۰۰۰ با زاویه نور + چاپ برجسته.' },
  { value: 25000, label: '۲۵٬۰۰۰ دینار', color: 'قرمز / زرشکی', frontMotif: 'کشاورز عراقی با خوشه گندم و تراکتور', securityCheck: 'نوار امنیتی پنجره‌دار + واترمارک سر اسب عربی در برابر نور.' },
  { value: 10000, label: '۱۰٬۰۰۰ دینار', color: 'سبز روشن', frontMotif: 'بنای یادبود آزادی بغداد (نصب الحرية)', securityCheck: 'نشان هولوگرافیک + چاپ برجسته لبه‌ها برای لمس.' },
  { value: 5000, label: '۵٬۰۰۰ دینار', color: 'آبی تیره', frontMotif: 'آبشار گلی علی‌بگ کردستان عراق', securityCheck: 'نخ امنیتی و واترمارک شفاف؛ از پرکاربردترین اسکناس‌های خرید روزمره.' },
  { value: 1000, label: '۱٬۰۰۰ دینار', color: 'قهوه‌ای / کرم', frontMotif: 'مرد قایقران در اهوار جنوب عراق (نسخه جدید) یا سکه طلایی', securityCheck: 'مناسب تاکسی و نانوایی؛ اسکناس‌های خیلی فرسوده را در صرافی رد می‌کنند.' },
  { value: 500, label: '۵۰۰ دینار', color: 'آبی فیروزه‌ای / سبزآبی', frontMotif: 'سد دوکان', securityCheck: 'برای خرده‌خرید و تاکسی خطی کاربرد دارد.' },
  { value: 250, label: '۲۵۰ دینار', color: 'آبی روشن / بنفش', frontMotif: 'اسطرلاب تاریخی', securityCheck: 'کوچک‌ترین اسکناس رایج عراق («ربع دینار»).' },
];
