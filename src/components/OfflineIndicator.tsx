import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print border-b border-amber-500/60 bg-amber-400/25 text-[var(--ink)] px-4 md:px-8 py-2 text-xs font-bold flex items-center gap-2"
    >
      <WifiOff className="size-4 shrink-0 text-amber-800 dark:text-amber-300" aria-hidden="true" />
      <span>
        اتصال اینترنت قطع است — ابزارهای آفلاین کار می‌کنند اما نرخ ارز، طلا، پروازها و اطلاعیه‌ها ممکن است به‌روز نباشند.
      </span>
    </div>
  );
};
