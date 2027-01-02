export type RecordStatus =
  | 'verified'
  | 'unverified'
  | 'needs_field_check'
  | 'conflicting'
  | 'estimated'
  | 'expired'
  | 'editorial_pending'
  | 'unavailable';

export type SourceOrigin =
  | 'official_primary'
  | 'official_plus_cross_checked'
  | 'secondary_media'
  | 'field_report'
  | 'internal_estimate'
  | 'unknown';

export interface BaseRecord {
  id: string;
  title: string;
  city: string;
  scope: string;
  sourceName: string;
  sourceUrl: string;
  checkedAt: string;
  validUntil: string;
  status: RecordStatus;
  sourceOrigin?: SourceOrigin;
  verificationNote?: string;
  isFixture?: boolean;
}

export interface RateRecord extends BaseRecord {
  currency: 'IQD' | 'USD' | 'EUR';
  tomanPerUnit: number | null;
}

export type FxMarketType =
  | 'iran_free_market'
  | 'iraq_parallel_market'
  | 'iraq_official_cbi'
  | 'global_direct'
  | 'cross_estimated'
  | 'manual';

export type FxRateType = 'direct' | 'official' | 'cross_estimated' | 'manual';

export type FxPairStatus = 'fresh' | 'aging' | 'stale' | 'seed' | 'unavailable';

export interface FxPairQuote {
  base: string;
  quote: string;
  rate: number;
  per100?: number | null;
  buy?: number | null;
  sell?: number | null;
  buyPer100?: number | null;
  sellPer100?: number | null;
  erbilBuyPer100?: number | null;
  erbilSellPer100?: number | null;
  marketCity?: string;
  unit: string;
  marketType: FxMarketType;
  rateType: FxRateType;
  source: string;
  sourceUrl?: string | null;
  updatedAtJalali?: string;
  updatedAtTime?: string;
  fetchedAtUtc?: string | null;
  sourcePublishedAt?: string | null;
  status?: FxPairStatus;
  stale?: boolean;
  ageMinutes?: number | null;
}

export interface FxPairsMap {
  iqd_toman?: FxPairQuote;
  usd_toman?: FxPairQuote;
  eur_toman?: FxPairQuote;
  usd_iqd_parallel?: FxPairQuote;
  usd_iqd_official?: FxPairQuote;
  eur_usd?: FxPairQuote;
  eur_iqd_parallel?: FxPairQuote;
  eur_iqd_official?: FxPairQuote;
}

export interface FxDivergenceInfo {
  iranImpliedIqdPerUsd: number | null;
  iranImpliedIqdPer100Usd: number | null;
  iraqParallelIqdPerUsd: number | null;
  iraqParallelIqdPer100Usd: number | null;
  deltaIqdPer100Usd: number | null;
  deltaPct: number | null;
  cbiOfficialIqdPerUsd: number | null;
  cbiOfficialIqdPer100Usd: number | null;
  parallelVsCbiPct: number | null;
  hasSignificantDivergence: boolean;
  explanationFa: string;
}

export interface RatesGoldSnapshot {
  tehran18kGramToman?: number;
  tehranMesghalToman?: number;
  tehranEmamiCoinToman?: number;
  globalOunceUsd?: number;
  iraq21kGramEstimatedIqd?: number;
  iraq21kMithqalEstimatedIqd?: number;
  iraqGoldEstimateBasis?: string;
  updatedAt?: string;
  updatedAtTime?: string;
  source?: string;
}

export interface RatesFile {
  schemaVersion: number;
  updatedAt: string;
  updatedAtTime?: string;
  sourceUpdatedAt?: string | null;
  fetchedAtUtc?: string | null;
  storedAtUtc?: string | null;
  source?: string;
  isSeedFallback?: boolean;
  externalFeedUrl: string;
  notes: string;
  records: RateRecord[];
  gold?: RatesGoldSnapshot;
  pairs?: FxPairsMap;
  divergence?: FxDivergenceInfo;
}

export interface CustomsBracket {
  tier?: string;
  minEur: number;
  maxEur: number;
  dutyPercent: number;
  label: string;
  deviceType?: 'any' | 'smartphone' | 'feature_phone';
  inclusiveMin?: boolean;
  inclusiveMax?: boolean;
}

export interface CustomsRule extends BaseRecord {
  version: string;
  currency: 'EUR';
  defaultCustomsBaseRateTomanPerEur: number | null;
  defaultIqdPerEur?: number;
  defaultUsdPerEur?: number;
  stepMode: 'flat_bracket' | 'progressive';
  calculationOrder: string[];
  brackets: CustomsBracket[];
  vatPercent: number | null;
  redCrescentPercentOfDuty: number | null;
  wastePercentOfBase?: number | null;
  article28Percent?: number | null;
  wasteTaxNote?: string;
  exchangeRateBasisNote?: string;
  fixedFeeToman: number | null;
}

