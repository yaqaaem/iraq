import React from 'react';
import { ExternalLink } from 'lucide-react';
import { formatIsoDateFa, getEffectiveStatus, isSafeHttpUrl } from '../lib/text';
import type { BaseRecord, RecordStatus } from '../types/data';

interface RecordMetaLineProps {
  record: Pick<
    BaseRecord,
    'status' | 'validUntil' | 'checkedAt' | 'sourceName' | 'sourceUrl' | 'city' | 'isFixture'
  >;
  compact?: boolean;
}

const STATUS_LABELS: Record<RecordStatus, string> = {
  verified: 'تأییدشده',
  unverified: 'تأییدنشده',
  needs_field_check: 'نیازمند استعلام میدانی',
  conflicting: 'دارای اختلاف منابع — استعلام شود',
  estimated: 'برآوردی / تقریبی',
  expired: 'منقضی‌شده',
  editorial_pending: 'در دست بررسی تحریریه',
  unavailable: 'در دسترس نیست',
};

const STATUS_COLORS: Record<RecordStatus, string> = {
  verified: 'text-emerald-700 dark:text-emerald-400',
  unverified: 'text-amber-700 dark:text-amber-400',
  needs_field_check: 'text-amber-700 dark:text-amber-400',
  conflicting: 'text-orange-700 dark:text-orange-400',
  estimated: 'text-sky-700 dark:text-sky-400',
  expired: 'text-rose-700 dark:text-rose-400',
  editorial_pending: 'text-[var(--ink-3)]',
  unavailable: 'text-rose-700 dark:text-rose-400',
};

export const RecordMetaLine: React.FC<RecordMetaLineProps> = ({ record, compact = false }) => {
  const effective = getEffectiveStatus(record.status, record.validUntil);
  const safeLink = isSafeHttpUrl(record.sourceUrl);

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-2)]">
      {record.isFixture && (
        <>
          <span className="font-semibold text-amber-800 dark:text-amber-300">آزمایشی</span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <span className={`font-bold ${STATUS_COLORS[effective]}`}>{STATUS_LABELS[effective]}</span>
      {record.city && (
        <>
          <span aria-hidden="true">·</span>
          <span>{record.city}</span>
        </>
      )}
      {!compact && record.sourceName && (
        <>
          <span aria-hidden="true">·</span>
          <span>منبع: {record.sourceName}</span>
        </>
      )}
      {record.checkedAt && (
        <>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">بررسی: {formatIsoDateFa(record.checkedAt)}</span>
        </>
      )}
      {safeLink && (
        <>
          <span aria-hidden="true">·</span>
          <a
            href={record.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--ink)] font-black hover:underline"
          >
            <span>مشاهده منبع</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </>
      )}
    </div>
  );
};
