---
schema_version: "2.0"
id: 05-01-entry-visa-residency
review_revision: "1.0"
menu: 05-entry-travel
slug: entry-visa-and-residency-iraq
title: ورود به عراق، انواع ویزا، اقامت حوزوی/تحصیلی و مدیریت Overstay
title_en: "Iraq Entry, Visa Types, Study/Hawza Residency & Overstay Management"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "60d"
next_review_due: "2027-02-23"
applies_to_country: "IQ"
keywords:
  - "ورود به عراق"
  - "ویزای عراق"
  - "evisa.iq"
  - "اقامت تحصیلی عراق"
  - "إقامة دراسية"
  - "مديرية الإقامة"
  - "Overstay عراق"
  - "جریمه اقامت عراق"
  - "فحص الوافدين"
  - "بوابة أور"
  - "حوزوی نجف"
audience:
  - طلاب تازه‌وارد حوزه‌های علمیه نجف و کربلا
  - دانشجویان ایرانی دانشگاه‌های عراق
  - خانواده‌های ایرانی متقاضی اقامت طولانی‌مدت
related_units:
  - id: 05-02-wafideen
    relation: mandatory_medical_screening
    state: web_final
  - id: 05-03-housing-setup
    relation: housing_and_address_proof
    state: planned
  - id: 12-03-sakan-card
    relation: residence_confirmation
    state: planned
  - id: 01-02-exit-tax-customs-1405
    relation: border_exit_rules
    state: web_final
official_service_url: "https://evisa.iq/en"
quick_facts:
  passport_validity_recommended_months: 6
  electronic_visa_portal: "https://evisa.iq/en"
  health_check_portal: "https://ur.gov.iq/index/show-eservice/50897/10035/cat"
  study_visa_replaces_visit_visa: false
  residency_authority_ar: "مديرية الإقامة (وزارت کشور عراق)"
  overstay_fine_status: "needs_local_check"
checklist_items:
  - id: chk-vis-1
    step: 1
    label: "کنترل اعتبار گذرنامه (ترجیحاً حداقل ۶ ماه) و تطبیق نوع روادید با هدف واقعی سفر (تحصیلی/حوزوی در برابر زیارتی)"
  - id: chk-vis-2
    step: 2
    label: "دریافت نامه پذیرش یا اشتغال به تحصیل از مرکز علمی/دانشگاه و نگهداری نسخه چاپی و دیجیتال آن"
  - id: chk-vis-3
    step: 3
    label: "ثبت‌نام و انجام آزمایش فحص الوافدين در هفته اول ورود (مراجعه به 05-02-wafideen)"
  - id: chk-vis-4
    step: 4
    label: "مراجعه به مديرية الإقامة یا واحد امور بین‌الملل پیش از انقضای مهلت ویزا جهت صدور یا تمدید إقامة دراسية"
  - id: chk-vis-5
    step: 5
    label: "ثبت تاریخ سررسید اقامت در تقویم و شروع پیگیری تمدید حداقل ۳ تا ۴ هفته قبل از انقضا"
sources:
  - id: evisa_iq_portal
    title: "سامانه رسمی ویزای الکترونیک و اقامت عراق (eVisa)"
    url: "https://evisa.iq/en"
    type: official
    authority_scope: "national_moi_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "درگاه رسمی استعلام و درخواست روادید و پیگیری وضعیت اقامت"
  - id: ur_portal_iq
    title: "بوابة أور — خدمات الکترونیک دولت عراق"
    url: "https://ur.gov.iq/"
    type: official
    authority_scope: "national_portal_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "ارجاع خدمات اقامتی و سلامت بدو ورود (فحص الوافدين)"
  - id: almaaqal_visa_guide
    title: "راهنمای ویزای تحصیلی دانشگاه المعقل"
    url: "https://almaaqal.edu.iq/en/intl-visa-guide-en/"
    type: semi_official
    authority_scope: "iraqi_university_guide"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "تفکیک روادید تحصیلی از ویزای زیارتی/گردشگری و لزوم پذیرش رسمی"
  - id: alnaji_visa_guide
    title: "دانشگاه الناجی — رویه‌های ویزای دانشجویی"
    url: "https://alnaji-uni.edu.iq/study-in-iraq/student-visa-procedures/"
    type: semi_official
    authority_scope: "iraqi_university_guide"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مراحل تکمیل پرونده اقامت پس از ورود و هماهنگی با امور بین‌الملل"
