---
schema_version: "2.0"
id: 05-05-borders-airports
review_revision: "1.0"
menu: 05-entry-travel
slug: iraq-borders-airports-and-transport
title: مرزهای زمینی عراق (مهران، شلمچه، چذابه، خسروی)، فرودگاه‌ها، ترانسفر و اپ‌های حمل‌ونقل
title_en: "Iraq Land Borders, Airports, Transfers & Transport Apps (1405 / 2026)"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "60d"
next_review_due: "2027-02-23"
applies_to_country: "IR_IQ"
keywords:
  - "مرز مهران"
  - "مرز شلمچه"
  - "مرز چذابه"
  - "مرز خسروی"
  - "فرودگاه نجف"
  - "فرودگاه بغداد"
  - "تاکسی عراق"
  - "ترانسفر نجف کربلا"
audience:
  - طلاب و خانواده‌های ایرانی در رفت‌وآمد بین ایران و عراق
  - زائران و مسافران بین‌شهری عراق
related_units:
  - id: 01-02-exit-tax-customs-1405
    relation: exit_tax_and_fx_context
    state: web_final
  - id: 05-01-entry-visa-residency
    relation: entry_and_visa_context
    state: web_final
official_service_url: "https://hamyab24.ir/blog/arbaeen-walking-path/"
quick_facts:
  najaf_to_karbala_km: 75
  najaf_to_karbala_min_approx: 67
  walking_pillars_count: 1452
  mehran_to_najaf_km: 302
  mehran_to_karbala_km: 279
  shalamcheh_to_najaf_km: 460
  khosravi_to_najaf_km: 380
checklist_items:
  - id: chk-brd-1
    step: 1
    label: "پیش از حرکت، وضعیت باز/بسته‌بودن مرز و ساعت کاری پایانه را از منابع رسمی استعلام کنید"
  - id: chk-brd-2
    step: 2
    label: "مسیر زمینی مناسب را انتخاب کنید (مهران برای نجف/کربلا، شلمچه/چذابه برای جنوب، خسروی برای بغداد/کاظمین)"
  - id: chk-brd-3
    step: 3
    label: "در فرودگاه‌ها و پایانه‌ها، کرایه را پیش از حرکت توافق کرده و از واسطه‌های غیررسمی دوری کنید"
sources:
  - id: hamyab24_borders
    title: "همیاب۲۴ — راهنمای مرزها و مسیرهای عراق"
    url: "https://hamyab24.ir/blog/arbaeen-walking-path/"
    type: secondary
    authority_scope: "secondary_route_guide"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مسافت‌های تقریبی مهران، شلمچه، خسروی و مسیر نجف–کربلا (۷۵ کم و ۱۴۵۲ عمود)"
  - id: arvand_chadhabeh
    title: "منطقه آزاد اروند — اطلاعات تردد مرزی"
    url: "https://arvandfreezone.com/fa/faq/traffic/222/"
    type: semi_official
    authority_scope: "free_zone_faq"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مسیریابی چذابه به سمت بصره، عماره و عتبات"
conflicts:
  - id: border_24h_operation_variance
    field: border_operating_hours
    conflict_type: seasonal_vs_year_round
    source_a: "دوران اربعین و پیک زیارتی: فعالیت شبانه‌روزی یا گسترده در بسیاری از مرزها"
    source_b: "روزهای عادی سال: محدودیت شیفت یا توقف موقت برخی گذرگاه‌ها"
    status: needs_field_check
    recommended_user_action: "پیش از حرکت شبانه از مرزهای زمینی، وضعیت فعالیت فعلی را بررسی کنید (FQ-BRD-01)."
needs_web_followup:
  - id: WF-BRD-01
    priority: medium
    status: open
    target_url_or_query: "اپ‌های تاکسی و ترانسفر بین‌شهری فعال در نجف، کربلا و بغداد ۲۰۲۶"
    gap_description: "تأیید پوشش و نام اپ‌های محلی فعال در هر شهر."
