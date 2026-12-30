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
      {/* Subtle rotating Islamic geometric star ornament (from hawzat.html) */}
      <svg
        viewBox="0 0 200 200"
        aria-hidden="true"
        className="ornament-spin pointer-events-none absolute -left-20 -bottom-20 size-72 opacity-[0.055] text-[#e5c158]"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="44" y="44" width="112" height="112" rx="4" />
          <rect x="44" y="44" width="112" height="112" rx="4" transform="rotate(45 100 100)" />
          <circle cx="100" cy="100" r="88" strokeDasharray="4 5" />
          <circle cx="100" cy="100" r="56" />
        </g>
      </svg>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-stretch">
        {/* Right/Start Editorial Info Panel */}
        <div className="p-5 sm:p-7 flex flex-col justify-between gap-5 lg:border-e border-[#e5c158]/20">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-bold text-[#c6d8d2]">
                <MapPin className="size-4 text-[#e5c158]" aria-hidden="true" />
                <span>نقشه زنده شهرهای زیارتی و اقامتی عراق</span>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#2fd4ba] ltr-inline tabular-nums">
                {selectedPin.lat.toFixed(2)}° N · {selectedPin.lon.toFixed(2)}° E
              </span>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="text-[26px] sm:text-[32px] font-black leading-tight text-white">
                  {selectedPin.id}
                </h2>
                <span className="font-arabic-motto text-[15px] text-[#e5c158]">
                  {selectedPin.nameAr}
                </span>
              </div>
              <p className="mt-1.5 text-[13.5px] text-[#c6d8d2] leading-relaxed">
                {selectedPin.highlight}
              </p>
            </div>

            <div className="jk-rule-expand" aria-hidden="true" />

            {/* City switcher buttons */}
            <div className="flex flex-wrap gap-2">
              {CITY_PINS.map((pin) => {
                const isActive = pin.id === activeCity;
                return (
                  <button
                    key={pin.id}
                    type="button"
                    onClick={() => onSelectCity(pin.id)}
                    className={`min-h-[36px] px-3 rounded-lg text-[12.5px] font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'jk-btn-gold'
                        : 'border border-[#2fd4ba]/30 bg-white/5 text-[#e6f3ef] hover:bg-[#e5c158]/15 hover:border-[#e5c158]/55'
                    }`}
                  >
                    {pin.id}
                  </button>
                );
              })}
            </div>

            {/* Live Pearl-styled metric strip (hawzat.html white-emerald contrast card) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-gradient-to-l from-[#ffffff] via-[#f5f8f7] to-[#e9efed] text-[#0b221d] p-3.5 shadow-md">
                <div className="text-[11px] font-extrabold text-[#187c6e]">
                  اوقات شرعی امروز ({selectedPin.id})
                </div>
                {prayerTimes ? (
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center tabular-nums">
                    <div>
                      <div className="text-[10.5px] text-[#45635c] font-semibold">صبح</div>
                      <div className="font-mono text-[13.5px] font-black ltr-inline">
                        {formatHourMinute(prayerTimes.fajr)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#45635c] font-semibold">ظهر</div>
                      <div className="font-mono text-[13.5px] font-black ltr-inline">
                        {formatHourMinute(prayerTimes.dhuhr)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-[#45635c] font-semibold">مغرب</div>
                      <div className="font-mono text-[13.5px] font-black ltr-inline">
                        {formatHourMinute(prayerTimes.maghrib)}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-1.5 text-xs text-[#45635c]">در حال بارگذاری اوقات...</div>
                )}
              </div>

              <div className="rounded-xl bg-gradient-to-l from-[#ecf2f0] via-[#e2eae7] to-[#d8e2df] text-[#0b221d] p-3.5 shadow-md flex flex-col justify-between">
                <div className="text-[11px] font-extrabold text-[#187c6e]">فاصله جاده‌ای تقریبی و مرز نزدیک</div>
                <div className="mt-1.5 space-y-1 text-[12px] font-bold">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#45635c] font-semibold">فاصله تا نجف:</span>
                    <span className="tabular-nums">
                      {selectedPin.distFromNajafKm === 0
                        ? 'مبدأ (نجف اشرف)'
                        : `≈ ${formatFaNumber(selectedPin.distFromNajafKm)} کیلومتر`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#45635c] font-semibold">مرز متداول:</span>
                    <span className="truncate">{selectedPin.nearestBorder}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick city action buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate(selectedPin.quickRoute)}
              className="jk-btn jk-btn-gold !min-h-[40px]"
            >
              <span>{selectedPin.quickLabel}</span>
              <ArrowLeft className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/58')}
              className="jk-btn !min-h-[40px] !bg-white/10 !text-white !border-[#2fd4ba]/40 hover:!bg-white/15"
            >
              <Navigation className="size-4 text-[#2fd4ba]" aria-hidden="true" />
              <span>مسافت شرعی شهرها</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('#/tool/52')}
              className="jk-btn !min-h-[40px] !bg-white/10 !text-white !border-[#e5c158]/35 hover:!bg-white/15"
            >
              <Compass className="size-4 text-[#e5c158]" aria-hidden="true" />
              <span>کارت تاکسی عربی</span>
            </button>
          </div>
        </div>

        {/* Left/End Interactive SVG Iraq Map (Tigris, Euphrates, Glowing City Pins) */}
        <div className="relative p-4 sm:p-5 flex items-center justify-center bg-[#030e0b]/45 min-h-[290px]">
          <svg
            viewBox="0 0 420 400"
            className="w-full max-w-[360px] h-auto"
            role="img"
            aria-label="نقشه تعاملی شهرهای نجف، کربلا، بغداد، کاظمین و سامرا"
          >
            <defs>
              <linearGradient id="cyIraqFill" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0f3c30" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#051813" stopOpacity="0.96" />
              </linearGradient>
              <linearGradient id="cyBorderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#2fd4ba" />
                <stop offset="50%" stopColor="#e5c158" />
                <stop offset="100%" stopColor="#2fd4ba" />
              </linearGradient>
            </defs>

            {/* Iraq Country Polygon */}
            <path
              d={iraqPath}
              fill="url(#cyIraqFill)"
              stroke="url(#cyBorderGrad)"
              strokeWidth="2.2"
            />

            {/* Flowing Tigris, Euphrates & Shatt al-Arab */}
            {[tigrisPath, euphratesPath, shattPath].map((d, idx) => (
              <g key={idx}>
                <path
                  d={d}
                  fill="none"
                  stroke={idx === 2 ? '#45ebd0' : '#2fd4ba'}
                  strokeWidth={idx === 2 ? 2.4 : 1.7}
                  strokeOpacity="0.58"
                  strokeLinecap="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="#c7fff4"
                  strokeWidth="1"
                  strokeOpacity="0.55"
                  className="river-flow"
                />
              </g>
            ))}

            {/* Connecting Golden Shrine Spine (Najaf -> Karbala -> Baghdad -> Kadhimiya -> Samarra) */}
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
              stroke="rgba(229,193,88,0.48)"
              strokeWidth="1.6"
              strokeDasharray="4 4"
            />

            {/* Interactive City Beacons */}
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
                      r="11"
                      fill="none"
                      stroke="#e5c158"
                      strokeWidth="2"
                      className="beacon-ring"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 6.5 : 4.5}
                    fill={isSelected ? '#e5c158' : '#2fd4ba'}
                    stroke="#ffffff"
                    strokeWidth={isSelected ? 1.8 : 1}
                  />
                  <text
                    x={cx + pin.dx}
                    y={cy + pin.dy}
                    textAnchor={pin.dx < 0 ? 'end' : 'start'}
                    fontSize={isSelected ? '13.5' : '11.5'}
                    fontWeight={isSelected ? '900' : '700'}
                    fill={isSelected ? '#ffe48f' : '#d8ece6'}
                    style={{
                      paintOrder: 'stroke',
                      stroke: 'rgba(3,12,10,0.92)',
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