conflicts:
  - id: visit_vs_study_visa_conversion
    field: visa_conversion_policy
    conflict_type: policy_vs_practice_gap
    source_a: "رویه رسمی دانشگاه‌ها و مراکز علمی: ویزای زیارتی جایگزین روادید تحصیلی نیست"
    source_b: "گزارش‌های میدانی پراکنده: تمدید یا تبدیل موقت در برخی مبادی با هماهنگی ویژه"
    status: needs_field_check
    recommended_user_action: "پیش از خرید بلیت، نوع ویزای متناسب با اقامت را از امور بین‌الملل حوزه/دانشگاه استعلام کنید (FQ-VIS-01)."
  - id: overstay_penalty_enforcement
    field: overstay_fines_and_exit_ban
    conflict_type: provincial_enforcement_variation
    source_a: "قانون اقامت عراق: تخلف اقامتی مشمول جریمه و محدودیت خروج/ورود مجدد است"
    source_b: "عدم انتشار عمومی جدول یکسان جریمه روزانه ۲۰۲۶ برای همه ملیت‌ها"
    status: needs_field_check
    recommended_user_action: "در صورت عبور از تاریخ انقضا، پیش از حرکت به مرز از مديرية الإقامة یا کنسولگری استعلام بگیرید (FQ-VIS-02)."
needs_web_followup:
  - id: WF-VIS-01
    priority: high
    status: open
    target_url_or_query: "جدول جریمه اضافه اقامت (Overstay) در مديرية الإقامة عراق ۲۰۲۶"
    gap_description: "تعیین نرخ دقیق جریمه روزانه یا دوره‌ای و رویه خروج از مرز برای متقاضیان دارای اقامت منقضی‌شده."
  - id: WF-VIS-02
    priority: medium
    status: open
    target_url_or_query: "شرایط اقامت همراهان خانواده طلاب در نجف و کربلا"
    gap_description: "تطبیق مدارک موردنیاز همسر و فرزندان با اقامت تحصیلی اصلی."
field_questions_pending:
  - id: FQ-VIS-01
    priority: high
    target_authority: "امور بین‌الملل حوزه‌ها و دانشگاه‌های نجف و کربلا"
    blocks_section: "visa_types"
    expected_format: "institution + conversion_possible_bool + notes"
    question: "برای طلاب ایرانی که با ویزای زیارتی وارد می‌شوند، امکان تبدیل به اقامت تحصیلی بدون خروج از عراق وجود دارد یا خیر؟"
  - id: FQ-VIS-02
    priority: high
    target_authority: "مديرية الإقامة / دفتر کنسولی"
    blocks_section: "overstay"
    expected_format: "fine_per_day_iqd + exit_clearance_needed_bool"
    question: "در صورت تأخیر در تمدید اقامت، جریمه و رویه ترخیص در مرز چگونه محاسبه می‌شود؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد پنجم (05-01-entry-visa-residency): تفکیک انواع ویزا، مسیر اقامت حوزوی/تحصیلی، پیوند با فحص الوافدين و مدیریت ریسک Overstay"
---

# ورود به عراق، انواع ویزا، اقامت حوزوی/تحصیلی و مدیریت Overstay

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

