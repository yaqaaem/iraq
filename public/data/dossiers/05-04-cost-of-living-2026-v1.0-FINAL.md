---
schema_version: "2.0"
id: 05-04-cost-of-living-2026
review_revision: "1.0"
menu: 05-entry-travel
slug: iraq-cost-of-living-2026
title: سبد واقعی هزینه زندگی ۲۰۲۶ در نجف، کربلا و بغداد (اجاره، مولده، آب، گاز و خوراک)
title_en: "Iraq Cost of Living 2026 (Najaf, Karbala, Baghdad) — Housing, Utilities & Food"
status: ready_with_field_gaps
confidence: secondary_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "60d"
next_review_due: "2027-02-23"
applies_to_country: "IQ"
keywords:
  - "هزینه زندگی عراق"
  - "هزینه زندگی نجف"
  - "اجاره مشتمل نجف"
  - "هزینه مولده عراق"
  - "هزینه زندگی کربلا"
  - "هزینه زندگی بغداد"
  - "بودجه ماهانه عراق"
audience:
  - طلاب مجرد و متأهل مقیم نجف و کربلا
  - خانواده‌های ایرانی ساکن بغداد یا عتبات
related_units:
  - id: 05-03-housing-setup
    relation: lease_and_utilities_context
    state: web_final
  - id: 06-01-telecom-internet
    relation: telecom_and_ftth_costs
    state: web_final
  - id: 01-02-exit-tax-customs-1405
    relation: currency_and_travel_context
    state: web_final
official_service_url: "https://emam.my/data/rates.json"
quick_facts:
  live_rates_reference_date: "1405-10-04"
  toman_per_iqd_free_market: "186.3"
  currency_note: "بخش عمده هزینه‌های روزمره عراق به دینار عراق (IQD) پرداخت می‌شود؛ نرخ تبدیل به تومان در rates.json زنده است"
  housing_types: "مشتمل (واحد کوچک دانشجویی/حوزوی) و آپارتمان یا خانه خانوادگی"
  seasonal_driver: "آمپر مولدة و سرمایش/گرمایش در تابستان و زمستان"
checklist_items:
  - id: chk-col-1
    step: 1
    label: "تفکیک هزینه‌های ثابت (اجاره، اینترنت، اشتراک مدرسه) از هزینه‌های فصلی (مولده، سوخت/گرمایش)"
  - id: chk-col-2
    step: 2
    label: "در محاسبه تبدیل به تومان، نرخ دینار را از rates.json زنده عراقیار بخوانید و عدد ثابت قدیمی را وارد نکنید"
  - id: chk-col-3
    step: 3
    label: "برای جلوگیری از کسری بودجه در نجف/کربلا، یک حاشیه احتیاطی برای تعمیرات و نوسان نرخ آمپر در نظر بگیرید"
sources:
  - id: emam_rates_feed
    title: "خروجی کرون زنده rates.json سایت عراقیار"
    url: "https://emam.my/data/rates.json"
    type: semi_official
    authority_scope: "project_live_free_market_feed"
    checked_at: "2026-12-25"
    effective_date: "2026-12-25"
    verified_scope: "نرخ بازار آزاد ۱۴۰۵/۱۰/۰۴ (دینار ۱۸۶.۳ تومان) برای تبدیل برآوردهای دیناری به تومان"
  - id: iqlaw_housing_2026
    title: "iqlaw.ai — راهنمای قرارداد اجاره و هزینه‌های جانبی در عراق"
    url: "https://iqlaw.ai/blog/house-rent-contract-template-iraq"
    type: secondary
    authority_scope: "legal_guide_2026"
    checked_at: "2026-12-25"
    effective_date: "2026-12-14"
    verified_scope: "تفکیک اجاره، آب، برق و مولده در قراردادهای مسکونی عراق"
conflicts:
  - id: fixed_city_averages_missing
    field: city_monthly_totals_iqd
    conflict_type: lack_of_verified_2026_survey
    source_a: "منابع عمومی آنلاین: فاقد آمار رسمی و یکسان‌شده ۲۰۲۶ برای سبد ماهانه طلاب در نجف و کربلا"
    source_b: "شرایط واقعی محله‌ها: اختلاف زیاد میان مشتمل حوزوی، آپارتمان نوساز و ویلا"
    status: needs_field_check
    recommended_user_action: "به‌جای اتکا به عدد ثابت ساختگی، از ماشین‌حساب شخصی عراقیار و استعلام محلی FQ-COL-01 و FQ-COL-02 استفاده کنید."
needs_web_followup:
  - id: WF-COL-01
    priority: high
    status: open
    target_url_or_query: "میانگین نرخ آمپر مولدة و تعرفه برق دولتی در نجف و کربلا ۲۰۲۶"
    gap_description: "تکمیل بازه واقعی هزینه انرژی در فصل سرد و گرم."
