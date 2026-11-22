'use client';

import React from 'react';
import { StickyNote } from 'lucide-react';
import { CallNotepad } from '@/components/clients/CallNotepad';

export default function NotepadPage() {
  return (
    <div className="space-y-6 w-full">
      {/* Header Banner matching other pages */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#14171d] p-5 sm:p-6 rounded-2xl border border-gray-100/90 dark:border-neutral-800 shadow-[0_2px_16px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 border border-gray-200/80 dark:border-neutral-700/80 text-[#111827] flex items-center justify-center shadow-xs">
            <StickyNote className="w-5 h-5 text-[#111827]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#111827]">
                Studio Scratchpad
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              Notepad
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-neutral-400 font-normal">
              Quick scratchpad for client inquiries, phone discussions, gear checklists, and reminders.
            </p>
          </div>
        </div>
      </div>

      {/* Full-width Multi-Note Studio Notepad */}
      <CallNotepad isInline={true} />
    </div>
  );
}
