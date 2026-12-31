---
schema_version: "2.0"
id: 09-02-iraqi-schools-eschool
review_revision: "1.0"
menu: 09-schools
slug: iraqi-schools-eschool-and-equivalency
title: مدارس عراقی، سامانه E-School و معادل‌سازی کارنامه ایران و عراق
title_en: "Iraqi Schools, E-School Portal & Iran-Iraq Equivalency"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026-2027"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ_IR"
keywords:
  - "مدارس عراق"
  - "E-School عراق"
  - "eschool.iq"
  - "امتحانات خارجی عراق"
  - "معادل‌سازی کارنامه"
  - "مديرية التربية"
  - "بوابة أور"
audience:
  - خانواده‌های ایرانی مقیم عراق
  - طلاب متأهل دارای فرزند در نجف، کربلا و بغداد
related_units:
  - id: 09-01-iranian-schools
    relation: sibling_schools_guide
    state: web_final
  - id: 12-03-sakan-card
    relation: address_verification
    state: web_final
official_service_url: "https://eschool.iq/en/enrollment/"
quick_facts:
  eschool_portal: "https://eschool.iq/en/enrollment/"
  ur_student_service: "https://ur.gov.iq/index/show-eservice/51528/1/org"
  external_exam_grades: "ششم ابتدایی تا ششم اعدادی"
  reported_primary_fee_iqd: 170000
  reported_secondary_fee_iqd: 225000
  deadline_note_2026_2027: "تمدید ثبت‌نام خارجی تا ۳۱ دسامبر ۲۰۲۶ (گزارش‌شده)"
checklist_items:
  - id: chk-esq-1
    step: 1
    label: "تصمیم‌گیری بین مدرسه ایرانی (09-01) و مسیر عراقی/الکترونیک بر اساس زبان آموزش و برنامه بازگشت"
  - id: chk-esq-2
    step: 2
    label: "بررسی شرایط ثبت‌نام و امتحانات خارجی در eschool.iq و بوابة أور (سرویس ۵۱۵۲۸)"
  - id: chk-esq-3
    step: 3
    label: "استعلام مستقیم معادل‌سازی کارنامه و تاییدیه‌های کنسولی/آموزشی از مديرية التربية استان"
sources:
  - id: eschool_iq_portal
    title: "E-School Iraq — Enrollment Portal"
    url: "https://eschool.iq/en/enrollment/"
    type: official
    authority_scope: "iraqi_moe_portal"
    checked_at: "2026-12-25"
    effective_date: "2026-2027"
    verified_scope: "ثبت‌نام مدارس الکترونیک و امتحانات خارجی در پایه‌های ششم ابتدایی تا ششم اعدادی"
  - id: ur_student_51528
    title: "بوابة أور — ثبت اطلاعات دانش‌آموزان خارج از کشور"
    url: "https://ur.gov.iq/index/show-eservice/51528/1/org"
    type: official
    authority_scope: "national_portal_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "بررسی وضعیت ثبت‌نام بین‌المللی وزارت آموزش و پرورش عراق"
conflicts:
  - id: equivalency_rules_unverified
    field: iran_iraq_grade_equivalency
    conflict_type: missing_bilateral_matrix
    source_a: "پرتال‌های آموزشی عراق: شرح ثبت‌نام داخلی و خارجی"
    source_b: "نبود جدول یکسان‌شده معادل‌سازی پایه‌های ایران و عراق در منابع بررسی‌شده"
    status: needs_field_check
    recommended_user_action: "پیش از انتقال دانش‌آموز، معادل‌سازی را از سرپرستی مدارس و مديرية التربية استعلام کنید (FQ-ESQ-01)."
needs_web_followup:
  - id: WF-ESQ-01
    priority: medium
    status: open
    target_url_or_query: "ضوابط پذیرش اتباع خارجی در مدارس دولتی و غیردولتی عراق ۲۰۲۶"
    gap_description: "بررسی مدارک اقامتی و تاییدیه سلامت موردنیاز دانش‌آموزان غیرعراقی."
