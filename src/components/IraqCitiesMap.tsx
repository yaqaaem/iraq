import React, { useMemo } from 'react';
import { ArrowLeft, Compass, MapPin, Navigation } from 'lucide-react';
import { calculatePrayerTimes, formatHourMinute, getZonedParts } from '../lib/calendar';
import { formatFaNumber } from '../lib/text';
import type { CityId, LoadedDataset } from '../types/data';

interface IraqCitiesMapProps {
  activeCity: CityId;
  onSelectCity: (city: CityId) => void;
  dataset: LoadedDataset;
  onNavigate: (route: string) => void;
}

interface CityPin {
  id: CityId;
  prayerId: string;
  nameAr: string;
  lon: number;
  lat: number;
  dx: number;
  dy: number;
  distFromNajafKm: number;
  nearestBorder: string;
  highlight: string;
  quickRoute: string;
  quickLabel: string;
}

const CITY_PINS: CityPin[] = [
  {
    id: 'سامرا',
    prayerId: 'samarra',
    nameAr: 'سامراء',
    lon: 43.88,
    lat: 34.2,
    dx: -14,
    dy: -8,
    distFromNajafKm: 285,
    nearestBorder: 'خسروی / مهران',
    highlight: 'حرم امامین عسکریین (ع) · شمال بغداد',
    quickRoute: '#/tool/14',
    quickLabel: 'اوقات شرعی سامرا',
  },
  {
    id: 'کاظمین',
    prayerId: 'baghdad',
    nameAr: 'الكاظمية',
    lon: 44.34,
    lat: 33.42,
    dx: -16,
    dy: -10,
    distFromNajafKm: 175,
    nearestBorder: 'مهران / خسروی',
    highlight: 'شمال بغداد · حرم امامین کاظمین (ع)',
    quickRoute: '#/tool/14',
    quickLabel: 'اوقات شرعی کاظمین',
  },
  {
    id: 'بغداد',
    prayerId: 'baghdad',
    nameAr: 'بغداد',
    lon: 44.44,
    lat: 33.24,
    dx: 16,
    dy: 6,
    distFromNajafKm: 165,
    nearestBorder: 'مهران (≈۲۳۰ کم)',
    highlight: 'پایتخت، سفارت ایران و ادارات مرکزی اقامت',
    quickRoute: '#/directory/31',
    quickLabel: 'سفارت و نهادهای بغداد',
  },
  {
    id: 'کربلا',
    prayerId: 'karbala',
    nameAr: 'كربلاء',
    lon: 44.02,
    lat: 32.61,
    dx: -16,
    dy: 4,
    distFromNajafKm: 78,
    nearestBorder: 'مهران (≈۲۷۹ کم)',
    highlight: 'حرم امام حسین (ع) و مراکز درمانی عتبات',
    quickRoute: '#/directory/34',
    quickLabel: 'تسهیلات درمانی عتبات',
  },
  {
    id: 'نجف',
    prayerId: 'najaf',
    nameAr: 'النجف الأشرف',
    lon: 44.33,
    lat: 32.0,
    dx: -16,
    dy: 14,
    distFromNajafKm: 0,
    nearestBorder: 'مهران (≈۳۰۲ کم) · شلمچه (≈۴۶۰ کم)',
    highlight: 'حرم امیرالمؤمنین (ع)، حوزه علمیه و کنسولگری',
    quickRoute: '#/tool/18',
    quickLabel: 'تابلوی حوزه و شهریه نجف',
  },
];

// Authentic simplified Iraq border & rivers coordinates (adapted from hawzat.html)
const IRAQ_POLY: [number, number][] = [
  [42.36, 37.38], [43.4, 37.24], [44.78, 37.14], [44.95, 36.6], [45.4, 36.2],
  [46.08, 35.8], [46.2, 35.12], [45.65, 34.45], [45.55, 33.8], [46.15, 33.15],
  [46.85, 32.55], [47.45, 31.85], [47.72, 31.1], [48.55, 29.96], [47.92, 30.0],
  [47.4, 30.12], [46.42, 29.15], [45.22, 29.52], [44.18, 29.85], [42.85, 30.78],
  [41.55, 31.48], [39.2, 32.16], [38.79, 32.68], [38.98, 33.36], [40.05, 33.92],
  [41.15, 34.36], [41.36, 35.06], [41.22, 35.86], [41.32, 36.45], [41.8, 37.02],
];

const TIGRIS: [number, number][] = [
  [42.38, 37.1], [43.13, 36.34], [43.55, 35.55], [43.88, 34.62], [44.36, 33.34],
  [44.6, 32.95], [45.82, 32.51], [47.15, 31.84], [47.45, 31.01],
];

const EUPHRATES: [number, number][] = [
  [41.05, 34.42], [42.08, 34.34], [43.3, 33.42], [44.42, 32.47], [44.36, 31.99],
  [45.28, 31.32], [46.25, 31.04], [47.45, 31.01],
];