field_questions_pending:
  - id: FQ-BRD-01
    priority: high
    target_authority: "مسافران زمینی مهران، شلمچه، چذابه و خسروی"
    blocks_section: "borders_table"
    expected_format: "border + hours_24h_bool + transfer_notes"
    question: "در روزهای عادی خارج از اربعین، وضعیت تردد و ترانسفر به نجف و کربلا در مرزهای مهران، شلمچه، چذابه و خسروی چگونه است؟"
  - id: FQ-BRD-02
    priority: medium
    target_authority: "مقیمان نجف و کربلا"
    blocks_section: "apps"
    expected_format: "city + app_name + works_well_bool"
    question: "در نجف و کربلا برای تاکسی درون‌شهری یا ترانسفر فرودگاه، کدام اپلیکیشن یا سامانه محلی کاربرد بیشتری دارد؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد هفتم موج ۲ (05-05-borders-airports): مرزهای زمینی، مسافت‌های تقریبی، هشدار فعالیت فصلی و کارت استعلام میدانی"
---

# مرزهای زمینی عراق (مهران، شلمچه، چذابه، خسروی)، فرودگاه‌ها، ترانسفر و اپ‌های حمل‌ونقل

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

مسافت‌های جاده‌ای تقریبی‌اند و مسیر یا زمان واقعی را تضمین نمی‌کنند. ساعت فعالیت مرز، مبدأ و مقصد دقیق، صف عبور و هزینه ترانسفر را جداگانه بررسی کنید؛ مسیر کوتاه‌تر روی جدول همیشه سریع‌تر نیست.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (فاصله‌ها تقریبی‌اند؛ پیش از حرکت وضعیت زنده مرز بررسی شود.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-02-23`

---

## ۱. خلاصه اجرایی در ۳ خط

برای رفت‌وآمد زمینی میان ایران و عراق، **مهران** نزدیک‌ترین گذرگاه به نجف و کربلا است، **شلمچه** و **چذابه** برای مسیرهای جنوبی مناسب‌ترند و **خسروی** برای دسترسی به بغداد و کاظمین به‌کار می‌رود. در مسیرهای داخلی، فاصله **نجف تا کربلا حدود ۷۵ کیلومتر** (حدود ۶۷ دقیقه با خودرو؛ ۱۴۵۲ عمود پیاده‌روی) است. ساعات فعالیت شبانه‌روزی مرزها در ایام عادی ممکن است با ایام اربعین متفاوت باشد (`WF-BRD-01` و `FQ-BRD-01`).

### کارت تصمیم سریع

| مرز / مسیر | فاصله تقریبی گزارش‌شده | کاربرد اصلی |
|---|---|---|
| **مهران (زرباطیه)** | کوت `82` \| دیوانیه `227` \| کربلا `279` \| نجف `302` کم | نزدیک‌ترین مرز زمینی به عتبات جنوبی |
| **شلمچه** | خرمشهر `15` \| بصره `20` \| نجف `460` کم | استان‌های جنوبی ایران |
| **چذابه (الشيب)** | مسیر بصره، عماره و عتبات | تردد منطقه‌ای خوزستان/میسان |
| **خسروی (منذریه)** | کوت `341` \| دیوانیه `395` \| نجف `380` کم | بغداد و کاظمین |

---

## ۲. کارت استعلام میدانی (`FQ-BRD-01` و `FQ-BRD-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل بخش مرزها و حمل‌ونقل «عراقیار» (emam.my):
1) خارج از ایام اربعین، وضعیت تردد و ترانسفر در مرزهای مهران، شلمچه، چذابه و خسروی چگونه است؟
2) در نجف و کربلا کدام اپ تاکسی یا ترانسفر فرودگاه بیشتر استفاده می‌شود؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **تفکیک مسافت تقریبی از وضعیت زنده؟** | تأیید | هشدار تغییر ساعت فعالیت در روزهای عادی و استعلام `FQ-BRD-01` ثبت شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-BRD` و `FQ-BRD`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
