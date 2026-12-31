---
schema_version: "2.0"
id: 09-01-iranian-schools
review_revision: "1.0"
menu: 09-schools
slug: iranian-schools-in-iraq
title: مدارس رسمی ایرانی در عراق (علوی نجف، حسینی کربلا و سلیمانی بغداد)
title_en: "Official Iranian Schools in Iraq (Najaf, Karbala, Baghdad)"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "1405-1406 / 2026-2027"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ"
keywords:
  - "مدارس ایرانی عراق"
  - "مجتمع آموزشی علوی نجف"
  - "مجتمع آموزشی حسینی کربلا"
  - "مجتمع آموزشی شهید سلیمانی بغداد"
  - "iranianschools.org"
  - "سرپرستی مدارس عراق"
  - "ثبت‌نام دانش‌آموز ایرانی عراق"
audience:
  - خانواده‌های ایرانی مقیم نجف، کربلا و بغداد
  - طلاب متأهل دارای فرزند در سنین تحصیل
related_units:
  - id: 05-01-entry-visa-residency
    relation: residency_prerequisite
    state: web_final
  - id: 12-03-sakan-card
    relation: address_verification
    state: web_final
  - id: 09-02-iraqi-schools-eschool
    relation: sibling_schools_guide
    state: planned
official_service_url: "https://iranianschools.org/"
quick_facts:
  supervisory_authority: "سرپرستی مدارس جمهوری اسلامی ایران (عراق و خاورمیانه)"
  najaf_complex: "مجتمع آموزشی علوی نجف اشرف (پیش‌دبستانی، ابتدایی، متوسطه اول و دوم)"
  karbala_complex: "مجتمع آموزشی حسینی ایرانیان کربلا (ابتدایی، متوسطه اول و دوم)"
  baghdad_complex: "مجتمع آموزشی شهید سلیمانی بغداد (ابتدایی و متوسطه اول)"
  tuition_status: "needs_local_check"
checklist_items:
  - id: chk-sch-1
    step: 1
    label: "مراجعه به پرتال سرپرستی مدارس (iranianschools.org) برای بررسی اطلاعیه‌های ثبت‌نام سال تحصیلی جاری"
  - id: chk-sch-2
    step: 2
    label: "آماده‌کردن کارنامه تحصیلی، شناسنامه/گذرنامه دانش‌آموز و ولی، و مدارک اقامت معتبر"
  - id: chk-sch-3
    step: 3
    label: "استعلام مستقیم نشانی دقیق دفتر، ظرفیت پایه و شهریه/تخفیف طلاب پیش از ثبت‌نام نهایی"
sources:
  - id: iranian_schools_portal
    title: "سرپرستی مدارس جمهوری اسلامی ایران در خارج از کشور"
    url: "https://iranianschools.org/"
    type: official
    authority_scope: "iran_moe_overseas_schools"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "درگاه رسمی معرفی مجتمع‌های آموزشی ایرانی در نجف، کربلا و بغداد و اطلاعیه‌های سال تحصیلی"
  - id: alavi_najaf_page
    title: "مجتمع آموزشی علوی نجف اشرف"
    url: "https://iranianschools.org/alavi-najaf"
    type: official
    authority_scope: "iran_moe_overseas_schools"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مقاطع پیش‌دبستانی، ابتدایی، متوسطه اول و دوم در نجف اشرف"
  - id: hosseini_karbala_page
    title: "مجتمع آموزشی حسینی ایرانیان کربلا"
    url: "https://iranianschools.org/hosseini-karbala"
    type: official
    authority_scope: "iran_moe_overseas_schools"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مقاطع ابتدایی، متوسطه اول و دوم در کربلای معلی"
  - id: soleimani_baghdad_page
    title: "مجتمع آموزشی شهید سلیمانی بغداد"
    url: "https://iranianschools.org/soleimani-baghdad"
    type: official
    authority_scope: "iran_moe_overseas_schools"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "مقاطع ابتدایی و متوسطه اول در بغداد"
conflicts:
  - id: tuition_and_exact_address_missing
    field: school_tuition_and_street_address
    conflict_type: missing_public_fee_schedule
    source_a: "پرتال iranianschools.org: معرفی مقاطع و مجتمع‌ها"
    source_b: "عدم انتشار عمومی یکسان‌شده شهریه سالانه و تلفن مستقیم همه دفاتر در نتایج بررسی‌شده"
    status: needs_field_check
    recommended_user_action: "شهریه، ظرفیت و آدرس دقیق خیابان را مستقیماً از دفتر مجتمع در شهر مربوطه استعلام کنید (FQ-SCH-01)."
needs_web_followup:
  - id: WF-SCH-01
    priority: high
    status: open
    target_url_or_query: "شرایط معادل‌سازی و انتقال دانش‌آموز از مدارس ایرانی عراق به مدارس داخل ایران"
    gap_description: "تطبیق مدارک موردنیاز در سامانه سیدا / آموزش و پرورش هنگام بازگشت."
