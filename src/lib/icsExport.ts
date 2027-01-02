/**
 * RFC 5545 Calendar (.ics) Generator for IraqYar v7.0
 * Exports newcomer arrival milestones and document expiry reminders directly
 * into Google Calendar, Apple Calendar, or Android Calendar without any server.
 */

import type { CityId, DocumentReminder } from '../types/data';

export interface IcsEventInput {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  /** ISO date YYYY-MM-DD */
  dateIso: string;
  /** Optional alarm days before event (default: 1 day) */
  alarmDaysBefore?: number;
}

export function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatDateCompact(dateIso: string): string {
  return dateIso.replace(/-/g, '').slice(0, 8);
}

function addDaysIso(dateIso: string, days: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function generateIcsCalendar(events: IcsEventInput[], calName = 'عراقیار — یادآورها'): string {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//IraqYar//emam.my v7.0//FA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calName)}`,
  ];

  for (const ev of events) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.dateIso)) continue;
    const startCompact = formatDateCompact(ev.dateIso);
    const endCompact = formatDateCompact(addDaysIso(ev.dateIso, 1));
    const safeUid = ev.uid.replace(/[^a-zA-Z0-9._-]/g, '') || `ev-${startCompact}`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${safeUid}@emam.my`);
    lines.push(`DTSTAMP:${dtStamp}`);
    lines.push(`DTSTART;VALUE=DATE:${startCompact}`);
    lines.push(`DTEND;VALUE=DATE:${endCompact}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.summary)}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    const alarmDays = ev.alarmDaysBefore ?? 1;
    if (alarmDays > 0) {
      lines.push('BEGIN:VALARM');
      lines.push(`TRIGGER:-P${alarmDays}D`);
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${escapeIcsText(ev.summary)}`);
      lines.push('END:VALARM');
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function buildNewcomerMilestones(arrivalDateIso: string, city: CityId): IcsEventInput[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(arrivalDateIso)) return [];
  return [
    {
      uid: `newcomer-day1-${arrivalDateIso}`,
      dateIso: arrivalDateIso,
      summary: `روز ورود به ${city} — خرید سیم‌کارت و ثبت آدرس اقامت اولیه`,
      description: 'تهیه سیم‌کارت به نام خودتان (زین یا آسیاسل)، ذخیره کارت آدرس تاکسی عربی و بررسی نرخ روز دینار در emam.my',
      location: `${city}, Iraq`,
      alarmDaysBefore: 1,
    },
    {
      uid: `newcomer-day3-${arrivalDateIso}`,
      dateIso: addDaysIso(arrivalDateIso, 3),
      summary: `پیگیری آزمایش فحص الوافدین و مدارک اقامت (${city})`,
      description: 'بررسی مدارک لازم برای آزمایش پزشکی ورود (فحص الوافدین) و استعلام مراحل اقامت در عراقیار.',
      location: `${city}, Iraq`,
      alarmDaysBefore: 1,
    },
    {
      uid: `newcomer-day7-${arrivalDateIso}`,
      dateIso: addDaysIso(arrivalDateIso, 7),
      summary: `بررسی مهلت ویزای ورود و پیگیری مسکن / بطاقة السكن (${city})`,
      description: 'کنترل روزهای باقی‌مانده از ویزا، چک‌لیست تحویل خانه و پیگیری کارت سکن با مختار محله.',
      location: `${city}, Iraq`,
      alarmDaysBefore: 2,
    },
    {
      uid: `newcomer-day20-${arrivalDateIso}`,
      dateIso: addDaysIso(arrivalDateIso, 20),
      summary: `هشدار تمدید اقامت / ویزا پیش از اتمام ماه اول (${city})`,
      description: 'بررسی وضعیت پرونده اقامت برای جلوگیری از جریمه دیرکرد روزانه. جزئیات در emam.my',
      location: `${city}, Iraq`,
      alarmDaysBefore: 3,
    },
  ];
}

export function buildDocumentReminderEvents(reminders: DocumentReminder[]): IcsEventInput[] {
  const typeLabel: Record<DocumentReminder['docType'], string> = {
    passport: 'گذرنامه',
    residency: 'اقامت عراق',
    visa: 'ویزا',
    other: 'مدرک',
  };
  const events: IcsEventInput[] = [];
  for (const r of reminders) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.expiryDate)) continue;
    events.push({
      uid: `doc-exp-${r.id}`,
      dateIso: r.expiryDate,
      summary: `انقضای ${typeLabel[r.docType]} (${r.alias})`,
      description: r.note || 'یادآور ثبت‌شده در عراقیار (emam.my)',
      alarmDaysBefore: r.docType === 'passport' ? 30 : 7,
    });
  }
  return events;
}

export function downloadIcsFile(filename: string, icsContent: string): void {
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
