import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellRing, Plus, Trash2, TrendingUp } from 'lucide-react';
import {
  evaluateRateAlerts,
  fetchRateHistory,
  type RateHistoryPoint,
} from '../lib/rateHistory';
import { formatFaNumber } from '../lib/text';
import type { RateAlertRule, RatesFile } from '../types/data';

interface RateHistoryChartProps {
  rates: RatesFile | null;
  alerts: RateAlertRule[];
  onChangeAlerts?: (next: RateAlertRule[]) => void;
}

type SeriesKey = 'iraqParallelPer100Usd' | 'iqd1000Toman' | 'usdToman' | 'divergencePct';

const SERIES_META: Record<
  SeriesKey,
  { label: string; unit: string; color: string; extract: (p: RateHistoryPoint) => number | null }
> = {
  iraqParallelPer100Usd: {
    label: '۱۰۰ دلار عراق (بازار آزاد)',
    unit: 'دینار',
    color: '#0D7A5F',
    extract: (p) => p.iraqParallelPer100Usd,
  },
  iqd1000Toman: {
    label: '۱٬۰۰۰ دینار (تومان)',
    unit: 'تومان',
    color: '#B45309',
    extract: (p) => (p.iqdToman ? Math.round(p.iqdToman * 1000) : null),
  },
  usdToman: {
    label: '۱ دلار ایران (تومان)',
    unit: 'تومان',
    color: '#1D4ED8',
    extract: (p) => p.usdToman,
  },
  divergencePct: {
    label: 'شکاف بازار ایران و عراق',
    unit: 'درصد',
    color: '#BE123C',
    extract: (p) => p.divergencePct,
  },
};

const ALERT_METRIC_LABELS: Record<RateAlertRule['metric'], string> = {
  iraq_100usd_iqd: '۱۰۰ دلار عراق (دینار)',
  iqd_1000_toman: '۱٬۰۰۰ دینار (تومان)',
  usd_toman: 'دلار ایران (تومان)',
  divergence_pct: 'شکاف بازار (درصد)',
};