field_questions_pending:
  - id: FQ-COL-01
    priority: high
    target_authority: "طلاب مجرد و متأهل ساکن نجف و کربلا"
    blocks_section: "budget_table"
    expected_format: "city + household_type + rent_iqd + utilities_iqd + food_iqd"
    question: "در سال ۲۰۲۶ بازه واقعی اجاره ماهانه (مشتمل یا خانه)، مولده و خوراک در نجف و کربلا چقدر است؟"
  - id: FQ-COL-02
    priority: medium
    target_authority: "خانواده‌های مقیم بغداد، نجف و کربلا"
    blocks_section: "seasonal_costs"
    expected_format: "month_season + ampers + extra_cost_iqd"
    question: "در اوج تابستان و زمستان، هزینه برق/گرمایش و آب آشامیدنی (RO) چقدر به سبد ماهانه اضافه می‌کند؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد سوم موج ۲ (05-04-cost-of-living-2026): چارچوب بودجه‌بندی واقعی نجف، کربلا و بغداد بدون عدد ساختگی + اتصال به rates.json و کارت استعلام میدانی"
---

# سبد واقعی هزینه زندگی ۲۰۲۶ در نجف، کربلا و بغداد (اجاره، مولده، آب، گاز و خوراک)

> **برچسب اعتماد پرونده:** `secondary_cross_checked` (بدون درج نرخ اجاره یا خوراک ساختگی؛ بر پایه چارچوب قراردادی ۲۰۲۶ و نرخ زنده `rates.json` تا `1405-10-04` / `2026-12-25`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-02-23`

---

## ۱. خلاصه اجرایی در ۳ خط

در عراق، **سبد واقعی هزینه زندگی** بیش از آنکه به یک عدد ثابت کشوری وابسته باشد، به **شهر (نجف، کربلا یا بغداد)**، **نوع مسکن (`مشتمل` در برابر خانه خانوادگی)**، **تعداد آمپر `مولدة`** و **فصل سال** بستگی دارد. از آنجا که آمار رسمی یکسان‌شده ۲۰۲۶ برای هزینه ماهانه طلاب در وب عمومی منتشر نشده است، در «عراقیار» باید ردیف‌های بودجه به‌صورت ماژولار وارد شوند و به **نرخ زنده دینار در `emam.my/data/rates.json`** (`186.3` تومان در `1405-10-04`) متصل گردند.

### کارت تصمیم سریع

| محور | وضعیت ثبت‌شده | سطح اطمینان |
|---|---|---|
| **ردیف‌های اصلی سبد** | اجاره/مشتمل، مولده، برق/آب دولتی، گاز، اینترنت، خوراک، ایاب‌وذهاب | ساختاریافته |
| **نرخ مرجع تبدیل دینار** | `emam.my/data/rates.json` (به‌روزرسانی کرون) | زنده/پروژه |
| **بازه‌های عددی محلی ۲۰۲۶** | *در انتظار تکمیل میدانی (`FQ-COL-01` و `FQ-COL-02`)* | نیازمند استعلام |

---

## ۲. ساختار پیشنهادی بودجه ماهانه در `emam.my`

| ردیف هزینه | متغیر تأثیرگذار | نکته عملی برای مقیمان |
|---|---|---|
| **مسکن (`مشتمل` / خانه)** | محله، متراژ، مبله/خالی | تفکیک ودیعه/عربون از اجاره ماهانه (`05-03-housing-setup`) |
| **برق و `مولدة`** | آمپر مصرفی، ساعت قطعی شبکه | بیشترین نوسان فصلی در تابستان و زمستان |
| **آب و تصفیه (`RO`)** | فشار لوله، خرید آب آشامیدنی | در بسیاری از محله‌ها آب شرب جداگانه تهیه می‌شود |
| **گاز و گرمایش** | `قنينة غاز`، بخاری/اسپلیت | کنترل ایمنی و زمان شارژ سیلندر |
| **اینترنت** | `FTTH` یا بسته `Zain`/`Asiacell` | ارجاع به `06-01-telecom-internet` |
| **خوراک و ایاب‌وذهاب** | تعداد نفرات، مسیر نجف–کوفه | تفکیک خرید عمده محلی از رستوران/تاکسی |

---

## ۳. کارت استعلام میدانی (`FQ-COL-01` و `FQ-COL-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل بخش برآورد هزینه زندگی در سایت «عراقیار» (emam.my):
1) در سال 2026 بازه واقعی اجاره ماهانه (مشتمل یا خانه)، مولده و خوراک در نجف، کربلا و بغداد چقدر است؟
2) در اوج تابستان و زمستان، هزینه برق/گرمایش و آب آشامیدنی چقدر به بودجه ماهانه اضافه می‌کند؟
ممنون از همراهی شما
```

---

## ۴. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **پرهیز از رقم اجاره/خوراک حدسی؟** | تأیید | هیچ عدد ساختگی برای سبد ماهانه درج نشده و به `FQ-COL-01` / `FQ-COL-02` منتقل شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-COL` و `FQ-COL`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
