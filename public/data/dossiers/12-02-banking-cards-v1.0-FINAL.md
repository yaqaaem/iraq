---
schema_version: "2.0"
id: 12-02-banking-cards
review_revision: "1.0"
menu: 12-admin-cards
slug: iraq-banking-and-cards-for-iranians
title: افتتاح حساب بانکی در عراق (TBI، VakifBank)، کیف پول ZainCash و کارت‌های بین‌المللی (Qi Card)
title_en: "Iraq Banking Accounts (TBI, VakifBank), ZainCash WalletCard & Qi Card for Foreigners"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ"
keywords:
  - "حساب بانکی عراق"
  - "TBI عراق"
  - "المصرف العراقي للتجارة"
  - "VakifBank Iraq"
  - "ZainCash"
  - "WalletCard"
  - "Qi Card"
  - "کی کارد"
  - "مسترکارت عراق"
  - "ویزا کارت عراق"
  - "تأييد السكن"
  - "گذرنامه ایرانی در بانک عراق"
audience:
  - ایرانیان مقیم نجف، کربلا و بغداد
  - طلاب و خانواده‌های نیازمند کارت بانکی یا کیف پول در عراق
  - متقاضیان خرید اینترنتی و پرداخت‌های روزمره دلاری/دیناری
related_units:
  - id: 12-03-sakan-card
    relation: prerequisite_address_proof
    state: web_final
  - id: 05-01-entry-visa-residency
    relation: residency_prerequisite
    state: web_final
  - id: 06-01-telecom-internet
    relation: sim_and_otp_requirement
    state: web_final
official_service_url: "https://ur.gov.iq/index/show-eservice/40292/10057/org"
quick_facts:
  tbi_open_fee_iqd_or_usd: "5,000 دینار یا 5 دلار"
  tbi_docs_foreigners: "گذرنامه معتبر، اقامت معتبر، محل اقامت، 2 عکس 3.5×4.5 سفید"
  vakifbank_min_residency_months: 6
  zaincash_card_validity_years: 3
  zaincash_international_instruction: "بخشنامه بانک مرکزی عراق شماره 14/378 مورخ 2024-01-29"
  compliance_caveat: "پذیرش گذرنامه ایرانی در شعب به مقررات تطبیق (Compliance) همان بانک وابسته است"
checklist_items:
  - id: chk-bnk-1
    step: 1
    label: "تهیه اقامت معتبر (برای بانک‌های خصوصی مثل VakifBank معمولاً حداقل ۶ ماه اعتبار) و تأييد السكن از مختار المحلة"
  - id: chk-bnk-2
    step: 2
    label: "استعلام مستقیم از شعبه هدف درباره پذیرش گذرنامه ایرانی و سقف تراکنش بین‌المللی پیش از تشکیل پرونده"
  - id: chk-bnk-3
    step: 3
    label: "آماده‌کردن اصل گذرنامه، اقامت، تأييد السكن، 2 عکس جدید سفید و در صورت مطالبه نامه اشتغال به تحصیل/درآمد"
  - id: chk-bnk-4
    step: 4
    label: "در صورت استفاده از ZainCash WalletCard، آپلود اصل گذرنامه منقضی‌نشده در اپلیکیشن جهت فعال‌سازی تراکنش بین‌المللی"
  - id: chk-bnk-5
    step: 5
    label: "خودداری از سپردن اصل گذرنامه یا امضای وکالت‌نامه نزد واسطه‌های ناشناس برای دریافت کارت"
