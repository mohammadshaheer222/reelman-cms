'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3,
  TrendingUp,
  IndianRupee,
  Users,
  CheckCircle2,
  ArrowRight,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { DashboardStats, StatusStat } from '@/types';
import { Button } from '@/components/ui/button';

interface StatusAnalyticsWidgetProps {
  stats: DashboardStats | null;
}

export function StatusAnalyticsWidget({ stats }: StatusAnalyticsWidgetProps) {
  if (!stats) return null;

  const breakdown: StatusStat[] = stats.statusBreakdown || [];
  const totalClients = stats.totalClients || 0;
  const avgDeal = stats.averageDealValue || 0;
  const avgAdvance = stats.averageAdvance || 0;
  const conversionRate = stats.conversionRate || 0;

  return (
    <div className="bg-white dark:bg-[#14171d] rounded-2xl border-none shadow-xs p-5 sm:p-6 space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100 dark:border-neutral-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white border border-gray-200/80 dark:border-neutral-700/80 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4 text-[#111827]" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white tracking-tight">
              Lead Stages & Performance
            </h3>
            <p className="text-xs text-gray-400 font-medium">
              Simple breakdown of client bookings, stage counts, and studio averages.
            </p>
          </div>
        </div>

        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-xs text-gray-500 hover:text-[#111827] rounded-xl font-bold h-8 px-2.5 self-start sm:self-auto cursor-pointer"
        >
          <Link href="/clients/settings" className="flex items-center gap-1">
            <span>Manage Stages</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#111827]" />
          </Link>
        </Button>
      </div>

      {/* 3 Simple Average Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Average 1: Average Package / Shoot Value */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-neutral-800/40 border border-gray-100 dark:border-neutral-800/80 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Average Shoot Value
            </span>
            <p className="text-xl sm:text-2xl font-black font-mono text-gray-900 dark:text-white mt-0.5 tracking-tight">
              ₹{avgDeal.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-gray-400 font-medium mt-0.5">
              Per booked client project
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white border border-gray-200/80 dark:border-neutral-700/80 flex items-center justify-center shrink-0 shadow-xs">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        {/* Average 2: Average Advance Deposit */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-neutral-800/40 border border-gray-100 dark:border-neutral-800/80 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Average Advance Paid
            </span>
            <p className="text-xl sm:text-2xl font-black font-mono text-gray-900 dark:text-white mt-0.5 tracking-tight">
              ₹{avgAdvance.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-gray-400 font-medium mt-0.5">
              Initial confirmation deposit
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center shrink-0 shadow-xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Average 3: Active Booking Rate */}
        <div className="p-4 rounded-xl bg-gray-50/70 dark:bg-neutral-800/40 border border-gray-100 dark:border-neutral-800/80 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Booking Success Rate
            </span>
            <p className="text-xl sm:text-2xl font-black font-mono text-[#111827] mt-0.5 tracking-tight">
              {conversionRate}%
            </p>
            <p className="text-[11px] text-gray-400 font-medium mt-0.5">
              Leads active or booked
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-neutral-800 text-[#111827] dark:text-white border border-gray-200/80 dark:border-neutral-700/80 flex items-center justify-center shrink-0 shadow-xs">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Visual Multi-Segment Status Distribution Graph */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-gray-600 dark:text-neutral-400">
          <span>Overall Stage Distribution</span>
          <span className="text-gray-400 font-normal">
            Total {totalClients} {totalClients === 1 ? 'Client' : 'Clients'}
          </span>
        </div>

        {/* Multi-Segment Color Bar */}
        <div className="w-full h-3 rounded-full overflow-hidden flex bg-gray-100 dark:bg-neutral-800 shadow-inner">
          {breakdown.length === 0 || totalClients === 0 ? (
            <div className="w-full h-full bg-gray-200 dark:bg-neutral-700" />
          ) : (
            breakdown
              .filter((s) => s.count > 0)
              .map((s) => (
                <div
                  key={s._id}
                  style={{
                    width: `${s.percentage}%`,
                    backgroundColor: s.color || '#111827',
                  }}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-500 hover:opacity-90 relative group"
                  title={`${s.name}: ${s.count} clients (${s.percentage}%)`}
                />
              ))
          )}
        </div>
      </div>

      {/* Grid of Stage Breakdown Cards with Count & Averages */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {breakdown.map((stage) => {
          const color = stage.color || '#111827';

          return (
            <Link
              key={stage._id}
              href={`/clients?status=${encodeURIComponent(stage.name)}`}
              className="p-3 rounded-xl border border-gray-100 dark:border-neutral-800/80 bg-gray-50/50 dark:bg-neutral-800/30 hover:border-gray-200 dark:hover:border-neutral-700 transition-all flex flex-col justify-between group cursor-pointer"
            >
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white truncate group-hover:text-[#111827] transition-colors">
                    {stage.name}
                  </h4>
                </div>

                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-xl font-extrabold text-gray-900 dark:text-white font-mono">
                    {stage.count}
                  </span>
                  <span className="text-[10px] text-gray-400 font-semibold">
                    ({stage.percentage}%)
                  </span>
                </div>
              </div>

              {/* Stage Average & Micro Progress Bar */}
              <div className="mt-3 pt-2 border-t border-gray-100 dark:border-neutral-800/80 space-y-1">
                <div className="w-full h-1 rounded-full bg-gray-200 dark:bg-neutral-700 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${stage.percentage}%`,
                      backgroundColor: color,
                    }}
                  />
                </div>
                <div className="text-[10px] text-gray-400 font-medium truncate pt-0.5">
                  {stage.count > 0 && stage.averageValue && stage.averageValue > 0 ? (
                    <span>₹{stage.averageValue.toLocaleString('en-IN')} avg</span>
                  ) : (
                    <span>No active value</span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
