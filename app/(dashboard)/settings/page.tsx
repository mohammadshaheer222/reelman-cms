'use client';

import React, { useState } from 'react';
import {
  Database,
  Download,
  Sun,
  Moon,
  Laptop,
  Check,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

export default function SettingsPage() {
  const { user } = useAuth();
  const { theme: activeTheme, setTheme } = useTheme();
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const handleDownloadBackup = async () => {
    setDownloadingBackup(true);
    try {
      const res = await fetch('/api/backup');
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to download backup');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reelman_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success('Database backup downloaded successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Backup download failed';
      toast.error(msg);
    } finally {
      setDownloadingBackup(false);
    }
  };

  return (
    <div className="space-y-6 pb-16 font-sans">
      {/* Header Banner */}
      <div className="bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl shadow-xs border-none">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
          Settings
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 mt-1 font-medium">
          Customize application theme and download offline database backups.
        </p>
      </div>

      {/* Appearance & Theme Setting */}
      <div className="bg-white dark:bg-[#14171d] p-6 rounded-2xl shadow-xs border-none space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
              Appearance & Color Mode
            </h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 font-medium leading-relaxed">
            Choose your preferred interface theme. You can switch between Light, Dark, or sync with your system preference.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'light'
                ? 'border-[#111827] ring-2 ring-red-400/40 bg-red-50/20 dark:bg-red-950/20 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
              <Sun className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-gray-900 dark:text-white">Light Mode</span>
                {activeTheme === 'light' && <Check className="w-3.5 h-3.5 text-[#111827]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Clean high-contrast daytime interface</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'dark'
                ? 'border-[#111827] ring-2 ring-red-400/40 bg-red-50/20 dark:bg-red-950/20 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-xl bg-neutral-800 text-amber-400 shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-gray-900 dark:text-white">Dark Mode</span>
                {activeTheme === 'dark' && <Check className="w-3.5 h-3.5 text-[#111827]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Sleek carbon palette for night shoots</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('system')}
            className={`p-4 rounded-2xl border text-left flex items-start gap-3 transition-all cursor-pointer ${
              activeTheme === 'system'
                ? 'border-[#111827] ring-2 ring-red-400/40 bg-red-50/20 dark:bg-red-950/20 shadow-xs'
                : 'border-gray-200 dark:border-neutral-700 hover:border-gray-300 dark:hover:border-neutral-600 hover:bg-gray-50/60 dark:hover:bg-neutral-800/60'
            }`}
          >
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600 shrink-0">
              <Laptop className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-xs text-gray-900 dark:text-white">System Sync</span>
                {activeTheme === 'system' && <Check className="w-3.5 h-3.5 text-[#111827]" />}
              </div>
              <p className="text-[11px] text-gray-400 dark:text-neutral-400 mt-0.5 font-medium">Automatically follows device OS settings</p>
            </div>
          </button>
        </div>
      </div>

      {/* Database Backup & Client Export */}
      <div className="bg-white dark:bg-[#14171d] p-6 rounded-2xl shadow-xs border-none space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-600" />
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                Download Client Records & Studio Backup
              </h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-neutral-400 mt-1 font-medium leading-relaxed">
              Download an organized, complete backup of all your client profiles, shoot dates, deliverables, and payment receipts (.json).
            </p>
          </div>

          <Button
            onClick={handleDownloadBackup}
            disabled={downloadingBackup || user?.role !== 'admin'}
            className="flex items-center gap-2 bg-[#111827] hover:bg-[#1f2937] text-white rounded-xl shadow-xs px-4 py-2 text-xs font-bold shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{downloadingBackup ? 'Exporting...' : 'Download Client Backup'}</span>
          </Button>
        </div>

        <div className="p-4 rounded-xl bg-gray-50 dark:bg-neutral-800/60 text-xs text-gray-600 dark:text-neutral-400 space-y-1.5 border border-gray-100 dark:border-neutral-800">
          <div className="flex items-center gap-1.5 font-bold text-gray-800 dark:text-neutral-200">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Client Data Protection & Offline Access</span>
          </div>
          <p className="text-[11px] text-gray-500 dark:text-neutral-400 leading-relaxed font-medium">
            The downloaded file includes a clean, easy-to-read client summary (names, contact numbers, event dates, and payment balances) along with full database collections so you can review or preserve your studio records anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
