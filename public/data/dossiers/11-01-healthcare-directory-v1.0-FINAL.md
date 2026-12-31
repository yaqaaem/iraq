---
schema_version: "2.0"
id: 11-01-healthcare-directory
review_revision: "1.0"
menu: 11-healthcare
slug: iraq-healthcare-and-student-discounts
title: مراکز درمانی، بیمارستان‌ها، داروخانه‌ها و تسهیلات درمانی طلاب در عراق
title_en: "Iraq Healthcare Directory, Hospitals, Pharmacies & Hawza Student Discounts"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "60d"
next_review_due: "2027-02-23"
applies_to_country: "IQ"
keywords:
  - "درمانگاه نجف"
  - "بیمارستان الکفیل"
  - "بیمارستان امیرالمؤمنین نجف"
  - "بیمارستان امام زین‌العابدین کربلا"
  - "هلال احمر عراق"
  - "تخفیف درمانی طلاب"
  - "مرکز خدمات حوزه‌های علمیه"
audience:
  - طلاب ایرانی مقیم نجف و کربلا
  - خانواده‌های زائر و مقیم
related_units:
  - id: 05-02-wafideen
    relation: medical_screening_context
    state: web_final
  - id: 10-02-iranian-institutions
    relation: iranian_missions_context
    state: planned
official_service_url: "https://hmc.ir/"
quick_facts:
  najaf_shrine_clinic: "درمانگاه‌های آستان مقدس علوی (باب‌الطوسی و صحن حضرت زهرا)"
  najaf_specialty_hospital: "بیمارستان فوق تخصصی امیرالمؤمنین (ع) — amirhsp.com"
  karbala_alkafeel_hospital: "بیمارستان تخصصی الکفیل (عتبه عباسیه) — kh.iq"
  karbala_zain_hospital: "بیمارستان تخصصی امام زین‌العابدین (ع) (عتبه حسینیه) — zainalabidenhospital.org"
  student_discount_status: "needs_local_check"
checklist_items:
  - id: chk-hlc-1
    step: 1
    label: "در موارد اورژانسی فوری، ابتدا با شماره‌های اضطراری عراق (911 سراسری / 122 اورژانس) تماس بگیرید"
  - id: chk-hlc-2
    step: 2
    label: "برای بهره‌مندی از معرفی‌نامه یا تخفیف طلاب، پیش از مراجعه شرایط جاری را از مرکز خدمات حوزه یا دفتر مدرسه بپرسید"
  - id: chk-hlc-3
    step: 3
    label: "پیش از مراجعه به درمانگاه‌های هلال احمر خارج از ایام اربعین، دایر بودن شعبه را تلفنی/میدانی تأیید کنید"
sources:
  - id: imamali_clinic
    title: "آستان مقدس علوی — درمانگاه‌های زائرین"
    url: "https://fa.imamali.net/zaer/darman/"
    type: official
    authority_scope: "shrine_health_najaf"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "نشانی درمانگاه درب شمالی/باب‌الطوسی و صحن حضرت زهرا (س)"
  - id: amir_hospital_najaf
    title: "بیمارستان فوق تخصصی امیرالمؤمنین (ع) — نجف"
    url: "https://amirhsp.com/contact/"
    type: official
    authority_scope: "hospital_najaf"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "شماره‌های تماس و نشانی خیابان کوفه پشت دادگاه نجف"
  - id: alkafeel_hospital
    title: "بیمارستان تخصصی الکفیل — کربلا"
    url: "https://kh.iq/contact_us"
    type: official
    authority_scope: "hospital_karbala"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "شماره‌های 5152 و 07602329999 و نشانی مسیر کربلا–نجف"
  - id: imamhussain_health
    title: "عتبه حسینیه — بیمارستان امام زین‌العابدین (ع)"
    url: "https://imamhussain.org/arabic/33927"
    type: official
    authority_scope: "hospital_karbala"
    checked_at: "2026-12-25"
    effective_date: "2026-11-22"
    verified_scope: "مشارکت در طرح‌های درمانی و نشانی خیابان شیخ احمد الوائلی"
  - id: hawzah_health_followup_2026
    title: "خبرگزاری حوزه — پیگیری خدمات درمانی و بیمه سلامت طلاب مقیم عراق"
    url: "https://www.hawzahnews.com/news/1443318/%DA%AF%D8%B2%D8%A7%D8%B1%D8%B4%DB%8C-%D8%A7%D8%B2-%D8%B3%D9%81%D8%B1-%D8%B1%D8%A6%DB%8C%D8%B3-%D9%85%D8%B1%DA%A9%D8%B2-%D8%AE%D8%AF%D9%85%D8%A7%D8%AA-%D8%AD%D9%88%D8%B2%D9%87-%D9%87%D8%A7%DB%8C-%D8%B9%D9%84%D9%85%DB%8C%D9%87-%D8%A8%D8%A7-%D8%B9%D8%B1%D8%A7%D9%82"
    type: semi_official
    authority_scope: "hawzah_news_2026"
    checked_at: "2026-12-25"
    effective_date: "2026-11-09"
    verified_scope: "پیگیری خدمات درمانی و بیمه سلامت طلاب مقیم عراق در دیدار آبان ۱۴۰۵"
