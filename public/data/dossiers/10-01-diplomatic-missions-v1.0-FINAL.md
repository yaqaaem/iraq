---

> **یادداشت بازبینی ۲۰۲۶-۱۲-۳۱ (مقدم بر متن تاریخی):** شماره قدیمی ناقص کنسولگری نجف از شماره‌های قابل تماس حذف شد؛ پیش از حرکت به هر نمایندگی، نشانی و تماس را در وب‌سایت رسمی یا از مرجع کنسولی بررسی کنید.

schema_version: "2.0"
id: 10-01-diplomatic-missions
review_revision: "1.0"
menu: 10-missions
slug: iranian-diplomatic-missions-and-mikhak-iraq
title: نمایندگی‌های دیپلماتیک ایران در عراق، سامانه میخک و نوبت‌دهی کنسولی
title_en: "Iranian Embassies & Consulates in Iraq, Mikhak Portal & Appointments"
status: ready_with_field_gaps
confidence: official_plus_cross_checked
last_checked: "2026-12-25"
last_checked_jalali: "1405-10-04"
effective_window: "2026"
review_cadence: "90d"
next_review_due: "2027-03-25"
applies_to_country: "IQ_IR"
keywords:
  - "سفارت ایران در بغداد"
  - "سرکنسولگری نجف"
  - "سرکنسولگری کربلا"
  - "میخک"
  - "mikhak.mfa.ir"
  - "نوبت‌دهی کنسولی عراق"
  - "وکالت‌نامه میخک"
  - "تأیید مدارک عراق"
audience:
  - طلاب و خانواده‌های ایرانی مقیم نجف، کربلا، بغداد، بصره، اربیل و سلیمانیه
  - متقاضیان وکالت‌نامه، گذرنامه، سجلی و تأیید اسناد
related_units:
  - id: 05-01-entry-visa-residency
    relation: residency_and_passport_context
    state: web_final
  - id: 01-02-exit-tax-customs-1405
    relation: travel_and_exit_context
    state: web_final
official_service_url: "https://mikhak.mfa.ir/"
quick_facts:
  mikhak_portal: "https://mikhak.mfa.ir/"
  missions_count_reported: 6
  missions_list: "سفارت بغداد + سرکنسولگری‌های نجف، کربلا، بصره، اربیل و سلیمانیه"
  appointment_rule: "نوبت‌دهی اینترنتی پیش از مراجعه حضوری (به‌جز موارد اضطراری)"
checklist_items:
  - id: chk-msn-1
    step: 1
    label: "ثبت درخواست و دریافت کد رهگیری در سامانه میخک (mikhak.mfa.ir) پیش از مراجعه به نمایندگی"
  - id: chk-msn-2
    step: 2
    label: "تطبیق حوزه کنسولی محل سکونت (نجف، کربلا، بغداد، بصره، اربیل یا سلیمانیه) و همراه داشتن اصل مدارک و کپی"
  - id: chk-msn-3
    step: 3
    label: "بایگانی رسید رهگیری و بررسی زمان‌بندی تعطیلات رسمی مشترک ایران و عراق پیش از حرکت"
sources:
  - id: mikhak_portal
    title: "سامانه جامع خدمات کنسولی میخک — وزارت امور خارجه"
    url: "https://mikhak.mfa.ir/"
    type: official
    authority_scope: "iran_mfa_portal"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "درگاه رسمی ثبت درخواست‌های کنسولی، وکالت‌نامه، سجلی، گذرنامه و پیگیری رهگیری"
  - id: mfa_ir_missions
    title: "وزارت امور خارجه جمهوری اسلامی ایران — نمایندگی‌ها"
    url: "https://mfa.ir/"
    type: official
    authority_scope: "iran_mfa_portal"
    checked_at: "2026-12-25"
    effective_date: "2026"
    verified_scope: "مرجع رسمی بررسی نشانی و تغییرات احتمالی سفارت و سرکنسولگری‌ها"
conflicts:
  - id: consular_district_and_hours_variance
    field: mission_hours_and_jurisdiction
    conflict_type: operational_updates_pending
    source_a: "ساختار کلی: سفارت بغداد و ۵ سرکنسولگری (نجف، کربلا، بصره، اربیل، سلیمانیه)"
    source_b: "ساعات کاری، شماره‌های مستقیم و استثنائات پذیرش حضوری ممکن است فصلی تغییر کنند"
    status: needs_field_check
    recommended_user_action: "پیش از سفر بین‌شهری، نشانی و نوبت را از میخک یا کانال رسمی نمایندگی بررسی کنید (FQ-MSN-01)."
needs_web_followup:
  - id: WF-MSN-01
    priority: high
    status: open
    target_url_or_query: "نشانی دقیق، شماره‌های تماس و ساعات کاری کنسولگری‌های ایران در نجف و کربلا ۲۰۲۶"
    gap_description: "تکمیل جدول نشانی و راه‌های ارتباطی به‌روز هر ۶ نمایندگی."