export interface CustomsFile {
  schemaVersion: number;
  updatedAt: string;
  notes: string;
  rules: CustomsRule[];
}

export interface HolidayRecord extends BaseRecord {
  date: string;
  country: 'IR' | 'IQ' | 'BOTH';
  kind: 'government' | 'najaf_provincial' | 'hawza';
}

export interface HolidaysFile {
  schemaVersion: number;
  updatedAt: string;
  notes: string;
  weekend: {
    iran: number[];
    iraq: number[];
  };
  records: HolidayRecord[];
}

export interface LunarAnnouncement extends BaseRecord {
  authority: 'iran_official' | 'sistani_office' | 'imam_khomeini_basis';
  hijriYear: number | null;
  hijriMonth: number | null;
  hijriDay: number | null;
  gregorianAnchorDate: string;
  summary: string;
}

export interface OccasionRecord extends BaseRecord {
  targetDate: string;
  certainty: 'confirmed' | 'estimated';
  certaintyNote: string;
}

export interface LunarFile {
  schemaVersion: number;
  updatedAt: string;
  notes: string;
  announcements: LunarAnnouncement[];
  occasions: OccasionRecord[];
}

export interface PrayerMethod extends BaseRecord {
  fajrAngle: number;
  maghribAngle: number;
  ishaAngle: number;
  note: string;
}

export interface PrayerCity {
  id: string;
  nameFa: string;
  nameAr: string;
  country: 'IQ' | 'IR';
  timeZone: string;
  lat: number;
  lng: number;
}

export interface PrayerFile {
  schemaVersion: number;
  updatedAt: string;
  defaultMethodId: string;
  methods: PrayerMethod[];
  cities: PrayerCity[];
}

export interface LessonStatusRecord extends BaseRecord {
  entityType: 'teacher' | 'school' | 'office';
  entityName: string;
  lessonState: 'active' | 'closed' | 'unknown';
  shortSummaryFa: string;
  originalLang: 'ar' | 'fa';
  publishedAt: string;
}

export interface ShahriyehRecord extends BaseRecord {
  officeName: string;
  paymentState: 'open' | 'closed' | 'upcoming' | 'unknown';
  startDate: string;
  endDate: string;
  periodLabel: string;
  note: string;
}

export interface NoticeRecord extends BaseRecord {
  category: 'shahriyeh' | 'holiday' | 'exams' | 'registration' | 'travel';
  entityType: 'teacher' | 'school' | 'office';
  entityName: string;
  shortSummaryFa: string;
  publishedAt: string;
}

export interface NoticesFile {
  schemaVersion: number;
  updatedAt: string;
  dataMode: 'static_json';
  notes: string;
  lessonStatuses: LessonStatusRecord[];
  shahriyeh: ShahriyehRecord[];
  notices: NoticeRecord[];
}

export interface FacilityPlanDetails {
  eligible: string;
  familyCoverage: string;
  referralRequired: string;
  coveredServices: string;
  copay: string;
  validUntil: string;
  inquiryPath: string;
}

export interface DirectoryItem extends BaseRecord {
  itemNumber: number;
  group:
    | 'schools'
    | 'hawzas'
    | 'missions'
    | 'medical_iranian'
    | 'medical_iraqi'
    | 'medical_facilities'
    | 'persian_doctors';
  arabicName: string;
  phone: string;
  phoneNumbers?: string[];
  email?: string;
  website?: string;
  address: string;
  addressFa?: string;
  addressAr?: string;
  cityOnlyAddress?: boolean;
  mapUrl: string;
  schoolType?: 'iranian' | 'iraqi';
  grades?: string[];
  gender?: string;
  language?: string;
  academicYear?: string;
  admissionNotes?: string;
  audience?: string;
  levels?: string;
  registrationPath?: string;
  services?: string;
  affiliation?: string;
  specialties?: string[];
  languages?: string[];
  notes?: string;
  facilityPlan?: FacilityPlanDetails;
}

export interface DirectoryFile {
  schemaVersion: number;
  updatedAt: string;
  notes: string;
  items: DirectoryItem[];
}

export interface InquiryQuestion {
  fa: string;
  ar: string;
}

export interface GuideStep {
  title: string;
  detail: string;
}

export interface GuidePortalLink {
  title: string;
  url: string;
}

