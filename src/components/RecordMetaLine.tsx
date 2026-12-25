import React from 'react';
import { ExternalLink } from 'lucide-react';
import { formatIsoDateFa, getEffectiveStatus, isSafeHttpUrl } from '../lib/text';
import type { BaseRecord } from '../types/data';

interface RecordMetaLineProps {
  record: Pick<
    BaseRecord,
    'status' | 'validUntil' | 'checkedAt' | 'sourceName' | 'sourceUrl' | 'city' | 'isFixture'
  >;
  compact?: boolean;
}

export const RecordMetaLine: React.FC<RecordMetaLineProps> = ({ record, compact = false }) => {
  const effective = getEffectiveStatus(record.status, record.validUntil);

  const statusLabelMap = {
    verified: 'تاییدشده',
    unverified: 'اطلاعات تازه تأیید نشده',
    expired: 'منقضی‌شده (گزارش قبلی)',
    editorial_pending: 'در فهرست تحریریه (تاییدنشده)',
  };

  const statusColorMap = {
    verified: 'text-emerald-700 dark:text-emerald-400',
    unverified: 'text-amber-700 dark:text-amber-400',
    expired: 'text-rose-700 dark:text-rose-400',
    editorial_pending: 'text-[#78716C] dark:text-[#A8A29E]',
  };

  const safeLink = isSafeHttpUrl(record.sourceUrl);

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#57534E] dark:text-[#A8A29E]">
      {record.isFixture && (
        <>
          <span className="font-semibold text-amber-800 dark:text-amber-300">آزمایشی</span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <span className={`font-medium ${statusColorMap[effective]}`}>{statusLabelMap[effective]}</span>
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
            className="inline-flex items-center gap-1 text-[#0F5C5C] dark:text-[#2DD4BF] hover:underline"
          >
            <span>منبع اصلی</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </>
      )}
    </div>
  );
};
