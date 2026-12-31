import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Briefcase,
  Calendar,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Trash2,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { useToast } from '../../components/Toast';
import { buildOccasionIcs } from '../../lib/iraqV3Extras';
import { formatFaNumber } from '../../lib/text';
import {
  ACADEMIC_CALLS_SAMPLE,
  COLLABORATION_OPPORTUNITIES,
  CULTURAL_EVENTS_SAMPLE,
  HAWZA_LESSONS_CATALOG,
  PERSIAN_SERVICES_AND_REPAIRS,
} from '../../lib/v5Data';
import type { CityId, LoadedDataset } from '../../types/data';

export type HawzaCultureToolId = 16 | 20 | 21 | 22 | 47 | 48;

interface HawzaAndCultureSuitePageProps {
  toolId: HawzaCultureToolId;
  city: CityId;
  dataset: LoadedDataset;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

interface PersonalEvent {
  id: string;
  title: string;
  isoDate: string;
  note: string;
}

interface MubahathaSlot {
  id: string;
  subject: string;
  partner: string;
  days: string;
  time: string;
}

interface BookLoanEntry {
  id: string;
  bookTitle: string;
  person: string;
  kind: 'امانت داده‌ام' | 'امانت گرفته‌ام' | 'برای تبادل/اهدا';
  date: string;
}

const PERSONAL_EVENTS_KEY = 'iraqyar_personal_events_v5';
const MUBAHATHA_KEY = 'iraqyar_mubahatha_v5';
const BOOK_YAR_KEY = 'iraqyar_bookyar_v5';

export const HawzaAndCultureSuitePage: React.FC<HawzaAndCultureSuitePageProps> = ({
  toolId,
  city,
  dataset,
  isBookmarked,
  onToggleBookmark,
  onNavigate,
  onBack,
}) => {
  const { showToast } = useToast();

  // Tool #16: Cultural & Personal Events Calendar + .ics export
  const [personalEvents, setPersonalEvents] = useState<PersonalEvent[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(PERSONAL_EVENTS_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evNote, setEvNote] = useState('');
  useEffect(() => {
    try {
      localStorage.setItem(PERSONAL_EVENTS_KEY, JSON.stringify(personalEvents));
    } catch {
      // ignore
    }
  }, [personalEvents]);

  const downloadIcs = (title: string, isoDate: string, note: string) => {
    const ics = buildOccasionIcs(title, isoDate, note);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-event-${isoDate}.ics`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('فایل تقویم (.ics) آماده افزودن به گوشی دانلود شد.');
  };

  // Tool #20: Hawza Lessons Filter
  const [lessonLevel, setLessonLevel] = useState<string>('همه');

  // Tool #21: Libraries & Academic Calls
  const seminaryLibraries = useMemo(
    () => (dataset.directory?.items ?? []).filter((d) => d.itemNumber === 30),
    [dataset.directory]
  );

  // Tool #22: Mubahatha Planner & Research Footnote Builder
  const [slots, setSlots] = useState<MubahathaSlot[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(MUBAHATHA_KEY) || 'null');
      if (Array.isArray(raw)) return raw;
    } catch {
      // ignore
    }
    return [
      { id: 'm1', subject: 'مباحثه مکاسب / خارج فقه', partner: 'هم‌مباحثه', days: 'شنبه تا چهارشنبه', time: '۱۱:۰۰' },
    ];
  });
  const [mSubject, setMSubject] = useState('');
  const [mPartner, setMPartner] = useState('');
  const [mTime, setMTime] = useState('۱۰:۳۰');
  const [citeAuthor, setCiteAuthor] = useState('شیخ انصاری، مرتضی');
  const [citeBook, setCiteBook] = useState('فرائد الأصول');
  const [citeVol, setCiteVol] = useState('۱');
  const [citePage, setCitePage] = useState('۱۲۰');
  const [citePub, setCitePub] = useState('مجمع الفکر الإسلامی، قم');
  useEffect(() => {
    try {
      localStorage.setItem(MUBAHATHA_KEY, JSON.stringify(slots));
    } catch {
      // ignore
    }
  }, [slots]);

  const formattedFootnote = `${citeAuthor}، ${citeBook}، ج ${citeVol}، ص ${citePage}، ${citePub}.`;

  // Tool #47: Persian-speaking services & Home Repair
  const [serviceCity, setServiceCity] = useState<string>('همه');

  // Tool #48: Book-Yar + Teaching/Collaboration Opportunities
  const [bookTab, setBookTab] = useState<'books' | 'collab'>('books');
  const [bookLoans, setBookLoans] = useState<BookLoanEntry[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(BOOK_YAR_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch {
      return [];
    }
  });
  const [bookTitle, setBookTitle] = useState('');
  const [bookPerson, setBookPerson] = useState('');
  const [bookKind, setBookKind] = useState<BookLoanEntry['kind']>('امانت داده‌ام');
  useEffect(() => {
    try {
      localStorage.setItem(BOOK_YAR_KEY, JSON.stringify(bookLoans));
    } catch {
      // ignore
    }
  }, [bookLoans]);

  const meta: Record<HawzaCultureToolId, { title: string; subtitle: string }> = {
    16: {
      title: 'تقویم رویدادهای فرهنگی، حوزوی و مناسبت‌های شخصی',
      subtitle: 'مشاهده رویدادهای فصلی عراق و ثبت مناسبت‌های شخصی با خروجی مستقیم تقویم گوشی (.ics).',
    },
    20: {
      title: 'تقویم آموزشی و جست‌وجوی دروس حوزه علمیه نجف',
      subtitle: 'دسته‌بندی سطوح دروس خارج، سطوح عالی و مقدمات به همراه پیوند تابلوی زنده تعطیلی دروس.',
    },
    21: {
      title: 'کتابخانه‌های تخصصی نجف و فراخوان‌های علمی',
      subtitle: 'فهرست مراکز کتابخانه‌ای، جشنواره‌های علمی عتبات و دوره‌های پژوهشی با وضعیت بررسی.',
    },
    22: {
      title: 'برنامه‌ریز مباحثه و ارجاع‌ساز (پاورقی‌ساز) پژوهشی طلاب',
      subtitle: 'ثبت محلی برنامه هفتگی مباحثه و ساخت استاندارد پاورقی کتب حوزوی و فقهی با یک کلیک.',
    },
    47: {
      title: 'دایرکتوری خدمات فارسی‌زبان و تعمیرات منزل در عراق',
      subtitle: 'راهنمای خدمات کولر، برق، تصفیه آب، مسکن و اصطلاحات عربی مورد نیاز هنگام تماس با تعمیرکار.',
    },
    48: {
      title: 'کتاب‌یار، امانت کتاب طلاب و فرصت‌های تدریس و همکاری',
      subtitle: 'مدیریت کتاب‌های امانی/تبادلی و ضوابط شفاف همکاری در تدریس، پژوهش و ترجمه در عراق.',
    },
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={meta[toolId].title}
        subtitle={meta[toolId].subtitle}
        isBookmarked={isBookmarked}
        onToggleBookmark={onToggleBookmark}
        onBack={onBack}
      />

      {/* TOOL #16: CULTURAL & PERSONAL CALENDAR */}
      {toolId === 16 && (
        <div className="space-y-5">
          <section className="jk-card p-5 space-y-3">
            <h2 className="text-sm font-black flex items-center gap-2">
              <Calendar className="size-4 text-[var(--accent)]" />
              <span>افزودن رویداد یا یادآور شخصی (ذخیره محلی + خروجی .ics)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={evTitle}
                onChange={(e) => setEvTitle(e.target.value)}
                placeholder="عنوان رویداد (مثلاً امتحان شفاهی / تمدید اجاره)"
                className="jk-field min-h-[40px] px-3 text-xs sm:col-span-2"
              />
              <input
                type="date"
                dir="ltr"
                value={evDate}
                onChange={(e) => setEvDate(e.target.value)}
                className="jk-field min-h-[40px] px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!evTitle.trim()) {
                    showToast('عنوان رویداد را وارد کنید.');
                    return;
                  }
                  setPersonalEvents((prev) => [
                    { id: `pe-${Date.now()}`, title: evTitle.trim(), isoDate: evDate, note: evNote.trim() },
                    ...prev,
                  ]);
                  setEvTitle('');
                  setEvNote('');
                }}
                className="jk-btn jk-btn-gold !min-h-[40px] !text-xs"
              >
                <Plus className="size-3.5" />
                <span>ثبت رویداد</span>
              </button>
            </div>
            {personalEvents.length > 0 && (
              <div className="divide-y divide-[var(--line-soft)] pt-2">
                {personalEvents.map((ev) => (
                  <div key={ev.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-black">{ev.title}</span>{' '}
                      <span className="font-mono text-[var(--ink-3)]" dir="ltr">({ev.isoDate})</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadIcs(ev.title, ev.isoDate, ev.note)}
                        className="jk-btn !min-h-[32px] !text-xs"
                      >
                        <Download className="size-3.5" />
                        <span>.ics</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPersonalEvents((p) => p.filter((x) => x.id !== ev.id))}
                        aria-label="حذف رویداد"
                        className="text-rose-700 p-1.5 cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {CULTURAL_EVENTS_SAMPLE.map((ev) => (
              <div key={ev.id} className="jk-card p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[var(--ink-3)]">{ev.category} · {ev.city}</span>
                  <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                    {ev.dateHint}
                  </span>
                </div>
                <h3 className="text-sm font-black">{ev.title}</h3>
                <p className="text-xs text-[var(--ink-2)] leading-relaxed">{ev.description}</p>
              </div>
            ))}
          </section>
        </div>
      )}

      {/* TOOL #20: HAWZA LESSONS CATALOG */}
      {toolId === 20 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['همه', 'خارج فقه', 'خارج اصول', 'سطح عالی', 'مقدمات و ادبیات'].map((lv) => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setLessonLevel(lv)}
                  className={`jk-chip !min-h-[36px] !text-xs ${lessonLevel === lv ? 'jk-chip-on' : ''}`}
                >
                  {lv}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/17')}
              className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
            >
              تابلوی زنده تعطیلی دروس نجف ←
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {HAWZA_LESSONS_CATALOG.filter((l) => lessonLevel === 'همه' || l.level === lessonLevel).map(
              (l) => (
                <div key={l.id} className="jk-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[11px] font-black">
                      {l.level} · زبان {l.language}
                    </span>
                    <span className="text-[11px] text-amber-700 dark:text-amber-300 font-bold">استعلام فصلی</span>
                  </div>
                  <h3 className="text-sm font-black">{l.subject}</h3>
                  <div className="text-xs text-[var(--ink-2)]"><strong>مکان معمول:</strong> {l.location}</div>
                  <div className="text-xs text-[var(--ink-3)]">{l.scheduleHint}</div>
                </div>
              )
            )}
          </div>
          <div className="jk-card p-4 text-xs text-[var(--ink-2)] flex flex-wrap items-center justify-between gap-2">
            <span>برای ثبت یا مشاهده زمان دقیق حلقه‌های درس و مباحثه جدید، تابلوی تعاملی طلاب را ببینید:</span>
            <button
              type="button"
              onClick={() => onNavigate('#/community/talabeh')}
              className="jk-btn !min-h-[34px] !text-xs"
            >
              سامانه اعلامیه‌های طلاب ←
            </button>
          </div>
        </div>
      )}

      {/* TOOL #21: LIBRARIES & ACADEMIC CALLS */}
      {toolId === 21 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ACADEMIC_CALLS_SAMPLE.map((call) => (
              <div key={call.id} className="jk-card p-4 space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                    {call.category} · {call.city}
                  </span>
                  <h3 className="text-sm font-black leading-snug">{call.title}</h3>
                  <div className="text-xs text-[var(--ink-2)]">{call.organizer}</div>
                  <div className="text-xs text-[var(--ink-3)]">{call.deadlineHint}</div>
                </div>
                <a
                  href={call.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="jk-btn !min-h-[34px] !text-xs w-fit"
                >
                  <ExternalLink className="size-3.5" />
                  <span>درگاه رسمی مرجع</span>
                </a>
              </div>
            ))}
          </div>

          {seminaryLibraries.length > 0 && (
            <section className="jk-card p-5 space-y-3">
              <h3 className="text-sm font-black flex items-center gap-2">
                <BookOpen className="size-4 text-[var(--accent)]" />
                <span>حوزه‌ها و مراکز علمی ثبت‌شده در عراقیار</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {seminaryLibraries.map((item) => (
                  <div key={item.id} className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3 space-y-1">
                    <div className="font-black">{item.title} ({item.city})</div>
                    <div className="text-[var(--ink-2)]">{item.scope}</div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TOOL #22: MUBAHATHA PLANNER & FOOTNOTE BUILDER */}
      {toolId === 22 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <section className="jk-card p-5 space-y-4">
            <h2 className="text-sm font-black">برنامه‌ریز هفتگی مباحثه و مطالعه</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={mSubject}
                onChange={(e) => setMSubject(e.target.value)}
                placeholder="موضوع درس (مثلاً کفایه)"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <input
                type="text"
                value={mPartner}
                onChange={(e) => setMPartner(e.target.value)}
                placeholder="نام هم‌مباحثه"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  dir="ltr"
                  value={mTime}
                  onChange={(e) => setMTime(e.target.value)}
                  className="jk-field w-20 min-h-[38px] px-2 text-xs text-center font-bold"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!mSubject.trim()) return;
                    setSlots((p) => [
                      {
                        id: `ms-${Date.now()}`,
                        subject: mSubject.trim(),
                        partner: mPartner.trim() || 'انفرادی',
                        days: 'شنبه تا چهارشنبه',
                        time: mTime,
                      },
                      ...p,
                    ]);
                    setMSubject('');
                    setMPartner('');
                  }}
                  className="jk-btn jk-btn-primary !min-h-[38px] flex-1 !text-xs"
                >
                  <Plus className="size-3.5" />
                  <span>افزودن</span>
                </button>
              </div>
            </div>
            <div className="divide-y divide-[var(--line-soft)]">
              {slots.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-black">{s.subject}</div>
                    <div className="text-[var(--ink-3)]">هم‌مباحثه: {s.partner} · {s.days} ساعت {s.time}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSlots((p) => p.filter((x) => x.id !== s.id))}
                    aria-label="حذف"
                    className="text-rose-700 p-1 cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="jk-card p-5 space-y-3">
            <h2 className="text-sm font-black">پاورقی‌ساز و ارجاع‌ساز استاندارد حوزوی</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={citeAuthor}
                onChange={(e) => setCiteAuthor(e.target.value)}
                placeholder="مؤلف"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <input
                type="text"
                value={citeBook}
                onChange={(e) => setCiteBook(e.target.value)}
                placeholder="عنوان کتاب"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <input
                type="text"
                value={citeVol}
                onChange={(e) => setCiteVol(e.target.value)}
                placeholder="جلد"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <input
                type="text"
                value={citePage}
                onChange={(e) => setCitePage(e.target.value)}
                placeholder="صفحه"
                className="jk-field min-h-[38px] px-2.5 text-xs"
              />
              <input
                type="text"
                value={citePub}
                onChange={(e) => setCitePub(e.target.value)}
                placeholder="ناشر و شهر"
                className="jk-field min-h-[38px] px-2.5 text-xs sm:col-span-2"
              />
            </div>
            <div className="rounded-xl bg-[var(--paper-2)] border border-[var(--edge)] p-3 text-xs font-bold leading-relaxed">
              {formattedFootnote}
            </div>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(formattedFootnote);
                showToast('متن پاورقی کپی شد.');
              }}
              className="jk-btn jk-btn-gold !min-h-[38px] !text-xs"
            >
              <Copy className="size-3.5" />
              <span>کپی ارجاع آماده</span>
            </button>
          </section>
        </div>
      )}

      {/* TOOL #47: PERSIAN-SPEAKING SERVICES & HOME REPAIR */}
      {toolId === 47 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {['همه', 'نجف', 'کربلا', 'بغداد', 'کاظمین'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setServiceCity(c)}
                  className={`jk-chip !min-h-[34px] !text-xs ${serviceCity === c ? 'jk-chip-on' : ''}`}
                >
                  {c}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('#/community/needs')}
              className="jk-btn jk-btn-gold !min-h-[36px] !text-xs"
            >
              ثبت معرفی خدمت یا نیازمندی ←
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PERSIAN_SERVICES_AND_REPAIRS.filter((s) => serviceCity === 'همه' || s.city === serviceCity).map(
              (s) => (
                <div key={s.id} className="jk-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-[var(--ink-3)] flex items-center gap-1">
                      <Wrench className="size-3.5" />
                      <span>{s.category}</span>
                    </span>
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                      {s.city}
                    </span>
                  </div>
                  <h3 className="text-sm font-black">{s.title}</h3>
                  <p className="text-xs text-[var(--ink-2)]">{s.scope}</p>
                  <div className="rounded-lg bg-[var(--paper-2)] px-3 py-2 text-xs">
                    <span className="text-[var(--ink-3)]">عبارت عربی جست‌وجو/تماس: </span>
                    <strong className="text-emerald-800 dark:text-emerald-300">{s.arabicRepairTerm}</strong>
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-300">{s.caution}</div>
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* TOOL #48: BOOK-YAR & TEACHING/COLLABORATION OPPORTUNITIES */}
      {toolId === 48 && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBookTab('books')}
              className={`jk-chip !min-h-[40px] ${bookTab === 'books' ? 'jk-chip-on' : ''}`}
            >
              <BookMarked className="size-4" />
              <span>کتاب‌یار و دفتر امانت کتاب ({formatFaNumber(bookLoans.length)})</span>
            </button>
            <button
              type="button"
              onClick={() => setBookTab('collab')}
              className={`jk-chip !min-h-[40px] ${bookTab === 'collab' ? 'jk-chip-on' : ''}`}
            >
              <Briefcase className="size-4" />
              <span>فرصت‌های همکاری، تدریس و پژوهش</span>
            </button>
          </div>

          {bookTab === 'books' ? (
            <div className="space-y-4">
              <section className="jk-card p-5 space-y-3">
                <h2 className="text-sm font-black">ثبت کتاب امانی یا تبادلی (ذخیره محلی در مرورگر)</h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    placeholder="نام کتاب و جلد (مثلاً کفایه ج۱)"
                    className="jk-field min-h-[40px] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={bookPerson}
                    onChange={(e) => setBookPerson(e.target.value)}
                    placeholder="نام دوست یا کتابخانه"
                    className="jk-field min-h-[40px] px-3 text-xs"
                  />
                  <select
                    value={bookKind}
                    onChange={(e) => setBookKind(e.target.value as BookLoanEntry['kind'])}
                    className="jk-field min-h-[40px] px-2.5 text-xs font-bold"
                  >
                    <option value="امانت داده‌ام">امانت داده‌ام</option>
                    <option value="امانت گرفته‌ام">امانت گرفته‌ام</option>
                    <option value="برای تبادل/اهدا">برای تبادل/اهدا</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!bookTitle.trim()) return;
                      setBookLoans((p) => [
                        {
                          id: `bk-${Date.now()}`,
                          bookTitle: bookTitle.trim(),
                          person: bookPerson.trim() || '---',
                          kind: bookKind,
                          date: new Date().toISOString().slice(0, 10),
                        },
                        ...p,
                      ]);
                      setBookTitle('');
                      setBookPerson('');
                    }}
                    className="jk-btn jk-btn-primary !min-h-[40px] !text-xs"
                  >
                    <Plus className="size-3.5" />
                    <span>ثبت در کتاب‌یار</span>
                  </button>
                </div>

                {bookLoans.length === 0 ? (
                  <p className="text-xs text-[var(--ink-3)] pt-2">
                    هنوز کتابی ثبت نکرده‌اید. کتاب‌هایی که به دوستان امانت می‌دهید یا می‌گیرید اینجا ثبت کنید تا فراموش نشوند.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--line-soft)] pt-2">
                    {bookLoans.map((bk) => (
                      <div key={bk.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-black">{bk.bookTitle}</span> — {bk.person}{' '}
                          <span className="rounded bg-[var(--paper-2)] px-1.5 py-0.5 text-[10.5px] font-bold">
                            {bk.kind}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setBookLoans((p) => p.filter((x) => x.id !== bk.id))}
                          aria-label="حذف کتاب"
                          className="text-rose-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('#/community/kindness')}
                  className="jk-btn jk-btn-gold !min-h-[38px] !text-xs"
                >
                  اهدای کتاب رایگان در دیوار مهربانی ({city}) ←
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('#/community/needs')}
                  className="jk-btn !min-h-[38px] !text-xs"
                >
                  آگهی خرید/فروش کتاب دست‌دوم ←
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {COLLABORATION_OPPORTUNITIES.map((co) => (
                <div key={co.id} className="jk-card p-4 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 text-[10.5px] font-bold">
                      {co.field} · {co.city} ({co.mode})
                    </span>
                    <h3 className="text-sm font-black leading-snug">{co.title}</h3>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">
                      <strong>ضوابط انتشار:</strong> {co.criteria}
                    </p>
                  </div>
                  <div className="text-[11.5px] font-bold text-emerald-800 dark:text-emerald-300">
                    {co.nextAction}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
