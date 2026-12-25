import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpenCheck,
  ClipboardCheck,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  Map,
  Search,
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

type ArchiveTab = 'dossiers' | 'checklist' | 'sources' | 'roadmap';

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

  const selectedUnit: DossierUnit | null = useMemo(() => {
    if (!dossierId || !index) return null;
    return index.units.find((u) => u.id === dossierId) ?? null;
  }, [dossierId, index]);

  // Fetch markdown whenever a single dossier or checklist/roadmap tab is open
  useEffect(() => {
    let active = true;
    let fileToLoad: string | null = null;
    if (selectedUnit) {
      fileToLoad = selectedUnit.file;
    } else if (!dossierId && index) {
      if (activeTab === 'checklist') fileToLoad = index.fieldChecklistFile;
      else if (activeTab === 'roadmap') fileToLoad = index.roadmapFile;
    }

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
    return index.units.filter((u) => {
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

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigate('#/dossiers')}
            className="jk-btn !min-h-[38px] !px-3 !text-xs"
          >
            <ArrowRight className="size-3.5" />
            <span>بازگشت به آرشیو ۲۳ پرونده</span>
          </button>

          {selectedUnit && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
              <span className="rounded-md border border-[var(--edge-strong)] bg-[var(--yellow)] px-2 py-0.5 text-[#111]">
                موج {selectedUnit.wave}
              </span>
              <span className="rounded-md border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 font-mono ltr-inline">
                v{selectedUnit.revision}
              </span>
              <span className="rounded-md border border-[var(--edge)] bg-[var(--surface)] px-2 py-0.5 text-[var(--ink-2)]">
                {selectedUnit.category}
              </span>
            </div>
          )}
        </div>

        {relatedTools.length > 0 && (
          <div className="jk-card p-3.5 flex flex-wrap items-center gap-2">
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
          <div className="jk-card p-8 text-center text-sm font-bold text-[var(--ink-3)]">
            در حال بارگذاری پرونده پژوهشی...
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
              <MarkdownRenderer markdown={parsedSingle.body} />
            </article>

            <aside className="space-y-4 lg:sticky lg:top-20">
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
                <div className="font-black text-[var(--ink)]">شناسنامه پرونده</div>
                <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                  <span>شناسه واحد:</span>
                  <span className="font-mono font-bold ltr-inline">{selectedUnit.id}</span>
                </div>
                <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                  <span>نسخه نهایی:</span>
                  <span className="font-mono font-bold ltr-inline">v{selectedUnit.revision}</span>
                </div>
                <div className="flex justify-between gap-2 text-[var(--ink-2)]">
                  <span>حجم مستند:</span>
                  <span className="font-mono font-bold tabular-nums">
                    {(selectedUnit.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                </div>
                {selectedUnit.fieldGapIds.length > 0 && (
                  <div className="pt-2 border-t border-[var(--line-soft)] space-y-1">
                    <div className="font-bold text-[var(--ink)]">
                      استعلام‌های میدانی ({selectedUnit.fieldGapIds.length}):
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedUnit.fieldGapIds.map((fq) => (
                        <span
                          key={fq}
                          className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-1.5 py-0.5 font-mono text-[10px] ltr-inline"
                        >
                          {fq}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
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
            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--edge-strong)] bg-[var(--mint)] text-[#111] shadow-[var(--sh-sm)]">
              <BookOpenCheck className="size-5" />
            </span>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[var(--ink)]">
                آرشیو پرونده‌های پژوهشی مستند عراقیار
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 leading-relaxed">
                مجموعه ۲۳ پرونده تحقیقاتی نهایی‌شده (موج ۱ تا ۳) شامل منابع رسمی، تحلیل تناقض‌ها، الگوهای عربی و چک‌لیست استعلام میدانی؛ بدون تداخل با فایل زنده نرخ ارز.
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
              { id: 'dossiers', label: `پرونده‌های نهایی (${index?.unitsCount ?? 23})`, icon: FileCheck2 },
              { id: 'checklist', label: 'چک‌لیست استعلام میدانی موج ۱', icon: ClipboardCheck },
              { id: 'sources', label: `درگاه‌های رسمی (${sources?.primaryPortals.length ?? 10})`, icon: Globe },
              { id: 'roadmap', label: 'نقشه راه محتوایی', icon: Map },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border-2 px-3 py-1.5 text-xs font-extrabold cursor-pointer transition-colors ${
                  active
                    ? 'border-[var(--edge-strong)] bg-[var(--ink)] text-[var(--paper)] shadow-[var(--sh-sm)]'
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
                placeholder="جست‌وجو در ۲۳ پرونده (مثلاً رجیستری، فحص الوافدین، کارت سکن، گواهینامه، بانک...)"
                className="jk-field w-full ps-9 pe-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { wave: 0, label: 'همه موج‌ها' },
                { wave: 1, label: 'موج ۱ (هسته)' },
                { wave: 2, label: 'موج ۲ (استقرار)' },
                { wave: 3, label: 'موج ۳ (حوزه و زبان)' },
              ].map((w) => (
                <button
                  key={w.wave}
                  type="button"
                  onClick={() => setWaveFilter(w.wave)}
                  className={`rounded-md border-2 px-2.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                    waveFilter === w.wave
                      ? 'border-[var(--edge-strong)] bg-[var(--yellow)] text-[#111]'
                      : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {loadingIndex ? (
            <div className="jk-card p-8 text-center text-sm font-bold text-[var(--ink-3)]">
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
                      <span className="rounded bg-[var(--mint)]/75 border border-[var(--edge)] px-1.5 py-0.5 text-[#111]">
                        موج {u.wave} · {u.category}
                      </span>
                      <span className="font-mono text-[var(--ink-3)] ltr-inline">v{u.revision}</span>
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
                    <span className="text-[var(--ink)] font-extrabold">مطالعه پرونده ←</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2 & 4: Field Checklist & Roadmap Markdown */}
      {(activeTab === 'checklist' || activeTab === 'roadmap') && (
        <article className="jk-card p-5 sm:p-7">
          {loadingMd || !markdownRaw ? (
            <div className="py-8 text-center text-sm font-bold text-[var(--ink-3)]">
              در حال بارگذاری مستند...
            </div>
          ) : (
            <MarkdownRenderer markdown={stripYamlFrontmatter(markdownRaw).body} />
          )}
        </article>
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