export interface GuideRecord extends BaseRecord {
  itemNumber: number;
  arabicServiceName: string;
  audience: string;
  authority: string;
  /** Strictly physical/administrative documents required — never URLs or source names */
  verifiedDocuments: string[];
  officialPortals?: GuidePortalLink[];
  sources?: ContentPackSource[];
  steps: GuideStep[];
  costAndUnit: string;
  deadline: string;
  discrepancyNotice?: string;
  legacyNotes?: string[];
  cityNotes?: { city: string; note: string }[];
  primaryLink: string;
  nextStep: string;
  inquiryQuestions: InquiryQuestion[];
}

export interface GuidesFile {
  schemaVersion: number;
  updatedAt: string;
  guides: GuideRecord[];
}

export interface LinkRecord extends BaseRecord {
  itemNumber: number;
  group: 'community' | 'hawza' | 'official';
  topic: string;
  description: string;
}

export interface EmergencyNumberRecord extends BaseRecord {
  number: string;
}

export interface LinksFile {
  schemaVersion: number;
  updatedAt: string;
  notes: string;
  links: LinkRecord[];
  emergencyNumbers: EmergencyNumberRecord[];
}

export interface ContentPackSource {
  title: string;
  url: string;
  checkedAt?: string;
  status?: string;
}

export interface SiteFeedbackConfig {
  endpoint?: string;
  email?: string;
  telegram?: string;
  whatsapp?: string;
  note?: string;
}

export interface SiteConfigFile {
  brandName: string;
  brandNameEn?: string;
  domain?: string;
  tagline?: string;
  appVersion?: string;
  contentVersion?: string;
  schemaVersion?: number;
  updatedAt?: string;
  updatedAtJalali?: string;
  ratesFeedUrl?: string;
  feedback?: SiteFeedbackConfig;
  note?: string;
}

export interface RegistryRulesFile {
  year: number;
  updatedAt: string;
  disclaimer: string;
  exchangeRateBasis?: {
    passengerAndPostal?: string;
    commercialNote?: string;
    referencePage?: ContentPackSource;
    sanaNoticeSource?: ContentPackSource;
  };
  passengerCbuTiers: {
    tier: string;
    label: string;
    customsDutyPct: number;
    commercialBenefitPct: number;
    totalImportDutyPct: number;
    status?: string;
  }[];
  additionalLevies?: {
    vatPct?: number;
    vatBase?: string;
    redCrescentPctOfCustomsDuty?: number;
    wasteTaxNote?: string;
    article28SpecialLevyPct?: number;
    article28Scope?: string;
  };
  keySteps?: string[];
  exitTax1405Toman?: {
    tourist?: { first: number; second: number; thirdPlus: number; note?: string };
    hajj?: { first: number; second: number; thirdPlus: number };
    atabat?: { air: number; landOrSea: number; note?: string };
    borderResidents?: string;
    note?: string;
    sources?: ContentPackSource[];
  };
  sources?: ContentPackSource[];
}

export interface BordersRoutesFile {
  updatedAt: string;
  note: string;
  borders: {
    name: string;
    province: string;
    distancesKm: Record<string, number>;
    note: string;
    source?: ContentPackSource;
  }[];
  internalRoutes: {
    from: string;
    to: string;
    distanceKm: number;
    approxDriveMin?: number;
    note: string;
    source?: ContentPackSource;
  }[];
}

export interface EmergencyContactsFile {
  updatedAt: string;
  federalIraq: { title: string; number: string; source?: ContentPackSource }[];
  kurdistanRegion: { title: string; number: string; source?: ContentPackSource }[];
  iranianAidNote?: string;
}

export interface TelecomUssdCodeItem {
  action: string;
  code: string;
  notes?: string;
  warning?: string;
  confirmBeforeDial?: boolean;
  status?: string;
  source?: ContentPackSource;
}

export interface TelecomOperatorPack {
  id: string;
  name: string;
  ussdCodes: TelecomUssdCodeItem[];
  smsShortcode?: string;
  sampleBundlesDec2026?: { name: string; iqd: number; sms?: string }[];
  sampleUnlimitedBundles?: { name: string; iqd: number }[];
  priceChangeNote?: string;
  website?: string;
  source?: ContentPackSource;
}

export interface TelecomUssdFile {
  updatedAt: string;
  operators: TelecomOperatorPack[];
}

export interface GlossaryPhrasesFile {
  updatedAt: string;
  note: string;
  terms: { ar: string; fa: string; category: string }[];
  quickPhrases: { situation: string; fa: string; ar: string }[];
}

export interface FiqhUnitsFile {
  updatedAt: string;
  disclaimer: string;
  units: {
    unit: string;
    metric: string;
    basis: string;
    category?: 'fiqh' | 'market';
    source?: ContentPackSource;
  }[];
}