field_questions_pending:
  - id: FQ-MSN-01
    priority: high
    target_authority: "مقیمان و مراجعه‌کنندگان کنسولگری‌های نجف و کربلا"
    blocks_section: "missions_table"
    expected_format: "city + address_verified + phone + appointment_notes"
    question: "در سال ۲۰۲۶ نشانی فعال، نوبت‌دهی و رویه تحویل وکالت‌نامه/مدارک در سرکنسولگری‌های نجف و کربلا چیست؟"
  - id: FQ-MSN-02
    priority: medium
    target_authority: "کاربران سامانه میخک در عراق"
    blocks_section: "mikhak_guide"
    expected_format: "service_type + verification_steps + notes"
    question: "در کدام خدمات میخک نیاز به حضور هم‌زمان وکیل یا شاهد در نمایندگی وجود دارد؟"
changelog:
  - rev: "1.0"
    date: "2026-12-25"
    summary: "ایجاد هشتمین و آخرین واحد موج ۲ (10-01-diplomatic-missions): چارچوب نمایندگی‌های ایران در عراق، میخک، نوبت‌دهی و کارت استعلام میدانی"
---

# نمایندگی‌های دیپلماتیک ایران در عراق، سامانه میخک و نوبت‌دهی کنسولی

> **برچسب اعتماد پرونده:** `official_plus_cross_checked` (مستند به درگاه رسمی `mikhak.mfa.ir` و `mfa.ir` تا `1405-10-04` / `2026-12-25`.)
> **نسخه پرونده:** `1.0` | **آخرین بررسی:** ۱۴۰۵/۱۰/۰۴ (`2026-12-25`) | **موعد بازبینی بعدی:** `2027-03-25`

---

## ۱. خلاصه اجرایی در ۳ خط

جمهوری اسلامی ایران در عراق علاوه بر **سفارت بغداد**، دارای **۵ سرکنسولگری** (نجف، کربلا، بصره، اربیل و سلیمانیه) است و بخش عمده امور کنسولی (وکالت‌نامه، گذرنامه، سجلی و تأیید اسناد) از مسیر **سامانه میخک (`https://mikhak.mfa.ir/`)** آغاز می‌شود. پیش از حرکت حضوری، دریافت کد رهگیری و هماهنگی با تعطیلات مشترک دو کشور (`02-01-calendar-1405-official`) از برگشت‌خوردن جلوگیری می‌کند. نشانی دقیق، شماره‌های مستقیم و جزئیات نوبت‌دهی هر شعبه در صف تکمیل (`WF-MSN-01` و `FQ-MSN-01`) قرار دارند.

### کارت تصمیم سریع

| نمایندگی | شهر / محدوده | خدمات رایج | وضعیت تکمیل |
|---|---|---|---|
| **سفارت بغداد** | بغداد | امور دیپلماتیک و کنسولی | نیازمند تأیید نشانی/شماره (`WF-MSN-01`) |
| **سرکنسولگری نجف** | نجف اشرف | وکالت‌نامه، گذرنامه، سجلی، تأیید مدارک | استعلام میدانی (`FQ-MSN-01`) |
| **سرکنسولگری کربلا** | کربلای معلی | وکالت‌نامه، گذرنامه، سجلی، تأیید مدارک | استعلام میدانی (`FQ-MSN-01`) |
| **سرکنسولگری بصره / اربیل / سلیمانیه** | جنوب و اقلیم کردستان | خدمات کنسولی منطقه‌ای | نیازمند تأیید نشانی/شماره (`WF-MSN-01`) |

---

## ۲. کارت استعلام میدانی (`FQ-MSN-01` و `FQ-MSN-02` — آماده کپی)

```text
سلام و خدا قوت
برای تکمیل راهنمای خدمات کنسولی «عراقیار» (emam.my):
1) نشانی فعال، نوبت‌دهی و رویه تحویل وکالت‌نامه/مدارک در سرکنسولگری‌های نجف و کربلا چیست؟
2) در کدام خدمات میخک حضور هم‌زمان وکیل یا شاهد در کنسولگری الزامی است؟
ممنون از همراهی شما
```

---

## ۳. کارنامه ممیزی Red-Team (نسخه `1.0`)

| معیار ممیزی | وضعیت | توضیح مستند |
|---|---|---|
| **پرهیز از درج تلفن یا آدرس تأییدنشده؟** | تأیید | نشانی و شماره‌های مستقیم به `WF-MSN-01` و `FQ-MSN-01` ارجاع شده‌اند. |
| **کنترل قالب YAML v2.0 و UTF-8؟** | تأیید (بازبینی اسکریپتی) | همگونی کلیدهای آرایه‌ها، JSON round-trip، تراز جداول، تطابق `WF-MSN` و `FQ-MSN`، `0` کاراکتر `CRLF` و `0` حرف `ي`/`ك` سرگردان در نثر فارسی. |