export const RateHistoryChart: React.FC<RateHistoryChartProps> = ({
  rates,
  alerts,
  onChangeAlerts,
}) => {
  const [points, setPoints] = useState<RateHistoryPoint[]>([]);
  const [source, setSource] = useState<'server' | 'local'>('local');
  const [activeSeries, setActiveSeries] = useState<SeriesKey>('iraqParallelPer100Usd');
  const [metric, setMetric] = useState<RateAlertRule['metric']>('iraq_100usd_iqd');
  const [direction, setDirection] = useState<'above' | 'below'>('below');
  const [thresholdInput, setThresholdInput] = useState('');

  useEffect(() => {
    let active = true;
    void fetchRateHistory(30, rates).then((res) => {
      if (!active) return;
      setPoints(res.points);
      setSource(res.source);
    });
    return () => {
      active = false;
    };
  }, [rates]);

  const seriesMeta = SERIES_META[activeSeries];
  const plotted = useMemo(() => {
    return points
      .map((p) => ({ date: p.date, dateFa: p.dateFa || p.date, val: seriesMeta.extract(p) }))
      .filter((x): x is { date: string; dateFa: string; val: number } => x.val !== null && Number.isFinite(x.val));
  }, [points, seriesMeta]);

  const triggeredAlerts = useMemo(
    () => evaluateRateAlerts(alerts, rates),
    [alerts, rates]
  );

  const stats = useMemo(() => {
    if (plotted.length === 0) return null;
    const vals = plotted.map((p) => p.val);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const latest = vals[vals.length - 1];
    const first = vals[0];
    const changePct = first !== 0 ? ((latest - first) / Math.abs(first)) * 100 : 0;
    return { min, max, latest, changePct };
  }, [plotted]);

  const svgGeometry = useMemo(() => {
    if (plotted.length === 0) return null;
    const w = 640;
    const h = 190;
    const padX = 24;
    const padY = 20;
    const vals = plotted.map((p) => p.val);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const span = max - min || 1;
    const coords = plotted.map((p, idx) => {
      const x =
        plotted.length === 1
          ? w / 2
          : padX + (idx / (plotted.length - 1)) * (w - padX * 2);
      const y = h - padY - ((p.val - min) / span) * (h - padY * 2);
      return { x, y, ...p };
    });
    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(' ');
    const areaPath =
      coords.length > 1
        ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(h - padY).toFixed(1)} L${coords[0].x.toFixed(1)},${(h - padY).toFixed(1)} Z`
        : '';
    return { w, h, coords, linePath, areaPath };
  }, [plotted]);

  const handleAddAlert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangeAlerts) return;
    const num = Number(thresholdInput.replace(/[,٬\s]/g, ''));
    if (!Number.isFinite(num) || num <= 0) return;
    const nextRule: RateAlertRule = {
      id: `al-${Date.now()}`,
      metric,
      direction,
      threshold: num,
      enabled: true,
    };
    onChangeAlerts([...alerts.slice(0, 11), nextRule]);
    setThresholdInput('');
  };

  return (
    <section className="jk-card p-4 sm:p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="size-4.5 text-[var(--accent)]" aria-hidden="true" />
          <h2 className="text-base font-black text-[var(--ink)]">
            نمودار روند ۳۰ روزه نرخ ارز و هشدار قیمتی
          </h2>
        </div>
        <span className="text-[11px] font-semibold text-[var(--ink-3)]">
          منبع تاریخچه: {source === 'server' ? 'آرشیو روزانه سرور' : 'ثبت خودکار محلی'} ({formatFaNumber(plotted.length)} روز)
        </span>
      </div>

      {/* Triggered Price Alerts Banner */}
      {triggeredAlerts.length > 0 && (
        <div
          role="status"
          className="rounded-xl border border-amber-500/50 bg-amber-50 dark:bg-amber-950/30 p-3.5 space-y-1.5"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-amber-800 dark:text-amber-300">
            <BellRing className="size-4" />
            <span>هشدار نرخ ارز فعال شد:</span>
          </div>
          {triggeredAlerts.map((t) => (
            <p key={t.rule.id} className="text-xs font-semibold text-[var(--ink)]">
              • {t.messageFa}
            </p>
          ))}
        </div>
      )}

      {/* Series Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(SERIES_META) as SeriesKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveSeries(key)}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
              activeSeries === key
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'border-[var(--edge)] bg-[var(--surface)] text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
          >
            {SERIES_META[key].label}
          </button>
        ))}
      </div>

      {/* KPI Strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
          <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5">
            <div className="text-[var(--ink-3)]">آخرین نرخ ثبت‌شده</div>
            <div className="mt-0.5 text-sm font-black text-[var(--ink)]">
              {formatFaNumber(stats.latest)} {seriesMeta.unit}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5">
            <div className="text-[var(--ink-3)]">کمینه بازه</div>
            <div className="mt-0.5 text-sm font-bold text-[var(--ink)]">
              {formatFaNumber(stats.min)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5">
            <div className="text-[var(--ink-3)]">بیشینه بازه</div>
            <div className="mt-0.5 text-sm font-bold text-[var(--ink)]">
              {formatFaNumber(stats.max)}
            </div>
          </div>
          <div className="rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] p-2.5">
            <div className="text-[var(--ink-3)]">تغییر بازه</div>
            <div
              className={`mt-0.5 text-sm font-black ltr-inline text-right ${
                stats.changePct > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : stats.changePct < 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-[var(--ink)]'
              }`}
            >
              {stats.changePct > 0 ? '+' : ''}
              {stats.changePct.toFixed(2)}%
            </div>
          </div>
        </div>
      )}

      {/* Clean SVG Trend Chart */}
      <div className="rounded-xl border border-[var(--edge)] bg-[var(--paper-2)] p-3">
        {!svgGeometry ? (
          <div className="py-10 text-center text-xs text-[var(--ink-3)]">
            داده‌ای برای ترسیم این سری نرخ موجود نیست. پس از ثبت اولین نرخ روزانه، نمودار به‌صورت خودکار کامل می‌شود.
          </div>
        ) : (
          <div className="space-y-2">
            <svg
              viewBox={`0 0 ${svgGeometry.w} ${svgGeometry.h}`}
              className="w-full h-44 overflow-visible"
              role="img"
              aria-label={`نمودار روند ${seriesMeta.label}`}
            >
              <defs>
                <linearGradient id={`grad-${activeSeries}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={seriesMeta.color} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={seriesMeta.color} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {svgGeometry.areaPath && (
                <path d={svgGeometry.areaPath} fill={`url(#grad-${activeSeries})`} />
              )}
              {svgGeometry.coords.length > 1 && (
                <path
                  d={svgGeometry.linePath}
                  fill="none"
                  stroke={seriesMeta.color}
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {svgGeometry.coords.map((pt, i) => (
                <g key={`${pt.date}-${i}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={i === svgGeometry.coords.length - 1 ? 5 : 3}
                    fill={seriesMeta.color}
                    stroke="var(--surface)"
                    strokeWidth="1.5"
                  >
                    <title>{`${pt.dateFa}: ${formatFaNumber(pt.val)} ${seriesMeta.unit}`}</title>
                  </circle>
                </g>
              ))}
            </svg>
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)] px-2 ltr-inline">
              <span>{plotted[0]?.date}</span>
              <span>{plotted[plotted.length - 1]?.date}</span>
            </div>
          </div>
        )}
      </div>

      {/* User Price Alert Rules */}
      {onChangeAlerts && (
        <div className="pt-3 border-t border-[var(--line-soft)] space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-black text-[var(--ink)]">
            <Bell className="size-3.5 text-[var(--accent)]" />
            <span>تنظیم هشدار شخصی نرخ ارز (ذخیره روی دستگاه شما)</span>
          </div>

          <form onSubmit={handleAddAlert} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select
              value={metric}
              onChange={(e) => setMetric(e.target.value as RateAlertRule['metric'])}
              aria-label="شاخص نرخ ارز"
              className="sm:col-span-5 jk-field min-h-[38px] px-2.5 text-xs font-semibold"
            >
              {Object.entries(ALERT_METRIC_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={direction}
              onChange={(e) => setDirection(e.target.value as 'above' | 'below')}
              aria-label="شرط مقایسه"
              className="sm:col-span-2 jk-field min-h-[38px] px-2 text-xs font-semibold"
            >
              <option value="below">کمتر یا مساوی</option>
              <option value="above">بیشتر یا مساوی</option>
            </select>
            <input
              type="number"
              inputMode="decimal"
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
              placeholder="مقدار آستانه (مثلاً 150000)"
              className="sm:col-span-3 jk-field min-h-[38px] px-2.5 text-xs ltr-inline"
              required
            />
            <button type="submit" className="sm:col-span-2 jk-btn jk-btn-primary !min-h-[38px] !text-xs">
              <Plus className="size-3.5" />
              <span>افزودن</span>
            </button>
          </form>

          {alerts.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--edge)] bg-[var(--paper-2)] px-2.5 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[var(--ink)]">
                    {ALERT_METRIC_LABELS[al.metric]}{' '}
                    {al.direction === 'above' ? '≥' : '≤'}{' '}
                    <strong className="tabular-nums">{formatFaNumber(al.threshold)}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeAlerts(alerts.filter((x) => x.id !== al.id))}
                    aria-label="حذف هشدار"
                    className="text-[var(--ink-3)] hover:text-[var(--danger)] cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
