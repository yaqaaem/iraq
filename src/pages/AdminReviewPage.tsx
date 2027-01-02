import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  FileText,
  Flag,
  Globe,
  Lock,
  MessageSquareText,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { collection, doc, getDocs, limit, orderBy, query, updateDoc } from 'firebase/firestore';
import { PageHeader } from '../components/PageHeader';
import { useAuth } from '../contexts/AuthContext';
import { loadLocalAcquisitionSummary } from '../lib/analytics';
import { db } from '../lib/firebase';
import {
  loadDossierMarkdown,
  loadDossiersIndex,
  stripYamlFrontmatter,
  type DossierIndexFile,
} from '../lib/dossiers';
import {
  deleteFeedbackSubmission,
  FEEDBACK_KIND_LABELS,
  loadSavedFeedback,
  type FeedbackSubmission,
} from '../lib/feedback';
import { getOfflinePackStatus, type OfflinePackStatus } from '../lib/offlinePack';
import {
  buildDossierSeoEntry,
  getCanonicalUrl,
  STATIC_SEO_REGISTRY,
  type SeoRouteEntry,
} from '../lib/seoRegistry';
import { formatFaNumber, getEffectiveStatus } from '../lib/text';
import type { LoadedDataset, RecordStatus } from '../types/data';

interface AdminReviewPageProps {
  dataset: LoadedDataset;
  reloadingData: boolean;
  onReloadData: () => void;
  onNavigate: (route: string) => void;
  onBack: () => void;
}

type AdminTab = 'audit' | 'seo' | 'checklist' | 'feedback' | 'reports' | 'health';

interface CommunityReportDoc {
  id: string;
  board: string;
  postId: string;
  postTitle: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
}

interface AuditRow {
  id: string;
  section: 'راهنماها' | 'فهرست اماکن' | 'کدهای USSD' | 'اطلاعیه‌ها' | 'پیوندها';
  title: string;
  status: RecordStatus;
  route: string;
  issue: string;
}