conflicts:
  - id: student_discount_continuity
    field: hawza_medical_discount_terms
    conflict_type: campaign_vs_permanent_policy
    source_a: "طرح‌های دوره‌ای رایگان/تخفیف‌دار عتبات و سابقه همکاری هلال احمر با طلاب"
    source_b: "نبود تضمین عمومی یکسان برای سقف تخفیف یا شمول همه خدمات تخصصی در ۲۰۲۶"
    status: needs_field_check
    recommended_user_action: "پیش از پذیرش غیرفوری، وضعیت تخفیف و معرفی‌نامه را از دفتر مدرسه یا پذیرش بیمارستان استعلام کنید (FQ-HLC-01)."
needs_web_followup:
  - id: WF-HLC-01
    priority: medium
    status: open
    target_url_or_query: "داروخانه‌های شبانه‌روزی فعال نزدیک حرمین نجف و کربلا ۲۰۲۶"
    gap_description: "تکمیل فهرست داروخانه‌های شبانه‌روزی و آزمایشگاه‌های معتبر در هر دو شهر."
field_questions_pending:
  - id: FQ-HLC-01
    priority: high
    target_authority: "دفتر خدمات طلاب نجف و پذیرش بیمارستان‌های عتبات"
    blocks_section: "student_discounts"
    expected_format: "center + discount_pct_or_rule + referral_needed_bool"
    question: "در سال ۲۰۲۶ کدام بیمارستان‌ها یا درمانگاه‌ها برای طلاب ایرانی دارای اقامت حوزوی معرفی‌نامه یا تخفیف فعال دارند؟"
  - id: FQ-HLC-02
    priority: medium
    target_authority: "مقیمان نجف و کربلا"
    blocks_section: "clinics_table"
    expected_format: "city + clinic_name + open_outside_arbaeen_bool"
    question: "در خارج از ایام اربعین، کدام درمانگاه ایرانی یا مرکز شبانه‌روزی در نجف و کربلا فعال است؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد ششم موج ۲ (11-01-healthcare-directory): دایرکتوری مراکز درمانی نجف و کربلا، وضعیت تسهیلات طلاب و کارت استعلام میدانی"
---

# مراکز درمانی، بیمارستان‌ها، داروخانه‌ها و تسهیلات درمانی طلاب در عراق

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

وجود نام مرکز در فهرست تاریخی، فعالیت فعلی، تخفیف یا پذیرش بیمه را تضمین نمی‌کند. تماس و هزینه را از مرکز بپرسید؛ در فوریت واقعی از شماره عمومی ۹۱۱ در عراق فدرال و شماره‌های جداگانه اقلیم استفاده کنید. منبع: https://www.gov.uk/foreign-travel-advice/iraq/getting-help . صفحه تماس امیرالمؤمنین نجف https://amirhsp.com/contact/ ، الکفیل https://kh.iq/contact_us و امام زین‌العابدین https://zainalabidenhospital.org/ در تاریخ ۲۰۲۶-۱۲-۳۱ کنترل و اطلاعات تفکیکی نوبت‌دهی در سرویس جاری درج شده‌اند.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (صرفاً جهت اطلاع‌رسانی نشانی و راه‌های ارتباطی؛ هیچ‌گونه توصیه پزشکی محسوب نمی‌شود.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-02-23`

---

## ۱. خلاصه اجرایی در ۳ خط

در **نجف اشرف** و **کربلای معلی**، دسترسی درمانی مقیمان ترکیبی از درمانگاه‌های حرم، بیمارستان‌های تخصصی وابسته به عتبات و مراکز دولتی/ایرانی است. پیگیری خدمات درمانی و بیمه سلامت طلاب مقیم عراق در آبان ۱۴۰۵ مطرح شده است، اما شمول فعلی تخفیف‌ها و دایر بودن درمانگاه‌های فصلی خارج از ایام اربعین باید مستقیم استعلام شود (`WF-HLC-01` و `FQ-HLC-01`). در موارد اورژانسی، اولویت با تماس اضطراری (`911` سراسری / `122` اورژانس) و نزدیک‌ترین مرکز فعال است.

### کارت تصمیم سریع

| مرکز | شهر | نشانی / مرجع | تلفن گزارش‌شده |
|---|---|---|---|
| **درمانگاه‌های آستان علوی** | نجف اشرف | باب‌الطوسی و صحن حضرت زهرا (س) | بررسی در `fa.imamali.net` |
| **بیمارستان امیرالمؤمنین (ع)** | نجف اشرف | خیابان کوفه، پشت دادگاه | `07802000124` / `07601612983` |
| **بیمارستان تخصصی الکفیل** | کربلای معلی | مسیر کربلا–نجف، عمود ۱۲ | `5152` / `07602329999` |
| **بیمارستان امام زین‌العابدین (ع)** | کربلای معلی | خیابان شیخ احمد الوائلی | `07812379795` / `07735025444` |

---

## ۲. کارت استعلام میدانی (`FQ-HLC-01` و `FQ-HLC-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل بخش درمان «عراقیار» (emam.my):
1) در سال 2026 کدام بیمارستان‌ها یا درمانگاه‌ها برای طلاب ایرانی معرفی‌نامه یا تخفیف فعال دارند؟
2) خارج از ایام اربعین، کدام درمانگاه ایرانی یا مرکز شبانه‌روزی در نجف و کربلا دایر است؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **عدم ارائه توصیه پزشکی و تضمین تخفیف؟** | تأیید | سلب مسئولیت بالینی و وضعیت استعلامی تخفیف طلاب صریحاً ثبت شده‌اند. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-HLC` و `FQ-HLC`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