field_questions_pending:
  - id: FQ-SCH-01
    priority: high
    target_authority: "دفاتر مجتمع‌های علوی نجف، حسینی کربلا و شهید سلیمانی بغداد"
    blocks_section: "schools_table"
    expected_format: "school + exact_address + phone + tuition_notes"
    question: "نشانی دقیق خیابانی، شماره تماس، وضعیت ظرفیت و شرایط شهریه/تخفیف طلاب در مجتمع‌های علوی نجف، حسینی کربلا و شهید سلیمانی بغداد چیست؟"
  - id: FQ-SCH-02
    priority: medium
    target_authority: "والدین دانش‌آموزان مقیم نجف و کربلا"
    blocks_section: "transport_and_curriculum"
    expected_format: "school + bus_available_bool + curriculum_notes"
    question: "آیا سرویس ایاب‌وذهاب (الخط) برای همه محله‌های طلاب‌نشین فعال است و وضعیت کتاب‌های درسی ایرانی چگونه تأمین می‌شود؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد نهم (09-01-iranian-schools): پروفایل مجتمع‌های آموزشی ایرانی در نجف، کربلا و بغداد، چک‌لیست ثبت‌نام و کارت استعلام میدانی"
---

# مدارس رسمی ایرانی در عراق (علوی نجف، حسینی کربلا و سلیمانی بغداد)

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

سرپرستی مدارس ایران در فهرست رسمی https://iranianschools.org/ شش مدرسه در نجف، کربلا، بغداد، اربیل، بصره و سلیمانیه معرفی می‌کند. متن قدیمی زیر تنها سه مدرسه را پوشش می‌دهد. دفترچه مدارس عراقیار اصلاح شده؛ پایه‌های فعال، شهریه و ظرفیت از مدرسه استعلام شود.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (مستند به پرتال سرپرستی مدارس جمهوری اسلامی ایران تا `1405-10-04` / `2026-12-25`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

برای خانواده‌ها و طلاب ایرانی مقیم عراق که می‌خواهند فرزندانشان با **برنامه درسی رسمی ایران** تحصیل کنند، سه مجتمع زیر نظر **سرپرستی مدارس جمهوری اسلامی ایران (`iranianschools.org`)** در **نجف اشرف**، **کربلای معلی** و **بغداد** مرجع اصلی هستند. از آنجا که جزئیات شهریه، ظرفیت پایه‌ها و نشانی دقیق خیابانی همیشه به‌صورت یکسان در خلاصه‌های عمومی منتشر نمی‌شود، پیش از ثبت‌نام باید از دفتر مجتمع و وضعیت اقامت/مدارک تحصیلی استعلام گرفت (`WF-SCH-01` و `FQ-SCH-01`).

### کارت تصمیم سریع

| مجتمع آموزشی | شهر | مقاطع ثبت‌شده | مرجع |
|---|---|---|---|
| **مجتمع آموزشی علوی** | نجف اشرف | پیش‌دبستانی، ابتدایی، متوسطه اول و دوم | `iranianschools.org/alavi-najaf` |
| **مجتمع آموزشی حسینی ایرانیان** | کربلای معلی | ابتدایی، متوسطه اول و دوم | `iranianschools.org/hosseini-karbala` |
| **مجتمع آموزشی شهید سلیمانی** | بغداد | ابتدایی و متوسطه اول | `iranianschools.org/soleimani-baghdad` |

---

## ۲. نکات عملی ثبت‌نام و همراهی تحصیلی

* **مدارک پایه:** کارنامه/گواهی تحصیلی پایه قبل، مدارک هویتی دانش‌آموز و ولی، و مدارک اقامت یا ورود معتبر.
* **سرویس و کتاب درسی:** وضعیت سرویس ایاب‌وذهاب (`الخط`) و تحویل کتاب‌های درسی را پیش از شروع سال تحصیلی از دفتر مدرسه پیگیری کنید (`FQ-SCH-02`).

---

## ۳. کارت استعلام میدانی (`FQ-SCH-01` و `FQ-SCH-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای مدارس ایرانی در سایت «عراقیار» (emam.my):
1) نشانی دقیق، شماره تماس، ظرفیت پایه‌ها و شرایط شهریه/تخفیف طلاب در مجتمع‌های علوی نجف، حسینی کربلا و شهید سلیمانی بغداد چیست؟
2) وضعیت سرویس ایاب‌وذهاب و تأمین کتاب درسی در این مدارس چگونه است؟
ممنون از همراهی شما
```

---

## ۴. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **پرهیز از درج شهریه یا آدرس حدسی؟** | تأیید | شهریه و نشانی خیابانی دقیق به‌عنوان شکاف میدانی (`FQ-SCH-01`) ثبت شده‌اند. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-SCH` و `FQ-SCH`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
