---
schema_version: "2.0"
id: 10-02-iranian-institutions
review_revision: "1.0"
menu: 10-missions
slug: iranian-institutions-and-cultural-centers-iraq
title: نهادها و مراکز ایرانی فعال در عراق (بعثه، بیت امام، المصطفی، ستاد عتبات و هلال احمر)
title_en: "Iranian Institutions & Cultural Centers in Iraq"
status: ready_with_field_gaps
confidence: secondary_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ_IR"
keywords:
  - "بعثه مقام معظم رهبری عراق"
  - "بیت امام خمینی نجف"
  - "جامعة المصطفی عراق"
  - "ستاد عتبات عالیات"
  - "هلال احمر ایران عراق"
  - "مراکز فرهنگی ایران عراق"
audience:
  - طلاب، پژوهشگران و خانواده‌های ایرانی مقیم عراق
  - زائران و برگزارکنندگان برنامه‌های علمی/فرهنگی
related_units:
  - id: 10-01-diplomatic-missions
    relation: diplomatic_counterpart
    state: web_final
  - id: 11-01-healthcare-directory
    relation: health_support_link
    state: web_final
official_service_url: "https://mfa.ir/"
quick_facts:
  coverage_cities: "نجف اشرف، کربلای معلی، بغداد و کاظمین"
  seasonal_vs_year_round: "تفکیک فعالیت دائمی دفاتر از مواکب و درمانگاه‌های فصلی اربعین"
checklist_items:
  - id: chk-ins-1
    step: 1
    label: "پیش از مراجعه، حوزه مأموریت مرکز (فرهنگی، آموزشی، امدادی یا کنسولی) را تفکیک کنید"
  - id: chk-ins-2
    step: 2
    label: "برای خدمات فصلی مانند درمانگاه‌ها یا مواکب، فعالیت خارج از ایام اربعین را استعلام نمایید"
sources:
  - id: hawzah_ref_2026
    title: "خبرگزاری حوزه — گزارش‌های مرتبط با مراکز علمی و خدمات طلاب"
    url: "https://www.hawzahnews.com/"
    type: semi_official
    authority_scope: "hawzah_news_reference"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "مرجع پیگیری فعالیت‌های آموزشی و خدماتی مرتبط با طلاب"
conflicts:
  - id: seasonal_vs_permanent_presence
    field: institution_active_hours
    conflict_type: seasonal_operation_gap
    source_a: "بخش‌های اداری و آموزشی: فعالیت سالانه طبق تقویم"
    source_b: "برخی واحدهای امدادی/پشتیبانی زائر: تمرکز ویژه در ایام اربعین و مناسبت‌ها"
    status: needs_field_check
    recommended_user_action: "نشانی و شماره تماس فعال هر مرکز را از طریق استعلام میدانی تکمیل کنید (WF-INS-01 و FQ-INS-01)."
needs_web_followup:
  - id: WF-INS-01
    priority: medium
    status: open
    target_url_or_query: "نشانی و کانال رسمی مراکز فرهنگی و خدماتی ایرانی در نجف و کربلا"
    gap_description: "تکمیل نشانی دقیق، ساعت کاری و تفکیک فعالیت سالانه از فصلی."
field_questions_pending:
  - id: FQ-INS-01
    priority: high
    target_authority: "مسئولان روابط عمومی و طلاب مقیم نجف و کربلا"
    blocks_section: "institutions_directory"
    expected_format: "institution + city + active_year_round_bool + contact_notes"
    question: "در نجف و کربلا کدام دفاتر و مراکز ایرانی در طول سال (خارج از ایام اربعین) مراجعه‌پذیر هستند؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد سومین واحد موج ۳ (10-02-iranian-institutions): دسته‌بندی نهادهای فرهنگی، آموزشی و امدادی ایران در عراق با تفکیک فعالیت فصلی"
---

# نهادها و مراکز ایرانی فعال در عراق (بعثه، بیت امام، المصطفی، ستاد عتبات و هلال احمر)

> **برچسب اعتماد پرونده:** `secondary_cross_checked` (برای جلوگیری از خطای نشانی یا شماره منسوخ، جزئیات تماس به `WF-INS-01` و `FQ-INS-01` ارجاع شده‌اند.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

در کنار نمایندگی‌های دیپلماتیک (`10-01-diplomatic-missions`)، مجموعه‌ای از نهادهای فرهنگی، علمی و امدادی مرتبط با ایران در عراق فعال‌اند که حیطه خدمات آن‌ها از امور حوزوی و آموزشی تا پشتیبانی درمانی و زیارتی متغیر است. در ارائه این فهرست در «عراقیار»، تفکیک **فعالیت سالانه** از **خدمات فصلی ایام اربعین** ضروری است تا کاربر در روزهای عادی به در بسته نخورد.

### کارت تصمیم سریع

| دسته‌بندی | نمونه نهادها | نکته کاربردی |
|---|---|---|
| **علمی و آموزشی** | مراکز حوزوی و دانشگاهی مرتبط | هماهنگی پذیرش، دروس و معرفی‌نامه |
| **فرهنگی و زیارتی** | دفاتر و مراکز مرتبط با عتبات | اطلاع‌رسانی مناسبت‌ها و برنامه‌ها |
| **امداد و سلامت** | واحدهای درمانی و پشتیبانی | بررسی دایر بودن خارج از پیک زیارتی (`FQ-INS-01`) |

---

## ۲. کارت استعلام میدانی (`FQ-INS-01` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای نهادهای ایرانی در «عراقیار» (emam.my):
در نجف و کربلا کدام دفاتر یا مراکز ایرانی در طول سال (خارج از ایام اربعین) مراجعه‌پذیر هستند و مسیر ارتباط رسمی آن‌ها چیست؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **تفکیک فعالیت فصلی از دائمی؟** | تأیید | هشدار عدم اطمینان درباره فعالیت فصلی در YAML و متن ثبت شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-INS` و `FQ-INS`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
