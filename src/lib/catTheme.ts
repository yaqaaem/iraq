import type React from 'react';
import {
  ArrowRightLeft,
  Banknote,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  Bus,
  Calendar,
  Camera,
  Car,
  Clock,
  CloudSun,
  Coins,
  Compass,
  FileSearch,
  FileSignature,
  FileText,
  FolderCheck,
  Globe,
  Heart,
  HeartHandshake,
  HeartPulse,
  Home,
  IdCard,
  Languages,
  LayoutGrid,
  Link2,
  MapPin,
  Megaphone,
  MessageSquare,
  MessageSquarePlus,
  Mic,
  Package,
  Plane,
  QrCode,
  Scale,
  School,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Users,
  Wallet,
  Wifi,
  Wrench,
  Zap,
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
  if (itemId === 4) return ArrowRightLeft;
  if (itemId === 5) return Users;
  if (itemId === 7) return Banknote;
  if (itemId === 8) return Scale;
  if (itemId === 9 || itemId === 86) return ShoppingBag;
  if (itemId === 15 || itemId === 16) return Calendar;
  if (itemId === 20 || itemId === 21 || itemId === 22 || itemId === 48 || itemId === 75 || itemId === 91) return BookOpen;
  if (itemId === 40 || itemId === 41) return Bus;
  if (itemId === 43) return Clock;
  if (itemId === 47) return Wrench;
  if (itemId === 50) return Wifi;
  if (itemId === 51) return CloudSun;
  if (itemId === 52) return MessageSquare;
  if (itemId === 53) return Zap;
  if (itemId === 55) return ShieldCheck;
  if (itemId === 56 || itemId === 93) return FileText;
  if (itemId === 57) return QrCode;
  if (itemId === 58) return Scale;
  if (itemId === 59 || itemId === 83) return Wallet;
  if (itemId === 62 || itemId === 77) return Plane;
  if (itemId === 63) return Car;
  if (itemId === 64) return Globe;
  if (itemId === 65 || itemId === 74) return HeartHandshake;
  if (itemId === 66) return Languages;
  if (itemId === 67) return Megaphone;
  if (itemId === 68) return Heart;
  if (itemId === 69) return ScrollText;
  if (itemId === 70 || itemId === 89) return Home;
  if (itemId === 71) return Coins;
  if (itemId === 72) return Sparkles;
  if (itemId === 73 || itemId === 82) return MapPin;
  if (itemId === 76 || itemId === 92) return ShieldCheck;
  if (itemId === 78) return Mic;
  if (itemId === 79) return Camera;
  if (itemId === 80) return FileSearch;
  if (itemId === 81) return FileSignature;
  if (itemId === 84) return Bell;
  if (itemId === 85) return Package;
  if (itemId === 87 || itemId === 88) return HeartPulse;
  if (itemId === 90) return School;
  if (itemId === 94) return FolderCheck;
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
  if (route === '#/vault') {
    return {
      isHome: false,
      title: 'گاوصندوق رمزنگاری‌شده مدارک',
      categoryTitle: 'حفظ حریم خصوصی محلی (AES-256)',
      categoryId: 'all',
      catKey: 'cyan',
      icon: ShieldCheck,
    };
  }
  if (route === '#/about') {
    return {
      isHome: false,
      title: 'درباره عراقیار',
      categoryTitle: 'هویت و شفافیت',
      categoryId: 'all',
      catKey: 'mint',
      icon: ShieldCheck,
    };
  }
  if (route === '#/contact') {
    return {
      isHome: false,
      title: 'تماس با ما و گزارش خطا',
      categoryTitle: 'ارتباط با عراقیار',
      categoryId: 'all',
      catKey: 'mint',
      icon: MessageSquarePlus,
    };
  }
  if (route === '#/privacy') {
    return {
      isHome: false,
      title: 'سیاست حریم خصوصی',
      categoryTitle: 'شفافیت و اعتماد',
      categoryId: 'all',
      catKey: 'cyan',
      icon: ShieldCheck,
    };
  }
  if (route === '#/terms') {
    return {
      isHome: false,
      title: 'شرایط استفاده و حدود مسئولیت',
      categoryTitle: 'شفافیت و اعتماد',
      categoryId: 'all',
      catKey: 'cyan',
      icon: Scale,
    };
  }
  if (route === '#/editorial-policy') {
    return {
      isHome: false,
      title: 'سیاست ویراستاری و منابع',
      categoryTitle: 'شفافیت و اعتماد',
      categoryId: 'all',
      catKey: 'mint',
      icon: FileText,
    };
  }
  if (route === '#/tools') {
    return {
      isHome: false,
      title: 'فهرست ابزارها و محاسبه‌گرها',
      categoryTitle: 'ابزارهای عراقیار',
      categoryId: 'all',
      catKey: 'yellow',
      icon: Wrench,
    };
  }
  if (route === '#/community') {
    return {
      isHome: false,
      title: 'شبکه جامعه و همیاری ایرانیان عراق',
      categoryTitle: 'همیاری و جامعه',
      categoryId: 'cat-09',
      catKey: 'pink',
      icon: HeartHandshake,
    };
  }
  const catMatch = route.match(/^#\/category\/(cat-\d{2})$/);
  if (catMatch) {
    const cat = CATEGORIES.find((c) => c.id === catMatch[1]);
    const theme = getCategoryTheme(catMatch[1]);
    return {
      isHome: false,
      title: cat?.title ?? 'دسته‌بندی خدمات',
      categoryTitle: 'محورهای موضوعی',
      categoryId: catMatch[1],
      catKey: theme.catKey,
      icon: theme.icon,
    };
  }
  if (route === '#/404') {
    return {
      isHome: false,
      title: 'صفحه پیدا نشد (۴۰۴)',
      categoryTitle: 'عراقیار',
      categoryId: 'all',
      catKey: 'yellow',
      icon: Compass,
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