const SHATT_AL_ARAB: [number, number][] = [
  [47.45, 31.01], [47.82, 30.51], [48.5, 29.96],
];

function proj(lon: number, lat: number): [number, number] {
  const x = 36 + ((lon - 38.6) / (48.9 - 38.6)) * 348;
  const y = 374 - ((lat - 28.9) / (37.6 - 28.9)) * 342;
  return [x, y];
}

function ptsToPath(pts: [number, number][], close = false): string {
  return (
    pts
      .map((p, i) => {
        const [x, y] = proj(p[0], p[1]);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ') + (close ? ' Z' : '')
  );
}

export const IraqCitiesMap: React.FC<IraqCitiesMapProps> = ({
  activeCity,
  onSelectCity,
  dataset,
  onNavigate,
}) => {
  const selectedPin = CITY_PINS.find((p) => p.id === activeCity) ?? CITY_PINS[CITY_PINS.length - 1];

  const prayerTimes = useMemo(() => {
    const cities = dataset.prayer?.cities ?? [];
    const methods = dataset.prayer?.methods ?? [];
    const cityObj = cities.find((c) => c.id === selectedPin.prayerId) ?? cities[0];
    const methodObj =
      methods.find((m) => m.id === (dataset.prayer?.defaultMethodId ?? 'jafari_leva')) ??
      methods[0];
    if (!cityObj || !methodObj) return null;
    const baghdad = getZonedParts(new Date(), 'Asia/Baghdad');
    return calculatePrayerTimes(baghdad.year, baghdad.month, baghdad.day, cityObj, methodObj);
  }, [dataset.prayer, selectedPin.prayerId]);

  const iraqPath = useMemo(() => ptsToPath(IRAQ_POLY, true), []);
  const tigrisPath = useMemo(() => ptsToPath(TIGRIS, false), []);
  const euphratesPath = useMemo(() => ptsToPath(EUPHRATES, false), []);
  const shattPath = useMemo(() => ptsToPath(SHATT_AL_ARAB, false), []);

  return (
    <section
      aria-label="نقشه تعاملی شهرهای عراق"
      className="jk-card-ink overflow-hidden"
    >
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-stretch">
        {/* Right/Start Editorial Info Panel */}
        <div className="p-5 sm:p-7 flex flex-col justify-between gap-5 lg:border-e border-[var(--showcase-border)]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--showcase-ink-muted)]">
                <MapPin className="size-4 text-[var(--showcase-accent)]" strokeWidth={1.75} aria-hidden="true" />
                <span>اطلس شهرهای زیارتی و اقامتی عراق</span>
              </div>
              <span className="text-[11px] font-medium text-[var(--showcase-river)] ltr-inline tabular-nums">
                {selectedPin.lat.toFixed(2)}° N · {selectedPin.lon.toFixed(2)}° E
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="text-[24px] sm:text-[30px] font-extrabold leading-tight text-[var(--showcase-ink)]">
                  {selectedPin.id}
                </h2>
                <span className="font-arabic-motto text-[15px] text-[var(--showcase-accent)]">
                  {selectedPin.nameAr}
                </span>
              </div>
              <p className="mt-1.5 text-[13px] text-[var(--showcase-ink-muted)] leading-relaxed">
                {selectedPin.highlight}
              </p>
            </div>

            <div className="h-px bg-[var(--showcase-border)]" aria-hidden="true" />

            {/* City switcher buttons */}
            <div className="flex flex-wrap gap-1.5">
              {CITY_PINS.map((pin) => {
                const isActive = pin.id === activeCity;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => onSelectCity(pin.id)}
                    className={`min-h-[34px] px-3 rounded-[var(--r-sm)] text-[12.5px] font-semibold transition-colors cursor-pointer ${
                      isActive
                        ? 'jk-btn-gold'
                        : 'border border-[var(--showcase-border)] bg-white/5 text-[var(--showcase-ink)] hover:bg-white/10'
                    }`}
                  >
                    {pin.id}
                  </button>
                );
              })}
            </div>

            {/* Clean High-Contrast Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-[var(--r)] border border-[var(--showcase-border)] bg-[var(--showcase-surface)] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--showcase-accent)]">
                  اوقات شرعی امروز ({selectedPin.id})
                </div>
                {prayerTimes ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div>
                      <div className="text-[10.5px] text-[var(--showcase-ink-muted)]">صبح</div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)] ltr-inline">
                        {formatHourMinute(prayerTimes.fajr)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[var(--showcase-ink-muted)]">ظهر</div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)] ltr-inline">
                        {formatHourMinute(prayerTimes.dhuhr)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[var(--showcase-ink-muted)]">مغرب</div>
                      <div className="text-[13.5px] font-bold text-[var(--showcase-ink)] ltr-inline">
                        {formatHourMinute(prayerTimes.maghrib)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1.5 text-xs text-[var(--showcase-ink-muted)]">در حال بارگذاری اوقات...</div>
                )}
              </div>

              <div className="rounded-[var(--r)] border border-[var(--showcase-border)] bg-[var(--showcase-surface)] p-3.5 flex flex-col justify-between">
                <div className="text-[11px] font-semibold text-[var(--showcase-accent)]">فاصله جاده‌ای تقریبی و مرز نزدیک</div>
                <div className="mt-1.5 space-y-1 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--showcase-ink-muted)]">فاصله تا نجف:</span>
                    <span className="font-bold text-[var(--showcase-ink)] tabular-nums">
                      {selectedPin.distFromNajafKm === 0
                        ? 'مبدأ (نجف اشرف)'
                        : `≈ ${formatFaNumber(selectedPin.distFromNajafKm)} کیلومتر`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--showcase-ink-muted)]">مرز متداول:</span>
                    <span className="font-semibold text-[var(--showcase-ink)] truncate">{selectedPin.nearestBorder}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick city action buttons */}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(selectedPin.quickRoute)}
              className="jk-btn jk-btn-gold !min-h-[38px] !text-xs"
            >
              <span>{selectedPin.quickLabel}</span>
              <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/58')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--r)] border border-[var(--showcase-border)] bg-white/5 px-3 text-xs font-semibold text-[var(--showcase-ink)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Navigation className="size-3.5 text-[var(--showcase-river)]" strokeWidth={1.75} aria-hidden="true" />
              <span>مسافت شرعی شهرها</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/52')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[var(--r)] border border-[var(--showcase-border)] bg-white/5 px-3 text-xs font-semibold text-[var(--showcase-ink)] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <Compass className="size-3.5 text-[var(--showcase-accent)]" strokeWidth={1.75} aria-hidden="true" />
              <span>کارت تاکسی عربی</span>
            </button>
          </div>
        </div>

        {/* Left/End Clean Interactive SVG Iraq Map */}
        <div className="relative p-4 sm:p-5 flex items-center justify-center bg-black/15 min-h-[280px]">
          <svg
            viewBox="0 0 420 400"
            className="w-full max-w-[350px] h-auto"
            role="img"
            aria-label="نقشه تعاملی شهرهای نجف، کربلا، بغداد، کاظمین و سامرا"
          >
            {/* Iraq Country Polygon */}
            <path
              d={iraqPath}
              fill="var(--showcase-surface)"
              stroke="var(--showcase-river)"
              strokeOpacity="0.65"
              strokeWidth="1.6"
            />

            {/* Calm Tigris, Euphrates & Shatt al-Arab */}
            {[tigrisPath, euphratesPath, shattPath].map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="none"
                stroke="var(--showcase-river)"
                strokeWidth={idx === 2 ? 2.2 : 1.5}
                strokeOpacity={idx === 2 ? 0.8 : 0.55}
                strokeLinecap="round"
              />
            ))}

            {/* Connecting Shrine Route */}
            <path
              d={ptsToPath(
                [
                  [44.33, 32.0],
                  [44.02, 32.61],
                  [44.44, 33.24],
                  [44.34, 33.42],
                  [43.88, 34.2],
                ],
                false
              )}
              fill="none"
              stroke="var(--showcase-accent)"
              strokeOpacity="0.45"
              strokeWidth="1.4"
              strokeDasharray="3 4"
            />

            {/* Interactive City Pins (Calm static selection halo) */}
            {CITY_PINS.map((pin) => {
              const [cx, cy] = proj(pin.lon, pin.lat);
              const isSelected = pin.id === activeCity;
              return (
                <g
                  key={pin.id}
                  onClick={() => onSelectCity(pin.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`انتخاب شهر ${pin.id}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectCity(pin.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r="12"
                      fill="var(--showcase-accent)"
                      fillOpacity="0.18"
                      stroke="var(--showcase-accent)"
                      strokeWidth="1.5"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 5.5 : 4}
                    fill={isSelected ? 'var(--showcase-accent)' : 'var(--showcase-river)'}
                    stroke="#ffffff"
                    strokeWidth={isSelected ? 1.6 : 1}
                  />
                  <text
                    x={cx + pin.dx}
                    y={cy + pin.dy}
                    textAnchor={pin.dx < 0 ? 'end' : 'start'}
                    fontSize={isSelected ? '13.5' : '11.5'}
                    fontWeight={isSelected ? '700' : '500'}
                    fill={isSelected ? 'var(--showcase-accent)' : 'var(--showcase-ink)'}
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'var(--showcase-bg)',
                      strokeWidth: '3.5px',
                      strokeLinejoin: 'round',
                    }}
                  >
                    {pin.id}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
};
