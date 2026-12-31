---
schema_version: "2.0"
id: 06-01-telecom-internet
review_revision: "1.0"
menu: 06-life-telecom
slug: iraq-telecom-ussd-and-internet-2026
title: اپراتورهای مخابراتی عراق (Zain، Asiacell، Korek)، کدهای USSD، بسته‌ها و اینترنت خانگی
title_en: "Iraq Telecom Operators (Zain, Asiacell, Korek), USSD Codes, Bundles & Home Internet"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "30d"
next_review_due: "2027-01-24"
applies_to_country: "IQ"
keywords:
  - "زین عراق"
  - "Zain Iraq"
  - "آسیاسل"
  - "Asiacell"
  - "کورک"
  - "Korek"
  - "*100#"
  - "*133#"
  - "21777"
  - "اینترنت عراق"
  - "FTTH عراق"
  - "سیم‌کارت عراق"
audience:
  - ایرانیان مقیم نجف، کربلا و بغداد
  - طلاب و خانواده‌های نیازمند اینترنت پایدار
  - زائران تازه‌وارد
related_units:
  - id: 05-02-wafideen
    relation: otp_and_sms_context
    state: web_final
  - id: 05-03-housing-setup
    relation: home_internet_setup
    state: web_final
official_service_url: "https://www.iq.zain.com/en/knowledge-center/prepaid-category/offers/4g-offers"
quick_facts:
  zain_balance_ussd: "*100#"
  zain_recharge_ussd: "*101# (منوی شارژ؛ ورود رمز طبق دستور اپراتور)"
  zain_bundles_ussd: "*321#"
  zain_sms_shortcode: "21777"
  zain_price_effective_date: "2026-12-22"
  asiacell_balance_ussd: "*133#"
  asiacell_unlimited_ussd: "*299#"
  asiacell_sms_shortcode: "291 / 296"
  korek_ussd_status: "needs_field_check"
checklist_items:
  - id: chk-tel-1
    step: 1
    label: "تهیه سیم‌کارت از نمایندگی رسمی با ارائه گذرنامه معتبر و بررسی فعال‌بودن پیامک و OTP"
  - id: chk-tel-2
    step: 2
    label: "استفاده از کدهای *100# (زین) یا *133# (آسیاسل) برای استعلام اعتبار و کنترل تمدید خودکار بسته‌ها"
  - id: chk-tel-3
    step: 3
    label: "برای سکونت دائمی، مقایسه بسته‌های ۴ هفته‌ای با اینترنت خانگی (FTTH یا روتر محله) پیش از عقد قرارداد"
sources:
  - id: zain_iq_4g_offers
    title: "Zain Iraq — 4.5G+ Prepaid Internet Bundles"
    url: "https://www.iq.zain.com/en/knowledge-center/prepaid-category/offers/4g-offers"
    type: official
    authority_scope: "telecom_operator_official"
    checked_at: "2026-12-25"
    effective_date: "2026-12-22"
    verified_scope: "منوی *321#، سرشماره ۲۱۷۷۷ و شرایط و قیمت روز از منوی رسمی استعلام شود"
  - id: zain_app_ussd
    title: "Zain App Knowledgebase — USSD Commands"
    url: "https://www.zain.app/en/help/knowledgebase/zain-app/ussd/ussd-commands"
    type: official
    authority_scope: "telecom_operator_kb"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "کدهای *100#، *101# (منوی شارژ؛ ورود رمز طبق دستور اپراتور)، استعلام از پشتیبانی رسمی"
  - id: apn_asiacell
    title: "apnsettings.org — Asiacell Balance Check"
    url: "https://www.apnsettings.org/iraq/asiacell-balance-check/"
    type: secondary
    authority_scope: "telecom_secondary_guide"
    checked_at: "2026-12-25"
    effective_date: "2026-12"
    verified_scope: "استعلام اعتبار *133#"
  - id: nebras_sim_guide
    title: "Nebras — Iraq SIM Card Guide"
    url: "https://nebras.tours/en/travel-guide/iraq-sim-card/"
    type: secondary
    authority_scope: "telecom_secondary_guide"
    checked_at: "2026-12-25"
    effective_date: "2026-10"
    verified_scope: "کدهای *299# و *344# و سرشماره‌های ۲۹۱ و ۲۹۶ آسیاسل"
  - id: korektel_official
    title: "Korek Telecom — Official Portal"
    url: "https://www.korektel.com/"
    type: official
    authority_scope: "telecom_operator_official"
    checked_at: "2026-12-25"
    effective_date: null
    verified_scope: "عدم تأیید مستقیم کد *211# در صفحه رسمی کورک"
conflicts:
  - id: korek_ussd_unverified
    field: korek_balance_ussd
    conflict_type: secondary_only_vs_official
    source_a: "برخی راهنماهای ثانویه: *211# برای کورک"
    source_b: "وب‌سایت رسمی korektel.com: عدم تأیید مستقیم"
    status: needs_field_check
    recommended_user_action: "کد استعلام کورک را روی سیم‌کارت یا اپلیکیشن رسمی بررسی کنید (FQ-TEL-01)."
needs_web_followup:
  - id: WF-TEL-01
    priority: medium
    status: open
    target_url_or_query: "تعرفه‌های اینترنت فیبر نوری (FTTH) در نجف و کربلا ۲۰۲۶"
    gap_description: "مقایسه پایداری و قیمت اشتراک ماهانه فیبر نوری با بسته‌های نامحدود اپراتورها."