export interface TemplatesFile {
  updatedAt: string;
  note: string;
  templates: {
    id: string;
    title: string;
    body: string;
  }[];
}

export interface LoadedDataset {
  rates: RatesFile | null;
  customs: CustomsFile | null;
  holidays: HolidaysFile | null;
  lunar: LunarFile | null;
  prayer: PrayerFile | null;
  notices: NoticesFile | null;
  directory: DirectoryFile | null;
  guides: GuidesFile | null;
  links: LinksFile | null;
  site?: SiteConfigFile | null;
  registryRules?: RegistryRulesFile | null;
  bordersRoutes?: BordersRoutesFile | null;
  emergencyContacts?: EmergencyContactsFile | null;
  telecomUssd?: TelecomUssdFile | null;
  glossaryPhrases?: GlossaryPhrasesFile | null;
  fiqhUnits?: FiqhUnitsFile | null;
  templates?: TemplatesFile | null;
  loadedAt?: string;
  fileHealth?: { file: string; ok: boolean; updatedAt?: string; error?: string }[];
  fixtureActive: boolean;
  errors: Record<string, string>;
}

export type CityId = 'نجف' | 'کربلا' | 'بغداد' | 'کاظمین' | 'سامرا';

export type TaskStatus = 'pending' | 'done' | 'irrelevant';

export interface NewcomerProfile {
  city: CityId;
  household: 'single' | 'family' | '';
  hasChildren: 'yes' | 'no' | '';
  applicantType: 'talabeh' | 'non_talabeh' | '';
  arrivalDate?: string;
}

export interface BudgetRow {
  id: string;
  label: string;
  category: 'initial' | 'deposit' | 'monthly';
  amount: number;
  perMember?: boolean;
}

export interface HouseOption {
  name: string;
  monthlyRent: number;
  deposit: number;
  agentFee: number;
  monthlyCommute: number;
  monthlyGenerator: number;
  monthlyUtilities: number;
}

export interface HandoverItemState {
  checked: boolean;
  note: string;
}

export interface SetupEssentialItem {
  id: string;
  group: string;
  label: string;
  acquired: boolean;
  actualCost: number;
}

export interface DocumentReminder {
  id: string;
  alias: string;
  docType: 'passport' | 'residency' | 'visa' | 'other';
  expiryDate: string;
  note: string;
}

export interface ManualRates {
  iqdToman: number | null;
  usdToman: number | null;
  eurToman: number | null;
  /** Optional user manual override for direct USD -> IQD (IQD per 1 USD, e.g., 1684 for 168,400 per $100) */
  usdToIqd?: number | null;
  /** Optional user manual override for direct EUR -> IQD (IQD per 1 EUR) */
  eurToIqd?: number | null;
  /** Preferred Iraq market mode: 'parallel' (free market, default) or 'official' (CBI) */
  iraqMarketMode?: 'parallel' | 'official';
}

export type VisualThemeId = 'najaf' | 'fintech' | 'mesopotamia';
export type ColorPaletteId = 'najaf' | 'cobalt' | 'turquoise' | 'karbala' | 'euphrates' | 'graphite';
export type FontFamilyId = 'vazirmatn' | 'ibm-plex' | 'naskh' | 'readex' | 'lalezar';

export type UserPersona = 'all' | 'pilgrim' | 'talabeh' | 'family' | 'traveler';

export interface RateAlertRule {
  id: string;
  metric: 'iraq_100usd_iqd' | 'iqd_1000_toman' | 'usd_toman' | 'divergence_pct';
  direction: 'above' | 'below';
  threshold: number;
  enabled: boolean;
}

export interface AppUserState {
  schemaVersion: number;
  city: CityId;
  theme: 'light' | 'dark';
  visualTheme?: VisualThemeId;
  colorPalette?: ColorPaletteId;
  fontFamily?: FontFamilyId;
  persona?: UserPersona;
  rateAlerts?: RateAlertRule[];
  useFixtures: boolean;
  bookmarks: string[];
  recentIds: string[];
  ratesFeedUrl: string;
  manualRates: ManualRates;
  newcomerProfile: NewcomerProfile;
  newcomerTasks: Record<string, TaskStatus>;
  newcomerCityReviews: Record<string, CityId>;
  budgetCurrency: 'IQD' | 'TOMAN' | 'USD';
  budgetMembers: number;
  budgetRows: BudgetRow[];
  houseA: HouseOption;
  houseB: HouseOption;
  handoverChecks: Record<string, HandoverItemState>;
  setupEssentials: SetupEssentialItem[];
  documentReminders: DocumentReminder[];
}
