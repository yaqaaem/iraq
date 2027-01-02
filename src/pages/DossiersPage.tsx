import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  Link2,
  Printer,
  Search,
  Type,
} from 'lucide-react';
import { MarkdownRenderer, parseMarkdownToBlocks } from '../components/MarkdownRenderer';
import { ACTIVE_ITEMS } from '../data/catalog';
import {
  loadDossierMarkdown,
  loadDossiersIndex,
  loadWave1Sources,
  stripYamlFrontmatter,
  type DossierIndexFile,
  type DossierUnit,
  type Wave1SourcesFile,
} from '../lib/dossiers';
import { isSafeHttpUrl, normalizeSearchText } from '../lib/text';

interface DossiersPageProps {
  dossierId?: string;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

type ArchiveTab = 'dossiers' | 'sources';

export const DossiersPage: React.FC<DossiersPageProps> = ({
  dossierId,
  onNavigate,
  onBack,
}) => {
  const [index, setIndex] = useState<DossierIndexFile | null>(null);
  const [sources, setSources] = useState<Wave1SourcesFile | null>(null);
  const [loadingIndex, setLoadingIndex] = useState(true);
  const [activeTab, setActiveTab] = useState<ArchiveTab>('dossiers');
  const [waveFilter, setWaveFilter] = useState<number>(0);
  const [query, setQuery] = useState('');
  const [readerFont, setReaderFont] = useState<'sm' | 'md' | 'lg'>('md');
  const [readProgress, setReadProgress] = useState(0);
  const [copiedLink, setCopiedLink] = useState(false);

  // Active markdown state (for single dossier OR checklist/roadmap tabs)
  const [markdownRaw, setMarkdownRaw] = useState<string | null>(null);
  const [loadingMd, setLoadingMd] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingIndex(true);
    void Promise.all([loadDossiersIndex(), loadWave1Sources()]).then(([idx, src]) => {
      if (!active) return;
      setIndex(idx);
      setSources(src);
      setLoadingIndex(false);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track reading progress when viewing a single dossier
  useEffect(() => {
    if (!dossierId) {
      setReadProgress(0);
      return;
    }
    const scrollHost = document.getElementById('main-content')?.parentElement;
    const handleScroll = () => {
      const target = scrollHost && scrollHost.scrollHeight > scrollHost.clientHeight + 40 ? scrollHost : document.documentElement;
      const maxScroll = Math.max(1, target.scrollHeight - target.clientHeight);
      const pct = Math.min(100, Math.max(0, Math.round((target.scrollTop / maxScroll) * 100)));
      setReadProgress(pct);
    };
    scrollHost?.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => {
      scrollHost?.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [dossierId, markdownRaw]);

  const selectedUnit: DossierUnit | null = useMemo(() => {
    if (!dossierId || !index) return null;
    return index.units.find((u) => u.id === dossierId) ?? null;
  }, [dossierId, index]);

  // Fetch markdown whenever a single dossier is open
  useEffect(() => {
    let active = true;
    const fileToLoad: string | null = selectedUnit ? selectedUnit.file : null;

    if (!fileToLoad) {
      setMarkdownRaw(null);
      return;
    }

    setLoadingMd(true);
    void loadDossierMarkdown(fileToLoad).then((content) => {
      if (active) {
        setMarkdownRaw(content);
        setLoadingMd(false);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedUnit, dossierId, activeTab, index]);

  const filteredUnits = useMemo(() => {
    if (!index) return [];
    const q = normalizeSearchText(query);
    return [...index.units].sort((a, b) => Number(b.confidence === 'editorial_guidance') - Number(a.confidence === 'editorial_guidance')).filter((u) => {
      if (waveFilter > 0 && u.wave !== waveFilter) return false;
      if (!q) return true;
      const hay = normalizeSearchText(`${u.title} ${u.summary} ${u.category} ${u.id}`);
      return hay.includes(q);
    });
  }, [index, waveFilter, query]);

  const parsedSingle = useMemo(() => {
    if (!markdownRaw) return null;
    const { meta, body } = stripYamlFrontmatter(markdownRaw);
    const headings = parseMarkdownToBlocks(body)
      .filter((b): b is Extract<typeof b, { type: 'heading' }> => b.type === 'heading' && b.level === 2);
    return { meta, body, headings };
  }, [markdownRaw]);

  // Single dossier reader view
  if (dossierId) {
    const unitIndex = index?.units.findIndex((u) => u.id === dossierId) ?? -1;
    const prevUnit = unitIndex > 0 && index ? index.units[unitIndex - 1] : null;
    const nextUnit =
      unitIndex >= 0 && index && unitIndex < index.units.length - 1
        ? index.units[unitIndex + 1]
        : null;
    const relatedTools = selectedUnit
      ? selectedUnit.routes
          .map((r) => ACTIVE_ITEMS.find((i) => i.route === r))
          .filter((i): i is NonNullable<typeof i> => Boolean(i))
      : [];

    const handleCopyDossierLink = () => {
      const shareUrl = `${window.location.origin}/dossiers/${dossierId}/`;
      void navigator.clipboard?.writeText(shareUrl).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      });
    };

    return (
      <div className="space-y-5">
        {/* Sticky Reading Progress & Reader Controls Toolbar */}
        <div className="no-print sticky top-0 z-20 -mx-1 px-1 pt-0.5 pb-2 bg-[var(--paper)]/95 backdrop-blur-sm space-y-2">
          <div className="h-1 w-full rounded-full bg-[var(--edge)] overflow-hidden" aria-hidden="true">
            <div
              className="h-full bg-[var(--accent)] transition-[width] duration-150"
              style={{ width: `${readProgress}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              className="jk-btn !min-h-[36px] !px-3 !text-xs"
            >
              <ArrowRight className="size-3.5" />
              <span>بازگشت به کتابخانه عراقیار</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Font size switcher */}
              <div
                className="inline-flex items-center rounded-[var(--r-sm)] border border-[var(--edge)] bg-[var(--surface)] p-0.5"
                role="group"
                aria-label="تنظیم اندازه قلم مطالعه"
              >
                <span className="px-1.5 text-[var(--ink-3)]" aria-hidden="true">
                  <Type className="size-3.5" />
                </span>
                {(
                  [
                    { id: 'sm', label: 'کوچک' },
                    { id: 'md', label: 'متوسط' },
                    { id: 'lg', label: 'درشت' },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setReaderFont(sz.id)}
                    aria-pressed={readerFont === sz.id}
                    className={`rounded px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                      readerFont === sz.id
                        ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCopyDossierLink}
                className="jk-btn !min-h-[34px] !px-2.5 !text-xs"
                title="کپی پیوند مستقیم پرونده"
              >
                {copiedLink ? <Check className="size-3.5 text-emerald-600" /> : <Link2 className="size-3.5" />}
                <span className="hidden sm:inline">{copiedLink ? 'کپی شد' : 'کپی لینک'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="jk-btn !min-h-[34px] !px-2.5 !text-xs"
                title="چاپ یا ذخیره PDF تمیز"
              >
                <Printer className="size-3.5" />
                <span className="hidden sm:inline">چاپ / PDF</span>
              </button>
            </div>
          </div>
        </div>

        {relatedTools.length > 0 && (
          <div className="no-print jk-card p-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-black text-[var(--ink)]">ابزارهای مرتبط در سایت:</span>
            {relatedTools.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => onNavigate(tool.route)}
                className="rounded-md border-2 border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 text-xs font-bold text-[var(--ink)] hover:border-[var(--edge-strong)] hover:bg-[var(--surface)] cursor-pointer"
              >
                {tool.outcomeTitle}
              </button>
            ))}
          </div>
        )}

        {loadingIndex || loadingMd ? (
          <div className="jk-card min-h-[75vh] flex flex-col items-center justify-center gap-3 p-8 text-center text-sm font-bold text-[var(--ink-3)]">
            <div>در حال بارگذاری پرونده پژوهشی...</div>
            <div className="w-full max-w-2xl space-y-2.5 opacity-40" aria-hidden="true">
              <div className="h-4 rounded bg-[var(--paper-2)] w-3/4 mx-auto" />
              <div className="h-3 rounded bg-[var(--paper-2)] w-full" />
              <div className="h-3 rounded bg-[var(--paper-2)] w-5/6 mx-auto" />
            </div>
          </div>
        ) : !selectedUnit || !parsedSingle ? (
          <div className="jk-card p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[var(--ink-2)]">
              پرونده درخواستی پیدا نشد.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('#/dossiers')}
              className="jk-btn jk-btn-primary !text-xs"
            >
              نمایش فهرست پرونده‌ها
            </button>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_250px] items-start">
            <article className="jk-card p-5 sm:p-7 min-w-0">
              <div className="mb-4 pb-3 border-b border-[var(--line-soft)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-3)]">
                <span className="rounded bg-[var(--accent-soft)] px-2 py-0.5 font-bold text-[var(--accent)]">
                  {selectedUnit.category}
                </span>
                <div className="flex flex-wrap items-center gap-3 tabular-nums">
                  {selectedUnit.checkedAt && (
                    <span>آخرین بررسی مستند: <strong className="text-[var(--ink-2)]">{selectedUnit.checkedAt}</strong></span>
                  )}
                  <span>پیشرفت مطالعه: <strong className="text-[var(--ink)]">{readProgress}٪</strong></span>
                </div>
              </div>
              <MarkdownRenderer markdown={parsedSingle.body} fontSize={readerFont} />
            </article>

            <aside className="no-print space-y-4 lg:sticky lg:top-20">
              {parsedSingle.headings.length > 0 && (
                <div className="jk-card p-4 space-y-2">
                  <div className="text-xs font-black text-[var(--ink)]">سرفصل‌های پرونده</div>
                  <ul className="space-y-1.5 text-xs">
                    {parsedSingle.headings.map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => {
                            document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="text-right text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline cursor-pointer leading-snug"
                        >
                          {h.text}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="jk-card p-4 space-y-2 text-xs">
                <div className="font-black text-[var(--ink)]">درباره این پرونده</div>
                <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                  <span>دسته‌بندی:</span>
                  <span className="font-bold text-[var(--ink)]">{selectedUnit.category}</span>
                </div>
                {selectedUnit.checkedAt && (
                  <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                    <span>تاریخ بررسی:</span>
                    <span className="font-mono font-bold text-[var(--ink)]">{selectedUnit.checkedAt}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                  <span>حجم مطالعه:</span>
                  <span className="font-mono font-bold tabular-nums">
                    {(selectedUnit.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}

        {(prevUnit || nextUnit) && (
          <div className="grid gap-3 sm:grid-cols-2">
            {prevUnit ? (
              <button
                type="button"
                onClick={() => onNavigate(`#/dossier/${prevUnit.id}`)}
                className="jk-card p-3.5 text-right hover:border-[var(--edge-strong)] cursor-pointer"
              >
                <div className="text-[11px] font-bold text-[var(--ink-3)]">پرونده قبلی</div>
                <div className="text-xs sm:text-sm font-black text-[var(--ink)] mt-0.5 truncate">
                  {prevUnit.title}
                </div>
              </button>
            ) : (
              <div />
            )}
            {nextUnit && (
              <button
                type="button"
                onClick={() => onNavigate(`#/dossier/${nextUnit.id}`)}
                className="jk-card p-3.5 text-right hover:border-[var(--edge-strong)] cursor-pointer"
              >
                <div className="text-[11px] font-bold text-[var(--ink-3)]">پرونده بعدی</div>
                <div className="text-xs sm:text-sm font-black text-[var(--ink)] mt-0.5 truncate">
                  {nextUnit.title}
                </div>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // Archive overview view (#/dossiers)
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="jk-card p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="iy-icon-badge size-11">
              <BookOpenCheck className="size-5" strokeWidth={1.75} />
            </span>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[var(--ink)]">
                آرشیو راهنماها و پرونده‌های جامع عراقیار
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 leading-relaxed">
                راهنماهای عملی و پرونده‌های پژوهشی برای اقامت، خانواده، خرید، حوزه و زندگی روزمره. برای مقررات متغیر، تاریخ و منبع هر مطلب را بررسی کنید.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="jk-btn !min-h-[36px] !px-3 !text-xs"
          >
            <ArrowRight className="size-3.5" />
            <span>بازگشت</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--line-soft)]">
          {(
            [
              { id: 'dossiers', label: `راهنماها و پرونده‌ها (${index?.unitsCount ?? 0})`, icon: FileCheck2 },
              { id: 'sources', label: `درگاه‌های رسمی (${sources?.primaryPortals.length ?? 10})`, icon: Globe },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: All 23 Verified Dossiers */}
      {activeTab === 'dossiers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="size-4 text-[var(--ink-3)] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجو در راهنماها و پرونده‌ها (مثلاً رجیستری، فحص الوافدین، کارت سکن، گواهینامه، بانک...)"
                className="jk-field w-full ps-9 pe-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { wave: 0, label: 'همه موضوعات' },
                { wave: 1, label: 'ورود و اقامت' },
                { wave: 2, label: 'زندگی و استقرار' },
                { wave: 3, label: 'حوزه، زبان و فرهنگ' },
              ].map((w) => (
                <button
                  key={w.wave}
                  type="button"
                  onClick={() => setWaveFilter(w.wave)}
                  className={`rounded-md border px-2.5 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                    waveFilter === w.wave
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {loadingIndex ? (
            <div className="jk-card min-h-[75vh] flex items-center justify-center p-8 text-center text-sm font-bold text-[var(--ink-3)]">
              در حال خواندن فهرست پرونده‌ها...
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredUnits.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => onNavigate(`#/dossier/${u.id}`)}
                  className="jk-card p-4 text-right flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-transform cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-extrabold">
                      <span className="rounded bg-[var(--accent-soft)] border border-[var(--edge)] px-2 py-0.5 text-[var(--accent)]">
                        {u.category}
                      </span>
                      {u.confidence === 'editorial_guidance' && <span className="text-[var(--ink-3)]">راهنمای عملی</span>}
                    </div>
                    <h2 className="text-sm font-black text-[var(--ink)] leading-snug">
                      {u.title}
                    </h2>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed line-clamp-3">
                      {u.summary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[var(--line-soft)] flex items-center justify-between text-[11px] font-bold text-[var(--ink-3)]">
                    <span className="inline-flex items-center gap-1">
                      <FileText className="size-3.5" />
                      {(u.sizeBytes / 1024).toFixed(1)} KB
                    </span>
                    <span className="text-[var(--ink)] font-extrabold">مطالعه مطلب ←</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Verified Official Wave-1 Portals */}
      {activeTab === 'sources' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(sources?.primaryPortals ?? []).map((p) => {
            const safe = isSafeHttpUrl(p.url);
            return (
              <div key={p.id} className="jk-card p-4 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-black text-[var(--ink)]">{p.title}</div>
                  <div className="font-mono text-[11px] text-[var(--ink-3)] break-all ltr-inline">
                    {p.url}
                  </div>
                </div>
                {safe && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="jk-btn !min-h-[34px] !px-2.5 !text-xs shrink-0"
                  >
                    <span>باز کردن</span>
                    <ExternalLink className="size-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
