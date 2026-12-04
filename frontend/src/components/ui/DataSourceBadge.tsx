import React from 'react';
import type { DataSource } from '@/types/domain';

interface DataSourceBadgeProps {
  source: DataSource;
}

export const DataSourceBadge: React.FC<DataSourceBadgeProps> = ({ source }) => {
  const isAws = source === 'AWS_CLOUDWATCH';
  const classes = isAws
    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
    : 'bg-amber-500/15 text-amber-300 border-amber-500/40';

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${classes}`}>
      {isAws ? 'AWS LIVE (CloudWatch)' : source}
    </span>
  );
};