field_questions_pending:
  - id: FQ-ESQ-01
    priority: high
    target_authority: "مديرية التربية نجف/کربلا و سرپرستی مدارس"
    blocks_section: "equivalency"
    expected_format: "grade_mapped + required_stamps + notes"
    question: "برای انتقال دانش‌آموز ایرانی به مدارس عراقی یا بالعکس، چه مهر و ترجمه‌ای برای معادل‌سازی کارنامه لازم است؟"
  - id: FQ-ESQ-02
    priority: medium
    target_authority: "والدین دانش‌آموزان در عراق"
    blocks_section: "eschool"
    expected_format: "grade + fee_iqd + notes"
    question: "آیا شهریه‌های گزارش‌شده E-School (۱۷۰ هزار ابتدایی / ۲۲۵ هزار متوسطه) برای اتباع خارجی هم یکسان است؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد پنجم موج ۲ (09-02-iraqi-schools-eschool): معرفی E-School، بوابة أور ۵۱۵۲۸، هشدار معادل‌سازی و کارت استعلام میدانی"
---

# مدارس عراقی، سامانه E-School و معادل‌سازی کارنامه ایران و عراق

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

مبالغ و مهلت‌های متن تاریخی فعلاً به‌عنوان اطلاعات جاری تأیید نشده‌اند. پذیرش دانش‌آموز، امتحان خارجی و معادل‌سازی سه موضوع جدا هستند؛ برای هر مورد از سامانه https://eschool.iq/en/enrollment/ و اداره آموزش استان پاسخ مستقیم بگیرید.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (مستند به `eschool.iq` و `ur.gov.iq` تا `1405-10-04` / `2026-12-25`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

برای خانواده‌هایی که قصد ثبت‌نام فرزند در **مدارس عراقی** یا استفاده از **امتحانات خارجی (`E-School`)** را دارند، زبان آموزش عربی و نظام پایه‌های تحصیلی عراق با ایران متفاوت است. در گزارش‌های بررسی‌شده، شهریه سالانه گزارش‌شده برای `E-School` حدود `170,000` دینار (ابتدایی) و `225,000` دینار (متوسطه) ذکر شده و مهلت ثبت‌نام خارجی ۲۰۲۶–۲۰۲۷ تا ۳۱ دسامبر ۲۰۲۶ تمدید شده است. برای معادل‌سازی کارنامه میان دو کشور، استعلام مستقیم از سرپرستی مدارس و `مديرية التربية` استان ضروری است (`WF-ESQ-01` و `FQ-ESQ-01`).

### کارت تصمیم سریع

| محور | وضعیت ثبت‌شده | سطح اطمینان |
|---|---|---|
| **پرتال آموزش الکترونیک عراق** | `https://eschool.iq/en/enrollment/` | رسمی |
| **سرویس ثبت‌نام خارج از کشور** | `ur.gov.iq/index/show-eservice/51528/1/org` | رسمی |
| **شهریه گزارش‌شده** | `170,000` ابتدایی / `225,000` متوسطه (نیاز به تایید شمول `FQ-ESQ-02`) | گزارش‌شده |

---

## ۲. کارت استعلام میدانی (`FQ-ESQ-01` و `FQ-ESQ-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای مدارس عراقی و معادل‌سازی «عراقیار» (emam.my):
1) برای معادل‌سازی کارنامه بین ایران و عراق در نجف/کربلا چه مهر و تاییدیه‌هایی لازم است؟
2) آیا شهریه‌های گزارش‌شده E-School برای دانش‌آموزان ایرانی هم یکسان اجرا می‌شود؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **تفکیک معادل‌سازی از آمار قطعی؟** | تأیید | نبود ماتریس دوجانبه قطعی در منابع بررسی‌شده به‌عنوان شکاف صریح ثبت شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-ESQ` و `FQ-ESQ`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