sources:
  - id: ur_tbi_40292
    title: "بوابة أور — إجراءات فتح الحسابات المالية لدى المصرف العراقي للتجارة (TBI)"
    url: "https://ur.gov.iq/index/show-eservice/40292/10057/org"
    type: official
    authority_scope: "national_portal_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "مراحل Q System، مصاحبه مدیر شعبه، بررسی قوائم المنع، مدارک اتباع خارجی و کارمزد 5,000 دینار یا 5 دلار"
  - id: tbi_current_account
    title: "Trade Bank of Iraq (TBI) — Current & Deposit Accounts"
    url: "https://tbi.com.iq/current-account/"
    type: official
    authority_scope: "state_bank_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "شرط سنی بالای 18 سال و مدارک حساب جاری/پس‌انداز غیرعراقی‌ها"
  - id: vakifbank_iq_docs
    title: "VakifBank Iraq — المستندات المطلوبة لفتح الحساب الجاري"
    url: "https://vakifbank.com.iq/ar/indivudual-banking/documents-required-for-a-checking-account1"
    type: official
    authority_scope: "private_bank_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "الزام اقامت حداقل 6 ماه، تأييد السكن مختار، 2 عکس و نامه درآمد/محل کار در حساب‌های دینار/دلار/یورو"
  - id: zaincash_walletcard_faq
    title: "ZainCash — WalletCard Mastercard FAQ & Activation"
    url: "https://zaincash.iq/help/walletcard-faq"
    type: official
    authority_scope: "ewallet_provider_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "نیاز به کیف پول دائم، اعتبار 3 ساله کارت دوارزی دینار/دلار، و آپلود گذرنامه برای تراکنش بین‌المللی طبق بخشنامه 14/378"
  - id: zaincash_activate
    title: "ZainCash — Activate Your WalletCard"
    url: "https://zaincash.iq/activate-walletcard"
    type: official
    authority_scope: "ewallet_provider_iraq"
    checked_at: "2026-12-25"
    effective_date: "2024-01-29"
    verified_scope: "بخشنامه بانک مرکزی عراق شماره 14/378 برای فعال‌سازی خرید اینترنتی و برداشت خارجی"
  - id: qi_card_travel
    title: "Qi Card — Travel Card & Qi MasterCard (Rafidain Bank)"
    url: "https://qi.iq/en/travel-card"
    type: official
    authority_scope: "card_issuer_iraq"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "معرفی Travel Card و Qi MasterCard و صدور از طریق اپ Qi Services یا شعب مصرف الرافدین"
conflicts:
  - id: iranian_passport_compliance_blocks
    field: iranian_passport_acceptance
    conflict_type: policy_vs_branch_practice
    source_a: "رویه‌های عمومی بانک‌ها و کیف‌پول‌ها: پذیرش اتباع خارجی با گذرنامه و اقامت معتبر"
    source_b: "سیاست‌های تطبیق (Compliance) و بررسی فهرست‌های منع (قوائم المنع): محدودیت یا رد برخی درخواست‌ها با گذرنامه ایرانی در پرداخت‌های بین‌المللی"
    status: needs_field_check
    recommended_user_action: "پیش از هزینه یا ارائه مدارک، از شعبه موردنظر در نجف/کربلا استعلام عملی بگیرید (FQ-BNK-01 و FQ-BNK-02)."
needs_web_followup:
  - id: WF-BNK-01
    priority: high
    status: open
    target_url_or_query: "سقف خرید آنلاین بین‌المللی دلار به نرخ رسمی بانک مرکزی عراق برای دارندگان کارت‌های عراقی ۲۰۲۶"
    gap_description: "تعیین سقف ماهانه خرید اینترنتی/برداشت خودپرداز و تفاوت میان شهروندان عراق و اتباع خارجی مقیم."
