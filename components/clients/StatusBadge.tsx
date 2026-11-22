import React from 'react';
import { Status } from '@/types';

interface StatusBadgeProps {
  status: { _id?: string; name: string; color?: string } | Status | string | undefined;
  size?: 'sm' | 'md';
  variant?: 'tag' | 'pill';
  showDot?: boolean;
}

export function StatusBadge({ status, size = 'sm', variant = 'tag', showDot = false }: StatusBadgeProps) {
  if (!status) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-500">
        Unknown
      </span>
    );
  }

  const name = typeof status === 'object' ? status.name : status;
  const color = typeof status === 'object' ? status.color : '#6366f1';
  const lowerName = (name || '').toLowerCase();

  // Color mapping matching screenshot presets
  let bgClass = '';
  let textClass = '';
  let borderClass = '';

  if (lowerName.includes('process') || lowerName.includes('progress')) {
    bgClass = 'bg-[#FFF7ED] dark:bg-amber-950/30';
    textClass = 'text-[#D97706] dark:text-amber-400';
    borderClass = 'border-[#FFEDD5] dark:border-amber-900/40';
  } else if (lowerName.includes('dead') || lowerName.includes('lost') || lowerName.includes('cancelled')) {
    bgClass = 'bg-[#EFF6FF] dark:bg-blue-950/30';
    textClass = 'text-[#3B82F6] dark:text-blue-400';
    borderClass = 'border-[#DBEAFE] dark:border-blue-900/40';
  } else if (lowerName.includes('recycle') || lowerName.includes('deal') || lowerName.includes('confirm')) {
    bgClass = 'bg-[#ECFEFF] dark:bg-cyan-950/30';
    textClass = 'text-[#0891B2] dark:text-cyan-400';
    borderClass = 'border-[#CFFAFE] dark:border-cyan-900/40';
  } else if (lowerName.includes('new')) {
    bgClass = 'bg-[#FFF7ED] dark:bg-orange-950/30';
    textClass = 'text-[#EA580C] dark:text-orange-400';
    borderClass = 'border-[#FFEDD5] dark:border-orange-900/40';
  }

  const customStyle = !bgClass ? {
    backgroundColor: `${color}18`,
    color: color,
    borderColor: `${color}35`,
  } : undefined;

  const shapeClass = variant === 'pill' ? 'rounded-full' : 'rounded-lg';
  const sizeClass = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-xs';

  return (
    <span
      className={`inline-flex items-center font-medium border transition-colors ${shapeClass} ${sizeClass} ${bgClass} ${textClass} ${borderClass}`}
      style={customStyle}
    >
      {showDot && (
        <span
          className="w-1.5 h-1.5 rounded-full mr-1.5 shrink-0"
          style={{ backgroundColor: color }}
        />
      )}
      {name}
    </span>
  );
}