تفکیک ورود کوتاه‌مدت از اجازه اقامت ضروری است. شرایط پرونده، تاریخ اعتبار مجوز، تغییر وضعیت و مهلت مراجعه را با اداره اقامت استعلام کنید. توصیه شش ماه اعتبار گذرنامه و جریمه‌های نقل‌شده را حکم قطعی برای همه گذرنامه‌ها و مسیرها ندانید.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (مستند به درگاه‌های رسمی و راهنماهای دانشگاهی تا `1405-10-04` / `2026-12-25`؛ نرخ جریمه روزانه Overstay در منابع عمومی تأییدنشده و در صف `WF-VIS-01` قرار دارد.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-02-23`

---

## ۱. خلاصه اجرایی در ۳ خط

برای سکونت میان‌مدت یا بلندمدت در عراق (به‌ویژه در نجف و کربلا)، **ویزای زیارتی یا گردشگری جایگزین روادید تحصیلی یا اقامت نیست** و باید مسیر ورود با هدف واقعی اقامت هماهنگ شود. پس از ورود، تکمیل پرونده اقامت (`إقامة دراسية` یا خانوادگی) معمولاً به **نامه پذیرش/اشتغال به تحصیل**، **آزمایش فحص الوافدين** (پرونده `05-02-wafideen`) و مراجعه به‌موقع به **`مديرية الإقامة`** وابسته است. در صورت نزدیک‌شدن به پایان مهلت، پیگیری تمدید را به روزهای آخر موکول نکنید تا درگیر جریمه یا توقف در مرز نشوید.

### کارت تصمیم سریع

| محور | وضعیت ثبت‌شده | سطح اطمینان |
|---|---|---|
| **درگاه رسمی ویزا و اقامت** | `https://evisa.iq/en` | رسمی |
| **اعتبار پیشنهادی گذرنامه** | حداقل ۶ ماه | توصیه اجرایی |
| **آزمایش پیش‌نیاز اقامت** | `فحص الوافدين` در `ur.gov.iq` (هفته اول ورود) | رسمی/متقاطع |
| **نرخ رسمی جریمه Overstay** | *تأییدنشده در منابع عمومی* (`WF-VIS-01` / `FQ-VIS-02`) | نیازمند استعلام |

---

## ۲. مقایسه انواع ویزا و مسیر اقامت

| نوع ویزا / اقامت | کاربرد اصلی | ریسک برای مقیمان بلندمدت |
|---|---|---|
| **زیارتی / کوتاه‌مدت** | تشرف و سفرهای کوتاه | برای ثبت‌نام بلندمدت، اجاره پایدار یا برخی خدمات بانکی ناکافی است |
| **الکترونیک (`eVisa`)** | ورود برنامه‌ریزی‌شده طبق شرایط اعلامی | باید با هدف سفر و مدت اقامت هم‌خوان باشد |
| **تحصیلی / حوزوی (`إقامة دراسية`)** | طلاب و دانشجویان با پذیرش رسمی | نیازمند نامه مرکز علمی، فحص الوافدين و تمدید دوره‌ای |
| **خانوادگی / همراه** | همسر و فرزندان متقاضی سکونت | وابسته به وضعیت پرونده اصلی و استعلام استانی |

---

## ۳. مراحل عملیاتی پس از ورود و مدیریت Overstay

1. **ثبت و تأیید پذیرش:** تحویل اصل/کپی مدارک و دریافت نامه اشتغال به تحصیل از حوزه یا دانشگاه.
2. **انجام فحص الوافدين:** ثبت‌نام آنلاین، `حفظ` ← `ارسال الطلب` ← `تحميل الاستمارة` و مراجعه در روزهای کاری (`WF-VIS-02`).
3. **تشکیل پرونده در `مديرية الإقامة`:** ارائه گذرنامه، مهر ورود، نتیجه آزمایش و مدارک نشانی/تأییدیه (`05-03-housing-setup` و `12-03-sakan-card`).
4. **مدیریت ریسک تأخیر (Overstay):** اگر تاریخ انقضا نزدیک است یا گذشته، ابتدا وضعیت پرونده را از واحد امور بین‌الملل یا کنسولگری استعلام بگیرید تا در مبادی خروجی غافلگیر نشوید (`FQ-VIS-02`).

---

## ۴. کارت استعلام میدانی (`FQ-VIS-01` و `FQ-VIS-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل بخش ویزا و اقامت «عراقیار» (emam.my):
1) در نجف یا کربلا برای طلاب تازه‌وارد، تبدیل ویزای زیارتی به اقامت تحصیلی بدون خروج عملی است یا خیر؟
2) در صورت تأخیر در تمدید اقامت، رویه و جریمه در مديرية الإقامة یا مرز چطور اجرا می‌شود؟
ممنون از همراهی شما
```

---

## ۵. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **پرهیز از ساخت نرخ جریمه Overstay؟** | تأیید | هیچ عدد ساختگی برای جریمه روزانه درج نشده و به `WF-VIS-01` / `FQ-VIS-02` ارجاع شده است. |
| **هم‌خوانی با `05-02-wafideen`؟** | تأیید | ارجاع متقابل به `ur.gov.iq` و هفته اول ورود حفظ شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-VIS` و `FQ-VIS`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
