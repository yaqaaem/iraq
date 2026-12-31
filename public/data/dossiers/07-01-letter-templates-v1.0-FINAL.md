---
schema_version: "2.0"
id: 07-01-letter-templates
review_revision: "1.0"
menu: 07-templates
slug: arabic-and-bilingual-letter-templates-iraq
title: الگوهای آماده نامه‌های رسمی عربی و دوزبانه برای امور اداری و حوزوی عراق
title_en: "Arabic & Bilingual Official Letter Templates for Iraq"
status: ready_with_field_gaps
confidence: secondary_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "180d"
next_review_due: "2027-06-23"
applies_to_country: "IQ"
keywords:
  - "نمونه نامه عربی"
  - "درخواست تأیید سکونت"
  - "درخواست اشتغال به تحصیل"
  - "مکاتبات اداری عراق"
  - "الگوی نامه مختار"
audience:
  - طلاب، دانشجویان و خانواده‌های ایرانی مقیم عراق
related_units:
  - id: 12-03-sakan-card
    relation: address_letter_reference
    state: web_final
  - id: 05-03-housing-setup
    relation: lease_reference
    state: web_final
official_service_url: "https://ur.gov.iq/"
quick_facts:
  templates_included: 1
  expanded_target_templates: 10
  verification_note: "الگوها صرفاً پیش‌نویس اداری هستند و جایگزین مهر رسمی مرجع صادرکننده نمی‌شوند"
checklist_items:
  - id: chk-ltr-1
    step: 1
    label: "مشخصات هویتی، شماره گذرنامه و تاریخ را دقیقاً مطابق اسناد رسمی و بدون خط‌خوردگی وارد کنید"
sources:
  - id: ur_ref_ltr
    title: "بوابة أور — مرجع مکاتبات خدمات الکترونیک"
    url: "https://ur.gov.iq/"
    type: official
    authority_scope: "national_portal_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "مرجع ارجاعی نام‌گذاری رسمی ادارات عراق"
conflicts:
  - id: formal_stamps_requirement
    field: official_letter_validity
    conflict_type: template_vs_legal_stamp
    source_a: "متن آماده نامه عربی"
    source_b: "اعتبار اداری در دائرة یا مصرف نیازمند مهر، امضا و شماره صادره از مرجع ذی‌ربط است"
    status: unresolved_by_design
    recommended_user_action: "پیش از تحویل، ضوابط مهر و پیوست‌های همان اداره را بررسی کنید (WF-LTR-01 و FQ-LTR-01)."
needs_web_followup:
  - id: WF-LTR-01
    priority: low
    status: open
    target_url_or_query: "فرم‌های استاندارد مکاتبات دانشجویی و اقامتی در عراق"
    gap_description: "توسعه فهرست از الگوی هسته به ۱۰ الگوی کامل پس از دریافت بازخورد میدانی."
field_questions_pending:
  - id: FQ-LTR-01
    priority: low
    target_authority: "دفاتر امور بین‌الملل و مترجمان رسمی در نجف و کربلا"
    blocks_section: "templates"
    expected_format: "topic + required_attachments + notes"
    question: "در مکاتبات مربوط به اقامت، تمدید اجاره و مدرسه در نجف و کربلا، چه پیوست‌هایی بیشترین تقاضا را دارند؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد ششمین واحد موج ۳ (07-01-letter-templates): الگوهای هسته مکاتبات عربی با قید الزام مهر رسمی"
---

# الگوهای آماده نامه‌های رسمی عربی و دوزبانه برای امور اداری و حوزوی عراق

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

بخش قالب‌ساز عراقیار اکنون ۱۵ پیش‌نویس کاربردی دارد. متن نمونه نه فرم الزامی اداره است نه سند رسمی؛ موارد داخل کروشه را تکمیل کنید، سپس پذیرش متن و مدارک را از دریافت‌کننده بپرسید. اطلاعات حساس را تنها برای مرجع مجاز ارسال کنید.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `secondary_cross_checked` (الگوی هسته درخواست گواهی اشتغال به تحصیل و پیگیری اداری؛ توسعه تا ۱۰ الگو در `WF-LTR-01` و `FQ-LTR-01`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-06-23`

---

## ۱. الگوی درخواست گواهی اشتغال به تحصیل / پیگیری اداری

```text
السادة إدارة [اسم الجامعة أو الحوزة / الدائرة] المحترمين
السلام عليكم ورحمة الله وبركاته

أرجو التفضل بتزويدي بـ [كتاب تأييد استمرار الدراسة / متابعة ملف الإقامة] للاسم المذكور أدناه، وذلك لاستكمال إجراءاتي الإدارية.

الاسم الكامل: ....................
رقم الجواز: ....................
التاريخ: ....................
```

---

## ۲. کارت استعلام میدانی (`FQ-LTR-01` — آماده کپی)

```text
سلام و خدا قوت
در مکاتبات اقامت، اجاره و مدرسه در نجف و کربلا، چه پیوست‌هایی بیشترین تقاضا را دارند؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-LTR` و `FQ-LTR`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