field_questions_pending:
  - id: FQ-TEL-01
    priority: high
    target_authority: "کاربران فعال Korek Telecom در عراق"
    blocks_section: "operators_table"
    expected_format: "balance_code + bundle_code + notes"
    question: "کدهای USSD فعال و مطمئن برای استعلام اعتبار و بسته‌های اینترنت کورک در سال ۲۰۲۶ چیست؟"
  - id: FQ-TEL-02
    priority: medium
    target_authority: "ساکنان نجف و کربلا"
    blocks_section: "home_internet"
    expected_format: "provider + speed_mbps + monthly_iqd + stability"
    question: "در محله‌های طلاب‌نشین نجف و کربلا، اینترنت خانگی (FTTH یا وای‌فای محله) کدام شرکت پایداری بیشتری دارد؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد واحد هشتم (06-01-telecom-internet): کدهای USSD، بسته‌های به‌روز زین و آسیاسل، وضعیت تأییدنشده کورک و چارچوب اینترنت خانگی"
---

# اپراتورهای مخابراتی عراق (Zain، Asiacell، Korek)، کدهای USSD، بسته‌ها و اینترنت خانگی

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

کدهای کنترل شارژ زین و منوی شارژ در داده سرویس به ترتیب ‎*100#‎ و ‎*101#‎ به‌روزرسانی شده‌اند. بسته‌ها، کدهای فعال‌سازی و هزینه رومینگ ممکن است تغییر کنند؛ پیش از فعال‌سازی تعرفه، تمدید خودکار و اعتبار را در اپ رسمی همان اپراتور بررسی کنید.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


متن پژوهشی ۲۵ دسامبر؛ اصلاح کدهای زین در ۳۱ دسامبر ۲۰۲۶ بر اساس [راهنمای رسمی زین](https://www.iq.zain.com/en/web/iraq/q-and-a). کد و قیمت سایر خدمات باید از اپراتور استعلام شود.
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-01-24`

---

## ۱. خلاصه اجرایی در ۳ خط

در عراق، **Zain Iraq** و **Asiacell** پرکاربردترین اپراتورها برای مکالمه، دریافت پیامک‌های بانکی/دولتی (`ur.gov.iq`) و اینترنت همراه هستند و قیمت و تمدید هر بسته را هنگام خرید از اپراتور استعلام کنید. برای جلوگیری از کسر ناگهانی اعتبار، کدهای تمدید خودکار را کنترل کنید و برای مصرف سنگین خانوادگی یا درسی، اینترنت خانگی (`FTTH` یا روتر محله) را با بسته‌های ۴ هفته‌ای مقایسه نمایید. کدهای گزارش‌شده برای **Korek** هنوز روی منبع رسمی تأیید نشده‌اند (`WF-TEL-01` / `FQ-TEL-01`).

### کارت تصمیم سریع

| اپراتور | استعلام اعتبار | بسته‌ها / مدیریت | پیامک / نکته |
|---|---|---|---|
| **Zain Iraq** | `*100#` | `*321#` | سرشماره `21777`؛ قیمت و شرایط را در منوی رسمی بررسی کنید. |
| **Asiacell** | `*133#` | `*299#` / `*344#` | سرشماره `291` / `296` |
| **Korek Telecom** | *نیازمند بررسی (`FQ-TEL-01`)* | *نیازمند بررسی* | `*211#` در صفحه رسمی تأیید نشده |

---

## ۲. نمونه بسته‌ها و نکات عملی استفاده

* **زین عراق (نمونه گزارش‌شده دسامبر ۲۰۲۶):** روزانه `300MB` (`1,250` دینار، کد `41`)، هفتگی `3GB` (`5,000`، کد `43`)، ۴ هفته‌ای `10GB` (`15,000`، کد `46`)، `20GB` (`25,000`، کد `47`)، `30GB` (`30,000`، کد `48`)، `50GB` (`35,000`، کد `51`) و نامحدود با سقف سرعت `100GB` (`40,000`، کد `40`).
* **آسیاسل (نمونه گزارش‌شده اکتبر ۲۰۲۶):** روزانه نامحدود (`3,000` دینار)، هفتگی (`12,000`)، ۴ هفته‌ای (`40,000`) و ماهانه پلاس (`45,000`).
* **اینترنت خانگی (`FQ-TEL-02`):** پیش از خرید روتر یا اشتراک فیبر نوری، پوشش واقعی همان کوچه (`زقاق`) و شرایط قطعی برق/مولده را بررسی کنید.

---

## ۳. کارت استعلام میدانی (`FQ-TEL-01` و `FQ-TEL-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای مخابرات و اینترنت «عراقیار» (emam.my):
1) کدهای USSD فعال و مطمئن برای استعلام اعتبار و بسته‌های اینترنت کورک (Korek) در سال 2026 چیست؟
2) در محله‌های نجف و کربلا، اینترنت خانگی (FTTH یا وای‌فای محله) کدام شرکت پایداری و قیمت منطقی‌تری دارد؟
ممنون از همراهی شما
```

---

## ۴. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **تفکیک کد تأییدشده از تأییدنشده؟** | تأیید | وضعیت نامطمئن `*211#` برای کورک به‌صراحت جدا شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-TEL` و `FQ-TEL`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
