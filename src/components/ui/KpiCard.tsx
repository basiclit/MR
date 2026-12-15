import React from 'react';

export interface KpiCardProps {
  label: string;
  value: React.ReactNode;
  subtext?: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtext,
  onClick,
  active = false,
  className = '',
}) => {
  const baseClass = `w-full text-left bg-white border rounded-md p-4 transition-colors duration-150 ${
    active ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200'
  } ${onClick ? 'hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer' : ''} ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={baseClass}>
        <div className="text-xs font-medium text-slate-500 truncate">{label}</div>
        <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
        {subtext && <div className="mt-1.5 text-xs text-slate-500 truncate">{subtext}</div>}
      </button>
    );
  }

  return (
    <div className={baseClass}>
      <div className="text-xs font-medium text-slate-500 truncate">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</div>
      {subtext && <div className="mt-1.5 text-xs text-slate-500 truncate">{subtext}</div>}
    </div>
  );
};
