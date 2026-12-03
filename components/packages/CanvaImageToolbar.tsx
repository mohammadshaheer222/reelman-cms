'use client';
import React, { useRef } from 'react';
import {
  Upload,
  Trash2,
  X,
  RotateCcw,
  Sun,
  ZoomIn,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';

export type ImageFilterType = 'none' | 'grayscale' | 'warm' | 'moody';

export function getCssFilter(filter?: ImageFilterType): string | undefined {
  switch (filter) {
    case 'grayscale':
      return 'grayscale(100%) contrast(1.05)';
    case 'warm':
      return 'sepia(24%) saturate(1.1) contrast(1.04)';
    case 'moody':
      return 'contrast(1.18) brightness(0.88) saturate(0.85)';
    default:
      return undefined;
  }
}

interface CanvaImageToolbarProps {
  mode: 'background' | 'element';
  label: string;
  filter: ImageFilterType;
  scale?: number; // 1 to 2.5 (for background)
  overlayOpacity?: number; // 0 to 0.85 (for background)
  borderRadius?: number; // 0 to 48 (for element)
  opacity?: number; // 0.1 to 1 (for element)
  onReplaceImage: (dataUrl: string) => void;
  onOpenGallery?: () => void;
  onChangeFilter: (filter: ImageFilterType) => void;
  onChangeScale?: (scale: number) => void;
  onChangeOverlayOpacity?: (opacity: number) => void;
  onChangeBorderRadius?: (radius: number) => void;
  onChangeOpacity?: (opacity: number) => void;
  onResetPosition?: () => void;
  onDelete: () => void;
  onDeselect: () => void;
}

export function CanvaImageToolbar({
  mode,
  label,
  filter,
  scale = 1,
  overlayOpacity = 0.25,
  borderRadius = 0,
  opacity = 1,
  onReplaceImage,
  onOpenGallery,
  onChangeFilter,
  onChangeScale,
  onChangeOverlayOpacity,
  onChangeBorderRadius,
  onChangeOpacity,
  onResetPosition,
  onDelete,
  onDeselect,
}: CanvaImageToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      if (ev.target?.result) {
        onReplaceImage(ev.target.result as string);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="no-print w-full max-w-[760px] bg-white/95 dark:bg-[#14171d]/95 backdrop-blur-md border border-gray-200 dark:border-neutral-800 shadow-xl rounded-2xl px-3 py-2 text-gray-800 dark:text-neutral-200 animate-in fade-in slide-in-from-top-1 duration-150"
    >
      <div className="flex flex-wrap items-center gap-2">
        {/* Badge */}
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 flex items-center gap-1">
          <ImageIcon className="w-3 h-3" />
          {label}
        </span>

        {/* Replace Photo */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 px-2.5 rounded-xl bg-[#111827] hover:bg-black text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Replace Photo
        </button>

        {onOpenGallery && (
          <button
            type="button"
            onClick={onOpenGallery}
            className="h-8 px-2.5 rounded-xl bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Stock
          </button>
        )}

        <div className="h-5 w-px bg-gray-200 dark:bg-neutral-700" />

        {/* Filter Pills */}
        <div className="flex items-center gap-1 bg-gray-100 dark:bg-neutral-800 p-0.5 rounded-xl">
          {(
            [
              { id: 'grayscale', label: 'B&W' },
              { id: 'none', label: 'Color' },
              { id: 'warm', label: 'Warm' },
              { id: 'moody', label: 'Moody' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFilter(f.id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                filter === f.id
                  ? 'bg-white dark:bg-neutral-900 text-gray-900 dark:text-white shadow-xs'
                  : 'text-gray-500 hover:text-gray-800 dark:text-neutral-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Mode-specific sliders */}
        {mode === 'background' && onChangeScale && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 dark:bg-neutral-800 rounded-xl border border-gray-200 dark:border-neutral-700">
            <ZoomIn className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-[10px] font-medium text-gray-500">Zoom</span>
            <input
              type="range"
              min={1}
              max={2.2}
              step={0.05}
              value={scale}
              onChange={(e) => onChangeScale(Number(e.target.value))}
              className="w-16 accent-violet-600 cursor-pointer"
            />
          </div>
        )}

        {mode === 'background' && onChangeOverlayOpacity && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 dark:bg-neutral-800 rounded-xl border border-gray-200 dark:border-neutral-700">
            <Sun className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-[10px] font-medium text-gray-500">Dim</span>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.05}
              value={overlayOpacity}
              onChange={(e) => onChangeOverlayOpacity(Number(e.target.value))}
              className="w-16 accent-violet-600 cursor-pointer"
            />
          </div>
        )}

        {mode === 'element' && onChangeBorderRadius && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 dark:bg-neutral-800 rounded-xl border border-gray-200 dark:border-neutral-700">
            <span className="text-[10px] font-medium text-gray-500">Radius</span>
            <input
              type="range"
              min={0}
              max={48}
              step={2}
              value={borderRadius}
              onChange={(e) => onChangeBorderRadius(Number(e.target.value))}
              className="w-14 accent-violet-600 cursor-pointer"
            />
          </div>
        )}

        {mode === 'element' && onChangeOpacity && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gray-50 dark:bg-neutral-800 rounded-xl border border-gray-200 dark:border-neutral-700">
            <span className="text-[10px] font-medium text-gray-500">Opacity</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => onChangeOpacity(Number(e.target.value))}
              className="w-14 accent-violet-600 cursor-pointer"
            />
          </div>
        )}

        {onResetPosition && (
          <button
            type="button"
            onClick={onResetPosition}
            className="h-8 px-2 rounded-xl bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
            title="Reset image position & zoom"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={onDelete}
            className="h-8 px-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/40 dark:hover:bg-red-950/70 text-xs font-semibold flex items-center gap-1 cursor-pointer"
            title="Remove photo"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeselect}
            className="h-8 w-8 rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer"
            title="Done"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
