---
schema_version: "2.0"
id: 03-02-maraji-libraries
review_revision: "1.0"
menu: 03-hawza
slug: maraji-offices-and-hawza-libraries-iraq
title: دفاتر مراجع عظام، کتابخانه‌های حوزوی و منابع پژوهش در عراق
title_en: "Maraji Offices, Seminary Libraries & Research Resources in Iraq"
status: ready_with_field_gaps
confidence: secondary_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ"
keywords:
  - "دفاتر مراجع نجف"
  - "کتابخانه امیرالمؤمنین نجف"
  - "کتابخانه روضه حیدریه"
  - "منابع تحقیق فقهی"
  - "مراکز نسخ خطی عراق"
audience:
  - طلاب و پژوهشگران علوم اسلامی در نجف و کربلا
  - نویسندگان و محققان مقیم عراق
related_units:
  - id: 03-01-hawza-seminaries
    relation: parent_hawza_unit
    state: web_final
  - id: 08-01-fiqh-units-verified
    relation: fiqh_reference_unit
    state: planned
official_service_url: "https://www.sistani.org/"
quick_facts:
  primary_hub: "نجف اشرف و کربلای معلی"
  access_note: "ساعات مطالعه و شرایط عضویت/امانت کتابخانه‌ها تابع آیین‌نامه داخلی هر مرکز است"
  digital_backup: "همراه داشتن فهرست منابع و ابزارهای جستجوی آفلاین توصیه می‌شود"
checklist_items:
  - id: chk-lib-1
    step: 1
    label: "پیش از مراجعه حضوری به دفاتر یا کتابخانه‌ها، ساعات بازگشایی و روزهای تعطیل محلی را بررسی کنید"
  - id: chk-lib-2
    step: 2
    label: "مدارک شناسایی و معرفی‌نامه حوزوی را برای دسترسی به بخش‌های تخصصی یا نسخ خطی همراه داشته باشید"
  - id: chk-lib-3
    step: 3
    label: "قوانین عکاسی، اسکن و امانت هر کتابخانه را پیش از شروع پژوهش رعایت کنید"
sources:
  - id: sistani_portal
    title: "دفتر آیت‌الله العظمی سیستانی — درگاه رسمی"
    url: "https://www.sistani.org/"
    type: official
    authority_scope: "marja_office_portal"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "مرجع رسمی استفتائات و اطلاعیه‌های دفتر"
conflicts:
  - id: library_hours_and_access_variance
    field: library_access_rules
    conflict_type: local_policy_difference
    source_a: "کتابخانه‌های عمومی و وابسته به عتبات: دسترسی گسترده در نوبت‌های مشخص"
    source_b: "مخازن نسخ خطی و کتابخانه‌های خصوصی: نیازمند مجوز یا هماهنگی قبلی"
    status: needs_field_check
    recommended_user_action: "نشانی دقیق، ساعات مطالعه و شرایط عضویت را میدانی تکمیل کنید (WF-LIB-01 و FQ-LIB-01)."
needs_web_followup:
  - id: WF-LIB-01
    priority: medium
    status: open
    target_url_or_query: "ساعات کاری و نشانی کتابخانه‌های بزرگ نجف و کربلا ۲۰۲۶"
    gap_description: "تکمیل فهرست تأییدشده کتابخانه‌ها و مراکز پژوهش دیجیتال."
field_questions_pending:
  - id: FQ-LIB-01
    priority: high
    target_authority: "پژوهشگران و طلاب ساکن نجف و کربلا"
    blocks_section: "libraries_directory"
    expected_format: "library_name + city + hours + access_rules"
    question: "در نجف و کربلا کدام کتابخانه‌ها بیشترین دسترسی به منابع فقهی، تفسیری و نسخ خطی را برای طلاب فراهم می‌کنند؟"
  - id: FQ-LIB-02
    priority: low
    target_authority: "مسئولان مراکز پژوهشی"
    blocks_section: "digital_tools"
    expected_format: "platform + offline_support_bool + notes"
    question: "برای دسترسی سریع به متون درسی در داخل عراق، کدام مجموعه‌های دیجیتال یا مخازن محلی کاربرد بیشتری دارند؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد دومین واحد موج ۳ (03-02-maraji-libraries): چارچوب دفاتر، کتابخانه‌ها و منابع پژوهش با ثبت شکاف‌های میدانی"
---

# دفاتر مراجع عظام، کتابخانه‌های حوزوی و منابع پژوهش در عراق

> **برچسب اعتماد پرونده:** `secondary_cross_checked` (ساعات کاری و ضوابط امانت کتابخانه‌ها نیازمند تکمیل میدانی در `WF-LIB-01` و `FQ-LIB-01` است.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

پژوهش حوزوی در **نجف اشرف** و **کربلای معلی** بر ترکیب مراجعه به **دفاتر رسمی مراجع**، **کتابخانه‌های وابسته به عتبات و حوزه‌ها** و ابزارهای دیجیتال متکی است. از آنجا که ساعات فعالیت، مقررات ورود به بخش نسخ خطی و شرایط امانت در مراکز مختلف متفاوت است، پیش از رفت‌وآمد برنامه‌ریزی‌شده باید وضعیت روز مرکز را کنترل کرد. در این واحد، اصول ایمنی پژوهشی و استعلام‌های لازم (`FQ-LIB-01` و `FQ-LIB-02`) برای تکمیل دایرکتوری ثبت شده‌اند.

### کارت تصمیم سریع

| محور | وضعیت ثبت‌شده | سطح اطمینان |
|---|---|---|
| **مرجع استفتائات و بیانیه‌ها** | درگاه رسمی دفتر (`sistani.org`) و کانال‌های رسمی | رسمی |
| **ساعات و شرایط کتابخانه‌ها** | وابسته به آیین‌نامه داخلی هر مرکز | نیازمند استعلام |
| **حفظ نسخ خطی و منابع** | رعایت مقررات عکاسی و امانت | توصیه پژوهشی |

---

## ۲. کارت استعلام میدانی (`FQ-LIB-01` و `FQ-LIB-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای کتابخانه‌ها و منابع پژوهش «عراقیار» (emam.my):
1) در نجف و کربلا کدام کتابخانه‌ها بیشترین دسترسی به منابع فقهی و نسخ خطی را دارند؟
2) شرایط عضویت یا استفاده از مخازن دیجیتال محلی چگونه است؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **عدم درج ساعت یا آدرس حدسی؟** | تأیید | جزئیات ساعات و مخازن به `WF-LIB-01` و `FQ-LIB-01` ارجاع شده‌اند. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-LIB` و `FQ-LIB`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
