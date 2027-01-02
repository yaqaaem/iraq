/**
 * Authoritative registry of the 73 valid dossier IDs and their real editorial check dates.
 * Synchronized with public/data/dossiers-index.json and verified by scripts/seo-check.ts.
 * Used synchronously by router.ts, seoRegistry.ts, and server.ts so invalid dossier IDs
 * immediately resolve to true HTTP 404 / NotFoundPage instead of Soft 404.
 */

export const VALID_DOSSIER_DATES: Readonly<Record<string, string>> = {
  '01-01-phone-registry-1405': '2026-12-25',
  '01-02-exit-tax-customs-1405': '2026-12-25',
  '02-01-calendar-1405-official': '2026-12-25',
  '03-01-hawza-seminaries': '2026-12-25',
  '03-02-maraji-libraries': '2026-12-25',
  '05-01-entry-visa-residency': '2026-12-25',
  '05-02-wafideen': '2026-12-25',
  '05-03-housing-setup': '2026-12-25',
  '05-04-cost-of-living-2026': '2026-12-25',
  '05-05-borders-airports': '2026-12-25',
  '06-01-telecom-internet': '2026-12-25',
  '06-02-glossary-admin-housing': '2026-12-25',
  '06-03-glossary-health-daily': '2026-12-25',
  '07-01-letter-templates': '2026-12-25',
  '08-01-fiqh-units-verified': '2026-12-25',
  '09-01-iranian-schools': '2026-12-25',
  '09-02-iraqi-schools-eschool': '2026-12-25',
  '10-01-diplomatic-missions': '2026-12-25',
  '10-02-iranian-institutions': '2026-12-25',
  '11-01-healthcare-directory': '2026-12-25',
  '12-01-driving-license-idp': '2026-12-25',
  '12-02-banking-cards': '2026-12-25',
  '12-03-sakan-card': '2026-12-25',
  'guide-entry-first-week': '2026-12-31',
  'guide-residency-renewal': '2026-12-31',
  'guide-housing-contract': '2026-12-31',
  'guide-budget-family': '2026-12-31',
  'guide-electricity-water': '2026-12-31',
  'guide-money-exchange': '2026-12-31',
  'guide-gold-unit': '2026-12-31',
  'guide-school-choice': '2026-12-31',
  'guide-hawza-study': '2026-12-31',
  'guide-clinic-visit': '2026-12-31',
  'guide-travel-total-cost': '2026-12-31',
  'guide-bank-account': '2026-12-31',
  'guide-mobile-packages': '2026-12-31',
  'guide-fiqh-measures': '2026-12-31',
  'guide-documents-privacy': '2026-12-31',
  'guide-community-fair-dealing': '2026-12-31',
  'guide-school-transfer': '2026-12-31',
  'guide-school-year-plan': '2026-12-31',
  'guide-hawza-library': '2026-12-31',
  'guide-study-workflow': '2026-12-31',
  'guide-housing-handover': '2026-12-31',
  'guide-shared-expense': '2026-12-31',
  'guide-unit-shopping': '2026-12-31',
  'guide-rate-reading': '2026-12-31',
  'guide-phone-customs': '2026-12-31',
  'guide-calendar-two-countries': '2026-12-31',
  'guide-prayer-travel': '2026-12-31',
  'guide-fasting-obligations': '2026-12-31',
  'guide-khums-record': '2026-12-31',
  'guide-flight-ticket-check': '2026-12-31',
  'guide-temporary-car': '2026-12-31',
  'guide-driving-precheck': '2026-12-31',
  'guide-consular-loss': '2026-12-31',
  'guide-payment-security': '2026-12-31',
  'guide-medical-followup': '2026-12-31',
  'guide-pdf-document': '2026-12-31',
  'guide-community-ad': '2026-12-31',
  'guide-community-links': '2026-12-31',
  'guide-transfer-observatory': '2026-12-31',
  'guide-academic-calendar': '2026-12-31',
  'guide-library-collaboration': '2026-12-31',
  'guide-border-trip': '2026-12-31',
  'guide-admin-office': '2026-12-31',
  'guide-local-support': '2026-12-31',
  'guide-internet-generator': '2026-12-31',
  'guide-weather-health': '2026-12-31',
  'guide-address-language': '2026-12-31',
  'guide-photo-notice': '2026-12-31',
  'guide-housing-family': '2026-12-31',
  'guide-personal-city': '2026-12-31',
};

export const VALID_DOSSIER_ID_SET: ReadonlySet<string> = new Set(Object.keys(VALID_DOSSIER_DATES));

export function isValidDossierId(rawId: string): boolean {
  if (!rawId) return false;
  return VALID_DOSSIER_ID_SET.has(rawId.trim().toLowerCase());
}

export function getDossierCheckedDate(rawId: string): string | null {
  if (!rawId) return null;
  return VALID_DOSSIER_DATES[rawId.trim().toLowerCase()] ?? null;
}
