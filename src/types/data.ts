export type RecordStatus = 'verified' | 'unverified' | 'expired' | 'editorial_pending';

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
  isFixture?: boolean;
}

export interface RateRecord extends BaseRecord {
  currency: 'IQD' | 'USD' | 'EUR';
  tomanPerUnit: number | null;
}

export interface RatesFile {
  schemaVersion: number;
  updatedAt: string;
  externalFeedUrl: string;
  notes: string;
  records: RateRecord[];
}

export interface CustomsBracket {
  minEur: number;
  maxEur: number;
  dutyPercent: number;
  label: string;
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
  category: 'shahriyeh' | 'holiday' | 'exams' | 'registration';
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
  address: string;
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

export interface GuideRecord extends BaseRecord {
  itemNumber: number;
  arabicServiceName: string;
  audience: string;
  authority: string;
  verifiedDocuments: string[];
  steps: GuideStep[];
  costAndUnit: string;
  deadline: string;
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
}

export interface AppUserState {
  schemaVersion: number;
  city: CityId;
  theme: 'light' | 'dark';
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
