import { describe, expect, it } from 'vitest';
import {
  CARPOOL_QUICK_PRESETS,
  MAJOR_BORDERS,
  classifyCarpoolRoute,
  detectBorderTag,
  getBorderDisplayLabel,
  matchesCarpoolFilters,
  type CarpoolFilterableRide,
} from './carpoolRoutes';

const SAMPLE_RIDES: CarpoolFilterableRide[] = [
  {
    originCity: 'نجف',
    destination: 'کربلا',
    departureText: 'پنج‌شنبه ساعت ۱۶',
    audience: 'brothers',
    carInfo: 'النترا سفید',
    notes: 'زیارت شب جمعه',
    authorName: 'حسین',
  },
  {
    originCity: 'کربلا',
    destination: 'کاظمین و سامرا',
    departureText: 'جمعه صبح ساعت ۶',
    audience: 'families',
    carInfo: 'ون هیوندای',
    notes: 'یک‌روزه رفت و برگشت',
    authorName: 'محمد',
  },
  {
    originCity: 'نجف',
    destination: 'مرز مهران (زرباطیه)',
    departureText: 'شنبه ساعت ۷ صبح',
    audience: 'all',
    carInfo: 'سوناتا',
    notes: 'حرکت از ثورة العشرین',
    authorName: 'علی',
  },
  {
    originCity: 'مرز شلمچه (سمت بصره)',
    destination: 'نجف',
    departureText: 'یک‌شنبه ساعت ۱۰',
    audience: 'families',
    carInfo: 'کراس‌اوور',
    notes: 'مسیر بصره به نجف',
    authorName: 'رضا',
  },
  {
    originCity: 'نجف',
    destination: 'مرز چذابه (نزدیک اهواز)',
    departureText: 'دوشنبه ساعت ۸ صبح',
    audience: 'all',
    carInfo: 'پژو پارس',
    notes: 'مسیر الشیب به سمت اهواز',
    authorName: 'مهدی',
  },
  {
    originCity: 'کاظمین',
    destination: 'مرز خسروی (منذریه)',
    departureText: 'سه‌شنبه ساعت ۹',
    audience: 'brothers',
    carInfo: 'تویوتا کرولا',
    notes: 'از بغداد و دیالی',
    authorName: 'سعید',
  },
];

describe('carpoolRoutes (multi-city ziyarat & Iran-Iraq borders)', () => {
  it('classifies intercity ziyarat routes vs border routes accurately', () => {
    expect(classifyCarpoolRoute('نجف', 'کربلا')).toBe('ziyarat');
    expect(classifyCarpoolRoute('کربلا', 'کاظمین و سامرا')).toBe('ziyarat');
    expect(classifyCarpoolRoute('نجف', 'مرز مهران (زرباطیه)')).toBe('border');
    expect(classifyCarpoolRoute('مرز شلمچه (سمت بصره)', 'نجف')).toBe('border');
    expect(classifyCarpoolRoute('نجف', 'مرز چذابه (نزدیک اهواز)')).toBe('border');
    expect(classifyCarpoolRoute('کاظمین', 'مرز خسروی (منذریه)')).toBe('border');
  });

  it('detects all four major Iran-Iraq borders including Arabic and local spellings', () => {
    expect(detectBorderTag('نجف', 'زرباطیه')).toBe('mehran');
    expect(detectBorderTag('بصره', 'الشلامچه')).toBe('shalamcheh');
    expect(detectBorderTag('نجف', 'مرز الشيب اهواز')).toBe('chazabeh');
    expect(detectBorderTag('مرز منذرية', 'بغداد')).toBe('khosravi');
    expect(detectBorderTag('نجف', 'سامرا')).toBeNull();
    expect(getBorderDisplayLabel('chazabeh')).toContain('چذابه');
    expect(getBorderDisplayLabel('shalamcheh')).toContain('بصره');
  });

  it('exposes Mehran, Shalamcheh (Basra), Chazabeh (Ahvaz), and Khosravi in MAJOR_BORDERS', () => {
    expect(MAJOR_BORDERS.map((b) => b.id)).toEqual(['mehran', 'shalamcheh', 'chazabeh', 'khosravi']);
  });

  it('keeps every quick route preset within Firestore security rule length limits', () => {
    expect(CARPOOL_QUICK_PRESETS.length).toBeGreaterThanOrEqual(10);
    for (const preset of CARPOOL_QUICK_PRESETS) {
      expect(preset.origin.length).toBeGreaterThanOrEqual(2);
      expect(preset.origin.length).toBeLessThanOrEqual(60);
      expect(preset.destination.length).toBeGreaterThanOrEqual(2);
      expect(preset.destination.length).toBeLessThanOrEqual(80);
      expect(preset.sampleDeparture.length).toBeGreaterThanOrEqual(3);
      expect(preset.sampleDeparture.length).toBeLessThanOrEqual(120);
      expect(preset.origin).not.toBe(preset.destination);
    }
  });

  it('filters rides cleanly by route category, specific border, origin, destination, audience, and search', () => {
    const base = {
      routeCategory: 'all' as const,
      borderFilter: 'all' as const,
      originFilter: 'همه',
      destinationFilter: 'همه',
      audienceFilter: 'all_filter',
      searchQuery: '',
    };

    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, routeCategory: 'ziyarat' }))).toHaveLength(2);
    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, routeCategory: 'border' }))).toHaveLength(4);
    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, borderFilter: 'chazabeh' }))).toHaveLength(1);
    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, borderFilter: 'shalamcheh' }))).toHaveLength(1);
    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, destinationFilter: 'سامرا' }))).toHaveLength(1);
    expect(SAMPLE_RIDES.filter((r) => matchesCarpoolFilters(r, { ...base, searchQuery: 'اهواز' }))).toHaveLength(1);
  });
});