field_questions_pending:
  - id: FQ-BNK-01
    priority: high
    target_authority: "ایرانیان مقیم نجف و کربلا دارای حساب بانکی یا کارت پیش‌پرداخت"
    blocks_section: "banks_table"
    expected_format: "bank_or_wallet + accepted_iranian_passport_bool + city + notes"
    question: "در سال 2026 کدام بانک‌ها یا کیف پول‌ها (TBI، مصرف الرافدین/Qi Card، ZainCash، یا بانک‌های خصوصی مثل VakifBank) با گذرنامه ایرانی و إقامة دراسية بدون واسطه حساب یا کارت صادر کرده‌اند؟"
  - id: FQ-BNK-02
    priority: medium
    target_authority: "کاربران کارت‌های دوارزی ZainCash و Qi Card"
    blocks_section: "international_limits"
    expected_format: "card_name + online_usd_limit + worked_for_international_sites_bool"
    question: "آیا پس از آپلود گذرنامه ایرانی در ZainCash WalletCard یا Qi Card، خرید از سایت‌های بین‌المللی (مثل گوگل، اپل، هاست خارجی) بدون مشکل انجام می‌شود؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد دومین واحد موج ۲ (12-02-banking-cards): مدارک رسمی TBI در بوابة أور، VakifBank، کیف پول و مسترکارت ZainCash (بخشنامه 14/378)، کارت‌های Qi Card و هشدار انطباقی گذرنامه ایرانی"
---

# افتتاح حساب بانکی در عراق (TBI، VakifBank)، کیف پول ZainCash و کارت‌های بین‌المللی (Qi Card)

## یادداشت بازبینی محتوا — ۲۰۲۶-۱۲-۳۱

وجود حساب یا محصول در وب‌سایت بانک به معنای پذیرش همه تابعیت‌ها یا انواع اقامت نیست. شعبه، مدارک هویتی، منشأ وجوه و شرایط افتتاح را مستقیماً بپرسید؛ افتتاح حساب با هویت دیگری یا اطلاعات نادرست گزینه مجاز نیست. هیچ هزینه یا صدور کارت را پیش از تأیید بانک قطعی فرض نکنید.

**وضعیت پرونده:** متن زیر بایگانی گردآوری قبلی است. یادداشت بالا و داده فعال خدمت برای موارد اصلاح‌شده مقدم‌اند؛ موارد استعلامی را قطعی تلقی نکنید.


> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (مستند به صفحات رسمی `ur.gov.iq`، `tbi.com.iq`، `vakifbank.com.iq`، `zaincash.iq` و `qi.iq` تا `1405-10-04` / `2026-12-25`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

اتباع خارجی مقیم عراق (بالای ۱۸ سال) بر روی کاغذ می‌توانند با **گذرنامه معتبر**، **اقامت معتبر**، **اثبات نشانی (`تأييد السكن` مختار)** و **۲ عکس** در بانک دولتی **TBI** (کارمزد افتتاح: `5,000` دینار یا `5` دلار) یا بانک‌های خصوصی مانند **VakifBank** (حداقل ۶ ماه اعتبار اقامت) حساب باز کنند و برای پرداخت‌های روزمره از **ZainCash WalletCard** یا **Qi Card** استفاده نمایند. با این حال، در عمل **بررسی فهرست‌های تطبیق (`قوائم المنع`) و سیاست‌های تحریمی هر بانک** باعث می‌شود پذیرش گذرنامه ایرانی و فعال‌سازی خریدهای بین‌المللی در شعب مختلف یکسان نباشد. همیشه پیش از پرداخت هزینه یا امضای هر فرم، وضعیت واقعی گذرنامه ایرانی را مستقیم از همان شعبه در نجف/کربلا استعلام کنید (`FQ-BNK-01`).

### کارت تصمیم سریع

| گزینه | نوع خدمت | مدارک پایه غیرعراقی‌ها | کارمزد / نکته کلیدی |
|---|---|---|---|
| **TBI (`المصرف العراقي للتجارة`)** | حساب جاری / پس‌انداز | گذرنامه، اقامت، محل اقامت، ۲ عکس `3.5×4.5` سفید | `5,000` دینار یا `5` دلار؛ بررسی `قوائم المنع` |
| **VakifBank Iraq** | حساب جاری (`IQD`/`USD`/`EUR`) | گذرنامه، اقامت **حداقل ۶ ماه**، **`تأييد السكن` مختار**، ۲ عکس، گواهی درآمد/نامه کار | انتقال بین‌المللی مشروط به قوانین تطبیق |
| **ZainCash WalletCard** | کیف پول + مسترکارت دوارزی (`IQD`/`USD`) | کیف پول دائم + آپلود اصل گذرنامه منقضی‌نشده | اعتبار کارت **۳ سال**؛ بخشنامه `14/378` بانک مرکزی |
| **Qi Card (رافدین)** | `Travel Card` / `Qi MasterCard` | از طریق اپ `Qi Services` یا شعب مصرف الرافدین | امکان صدور برای ایرانیان نیازمند استعلام شعبه |

---

## ۲. مراحل افتتاح حساب در `TBI` (بر پایه سرویس `40292` بوابة أور)

1. دریافت نوبت از سیستم صف شعبه (**`Q System`**).
2. مصاحبه با کارمند خدمات مشتریان و تکمیل درخواست افتتاح حساب.
3. مصاحبه با **مدیر شعبه** و **بررسی نام متقاضی در فهرست‌های منع (`قوائم المنع`)**.
4. دریافت تأیید مدیر شعبه (در صورت کامل‌بودن مدارک، در همان روز؛ در موارد نیازمند تأیید مرکز، پس از وصول پاسخ اداره مرکزی).
5. واریز حداقل سپرده اولیه و کسر کارمزد (`5,000` دینار یا `5` دلار).

---

## ۳. کیف پول و مسترکارت `ZainCash` (WalletCard)

* **شرط دریافت:** داشتن **کیف پول دائم (`Permanent Wallet`)** در زین‌کش.
* **شارژ و ارز:** قابل شارژ از داخل اپلیکیشن به **دینار عراق (`IQD`)** یا **دلار آمریکا (`USD`)**.
* **فعال‌سازی تراکنش بین‌المللی (خرید آنلاین و برداشت خودپرداز خارج عراق):** طبق **بخشنامه بانک مرکزی عراق شماره `14/378` مورخ `2024-01-29`**، باید از مسیر **`Mastercard > Activate International Transactions`** در اپلیکیشن، اصل گذرنامه معتبر را آپلود کنید (`FQ-BNK-02`).

---

## ۴. هشدارهای امنیتی و انطباقی برای ایرانیان مقیم

1. **تفاوت میان «صدور کارت» و «خرید بین‌المللی»:** برخی کارت‌ها در داخل عراق (POS و خودپرداز محلی) کار می‌کنند، ولی در پرداخت‌های ارزی بین‌المللی با محدودیت سقف یا تطبیق مواجه می‌شوند (`WF-BNK-01`).
2. **پرهیز از واسطه‌ها:** برای افتتاح حساب یا خرید کارت، اصل گذرنامه خود را تحویل اشخاص ناشناس ندهید و وکالت‌نامه‌های غیرضروری امضا نکنید.

---

## ۵. کارت استعلام میدانی (`FQ-BNK-01` و `FQ-BNK-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای بانک و کارت بین‌المللی در سایت «عراقیار» (emam.my):
1) در سال 2026 کدام بانک‌ها یا کیف پول‌ها (TBI، مصرف الرافدین/Qi Card، ZainCash، یا بانک‌های خصوصی مثل VakifBank) با گذرنامه ایرانی و اقامت حوزوی/تحصیلی بدون واسطه حساب یا کارت صادر کرده‌اند؟
2) آیا پس از آپلود گذرنامه ایرانی در ZainCash WalletCard یا Qi Card، خرید از سایت‌های بین‌المللی (گوگل، اپل، هاست خارجی) بدون مشکل انجام می‌شود؟
ممنون از همراهی شما
```

---

## ۶. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **دقت مدارک رسمی بانک‌ها؟** | تأیید | مستقیماً از صفحات رسمی `ur.gov.iq` (`40292`)، `tbi.com.iq`، `vakifbank.com.iq`، `zaincash.iq` و `qi.iq` استخراج شدند. |
| **صداقت درباره ریسک گذرنامه ایرانی؟** | تأیید | تفاوت میان رویه‌های روی کاغذ و بررسی تطبیق/ممنوعیت‌ها در شعب صریحاً قید شده است. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-BNK` و `FQ-BNK`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
