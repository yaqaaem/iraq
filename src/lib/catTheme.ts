import type React from 'react';
import {
  Banknote,
  BarChart3,
  Building2,
  Bus,
  Calendar,
  Car,
  Coins,
  Compass,
  FileText,
  Globe,
  Heart,
  HeartHandshake,
  HeartPulse,
  IdCard,
  Languages,
  LayoutGrid,
  Link2,
  Megaphone,
  MessageSquare,
  MessageSquarePlus,
  Plane,
  Scale,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  Wallet,
} from 'lucide-react';
import { ACTIVE_ITEMS, CATEGORIES } from '../data/catalog';

export interface CategoryThemeMeta {
  id: string;
  catKey: string;
  number: string;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Maps each emam.my category to an authentic Jellykit pastel color token (`data-cat`)
 * and consistent Lucide icon across sidebar, workspace header, cards, and search.
 */
export const CATEGORY_THEME: Record<string, CategoryThemeMeta> = {
  'cat-01': { id: 'cat-01', catKey: 'yellow', number: '01', icon: Coins },
  'cat-02': { id: 'cat-02', catKey: 'blue', number: '02', icon: Calendar },
  'cat-03': { id: 'cat-03', catKey: 'mint', number: '03', icon: ScrollText },
  'cat-04': { id: 'cat-04', catKey: 'orange', number: '04', icon: Compass },
  'cat-05': { id: 'cat-05', catKey: 'lavender', number: '05', icon: Building2 },
  'cat-06': { id: 'cat-06', catKey: 'rose', number: '06', icon: HeartPulse },
  'cat-07': { id: 'cat-07', catKey: 'cyan', number: '07', icon: IdCard },
  'cat-08': { id: 'cat-08', catKey: 'acid', number: '08', icon: Plane },
  'cat-09': { id: 'cat-09', catKey: 'pink', number: '09', icon: Link2 },
  'cat-10': { id: 'cat-10', catKey: 'mint', number: '10', icon: Smartphone },
  'cat-11': { id: 'cat-11', catKey: 'coral', number: '11', icon: FileText },
  'cat-12': { id: 'cat-12', catKey: 'acid', number: '12', icon: Scale },
};

export function getCategoryTheme(categoryId?: string): CategoryThemeMeta {
  if (categoryId && CATEGORY_THEME[categoryId]) {
    return CATEGORY_THEME[categoryId];
  }
  return { id: 'all', catKey: 'yellow', number: '00', icon: LayoutGrid };
}

export function getItemIcon(itemId: number, categoryId?: string): React.ComponentType<{ className?: string }> {
  if (itemId === 2 || itemId === 49) return Smartphone;
  if (itemId === 5) return Users;
  if (itemId === 7) return Banknote;
  if (itemId === 8) return Scale;
  if (itemId === 9) return ShoppingBag;
  if (itemId === 15) return Calendar;
  if (itemId === 41) return Bus;
  if (itemId === 52) return MessageSquare;
  if (itemId === 55) return ShieldCheck;
  if (itemId === 56) return FileText;
  if (itemId === 58) return Scale;
  if (itemId === 59) return Wallet;
  if (itemId === 62) return Plane;
  if (itemId === 63) return Car;
  if (itemId === 64) return Globe;
  if (itemId === 65) return HeartHandshake;
  if (itemId === 66) return Languages;
  if (itemId === 67) return Megaphone;
  if (itemId === 68) return Heart;
  if (itemId === 69) return ScrollText;
  return getCategoryTheme(categoryId).icon;
}

export function resolveRouteMeta(route: string): {
  isHome: boolean;
  title: string;
  categoryTitle: string;
  categoryId: string;
  catKey: string;
  itemId?: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  if (route === '#/' || route === '' || route === '#') {
    return {
      isHome: true,
      title: 'داشبورد',
      categoryTitle: 'عراقیار',
      categoryId: 'all',
      catKey: 'yellow',
      icon: LayoutGrid,
    };
  }
  if (route === '#/popular') {
    return {
      isHome: false,
      title: 'بیشترین درخواست‌ها و آمار کلیک',
      categoryTitle: 'محبوب‌ترین ابزارها',
      categoryId: 'all',
      catKey: 'yellow',
      icon: BarChart3,
    };
  }
  if (route === '#/newcomer') {
    return {
      isHome: false,
      title: 'تازه وارد عراق شده‌ام',
      categoryTitle: 'مسیر ۴ مرحله‌ای اسکان',
      categoryId: 'cat-04',
      catKey: 'orange',
      icon: Compass,
    };
  }
  if (route === '#/bookmarks') {
    return {
      isHome: false,
      title: 'نشان‌شده‌های شما',
      categoryTitle: 'ابزارهای پین‌شده',
      categoryId: 'all',
      catKey: 'yellow',
      icon: LayoutGrid,
    };
  }
  if (route === '#/settings') {
    return {
      isHome: false,
      title: 'تنظیمات و پشتیبان‌گیری',
      categoryTitle: 'مدیریت محلی مرورگر',
      categoryId: 'all',
      catKey: 'cyan',
      icon: LayoutGrid,
    };
  }
  if (route === '#/guides') {
    return {
      isHome: false,
      title: 'بانک راهنماهای کاربردی',
      categoryTitle: 'راهنماها و اسناد',
      categoryId: 'cat-07',
      catKey: 'cyan',
      icon: IdCard,
    };
  }
  if (route === '#/dossiers' || route.startsWith('#/dossier/')) {
    return {
      isHome: false,
      title: route === '#/dossiers' ? 'آرشیو راهنماها و پرونده‌های جامع' : 'مطالعه پرونده جامع',
      categoryTitle: 'آرشیو راهنماهای مستند',
      categoryId: 'all',
      catKey: 'mint',
      icon: FileText,
    };
  }
  if (route === '#/admin') {
    return {
      isHome: false,
      title: 'میز بازبینی محتوا و سلامت سامانه',
      categoryTitle: 'مدیریت تحریریه',
      categoryId: 'all',
      catKey: 'mint',
      icon: FileText,
    };
  }
  if (route === '#/feedback') {
    return {
      isHome: false,
      title: 'مرکز اصلاح محتوا و پیشنهاد بخش جدید',
      categoryTitle: 'مشارکت کاربران',
      categoryId: 'all',
      catKey: 'mint',
      icon: MessageSquarePlus,
    };
  }

  const matchedItem = ACTIVE_ITEMS.find((i) => i.route === route);
  if (matchedItem) {
    const cat = CATEGORIES.find((c) => c.id === matchedItem.categoryId);
    const theme = getCategoryTheme(matchedItem.categoryId);
    return {
      isHome: false,
      title: matchedItem.outcomeTitle,
      categoryTitle: cat?.shortTitle ?? 'ابزارها',
      categoryId: matchedItem.categoryId,
      catKey: theme.catKey,
      itemId: String(matchedItem.id),
      icon: getItemIcon(matchedItem.id, matchedItem.categoryId),
    };
  }

  return {
    isHome: false,
    title: 'عراقیار',
    categoryTitle: 'همه چیز برای زندگی در عراق',
    categoryId: 'all',
    catKey: 'yellow',
    icon: LayoutGrid,
  };
}