const STATUS_BADGE: Record<RecordStatus, { label: string; cls: string }> = {
  verified: { label: 'تأییدشده', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40' },
  unverified: { label: 'تأییدنشده', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40' },
  needs_field_check: { label: 'نیازمند بررسی میدانی', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/40' },
  conflicting: { label: 'دارای اختلاف منبع', cls: 'bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/40' },
  estimated: { label: 'برآوردی', cls: 'bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-500/40' },
  expired: { label: 'منقضی', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40' },
  editorial_pending: { label: 'در انتظار ویراستاری', cls: 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/40' },
  unavailable: { label: 'ناموجود', cls: 'bg-neutral-500/15 text-neutral-700 dark:text-neutral-300 border-neutral-500/40' },
};

export const AdminReviewPage: React.FC<AdminReviewPageProps> = ({
  dataset,
  reloadingData,
  onReloadData,
  onNavigate,
  onBack,
}) => {
  const { isAdmin, openAuthModal } = useAuth();
  const [tab, setTab] = useState<AdminTab>('audit');
  const [auditFilter, setAuditFilter] = useState<string>('attention');
  const [seoSearch, setSeoSearch] = useState<string>('');
  const [seoFilter, setSeoFilter] = useState<'all' | 'indexable' | 'noindex'>('all');
  const [selectedSeoId, setSelectedSeoId] = useState<string>('home');

  // Editorial Dossiers checklist & roadmap (moved out of public DossiersPage)
  const [dossierIndex, setDossierIndex] = useState<DossierIndexFile | null>(null);
  const [checklistMd, setChecklistMd] = useState<string>('');
  const [roadmapMd, setRoadmapMd] = useState<string>('');
  const [docSubTab, setDocSubTab] = useState<'checklist' | 'roadmap'>('checklist');

  // Local feedback submissions + JSON patch export
  const [feedbackList, setFeedbackList] = useState<FeedbackSubmission[]>(() => loadSavedFeedback());

  // Live /api/health probe & offline pack status
  const [apiHealth, setApiHealth] = useState<Record<string, unknown> | null>(null);
  const [apiHealthLoading, setApiHealthLoading] = useState(false);
  const [offlinePack, setOfflinePack] = useState<OfflinePackStatus | null>(null);

  // Admin-only Community Reports Moderation Queue
  const [reports, setReports] = useState<CommunityReportDoc[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);

  const loadReports = async () => {
    if (!isAdmin) return;
    setReportsLoading(true);
    try {
      const q = query(collection(db, 'communityReports'), orderBy('createdAt', 'desc'), limit(50));
      const snap = await getDocs(q);
      setReports(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommunityReportDoc, 'id'>) }))
      );
    } catch {
      setReports([]);
    } finally {
      setReportsLoading(false);
    }
  };

  const resolveReport = async (id: string, nextStatus: 'resolved' | 'dismissed') => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'communityReports', id), { status: nextStatus });
      setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status: nextStatus } : r)));
    } catch {
      // ignore if permission denied
    }
  };

  useEffect(() => {
    let active = true;
    void loadDossiersIndex(false).then(async (idx) => {
      if (!active || !idx) return;
      setDossierIndex(idx);
      const [cRaw, rRaw] = await Promise.all([
        idx.fieldChecklistFile ? loadDossierMarkdown(idx.fieldChecklistFile) : Promise.resolve(null),
        idx.roadmapFile ? loadDossierMarkdown(idx.roadmapFile) : Promise.resolve(null),
      ]);
      if (!active) return;
      if (cRaw) setChecklistMd(stripYamlFrontmatter(cRaw).body);
      if (rRaw) setRoadmapMd(stripYamlFrontmatter(rRaw).body);
    });
    void getOfflinePackStatus().then((st) => {
      if (active) setOfflinePack(st);
    });
    return () => {
      active = false;
    };
  }, []);

  const probeHealth = async () => {
    setApiHealthLoading(true);
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      const json = (await res.json()) as Record<string, unknown>;
      setApiHealth(json);
    } catch {
      setApiHealth({ ok: false, error: 'پاسخ از /api/health دریافت نشد' });
    } finally {
      setApiHealthLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'health' && !apiHealth && !apiHealthLoading) {
      void probeHealth();
    }
    if (tab === 'reports' && isAdmin && reports.length === 0 && !reportsLoading) {
      void loadReports();
    }
  }, [tab, apiHealth, apiHealthLoading, isAdmin]);

  const auditRows = useMemo<AuditRow[]>(() => {
    const rows: AuditRow[] = [];

    for (const g of dataset.guides?.guides ?? []) {
      const eff = getEffectiveStatus(g.status, g.validUntil);
      const issues: string[] = [];
      if (eff !== 'verified') issues.push(STATUS_BADGE[eff].label);
      if (g.discrepancyNotice) issues.push('توضیح اختلاف رویه ثبت شده');
      if (!g.sources?.length && !g.officialPortals?.length) issues.push('بدون منبع رسمی');
      rows.push({
        id: `guide-${g.id}`,
        section: 'راهنماها',
        title: g.title,
        status: eff,
        route: `#/guide/${g.itemNumber}`,
        issue: issues.join(' · ') || 'سالم و دارای منبع',
      });
    }

    for (const d of dataset.directory?.items ?? []) {
      const eff = getEffectiveStatus(d.status, d.validUntil);
      const issues: string[] = [];
      if (eff !== 'verified') issues.push(STATUS_BADGE[eff].label);
      if (!d.phone && !d.phoneNumbers?.length) issues.push('فاقد شماره تماس تأییدشده');
      if (!d.address) issues.push('فاقد نشانی دقیق');
      rows.push({
        id: `dir-${d.id}`,
        section: 'فهرست اماکن',
        title: `${d.title} (${d.city})`,
        status: eff,
        route: `#/directory/${d.itemNumber}`,
        issue: issues.join(' · ') || 'کامل',
      });
    }

    for (const op of dataset.telecomUssd?.operators ?? []) {
      for (const c of op.ussdCodes) {
        const eff = getEffectiveStatus((c.status ?? 'unverified') as RecordStatus);
        rows.push({
          id: `ussd-${op.id}-${c.action}`,
          section: 'کدهای USSD',
          title: `${op.name}: ${c.action} (${c.code})`,
          status: eff,
          route: '#/tool/49',
          issue:
            eff !== 'verified'
              ? `${STATUS_BADGE[eff].label}${c.confirmBeforeDial ? ' · شماره‌گیری مستقیم غیرفعال' : ''}`
              : 'تأییدشده',
        });
      }
    }

    for (const n of dataset.notices?.notices ?? []) {
      const eff = getEffectiveStatus(n.status, n.validUntil);
      rows.push({
        id: `notice-${n.id}`,
        section: 'اطلاعیه‌ها',
        title: n.title,
        status: eff,
        route: '#/tool/19',
        issue: eff !== 'verified' ? STATUS_BADGE[eff].label : 'معتبر',
      });
    }

    for (const l of dataset.links?.links ?? []) {
      const eff = getEffectiveStatus(l.status, l.validUntil);
      rows.push({
        id: `link-${l.id}`,
        section: 'پیوندها',
        title: l.title,
        status: eff,
        route: '#/links/46',
        issue: eff !== 'verified' ? STATUS_BADGE[eff].label : 'معتبر',
      });
    }

    return rows;
  }, [dataset]);

  const counts = useMemo(() => {
    const total = auditRows.length;
    const verified = auditRows.filter((r) => r.status === 'verified').length;
    const needsCheck = auditRows.filter((r) => r.status === 'needs_field_check').length;
    const unverified = auditRows.filter((r) => r.status === 'unverified' || r.status === 'expired').length;
    const conflicting = auditRows.filter((r) => r.status === 'conflicting').length;
    return { total, verified, needsCheck, unverified, conflicting };
  }, [auditRows]);

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return auditRows;
    if (auditFilter === 'attention') {
      return auditRows.filter((r) => r.status !== 'verified');
    }
    return auditRows.filter((r) => r.status === auditFilter);
  }, [auditRows, auditFilter]);

  const handleDownloadFeedbackJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      project: 'IraqYar',
      count: feedbackList.length,
      submissions: feedbackList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-feedback-bundle-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteFeedback = (id: string) => {
    setFeedbackList(deleteFeedbackSubmission(id));
  };

  const allSeoEntries = useMemo<SeoRouteEntry[]>(() => {
    const dossiers = (dossierIndex?.units ?? []).map((u) =>
      buildDossierSeoEntry({
        id: u.id,
        title: u.title,
        summary: u.summary,
        category: u.category,
        checkedAt: u.checkedAt,
        file: u.file,
      })
    );
    return [...STATIC_SEO_REGISTRY, ...dossiers];
  }, [dossierIndex]);

  const seoAuditSummary = useMemo(() => {
    const indexable = allSeoEntries.filter((e) => e.indexable);
    const noindex = allSeoEntries.filter((e) => !e.indexable);
    const titleCounts = new Map<string, number>();
    const descCounts = new Map<string, number>();
    for (const e of indexable) {
      titleCounts.set(e.seoTitle, (titleCounts.get(e.seoTitle) ?? 0) + 1);
      descCounts.set(e.metaDescription, (descCounts.get(e.metaDescription) ?? 0) + 1);
    }
    const dupTitles = Array.from(titleCounts.values()).filter((c) => c > 1).length;
    const dupDescs = Array.from(descCounts.values()).filter((c) => c > 1).length;
    const shortDescs = indexable.filter((e) => e.metaDescription.length < 70).length;
    return {
      total: allSeoEntries.length,
      indexableCount: indexable.length,
      noindexCount: noindex.length,
      dupTitles,
      dupDescs,
      shortDescs,
    };
  }, [allSeoEntries]);

  const filteredSeoEntries = useMemo(() => {
    const q = seoSearch.trim().toLowerCase();
    return allSeoEntries.filter((e) => {
      if (seoFilter === 'indexable' && !e.indexable) return false;
      if (seoFilter === 'noindex' && e.indexable) return false;
      if (!q) return true;
      return (
        e.cleanPath.toLowerCase().includes(q) ||
        e.seoTitle.toLowerCase().includes(q) ||
        e.primaryKeyword.toLowerCase().includes(q)
      );
    });
  }, [allSeoEntries, seoSearch, seoFilter]);

  const previewSeoEntry = useMemo(
    () => allSeoEntries.find((e) => e.stableId === selectedSeoId) ?? allSeoEntries[0] ?? null,
    [allSeoEntries, selectedSeoId]
  );

  const localAcquisition = useMemo(() => loadLocalAcquisitionSummary(), [tab]);

  const handleExportSeoAuditJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'STATIC_SEO_REGISTRY + public/data/dossiers-index.json',
      summary: seoAuditSummary,
      googleIndexStatus: 'نامشخص — نیازمند بررسی مالک در Google Search Console',
      routes: allSeoEntries.map((e) => ({
        stableId: e.stableId,
        cleanPath: e.cleanPath,
        canonicalUrl: getCanonicalUrl(e.cleanPath),
        legacyHash: e.legacyHash,
        robots: e.robots,
        indexable: e.indexable,
        seoTitle: e.seoTitle,
        metaDescription: e.metaDescription,
        schemaType: e.schemaType,
        sitemapGroup: e.sitemapGroup,
      })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iraqyar-seo-registry-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const healthyFiles = dataset.fileHealth?.filter((f) => f.ok).length ?? 0;
  const totalFiles = dataset.fileHealth?.length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="میز بازبینی محتوا و سلامت فنی"
        subtitle="بخش داخلی ویژه ویراستاران و مدیر سایت برای پایش وضعیت راستی‌آزمایی، چک‌لیست میدانی، گزارش‌های کاربران و سلامت داده‌ها"
        onBack={onBack}
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--edge)] pb-3">
        {[
          { id: 'audit' as const, label: `صف راستی‌آزمایی (${formatFaNumber(counts.total - counts.verified)})`, icon: ShieldAlert },
          { id: 'seo' as const, label: `پایش و کنترل SEO (${formatFaNumber(seoAuditSummary.indexableCount)})`, icon: Globe },
          { id: 'checklist' as const, label: 'چک‌لیست میدانی و نقشه راه', icon: ClipboardCheck },
          { id: 'feedback' as const, label: `صندوق اصلاحات (${formatFaNumber(feedbackList.length)})`, icon: MessageSquareText },
          ...(isAdmin
            ? [{ id: 'reports' as const, label: `گزارش‌های جامعه (${formatFaNumber(reports.filter((r) => r.status === 'open').length)})`, icon: Flag }]
            : []),
          { id: 'health' as const, label: `سلامت داده‌ها (${formatFaNumber(healthyFiles)}/${formatFaNumber(totalFiles)})`, icon: Activity },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`jk-btn !min-h-[38px] !px-3.5 !text-xs ${
                active ? 'jk-btn-primary' : ''
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Verification Audit Queue */}
      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="jk-card p-4">
              <div className="text-[11px] font-bold text-[var(--ink-3)]">کل رکوردهای ممیزی‌شده</div>
              <div className="mt-1 text-2xl font-black tabular-nums">{formatFaNumber(counts.total)}</div>
            </div>
            <div className="jk-card p-4 border-emerald-500/40 bg-emerald-500/5">
              <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">تأییدشده</div>
              <div className="mt-1 text-2xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">
                {formatFaNumber(counts.verified)}
              </div>
            </div>
            <div className="jk-card p-4 border-amber-500/40 bg-amber-500/5">
              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300">نیازمند بررسی میدانی</div>
              <div className="mt-1 text-2xl font-black tabular-nums text-amber-800 dark:text-amber-300">
                {formatFaNumber(counts.needsCheck)}
              </div>
            </div>
            <div className="jk-card p-4 border-rose-500/40 bg-rose-500/5">
              <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">تأییدنشده / اختلاف منبع</div>
              <div className="mt-1 text-2xl font-black tabular-nums text-rose-700 dark:text-rose-300">
                {formatFaNumber(counts.unverified + counts.conflicting)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'attention', label: 'فقط نیازمند بررسی' },
              { id: 'needs_field_check', label: 'بررسی میدانی' },
              { id: 'unverified', label: 'تأییدنشده' },
              { id: 'conflicting', label: 'اختلاف منبع' },
              { id: 'verified', label: 'تأییدشده' },
              { id: 'all', label: 'همه رکوردها' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAuditFilter(f.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  auditFilter === f.id
                    ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                    : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="jk-card divide-y divide-[var(--line-soft)] overflow-hidden">
            {filteredAudit.length === 0 ? (
              <div className="p-6 text-center text-xs font-bold text-[var(--ink-3)]">
                موردی با این فیلتر یافت نشد.
              </div>
            ) : (
              filteredAudit.map((row) => {
                const badge = STATUS_BADGE[row.status];
                return (
                  <div
                    key={row.id}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--paper-2)]/60"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-1.5 py-0.5 text-[10.5px] font-extrabold text-[var(--ink-2)]">
                          {row.section}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10.5px] font-extrabold ${badge.cls}`}>
                          {badge.label}
                        </span>
                        <span className="text-xs font-black text-[var(--ink)]">{row.title}</span>
                      </div>
                      <div className="text-[11px] text-[var(--ink-3)]">{row.issue}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(row.route)}
                      className="jk-btn !min-h-[32px] !px-2.5 !text-[11px] shrink-0"
                    >
                      مشاهده صفحه
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 1.5: Admin-Gated SEO Control Module */}
      {tab === 'seo' && (
        <div className="space-y-4">
          {!isAdmin ? (
            <div className="jk-card p-6 text-center space-y-3">
              <div className="inline-flex size-11 items-center justify-center rounded-full bg-[var(--paper-2)] border border-[var(--edge)] text-[var(--accent)] mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-black text-[var(--ink)]">دسترسی محدود به مدیر سایت (Admin Only)</h2>
              <p className="text-xs text-[var(--ink-2)] max-w-md mx-auto leading-relaxed">
                ماژول کنترل فنی SEO، بررسی متادیتای مسیرها و خروجی ممیزی فقط برای حساب مدیر تأییدشده فعال است. این صفحه نیز دارای برچسب <span className="ltr-inline font-mono">noindex, nofollow</span> است.
              </p>
              <button
                type="button"
                onClick={openAuthModal}
                className="jk-btn jk-btn-primary !min-h-[36px] !px-4 !text-xs"
              >
                ورود با حساب مدیر
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                <strong>شفافیت وضعیت ایندکس گوگل:</strong> وضعیت ایندکس واقعی صفحات در گوگل «نامشخص» است و صرفاً از داخل <strong>Google Search Console</strong> قابل بررسی است. این بخش آمادگی فنی، یکتایی متادیتا و رجیستری مرکزی مسیرها را پایش می‌کند.
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="jk-card p-4">
                  <div className="text-[11px] font-bold text-[var(--ink-3)]">صفحات قابل ایندکس</div>
                  <div className="mt-1 text-2xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">
                    {formatFaNumber(seoAuditSummary.indexableCount)}
                  </div>
                </div>
                <div className="jk-card p-4">
                  <div className="text-[11px] font-bold text-[var(--ink-3)]">صفحات خصوصی (noindex)</div>
                  <div className="mt-1 text-2xl font-black tabular-nums">{formatFaNumber(seoAuditSummary.noindexCount)}</div>
                </div>
                <div className="jk-card p-4">
                  <div className="text-[11px] font-bold text-[var(--ink-3)]">عنوان / توضیح تکراری</div>
                  <div className="mt-1 text-2xl font-black tabular-nums">
                    {formatFaNumber(seoAuditSummary.dupTitles)} / {formatFaNumber(seoAuditSummary.dupDescs)}
                  </div>
                </div>
                <div className="jk-card p-4">
                  <div className="text-[11px] font-bold text-[var(--ink-3)]">وضعیت داده نرخ‌ها</div>
                  <div className="mt-1 text-xs font-extrabold text-[var(--ink)]">
                    {dataset.rates?.records?.some((r) => r.status === 'expired' || r.status === 'unverified')
                      ? 'نیازمند استعلام تازه'
                      : dataset.rates
                        ? 'بارگذاری‌شده / فعال'
                        : 'ناموجود'}
                  </div>
                </div>
              </div>

              {/* SERP & Social Card Preview */}
              {previewSeoEntry && (
                <div className="jk-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-[var(--ink)]">پیش‌نمایش زنده نتیجه گوگل (SERP)</h3>
                    <button
                      type="button"
                      onClick={handleExportSeoAuditJson}
                      className="jk-btn jk-btn-primary !min-h-[32px] !px-3 !text-[11px]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>خروجی JSON ممیزی SEO</span>
                    </button>
                  </div>
                  <div className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-3.5 space-y-1">
                    <div className="text-[11px] text-[var(--ink-3)] ltr-inline truncate">
                      {getCanonicalUrl(previewSeoEntry.cleanPath)}
                    </div>
                    <div className="text-[15px] font-bold text-[#1a0dab] dark:text-[#8ab4f8] leading-snug">
                      {previewSeoEntry.seoTitle}
                    </div>
                    <p className="text-xs text-[var(--ink-2)] leading-relaxed">{previewSeoEntry.metaDescription}</p>
                    <div className="pt-1 flex flex-wrap gap-2 text-[10.5px] text-[var(--ink-3)]">
                      <span>robots: <strong className="ltr-inline">{previewSeoEntry.robots}</strong></span>
                      <span>·</span>
                      <span>schema: <strong className="ltr-inline">{previewSeoEntry.schemaType}</strong></span>
                      <span>·</span>
                      <span>sitemap: <strong className="ltr-inline">{previewSeoEntry.sitemapGroup}</strong></span>
                    </div>
                  </div>
                </div>
              )}

              {/* Privacy-Safe Local Acquisition Summary */}
              <div className="jk-card p-4 space-y-2">
                <div className="text-xs font-black text-[var(--ink)]">
                  خلاصه محلی منبع ورود این مرورگر (بدون PII · صرفاً برای تست داخلی)
                </div>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1">
                    کل نشست‌های محلی: <strong>{formatFaNumber(localAcquisition?.totalSessions ?? 0)}</strong>
                  </span>
                  {Object.entries(localAcquisition?.byMedium ?? {}).map(([k, v]) => (
                    <span key={k} className="rounded border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1 ltr-inline">
                      {k}: <strong>{v}</strong>
                    </span>
                  ))}
                </div>
              </div>

              {/* Filter & Search Registry Table */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-3)] absolute start-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={seoSearch}
                    onChange={(e) => setSeoSearch(e.target.value)}
                    placeholder="جست‌وجوی مسیر، عنوان یا کلیدواژه..."
                    className="jk-field w-full h-9 ps-8 pe-3 text-xs"
                  />
                </div>
                {(['all', 'indexable', 'noindex'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSeoFilter(f)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      seoFilter === f
                        ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]'
                        : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)]'
                    }`}
                  >
                    {f === 'all' ? 'همه' : f === 'indexable' ? 'قابل ایندکس' : 'noindex'}
                  </button>
                ))}
              </div>

              <div className="jk-card divide-y divide-[var(--line-soft)] max-h-[420px] overflow-y-auto">
                {filteredSeoEntries.slice(0, 80).map((e) => (
                  <div
                    key={e.stableId}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-[var(--paper-2)]/60"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ltr-inline ${
                            e.indexable
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {e.robots}
                        </span>
                        <span className="font-mono text-[11px] text-[var(--accent)] ltr-inline">{e.cleanPath}</span>
                      </div>
                      <div className="font-bold text-[var(--ink)] truncate">{e.seoTitle}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSelectedSeoId(e.stableId)}
                        className="jk-btn !min-h-[28px] !px-2.5 !text-[11px]"
                      >
                        پیش‌نمایش
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(e.legacyHash)}
                        className="jk-btn !min-h-[28px] !px-2.5 !text-[11px]"
                      >
                        باز کردن
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: Internal Field Checklist & Roadmap */}
      {tab === 'checklist' && (
        <div className="space-y-4">
          {dossierIndex && (
            <div className="jk-card p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-black text-[var(--ink)]">
                  واحدهای پژوهشی دارای شکاف میدانی ({formatFaNumber(dossierIndex.units.filter((u) => u.fieldGapIds.length > 0).length)} از {formatFaNumber(dossierIndex.unitsCount)})
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDocSubTab('checklist')}
                    className={`jk-btn !min-h-[32px] !px-3 !text-xs ${docSubTab === 'checklist' ? 'jk-btn-primary' : ''}`}
                  >
                    چک‌لیست میدانی
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocSubTab('roadmap')}
                    className={`jk-btn !min-h-[32px] !px-3 !text-xs ${docSubTab === 'roadmap' ? 'jk-btn-primary' : ''}`}
                  >
                    نقشه راه تحریریه
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {dossierIndex.units
                  .filter((u) => u.fieldGapIds.length > 0)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onNavigate(`#/dossier/${u.id}`)}
                      className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 cursor-pointer hover:underline"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>{u.title}</span>
                      <span className="font-mono text-[10px] opacity-80">({u.fieldGapIds.join(', ')})</span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          <div className="jk-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
              <FileText className="w-4 h-4" />
              <span>{docSubTab === 'checklist' ? 'متن چک‌لیست بررسی میدانی' : 'متن نقشه راه ویراستاری'}</span>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-7 text-[var(--ink-2)] max-h-[540px] overflow-y-auto rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-4">
              {docSubTab === 'checklist'
                ? checklistMd || 'در حال بارگذاری چک‌لیست میدانی...'
                : roadmapMd || 'در حال بارگذاری نقشه راه...'}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 3: Feedback Inbox & JSON Patch Bundle */}
      {tab === 'feedback' && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--ink-2)]">
              گزارش‌های اصلاح محتوا و پیشنهادات ثبت‌شده در این مرورگر ({formatFaNumber(feedbackList.length)} مورد)
            </div>
            <button
              type="button"
              disabled={feedbackList.length === 0}
              onClick={handleDownloadFeedbackJson}
              className="jk-btn jk-btn-primary !min-h-[36px] !px-3.5 !text-xs disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>دریافت بسته JSON برای اعمال در مخزن</span>
            </button>
          </div>

          {feedbackList.length === 0 ? (
            <div className="jk-card p-6 text-center text-xs font-bold text-[var(--ink-3)]">
              هنوز گزارشی در این مرورگر ثبت نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {feedbackList.map((item) => (
                <div key={item.id} className="jk-card p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 font-extrabold">
                        {FEEDBACK_KIND_LABELS[item.kind]}
                      </span>
                      <span className="font-black text-[var(--ink)]">{item.sectionTitle}</span>
                      {item.dataFile && (
                        <span className="ltr-inline font-mono text-[11px] text-[var(--ink-3)]">{item.dataFile}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFeedback(item.id)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                  <p className="text-xs leading-6 text-[var(--ink-2)] whitespace-pre-wrap">{item.suggestedText}</p>
                  <div className="flex flex-wrap gap-3 text-[11px] text-[var(--ink-3)]">
                    <span>مسیر: {item.route}</span>
                    {item.city && <span>شهر: {item.city}</span>}
                    {item.contact && <span>تماس: {item.contact}</span>}
                    <span>{new Date(item.createdAt).toLocaleString('fa-IR')}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Admin Community Reports Queue */}
      {tab === 'reports' && isAdmin && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--ink-2)]">
              گزارش‌های ثبت‌شده توسط کاربران روی آگهی‌ها و اعلامیه‌ها
            </span>
            <button
              type="button"
              disabled={reportsLoading}
              onClick={() => void loadReports()}
              className="jk-btn !min-h-[34px] !px-3 !text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reportsLoading ? 'animate-spin' : ''}`} />
              <span>بروزرسانی</span>
            </button>
          </div>
          {reports.length === 0 ? (
            <div className="jk-card p-6 text-center text-xs text-[var(--ink-3)] font-bold">
              {reportsLoading ? 'در حال دریافت گزارش‌ها...' : 'هیچ گزارش بازی وجود ندارد.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <div key={rep.id} className="jk-card p-4 flex flex-wrap items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[var(--paper-2)] border border-[var(--edge)] px-2 py-0.5 font-mono font-bold">
                        {rep.board}
                      </span>
                      <strong className="text-[var(--ink)]">{rep.postTitle}</strong>
                      <span className="text-[var(--ink-3)]">دلیل: {rep.reason}</span>
                    </div>
                    {rep.details && <p className="text-[var(--ink-2)]">{rep.details}</p>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rep.status === 'open' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void resolveReport(rep.id, 'resolved')}
                          className="jk-btn jk-btn-primary !min-h-[30px] !px-2.5 !text-[11px]"
                        >
                          رسیدگی شد
                        </button>
                        <button
                          type="button"
                          onClick={() => void resolveReport(rep.id, 'dismissed')}
                          className="jk-btn !min-h-[30px] !px-2.5 !text-[11px]"
                        >
                          رد گزارش
                        </button>
                      </>
                    ) : (
                      <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                        {rep.status === 'resolved' ? 'رسیدگی‌شده' : 'بایگانی'}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Data & API Health */}
      {tab === 'health' && (
        <div className="space-y-4">
          <div className="jk-card p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--ink)]">وضعیت بسته آفلاین مرزی در این مرورگر:</span>
            <span className="text-[var(--ink-2)] tabular-nums">
              {offlinePack
                ? `نصب‌شده · ${formatFaNumber(offlinePack.dossierCount)} پرونده + ${formatFaNumber(offlinePack.dataFileCount)} فایل (${(offlinePack.totalBytes / 1024).toFixed(0)} KB)`
                : 'هنوز دانلود نشده (قابل نصب از تنظیمات)'}
            </span>
          </div>
          <div className="jk-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black">
                <Activity className="w-4 h-4" />
                <span>وضعیت سرویس سمت سرور (/api/health)</span>
              </div>
              <button
                type="button"
                disabled={apiHealthLoading}
                onClick={() => void probeHealth()}
                className="jk-btn !min-h-[34px] !px-3 !text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${apiHealthLoading ? 'animate-spin' : ''}`} />
                <span>بررسی مجدد</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="text-left text-[11px] font-mono rounded-md border border-[var(--edge)] bg-[var(--paper-2)] p-3 overflow-x-auto"
            >
              {apiHealth ? JSON.stringify(apiHealth, null, 2) : 'در حال استعلام...'}
            </pre>
          </div>

          <div className="jk-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black">
                <Database className="w-4 h-4" />
                <span>سلامت فایل‌های داده ({formatFaNumber(healthyFiles)} از {formatFaNumber(totalFiles)} سالم)</span>
              </div>
              <button
                type="button"
                disabled={reloadingData}
                onClick={onReloadData}
                className="jk-btn !min-h-[34px] !px-3 !text-xs"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reloadingData ? 'animate-spin' : ''}`} />
                <span>بازخوانی داده‌ها</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(dataset.fileHealth ?? []).map((fh) => (
                <div
                  key={fh.file}
                  className="rounded-md border border-[var(--edge)] bg-[var(--paper-2)] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="ltr-inline font-mono font-bold text-[var(--ink)] truncate">{fh.file}</div>
                    {fh.updatedAt && (
                      <div className="text-[10.5px] text-[var(--ink-3)] truncate">{fh.updatedAt}</div>
                    )}
                  </div>
                  {fh.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
