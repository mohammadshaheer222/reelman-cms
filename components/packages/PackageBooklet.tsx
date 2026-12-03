'use client';
import React, { useState, useContext, createContext, useRef, useEffect } from 'react';
import {
  PackageData,
  TextStyleConfig,
  BookletPageItem,
  PageBackgroundConfig,
  CanvasElement,
} from '@/types';
import { DEFAULT_BOOKLET_PAGES } from '@/lib/defaultPackage';
import {
  Plus,
  Trash2,
  Palette,
  X,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { CanvaFontToolbar } from './CanvaFontToolbar';
import { CanvaImageToolbar, ImageFilterType, getCssFilter } from './CanvaImageToolbar';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

interface BookletContextType {
  onDragPosition: (id: string, offsetX: number, offsetY: number) => void;
  onDragGuide?: (snappedX: boolean) => void;
  selectedElementId: string | null;
  textStyles?: Record<string, TextStyleConfig>;
  scale: number;
}

const BookletContext = createContext<BookletContextType | null>(null);

export type SelectedTarget =
  | { kind: 'text'; id: string; label: string; role: 'headline' | 'script' | 'body' }
  | { kind: 'bg-image'; pageId: string; label: string }
  | { kind: 'canvas-element'; id: string; elementType: 'text' | 'image' | 'divider' }
  | null;

interface PackageBookletProps {
  pkg: PackageData;
  activePageIndex?: number;
  isPrintMode?: boolean;
  onUpdatePkg?: (updater: (prev: PackageData) => PackageData) => void;
  onOpenImagePicker?: () => void;
  onNavigatePage?: (idx: number) => void;
}

const BG_PALETTE = [
  { label: 'Editorial Stone (PDF)', value: '#DFD9D2' },
  { label: 'Soft Linen', value: '#EFECE7' },
  { label: 'Classic Cream', value: '#F5EFE6' },
  { label: 'Warm Almond', value: '#EADBC8' },
  { label: 'Pure White', value: '#FFFFFF' },
  { label: 'Dark Charcoal', value: '#1F1C1B' },
  { label: 'Editorial Dark', value: '#2B2725' },
  { label: 'Deep Black', value: '#0A0A0A' },
];

function isDarkColor(hex?: string): boolean {
  if (!hex) return false;
  if (hex.startsWith('#')) {
    const c = hex.substring(1);
    const rgb = parseInt(
      c.length === 3 ? c.split('').map((x) => x + x).join('') : c,
      16
    );
    if (isNaN(rgb)) return false;
    const r = (rgb >> 16) & 0xff;
    const g = (rgb >> 8) & 0xff;
    const b = (rgb >> 0) & 0xff;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luma < 130;
  }
  return false;
}

interface EditableSpanProps {
  id: string;
  label: string;
  role: 'headline' | 'script' | 'body';
  value: string;
  onChange?: (val: string) => void;
  className?: string;
  style?: React.CSSProperties;
  tag?: React.ElementType;
  placeholder?: string;
  isPrintMode?: boolean;
  multiline?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

const BOLD_TOKENS = new Set([
  '25%',
  '65%',
  '10%',
  '2 Days',
  '1 month',
  '3 months',
  'Standard AC Room',
  '• Single Photo',
  '• Couple Photo',
  '• Main Family Photo',
  '• Reel',
]);
const BOLD_TOKENS_SPLIT =
  /(25%|65%|10%|2 Days|1 month|3 months|Standard AC Room|• Single Photo|• Couple Photo|• Main Family Photo|• Reel)/g;

function renderFormattedPdfText(text: string): React.ReactNode {
  if (!text) return text;
  const parts = text.split(BOLD_TOKENS_SPLIT);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    BOLD_TOKENS.has(part) ? (
      <strong key={i} className="font-bold">
        {part}
      </strong>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    )
  );
}

function EditableSpan({
  id,
  value,
  onChange,
  className = '',
  style = {},
  tag: Tag = 'span',
  placeholder = 'Click to edit...',
  isPrintMode = false,
  multiline = false,
  isSelected = false,
  onSelect,
}: EditableSpanProps) {
  const bookletCtx = useContext(BookletContext);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const custom = bookletCtx?.textStyles?.[id];
  const baseOffsetX = custom?.offsetX || 0;
  const baseOffsetY = custom?.offsetY || 0;

  const effectiveStyle: React.CSSProperties = {
    ...style,
    display: style.textAlign ? 'block' : style.display || 'inline-block',
    userSelect: isDragging ? 'none' : 'text',
  };

  if (isPrintMode || !onChange) {
    return (
      <Tag
        className={className}
        style={{
          ...effectiveStyle,
          transform:
            baseOffsetX !== 0 || baseOffsetY !== 0
              ? `translate3d(${baseOffsetX}px, ${baseOffsetY}px, 0)`
              : style.transform,
        }}
      >
        {renderFormattedPdfText(value)}
      </Tag>
    );
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    // Only capture/drag immediately if already selected, OR on mouse/pen;
    // On touch when not yet selected, first tap selects so user can immediately drag on touch without scroll conflict.
    const startX = e.clientX;
    const startY = e.clientY;
    const startOffsetX = baseOffsetX;
    const startOffsetY = baseOffsetY;
    let moved = false;
    let latestX = startOffsetX;
    let latestY = startOffsetY;

    const targetEl = e.currentTarget;
    if (isSelected) {
      try {
        targetEl.setPointerCapture(e.pointerId);
      } catch {}
    }

    const onPointerMove = (moveEvent: PointerEvent) => {
      const s = bookletCtx?.scale || 1;
      const dx = (moveEvent.clientX - startX) / s;
      const dy = (moveEvent.clientY - startY) / s;
      if (!moved && Math.hypot(dx * s, dy * s) > 4) {
        moved = true;
        setIsDragging(true);
        window.getSelection()?.removeAllRanges();
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        if (typeof document !== 'undefined') {
          document.body.style.cursor = 'grabbing';
          document.body.style.userSelect = 'none';
        }
      }
      if (!moved) return;
      if (moveEvent.cancelable) moveEvent.preventDefault();

      let nextX = Math.round(startOffsetX + dx);
      const nextY = Math.round(startOffsetY + dy);

      if (Math.abs(nextX) <= 8) {
        nextX = 0;
        bookletCtx?.onDragGuide?.(true);
      } else {
        bookletCtx?.onDragGuide?.(false);
      }

      latestX = nextX;
      latestY = nextY;

      // Direct DOM transform for 60fps zero-lag dragging
      if (wrapperRef.current) {
        wrapperRef.current.style.transform = `translate3d(${latestX}px, ${latestY}px, 0)`;
      }
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      try {
        if (targetEl.hasPointerCapture(upEvent.pointerId)) {
          targetEl.releasePointerCapture(upEvent.pointerId);
        }
      } catch {}
      bookletCtx?.onDragGuide?.(false);
      if (moved) {
        setIsDragging(false);
        bookletCtx?.onDragPosition(id, latestX, latestY);
        onSelect?.();
      }
      if (typeof document !== 'undefined') {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  return (
    <span
      ref={wrapperRef}
      className={`relative will-change-transform ${
        effectiveStyle.display === 'block' ? 'block' : 'inline-block'
      }`}
      style={{
        transform:
          baseOffsetX !== 0 || baseOffsetY !== 0
            ? `translate3d(${baseOffsetX}px, ${baseOffsetY}px, 0)`
            : undefined,
        display: effectiveStyle.display,
        touchAction: isSelected || isDragging ? 'none' : 'manipulation',
      }}
    >
      <Tag
        contentEditable
        suppressContentEditableWarning
        className={`canva-editable relative transition-[box-shadow,background-color] duration-150 select-text outline-none ${
          isDragging
            ? 'ring-2 ring-violet-500 bg-violet-500/10 rounded shadow-lg cursor-grabbing'
            : isSelected
            ? 'ring-2 ring-violet-500 bg-violet-500/5 rounded-sm cursor-grab'
            : 'hover:ring-1 hover:ring-violet-400/50 hover:bg-violet-500/5 rounded-sm cursor-text'
        } ${className}`}
        style={{
          ...effectiveStyle,
          transform: undefined,
          touchAction: isSelected || isDragging ? 'none' : 'manipulation',
        }}
        title="Tap to edit • Drag to move"
        onPointerDown={handlePointerDown}
        onClick={(e: React.MouseEvent) => {
          e.stopPropagation();
          onSelect?.();
        }}
        onFocus={() => {
          setIsFocused(true);
          onSelect?.();
        }}
        onBlur={(e: React.FocusEvent<HTMLElement>) => {
          setIsFocused(false);
          const clone = e.currentTarget.cloneNode(true) as HTMLElement;
          clone.querySelectorAll('.no-print').forEach((n) => n.remove());
          const text = clone.innerText;
          onChange(text);
        }}
        onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
          if (!multiline && e.key === 'Enter') {
            e.preventDefault();
            (e.currentTarget as HTMLElement).blur();
          }
        }}
      >
        {isFocused ? value || placeholder : renderFormattedPdfText(value || placeholder)}
      </Tag>

      {isSelected && !isPrintMode && (
        <>
          <span className="no-print pointer-events-none absolute -top-1 -left-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500 z-40" />
          <span className="no-print pointer-events-none absolute -top-1 -right-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500 z-40" />
          <span className="no-print pointer-events-none absolute -bottom-1 -left-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500 z-40" />
          <span className="no-print pointer-events-none absolute -bottom-1 -right-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500 z-40" />
        </>
      )}
    </span>
  );
}

/* Freeform Canva Element Renderer (Text, Image, Divider) */
function FreeformElement({
  element,
  pageRef,
  isPrintMode,
  isSelected,
  onSelect,
  onChange,
  onDragGuide,
}: {
  element: CanvasElement;
  pageRef: React.RefObject<HTMLDivElement | null>;
  isPrintMode: boolean;
  isSelected: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<CanvasElement>) => void;
  onDragGuide: (snappedX: boolean) => void;
}) {
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const [liveWidth, setLiveWidth] = useState<number | null>(null);

  const curX = livePos ? livePos.x : element.x;
  const curY = livePos ? livePos.y : element.y;
  const curWidth = liveWidth !== null ? liveWidth : element.width || 40;

  const handleDragStart = (e: React.PointerEvent) => {
    if (isPrintMode) return;
    e.stopPropagation();
    onSelect();

    const container = pageRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = element.x;
    const origY = element.y;
    let moved = false;
    let latestX = origX;
    let latestY = origY;

    const targetEl = e.currentTarget as HTMLElement;
    if (isSelected) {
      try {
        targetEl.setPointerCapture(e.pointerId);
      } catch {}
    }

    const onMove = (me: PointerEvent) => {
      const dxPx = me.clientX - startX;
      const dyPx = me.clientY - startY;
      if (!moved && Math.hypot(dxPx, dyPx) > 4) {
        moved = true;
      }
      if (!moved) return;
      if (me.cancelable) me.preventDefault();
      let nx = origX + (dxPx / rect.width) * 100;
      let ny = origY + (dyPx / rect.height) * 100;
      nx = Math.max(2, Math.min(98, nx));
      ny = Math.max(2, Math.min(98, ny));

      if (Math.abs(nx - 50) <= 1.8) {
        nx = 50;
        onDragGuide(true);
      } else {
        onDragGuide(false);
      }

      latestX = Math.round(nx * 10) / 10;
      latestY = Math.round(ny * 10) / 10;
      setLivePos({ x: latestX, y: latestY });
    };

    const onUp = (upEvent: PointerEvent) => {
      try {
        if (targetEl.hasPointerCapture(upEvent.pointerId)) {
          targetEl.releasePointerCapture(upEvent.pointerId);
        }
      } catch {}
      onDragGuide(false);
      if (moved) {
        setLivePos(null);
        onChange({ x: latestX, y: latestY });
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleResizeStart = (e: React.PointerEvent) => {
    if (isPrintMode) return;
    e.stopPropagation();
    e.preventDefault();
    const container = pageRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const startX = e.clientX;
    const origW = element.width || 40;
    let latestW = origW;

    const onMove = (me: PointerEvent) => {
      me.preventDefault();
      const dxPx = me.clientX - startX;
      const dw = (dxPx / rect.width) * 100 * 1.5;
      latestW = Math.max(10, Math.min(95, Math.round(origW + dw)));
      setLiveWidth(latestW);
    };

    const onUp = () => {
      setLiveWidth(null);
      onChange({ width: latestW });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const wrapperStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${curX}%`,
    top: `${curY}%`,
    transform: 'translate3d(-50%, -50%, 0)',
    width: element.type === 'image' || element.type === 'divider' ? `${curWidth}%` : undefined,
    maxWidth: '90%',
    zIndex: isSelected ? 35 : 20,
    touchAction: isSelected ? 'none' : 'manipulation',
  };

  if (element.type === 'image') {
    return (
      <div
        style={wrapperStyle}
        onPointerDown={handleDragStart}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={`group select-none ${
          isPrintMode ? '' : 'cursor-move'
        } ${
          isSelected && !isPrintMode
            ? 'ring-2 ring-violet-500 shadow-xl'
            : !isPrintMode
            ? 'hover:ring-1 hover:ring-violet-400/70'
            : ''
        }`}
      >
        <img
          src={element.imageUrl}
          alt="Added photo"
          draggable={false}
          className="w-full h-auto object-cover block pointer-events-none"
          style={{
            filter: getCssFilter(element.imageFilter),
            borderRadius: `${element.borderRadius || 0}px`,
            opacity: element.opacity ?? 1,
          }}
        />
        {isSelected && !isPrintMode && (
          <>
            <span className="no-print pointer-events-none absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full bg-white border-2 border-violet-500" />
            <span className="no-print pointer-events-none absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-white border-2 border-violet-500" />
            <span className="no-print pointer-events-none absolute -bottom-1 -left-1 w-2.5 h-2.5 rounded-full bg-white border-2 border-violet-500" />
            <span
              onPointerDown={handleResizeStart}
              title="Drag to resize"
              className="no-print absolute -bottom-1.5 -right-1.5 w-4 h-4 rounded-full bg-violet-600 border-2 border-white shadow cursor-nwse-resize z-40"
            />
          </>
        )}
      </div>
    );
  }

  if (element.type === 'divider') {
    return (
      <div
        style={wrapperStyle}
        onPointerDown={handleDragStart}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        className={`py-2 ${isPrintMode ? '' : 'cursor-move'} ${
          isSelected && !isPrintMode ? 'ring-2 ring-violet-500 rounded' : ''
        }`}
      >
        <div
          className="w-full h-px"
          style={{
            backgroundColor: element.style?.color || '#2B2725',
            opacity: element.opacity ?? 0.35,
          }}
        />
      </div>
    );
  }

  // Freeform text element
  const st = element.style || {};
  return (
    <div
      style={wrapperStyle}
      onPointerDown={handleDragStart}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`px-2 py-1 ${
        isSelected && !isPrintMode
          ? 'ring-2 ring-violet-500 bg-violet-500/5 rounded cursor-grab'
          : !isPrintMode
          ? 'hover:ring-1 hover:ring-violet-400/50 rounded cursor-text'
          : ''
      }`}
    >
      <div
        contentEditable={!isPrintMode}
        suppressContentEditableWarning
        onBlur={(e) => onChange({ content: e.currentTarget.innerText })}
        className="outline-none whitespace-pre-wrap min-w-[60px]"
        style={{
          fontFamily: st.fontFamily || 'Montserrat',
          fontWeight: st.fontWeight || '300',
          fontStyle: st.fontStyle || 'normal',
          fontSize: st.fontSize ? `${st.fontSize}px` : '14px',
          color: st.color || '#2B2725',
          letterSpacing: st.letterSpacing || '0.12em',
          textTransform: st.textTransform || 'none',
          textAlign: st.textAlign || 'center',
        }}
      >
        {element.content || 'Double click to edit'}
      </div>
      {isSelected && !isPrintMode && (
        <>
          <span className="no-print pointer-events-none absolute -top-1 -left-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500" />
          <span className="no-print pointer-events-none absolute -top-1 -right-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500" />
          <span className="no-print pointer-events-none absolute -bottom-1 -left-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500" />
          <span className="no-print pointer-events-none absolute -bottom-1 -right-1 w-2 h-2 rounded-full bg-white border-2 border-violet-500" />
        </>
      )}
    </div>
  );
}

const SHEET_W = 794;
const SHEET_H = 1123;

export function PackageBooklet({
  pkg,
  activePageIndex,
  isPrintMode = false,
  onUpdatePkg,
  onOpenImagePicker,
  onNavigatePage,
}: PackageBookletProps) {
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(null);
  const [activeBgPopoverPageId, setActiveBgPopoverPageId] = useState<string | null>(null);
  const [showCenterGuide, setShowCenterGuide] = useState(false);
  const [pageDeleteConfirm, setPageDeleteConfirm] = useState<{ id: string; num: number } | null>(null);
  const pageRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [sheetScale, setSheetScale] = useState(1);

  useEffect(() => {
    if (isPrintMode) return;
    const el = containerRef.current;
    if (!el) return;
    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) setSheetScale(w / SHEET_W);
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isPrintMode]);

  const headlineFont = pkg.headlineFont || 'Italiana';
  const scriptFont = pkg.scriptFont || 'Alex Brush';
  const bodyFont = pkg.bodyFont || 'Montserrat';

  const pagesList: BookletPageItem[] =
    pkg.pagesList && pkg.pagesList.length > 0 ? pkg.pagesList : DEFAULT_BOOKLET_PAGES;

  const updateField = (key: keyof PackageData, val: unknown) => {
    if (onUpdatePkg) {
      onUpdatePkg((prev) => ({ ...prev, [key]: val }));
    }
  };

  const getStyleFor = (
    id: string,
    role: 'headline' | 'script' | 'body',
    baseStyle: React.CSSProperties = {}
  ): React.CSSProperties => {
    const custom = pkg.textStyles?.[id] || {};
    const defaultFamily =
      role === 'headline' ? headlineFont : role === 'script' ? scriptFont : bodyFont;
    const defaultWeight =
      role === 'headline'
        ? pkg.headlineFontWeight || '300'
        : role === 'script'
        ? pkg.scriptFontWeight || '400'
        : pkg.bodyFontWeight || '300';
    const defaultItalic =
      role === 'headline'
        ? pkg.headlineItalic
        : role === 'script'
        ? pkg.scriptItalic
        : pkg.bodyItalic;

    return {
      ...baseStyle,
      fontFamily: custom.fontFamily || defaultFamily,
      fontWeight: custom.fontWeight || defaultWeight,
      fontStyle:
        custom.fontStyle || (defaultItalic ? 'italic' : baseStyle.fontStyle || 'normal'),
      color: custom.color || baseStyle.color,
      fontSize: custom.fontSize ? `${custom.fontSize}px` : baseStyle.fontSize,
      letterSpacing: custom.letterSpacing || baseStyle.letterSpacing,
      lineHeight: custom.lineHeight || baseStyle.lineHeight,
      textTransform: custom.textTransform || baseStyle.textTransform,
      textAlign: custom.textAlign || baseStyle.textAlign,
      marginTop:
        custom.marginTop !== undefined ? `${custom.marginTop}px` : baseStyle.marginTop,
      marginBottom:
        custom.marginBottom !== undefined
          ? `${custom.marginBottom}px`
          : baseStyle.marginBottom,
      transform:
        custom.offsetX !== undefined || custom.offsetY !== undefined
          ? `translate(${custom.offsetX || 0}px, ${custom.offsetY || 0}px)`
          : baseStyle.transform,
    };
  };

  const handleToolbarStyleChange = (
    updated: TextStyleConfig,
    applyGlobally = false
  ) => {
    if (!onUpdatePkg || !selectedTarget) return;

    if (selectedTarget.kind === 'canvas-element') {
      onUpdatePkg((prev) => ({
        ...prev,
        elements: (prev.elements || []).map((el) =>
          el.id === selectedTarget.id ? { ...el, style: updated } : el
        ),
      }));
      return;
    }

    if (selectedTarget.kind !== 'text') return;

    if (applyGlobally) {
      if (selectedTarget.role === 'headline') {
        onUpdatePkg((prev) => ({
          ...prev,
          headlineFont: updated.fontFamily || prev.headlineFont,
          headlineFontWeight: updated.fontWeight || prev.headlineFontWeight,
          headlineItalic: updated.fontStyle === 'italic',
        }));
      } else if (selectedTarget.role === 'script') {
        onUpdatePkg((prev) => ({
          ...prev,
          scriptFont: updated.fontFamily || prev.scriptFont,
          scriptFontWeight: updated.fontWeight || prev.scriptFontWeight,
          scriptItalic: updated.fontStyle === 'italic',
        }));
      } else {
        onUpdatePkg((prev) => ({
          ...prev,
          bodyFont: updated.fontFamily || prev.bodyFont,
          bodyFontWeight: updated.fontWeight || prev.bodyFontWeight,
          bodyItalic: updated.fontStyle === 'italic',
        }));
      }
    }

    onUpdatePkg((prev) => ({
      ...prev,
      textStyles: {
        ...(prev.textStyles || {}),
        [selectedTarget.id]: updated,
      },
    }));
  };

  const getActiveTextStyleConfig = (): TextStyleConfig => {
    if (!selectedTarget) return {};
    if (selectedTarget.kind === 'canvas-element') {
      const el = (pkg.elements || []).find((e) => e.id === selectedTarget.id);
      return el?.style || { fontFamily: bodyFont, fontSize: 14, color: '#2B2725' };
    }
    if (selectedTarget.kind !== 'text') return {};
    const custom = pkg.textStyles?.[selectedTarget.id] || {};
    return {
      fontFamily:
        custom.fontFamily ||
        (selectedTarget.role === 'headline'
          ? headlineFont
          : selectedTarget.role === 'script'
          ? scriptFont
          : bodyFont),
      fontWeight:
        custom.fontWeight ||
        (selectedTarget.role === 'headline'
          ? pkg.headlineFontWeight || '300'
          : selectedTarget.role === 'script'
          ? pkg.scriptFontWeight || '400'
          : pkg.bodyFontWeight || '300'),
      fontStyle:
        custom.fontStyle ||
        ((selectedTarget.role === 'headline'
          ? pkg.headlineItalic
          : selectedTarget.role === 'script'
          ? pkg.scriptItalic
          : pkg.bodyItalic)
          ? 'italic'
          : 'normal'),
      color: custom.color,
      fontSize: custom.fontSize,
      letterSpacing: custom.letterSpacing,
      lineHeight: custom.lineHeight,
      textTransform: custom.textTransform,
      textAlign: custom.textAlign,
      marginTop: custom.marginTop,
      marginBottom: custom.marginBottom,
      offsetX: custom.offsetX,
      offsetY: custom.offsetY,
    };
  };

  const handleUpdatePageBg = (pageId: string, bg: PageBackgroundConfig) => {
    if (!onUpdatePkg) return;
    onUpdatePkg((prev) => {
      const updated = {
        ...(prev.pageBackgrounds || {}),
        [pageId]: { ...(prev.pageBackgrounds?.[pageId] || {}), ...bg },
      };
      if (pageId === 'cover' && bg.image !== undefined) {
        return {
          ...prev,
          coverImage: bg.image || '',
          pageBackgrounds: updated,
        };
      }
      return { ...prev, pageBackgrounds: updated };
    });
  };

  const handleApplyBgToAllPages = (bg: PageBackgroundConfig) => {
    if (!onUpdatePkg) return;
    const updated: Record<string, PageBackgroundConfig> = {};
    pagesList.forEach((p) => {
      updated[p.id] = { ...bg };
    });
    onUpdatePkg((prev) => ({
      ...prev,
      ...(bg.image !== undefined ? { coverImage: bg.image || '' } : {}),
      pageBackgrounds: updated,
    }));
    setActiveBgPopoverPageId(null);
  };

  const handleAddPage = () => {
    const newId = `page-${Date.now()}`;
    const newPage: BookletPageItem = {
      id: newId,
      type: 'custom',
      title: 'SPECIAL HIGHLIGHTS',
      subtitle: 'Memories & Notes',
      content:
        'Click to customize this page. You can share your story, vendor details, special shooting guidelines, or personalized messages for your couple.',
    };
    const updated = [...pagesList, newPage];
    updateField('pagesList', updated);
    if (onNavigatePage) {
      onNavigatePage(updated.length - 1);
    }
  };

  const handleDeletePage = (pageId: string) => {
    if (pagesList.length <= 1) return;
    const idx = pagesList.findIndex((p) => p.id === pageId);
    const updated = pagesList.filter((p) => p.id !== pageId);
    updateField('pagesList', updated);
    if (onNavigatePage) {
      onNavigatePage(Math.max(0, Math.min(idx, updated.length - 1)));
    }
  };

  const handleUpdateCustomPage = (pageId: string, patch: Partial<BookletPageItem>) => {
    const updated = pagesList.map((p) => (p.id === pageId ? { ...p, ...patch } : p));
    updateField('pagesList', updated);
  };

  const handleBgImagePan = (e: React.PointerEvent, pageId: string) => {
    if (isPrintMode) return;
    e.stopPropagation();
    setSelectedTarget({
      kind: 'bg-image',
      pageId,
      label: pageId === 'cover' ? 'Cover Photo' : 'Page Photo',
    });

    const bg = pkg.pageBackgrounds?.[pageId] || {};
    const startX = e.clientX;
    const startY = e.clientY;
    const origPosX = bg.imagePositionX ?? 50;
    const origPosY = bg.imagePositionY ?? 50;
    let moved = false;

    const onMove = (me: PointerEvent) => {
      const dx = me.clientX - startX;
      const dy = me.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 5) moved = true;
      if (!moved) return;
      me.preventDefault();
      const nextX = Math.max(0, Math.min(100, Math.round(origPosX - dx * 0.15)));
      const nextY = Math.max(0, Math.min(100, Math.round(origPosY - dy * 0.15)));
      handleUpdatePageBg(pageId, { imagePositionX: nextX, imagePositionY: nextY });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const pCls = (screenCls: string, printCls: string) =>
    isPrintMode ? printCls : screenCls;

  const isTextSelected = (id: string) =>
    selectedTarget?.kind === 'text' && selectedTarget.id === id;

  const selectText = (id: string, label: string, role: 'headline' | 'script' | 'body') => {
    setSelectedTarget({ kind: 'text', id, label, role });
  };

  const renderPageContent = (page: BookletPageItem, pageIdx: number) => {
    const pageBg = pkg.pageBackgrounds?.[page.id] || {};
    const defaultBgColor = page.type === 'cover' ? '#0A0A0A' : '#DFD9D2';
    const effectiveBgColor = pageBg.color || defaultBgColor;
    const defaultGradient =
      page.type === 'scope' || page.type === 'deliverables'
        ? 'radial-gradient(circle at 68% 32%, #EFECE7 0%, #DFD9D2 58%, #CFC8C0 100%)'
        : undefined;
    const effectiveGradient = pageBg.gradient ?? defaultGradient;

    const effectiveBgImage =
      page.type === 'cover'
        ? pkg.coverImage?.trim() || pageBg.image?.trim() || undefined
        : pageBg.image?.trim() || undefined;

    const imageFilter: ImageFilterType =
      pageBg.imageFilter || (page.type === 'cover' ? 'grayscale' : 'none');
    const posX = pageBg.imagePositionX ?? 50;
    const posY = pageBg.imagePositionY ?? 50;
    const scale = pageBg.imageScale ?? 1;
    const overlayOpacity = pageBg.overlayOpacity ?? (page.type === 'cover' ? 0.25 : 0.35);

    const isDark = isDarkColor(effectiveBgColor) || Boolean(effectiveBgImage);
    const textColorClass = isDark ? 'text-white' : 'text-[#1F1D1B]';
    const isLast = pageIdx === pagesList.length - 1;
    const isCover = page.type === 'cover';
    const isBgSelected =
      selectedTarget?.kind === 'bg-image' && selectedTarget.pageId === page.id;

    const pageElements = (pkg.elements || []).filter((el) => el.pageId === page.id);

    const sheetNode = (
      <div
        key={page.id}
        ref={(el) => {
          pageRefs.current[page.id] = el;
        }}
        className={`pdf-sheet ${isLast ? 'pdf-sheet-last' : ''} relative ${
          isPrintMode
            ? isCover
              ? 'w-full rounded-none shadow-none p-0 bg-[#0A0A0A]'
              : 'w-full rounded-none shadow-none px-[86px] py-[64px]'
            : isCover
            ? 'rounded-xl shadow-2xl p-0 bg-[#0A0A0A]'
            : 'rounded-xl shadow-2xl px-[86px] py-[64px]'
        } overflow-hidden flex flex-col justify-between select-text ${textColorClass}`}
        style={
          isCover
            ? {
                ...(isPrintMode
                  ? isLast
                    ? { breakAfter: 'avoid', pageBreakAfter: 'avoid' }
                    : {}
                  : {
                      width: `${SHEET_W}px`,
                      height: `${SHEET_H}px`,
                      transform: `scale(${sheetScale})`,
                      transformOrigin: 'top left',
                    }),
              }
            : {
                backgroundColor: effectiveBgImage ? 'transparent' : effectiveBgColor,
                backgroundImage:
                  !effectiveBgImage && effectiveGradient ? effectiveGradient : undefined,
                ...(isPrintMode
                  ? isLast
                    ? { breakAfter: 'avoid', pageBreakAfter: 'avoid' }
                    : {}
                  : {
                      width: `${SHEET_W}px`,
                      height: `${SHEET_H}px`,
                      transform: `scale(${sheetScale})`,
                      transformOrigin: 'top left',
                    }),
              }
        }
        onClick={() => {
          setSelectedTarget(null);
          setActiveBgPopoverPageId(null);
        }}
      >
        {/* Snap Center Alignment Guide */}
        {showCenterGuide && !isPrintMode && (
          <div className="no-print pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-px bg-violet-500/80 z-50" />
        )}

        {/* Cover Inner Framed Container OR Full-bleed Page Background Image */}
        {isCover ? (
          <div
            className={`relative w-full h-full flex-1 overflow-hidden flex flex-col justify-between p-5 sm:p-8 ${
              isBgSelected && !isPrintMode ? 'ring-2 ring-violet-500' : ''
            }`}
            style={{ backgroundColor: effectiveBgColor }}
            onPointerDown={(e) => {
              if (effectiveBgImage && e.target === e.currentTarget) {
                handleBgImagePan(e, page.id);
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (effectiveBgImage) {
                setSelectedTarget({
                  kind: 'bg-image',
                  pageId: page.id,
                  label: 'Cover Photo',
                });
              } else {
                setSelectedTarget(null);
              }
            }}
          >
            {effectiveBgImage && (
              <img
                src={effectiveBgImage}
                alt="Cover Background"
                draggable={false}
                onPointerDown={(e) => handleBgImagePan(e, page.id)}
                className={`absolute inset-0 w-full h-full object-cover z-0 ${
                  isPrintMode ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'
                }`}
                style={{
                  objectPosition: `${posX}% ${posY}%`,
                  transform: scale !== 1 ? `scale(${scale})` : undefined,
                  filter: getCssFilter(imageFilter),
                }}
              />
            )}
            {effectiveBgImage && (
              <div
                className="absolute inset-0 pointer-events-none z-0 print-cover-overlay"
                style={{
                  backgroundColor: '#000000',
                  opacity: overlayOpacity,
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
              />
            )}

            {/* Cover Typography matching PDF Page 1 */}
            <div className="relative z-10 text-center mt-auto mb-[88px] px-8">
              <h1 className="text-[74px] tracking-[0.22em] uppercase font-normal leading-none drop-shadow-sm">
                <EditableSpan
                  id="coverBrand"
                  label="Brand Header"
                  role="headline"
                  value={pkg.coverBrand || 'REELMAN'}
                  onChange={(val) => updateField('coverBrand', val)}
                  style={getStyleFor('coverBrand', 'headline')}
                  isSelected={isTextSelected('coverBrand')}
                  onSelect={() => selectText('coverBrand', 'Brand Header', 'headline')}
                  isPrintMode={isPrintMode}
                />
              </h1>

              <p className="text-[86px] -mt-[26px] leading-none drop-shadow-sm block">
                <EditableSpan
                  id="coverSubtitle"
                  label="Cover Subtitle"
                  role="script"
                  value={pkg.coverSubtitle || 'Production'}
                  onChange={(val) => updateField('coverSubtitle', val)}
                  style={getStyleFor('coverSubtitle', 'script')}
                  isSelected={isTextSelected('coverSubtitle')}
                  onSelect={() => selectText('coverSubtitle', 'Cover Subtitle', 'script')}
                  isPrintMode={isPrintMode}
                />
              </p>

              {pkg.clientName && (
                <p className="tracking-[0.22em] text-[14px] uppercase mt-6 block opacity-85">
                  <EditableSpan
                    id="clientName"
                    label="Client Name"
                    role="body"
                    value={`Curated for ${pkg.clientName}`}
                    onChange={(val) =>
                      updateField('clientName', val.replace('Curated for ', ''))
                    }
                    style={getStyleFor('clientName', 'body')}
                    isSelected={isTextSelected('clientName')}
                    onSelect={() => selectText('clientName', 'Client Name', 'body')}
                    isPrintMode={isPrintMode}
                  />
                </p>
              )}
            </div>

            <div className="relative z-10 text-center pb-2">
              <p className="tracking-[0.25em] text-[11px] uppercase opacity-70 leading-[1.35] whitespace-pre-line">
                <EditableSpan
                  id="coverFooterText"
                  label="Cover Footer"
                  role="body"
                  value={pkg.coverFooterText || `${pkg.coverBrand || 'REELMAN'}\nPRODUCTION.`}
                  onChange={(val) => updateField('coverFooterText', val)}
                  style={getStyleFor('coverFooterText', 'body')}
                  isSelected={isTextSelected('coverFooterText')}
                  onSelect={() => selectText('coverFooterText', 'Cover Footer', 'body')}
                  isPrintMode={isPrintMode}
                  multiline
                />
              </p>
            </div>

            {/* Freeform elements on cover */}
            {pageElements.map((el) => (
              <FreeformElement
                key={el.id}
                element={el}
                pageRef={{ current: pageRefs.current[page.id] }}
                isPrintMode={isPrintMode}
                isSelected={
                  selectedTarget?.kind === 'canvas-element' &&
                  selectedTarget.id === el.id
                }
                onSelect={() =>
                  setSelectedTarget({
                    kind: 'canvas-element',
                    id: el.id,
                    elementType: el.type,
                  })
                }
                onChange={(patch) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((item) =>
                      item.id === el.id ? { ...item, ...patch } : item
                    ),
                  }));
                }}
                onDragGuide={setShowCenterGuide}
              />
            ))}
          </div>
        ) : (
          <>
            {/* Background photo for non-cover pages if added */}
            {effectiveBgImage && (
              <>
                <img
                  src={effectiveBgImage}
                  alt="Page Background"
                  draggable={false}
                  onPointerDown={(e) => handleBgImagePan(e, page.id)}
                  className={`absolute inset-0 w-full h-full object-cover z-0 ${
                    isPrintMode ? 'pointer-events-none' : 'cursor-grab'
                  }`}
                  style={{
                    objectPosition: `${posX}% ${posY}%`,
                    transform: scale !== 1 ? `scale(${scale})` : undefined,
                    filter: getCssFilter(imageFilter),
                  }}
                />
                <div
                  className="absolute inset-0 pointer-events-none z-0 print-cover-overlay"
                  style={{
                    backgroundColor: '#000000',
                    opacity: overlayOpacity,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                />
              </>
            )}

            {/* Page Top Control Bar */}
            {!isPrintMode && (
              <div className="no-print relative z-30 flex items-center justify-between w-full pb-1">
                <span
                  className={`text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-md ${
                    isDark
                      ? 'bg-black/50 text-white/90'
                      : 'bg-black/5 text-[#2B2725]/70'
                  }`}
                >
                  Page {pageIdx + 1} of {pagesList.length}
                </span>

                <div className="flex items-center gap-1">
                  {effectiveBgImage && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTarget({
                          kind: 'bg-image',
                          pageId: page.id,
                          label: `Page ${pageIdx + 1} Photo`,
                        });
                      }}
                      className="px-2 py-1 rounded-md text-[11px] font-medium bg-black/50 text-white flex items-center gap-1"
                    >
                      <ImageIcon className="w-3 h-3" />
                      Edit Photo
                    </button>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveBgPopoverPageId(
                          activeBgPopoverPageId === page.id ? null : page.id
                        );
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                        isDark
                          ? 'bg-black/60 hover:bg-black/80 text-white border border-white/20'
                          : 'bg-white/80 hover:bg-white text-gray-800 border border-black/10 shadow-2xs'
                      }`}
                    >
                      <Palette className="w-3 h-3 text-violet-600" />
                      <span className="hidden sm:inline">Background</span>
                    </button>

                    {activeBgPopoverPageId === page.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="absolute top-8 right-0 z-50 p-3 bg-white text-gray-800 rounded-xl shadow-2xl border border-gray-200 w-64 space-y-2.5 text-xs animate-in fade-in zoom-in-95 duration-100"
                      >
                        <div className="flex items-center justify-between font-semibold pb-1 border-b border-gray-100 text-[11px]">
                          <span>Page {pageIdx + 1} Background</span>
                          <button
                            type="button"
                            onClick={() => setActiveBgPopoverPageId(null)}
                            className="text-gray-400 hover:text-gray-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="grid grid-cols-4 gap-1.5">
                          {BG_PALETTE.map((c) => (
                            <button
                              key={c.value}
                              type="button"
                              onClick={() =>
                                handleUpdatePageBg(page.id, { color: c.value, gradient: '' })
                              }
                              className="h-7 rounded-md border border-gray-300 relative flex items-center justify-center hover:scale-105 transition-transform"
                              style={{ backgroundColor: c.value }}
                              title={c.label}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5 pt-1">
                          <input
                            type="color"
                            value={effectiveBgColor}
                            onChange={(e) =>
                              handleUpdatePageBg(page.id, {
                                color: e.target.value,
                                gradient: '',
                              })
                            }
                            className="w-7 h-7 rounded cursor-pointer border border-gray-200 p-0.5"
                          />
                          <span className="text-[10px] text-gray-500 font-mono">
                            {effectiveBgColor}
                          </span>
                        </div>

                        <div className="pt-1.5 border-t border-gray-100 flex items-center gap-1">
                          <label className="flex-1 text-center py-1.5 px-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded text-[11px] font-medium cursor-pointer flex items-center justify-center gap-1">
                            <Upload className="w-3 h-3 text-violet-600" />
                            <span>Add Photo</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = (ev) => {
                                    if (ev.target?.result) {
                                      handleUpdatePageBg(page.id, {
                                        image: ev.target.result as string,
                                      });
                                    }
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                            />
                          </label>
                          {effectiveBgImage && (
                            <button
                              type="button"
                              onClick={() => handleUpdatePageBg(page.id, { image: '' })}
                              className="py-1.5 px-2 bg-red-50 hover:bg-red-100 text-red-600 rounded text-[11px] font-medium"
                            >
                              Remove
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleApplyBgToAllPages({
                              color: effectiveBgColor,
                              gradient: effectiveGradient,
                            })
                          }
                          className="w-full py-1.5 text-center bg-gray-100 hover:bg-gray-200 text-gray-800 rounded text-[10px] font-semibold"
                        >
                          Apply color to all interior pages
                        </button>
                      </div>
                    )}
                  </div>

                  {pagesList.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPageDeleteConfirm({ id: page.id, num: pageIdx + 1 });
                      }}
                      className={`p-1 rounded-md transition-colors ${
                        isDark
                          ? 'bg-black/50 hover:bg-red-600 text-white/80'
                          : 'bg-white/80 hover:bg-red-50 text-gray-500 hover:text-red-600 border border-black/10'
                      }`}
                      title="Delete page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* PAGE 2: STORY (Who we are?) - Matches PDF Page 2 */}
            {page.type === 'story' && (
              <>
                <div className="flex-1 flex flex-col justify-start pt-[130px] space-y-[68px] z-10">
                  <h2 className="text-center text-[32px] tracking-[0.22em] font-normal">
                    <EditableSpan
                      id="whoWeAreTitle"
                      label="Page 2 Title"
                      role="headline"
                      value={pkg.whoWeAreTitle || 'Who we are?'}
                      onChange={(val) => updateField('whoWeAreTitle', val)}
                      style={getStyleFor('whoWeAreTitle', 'headline')}
                      isSelected={isTextSelected('whoWeAreTitle')}
                      onSelect={() =>
                        selectText('whoWeAreTitle', 'Who We Are Title', 'headline')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <div className="text-[16px] tracking-[0.15em] leading-[2.05] text-justify">
                    <EditableSpan
                      id="whoWeAreText"
                      label="Who We Are Story"
                      role="body"
                      value={pkg.whoWeAreText}
                      onChange={(val) => updateField('whoWeAreText', val)}
                      style={getStyleFor('whoWeAreText', 'body')}
                      isSelected={isTextSelected('whoWeAreText')}
                      onSelect={() =>
                        selectText('whoWeAreText', 'Who We Are Story', 'body')
                      }
                      isPrintMode={isPrintMode}
                      multiline
                    />
                  </div>
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[14px] tracking-[0.18em] italic opacity-75">
                    <EditableSpan
                      id="whoWeAreFooter"
                      label="Story Footer"
                      role="body"
                      value={pkg.whoWeAreFooter || 'Reelman Production'}
                      onChange={(val) => updateField('whoWeAreFooter', val)}
                      style={getStyleFor('whoWeAreFooter', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('whoWeAreFooter')}
                      onSelect={() =>
                        selectText('whoWeAreFooter', 'Story Footer', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 3: WEDDING PRICELIST - Matches PDF Page 3 */}
            {page.type === 'scope' && (
              <>
                <div className="text-right z-10 pt-2">
                  <h2 className="text-[48px] tracking-[0.2em] uppercase font-normal leading-none">
                    <EditableSpan
                      id="pricelistTitle"
                      label="Pricelist Header"
                      role="headline"
                      value={pkg.pricelistTitle || 'WEDDING'}
                      onChange={(val) => updateField('pricelistTitle', val)}
                      style={getStyleFor('pricelistTitle', 'headline')}
                      isSelected={isTextSelected('pricelistTitle')}
                      onSelect={() =>
                        selectText('pricelistTitle', 'Pricelist Header', 'headline')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>
                  <p className="text-[58px] -mt-[22px] mr-2 leading-none opacity-90">
                    <EditableSpan
                      id="pricelistSubtitle"
                      label="Pricelist Subtitle"
                      role="script"
                      value={pkg.pricelistSubtitle || 'pricelist'}
                      onChange={(val) => updateField('pricelistSubtitle', val)}
                      style={getStyleFor('pricelistSubtitle', 'script')}
                      isSelected={isTextSelected('pricelistSubtitle')}
                      onSelect={() =>
                        selectText('pricelistSubtitle', 'Pricelist Subtitle', 'script')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>

                <div className="z-10 my-auto space-y-[48px] max-w-md w-full">
                  {pkg.events?.map((evt, idx) => (
                    <div key={idx} className="space-y-3 relative group/evt">
                      <div className="flex items-center justify-between">
                        <h3 className="text-[24px] tracking-[0.2em] uppercase font-normal">
                          <EditableSpan
                            id={`event-${idx}`}
                            label={`Event: ${evt.name}`}
                            role="headline"
                            value={evt.name}
                            onChange={(val) => {
                              const updated = [...pkg.events];
                              updated[idx] = { ...updated[idx], name: val };
                              updateField('events', updated);
                            }}
                            style={getStyleFor(`event-${idx}`, 'headline')}
                            isSelected={isTextSelected(`event-${idx}`)}
                            onSelect={() =>
                              selectText(`event-${idx}`, evt.name, 'headline')
                            }
                            isPrintMode={isPrintMode}
                          />
                        </h3>
                        {!isPrintMode && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'events',
                                pkg.events.filter((_, i) => i !== idx)
                              )
                            }
                            className="no-print opacity-0 group-hover/evt:opacity-100 text-gray-400 hover:text-red-500 p-1"
                            title="Remove event"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {evt.crew.map((member, mIdx) => (
                          <p
                            key={mIdx}
                            className="text-[16px] tracking-[0.16em] leading-[1.9] opacity-85"
                          >
                            <EditableSpan
                              id={`crew-${idx}-${mIdx}`}
                              label="Crew Member"
                              role="body"
                              value={member}
                              onChange={(val) => {
                                const updated = [...pkg.events];
                                const crew = [...updated[idx].crew];
                                crew[mIdx] = val;
                                updated[idx] = { ...updated[idx], crew };
                                updateField('events', updated);
                              }}
                              style={getStyleFor(`crew-${idx}-${mIdx}`, 'body')}
                              isSelected={isTextSelected(`crew-${idx}-${mIdx}`)}
                              onSelect={() =>
                                selectText(`crew-${idx}-${mIdx}`, 'Crew Member', 'body')
                              }
                              isPrintMode={isPrintMode}
                            />
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}

                  {!isPrintMode && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField('events', [
                          ...(pkg.events || []),
                          {
                            name: 'NEW EVENT',
                            crew: ['One Photographer', 'One Filmmaker'],
                          },
                        ])
                      }
                      className="no-print text-[11px] text-[#2B2725] font-medium flex items-center gap-1 py-0.5 px-2 rounded border border-dashed border-[#2B2725]/30 hover:bg-black/5"
                    >
                      <Plus className="w-3 h-3" /> Add Event
                    </button>
                  )}
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] sm:text-[11px] tracking-[0.16em] italic opacity-75">
                    <EditableSpan
                      id="contactWebP3"
                      label="Website Footer"
                      role="body"
                      value={pkg.contactWebsite}
                      onChange={(val) => updateField('contactWebsite', val)}
                      style={getStyleFor('contactWebP3', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('contactWebP3')}
                      onSelect={() =>
                        selectText('contactWebP3', 'Website Footer', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 4: DELIVERABLES - Matches PDF Page 4 */}
            {page.type === 'deliverables' && (
              <>
                <div className="z-10 pt-[70px] space-y-[52px]">
                  <h2 className="text-[34px] tracking-[0.22em] uppercase font-normal">
                    <EditableSpan
                      id="deliverablesTitle"
                      label="Deliverables Title"
                      role="headline"
                      value={pkg.deliverablesTitle || 'DELIVERABLES'}
                      onChange={(val) => updateField('deliverablesTitle', val)}
                      style={getStyleFor('deliverablesTitle', 'headline')}
                      isSelected={isTextSelected('deliverablesTitle')}
                      onSelect={() =>
                        selectText(
                          'deliverablesTitle',
                          'Deliverables Title',
                          'headline'
                        )
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <ul className="space-y-3 pl-2">
                    {pkg.deliverables.map((item, idx) => (
                      <li
                        key={idx}
                        className="text-[18px] tracking-[0.16em] flex items-center justify-between group/deliv opacity-90"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                          <EditableSpan
                            id={`deliv-${idx}`}
                            label="Deliverable Item"
                            role="body"
                            value={item}
                            onChange={(val) => {
                              const updated = [...pkg.deliverables];
                              updated[idx] = val;
                              updateField('deliverables', updated);
                            }}
                            style={getStyleFor(`deliv-${idx}`, 'body')}
                            isSelected={isTextSelected(`deliv-${idx}`)}
                            onSelect={() =>
                              selectText(`deliv-${idx}`, 'Deliverable', 'body')
                            }
                            isPrintMode={isPrintMode}
                          />
                        </div>
                        {!isPrintMode && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'deliverables',
                                pkg.deliverables.filter((_, i) => i !== idx)
                              )
                            }
                            className="no-print opacity-0 group-hover/deliv:opacity-100 text-gray-400 hover:text-red-500 p-0.5"
                            title="Delete item"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>

                  {!isPrintMode && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField('deliverables', [
                          ...pkg.deliverables,
                          'New Deliverable',
                        ])
                      }
                      className="no-print text-[11px] text-[#2B2725] font-medium flex items-center gap-1 py-0.5 px-2 rounded border border-dashed border-[#2B2725]/30 hover:bg-black/5"
                    >
                      <Plus className="w-3 h-3" /> Add Item
                    </button>
                  )}
                </div>

                <div className="z-10 mt-auto mb-[108px] text-center space-y-2">
                  <p className="text-[17px] tracking-[0.18em]">
                    <EditableSpan
                      id="totalAmountLabel"
                      label="Price Label"
                      role="body"
                      value={pkg.totalAmountLabel || 'Total Amount :'}
                      onChange={(val) => updateField('totalAmountLabel', val)}
                      style={getStyleFor('totalAmountLabel', 'body')}
                      isSelected={isTextSelected('totalAmountLabel')}
                      onSelect={() =>
                        selectText('totalAmountLabel', 'Price Label', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />{' '}
                    <EditableSpan
                      id="totalAmount"
                      label="Total Amount"
                      role="body"
                      value={pkg.totalAmount}
                      onChange={(val) => updateField('totalAmount', val)}
                      style={getStyleFor('totalAmount', 'body', {
                        fontWeight: '700',
                      })}
                      isSelected={isTextSelected('totalAmount')}
                      onSelect={() => selectText('totalAmount', 'Total Amount', 'body')}
                      isPrintMode={isPrintMode}
                    />
                  </p>
                  {pkg.amountNote && (
                    <p className="text-[12px] tracking-[0.14em] opacity-75">
                      <EditableSpan
                        id="amountNote"
                        label="Amount Note"
                        role="body"
                        value={pkg.amountNote}
                        onChange={(val) => updateField('amountNote', val)}
                        style={getStyleFor('amountNote', 'body')}
                        isSelected={isTextSelected('amountNote')}
                        onSelect={() =>
                          selectText('amountNote', 'Amount Note', 'body')
                        }
                        isPrintMode={isPrintMode}
                      />
                    </p>
                  )}
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] sm:text-[11px] tracking-[0.16em] italic opacity-75">
                    <EditableSpan
                      id="contactWebP4"
                      label="Website Footer"
                      role="body"
                      value={pkg.contactWebsite}
                      onChange={(val) => updateField('contactWebsite', val)}
                      style={getStyleFor('contactWebP4', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('contactWebP4')}
                      onSelect={() =>
                        selectText('contactWebP4', 'Website Footer', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 5: TERMS & CONDITIONS - Matches PDF Page 5 */}
            {page.type === 'terms' && (
              <>
                <div className="z-10 pt-[28px] space-y-[48px] my-auto">
                  <h2 className="text-center text-[28px] tracking-[0.22em] font-normal">
                    <EditableSpan
                      id="termsTitle"
                      label="Terms Title"
                      role="headline"
                      value={pkg.termsTitle || 'Terms and Conditions'}
                      onChange={(val) => updateField('termsTitle', val)}
                      style={getStyleFor('termsTitle', 'headline')}
                      isSelected={isTextSelected('termsTitle')}
                      onSelect={() =>
                        selectText('termsTitle', 'Terms Title', 'headline')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <div className="space-y-[32px]">
                    {pkg.terms.map((term, idx) => (
                      <div key={idx} className="space-y-2 relative group/term">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[15px] tracking-[0.15em] font-semibold flex items-center gap-2.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                            <EditableSpan
                              id={`term-title-${idx}`}
                              label="Term Heading"
                              role="body"
                              value={term.title}
                              onChange={(val) => {
                                const updated = [...pkg.terms];
                                updated[idx] = { ...updated[idx], title: val };
                                updateField('terms', updated);
                              }}
                              style={getStyleFor(`term-title-${idx}`, 'body', {
                                fontWeight: '700',
                              })}
                              isSelected={isTextSelected(`term-title-${idx}`)}
                              onSelect={() =>
                                selectText(`term-title-${idx}`, 'Term Heading', 'body')
                              }
                              isPrintMode={isPrintMode}
                            />
                          </h4>
                          {!isPrintMode && (
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  'terms',
                                  pkg.terms.filter((_, i) => i !== idx)
                                )
                              }
                              className="no-print opacity-0 group-hover/term:opacity-100 text-gray-400 hover:text-red-500 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <p className="text-[14px] tracking-[0.13em] leading-[1.8] opacity-85">
                          <EditableSpan
                            id={`term-desc-${idx}`}
                            label="Term Description"
                            role="body"
                            value={term.description}
                            onChange={(val) => {
                              const updated = [...pkg.terms];
                              updated[idx] = { ...updated[idx], description: val };
                              updateField('terms', updated);
                            }}
                            style={getStyleFor(`term-desc-${idx}`, 'body')}
                            isSelected={isTextSelected(`term-desc-${idx}`)}
                            onSelect={() =>
                              selectText(`term-desc-${idx}`, 'Term Description', 'body')
                            }
                            isPrintMode={isPrintMode}
                            multiline
                          />
                        </p>
                      </div>
                    ))}
                  </div>

                  {!isPrintMode && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField('terms', [
                          ...pkg.terms,
                          { title: 'New Term', description: 'Enter term description...' },
                        ])
                      }
                      className="no-print text-[11px] text-[#2B2725] font-medium flex items-center gap-1 py-0.5 px-2 rounded border border-dashed border-[#2B2725]/30 hover:bg-black/5"
                    >
                      <Plus className="w-3 h-3" /> Add Term
                    </button>
                  )}
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] sm:text-[11px] tracking-[0.18em] italic opacity-75">
                    <EditableSpan
                      id="termsFooter"
                      label="Footer"
                      role="body"
                      value={pkg.whoWeAreFooter || 'Reelman Production'}
                      onChange={(val) => updateField('whoWeAreFooter', val)}
                      style={getStyleFor('termsFooter', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('termsFooter')}
                      onSelect={() => selectText('termsFooter', 'Footer', 'body')}
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 6: DELIVERY OF KEY PHOTOS - Matches PDF Page 6 */}
            {page.type === 'delivery' && (
              <>
                <div className="z-10 pt-[48px] space-y-[44px] my-auto">
                  <div className="space-y-[40px]">
                    {pkg.deliveries.map((del, idx) => (
                      <div key={idx} className="space-y-3 relative group/del">
                        <div className="flex items-center justify-between">
                          <h4 className="text-[15px] tracking-[0.15em] font-bold flex items-center gap-2.5">
                            {idx > 0 && (
                              <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                            )}
                            <EditableSpan
                              id={`del-title-${idx}`}
                              label="Delivery Heading"
                              role="body"
                              value={del.title}
                              onChange={(val) => {
                                const updated = [...pkg.deliveries];
                                updated[idx] = { ...updated[idx], title: val };
                                updateField('deliveries', updated);
                              }}
                              style={getStyleFor(`del-title-${idx}`, 'body', {
                                fontWeight: '700',
                              })}
                              isSelected={isTextSelected(`del-title-${idx}`)}
                              onSelect={() =>
                                selectText(`del-title-${idx}`, 'Delivery Heading', 'body')
                              }
                              isPrintMode={isPrintMode}
                            />
                          </h4>
                          {!isPrintMode && (
                            <button
                              type="button"
                              onClick={() =>
                                updateField(
                                  'deliveries',
                                  pkg.deliveries.filter((_, i) => i !== idx)
                                )
                              }
                              className="no-print opacity-0 group-hover/del:opacity-100 text-gray-400 hover:text-red-500 p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                        <p className="text-[14px] tracking-[0.13em] leading-[1.85] opacity-85 whitespace-pre-line">
                          <EditableSpan
                            id={`del-desc-${idx}`}
                            label="Delivery Details"
                            role="body"
                            value={del.description}
                            onChange={(val) => {
                              const updated = [...pkg.deliveries];
                              updated[idx] = { ...updated[idx], description: val };
                              updateField('deliveries', updated);
                            }}
                            style={getStyleFor(`del-desc-${idx}`, 'body')}
                            isSelected={isTextSelected(`del-desc-${idx}`)}
                            onSelect={() =>
                              selectText(`del-desc-${idx}`, 'Delivery Details', 'body')
                            }
                            isPrintMode={isPrintMode}
                            multiline
                          />
                        </p>
                      </div>
                    ))}
                  </div>

                  {!isPrintMode && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField('deliveries', [
                          ...pkg.deliveries,
                          { title: 'New Milestone', description: 'Details...' },
                        ])
                      }
                      className="no-print text-[11px] text-[#2B2725] font-medium flex items-center gap-1 py-0.5 px-2 rounded border border-dashed border-[#2B2725]/30 hover:bg-black/5"
                    >
                      <Plus className="w-3 h-3" /> Add Delivery Section
                    </button>
                  )}
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] sm:text-[11px] tracking-[0.18em] italic opacity-75">
                    <EditableSpan
                      id="delFooter"
                      label="Footer"
                      role="body"
                      value={pkg.whoWeAreFooter || 'Reelman Production'}
                      onChange={(val) => updateField('whoWeAreFooter', val)}
                      style={getStyleFor('delFooter', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('delFooter')}
                      onSelect={() => selectText('delFooter', 'Footer', 'body')}
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 7: ADDITIONAL REQUESTS - Matches PDF Page 7 */}
            {page.type === 'policies' && (
              <>
                <div className="z-10 pt-[28px] space-y-[48px] my-auto">
                  <h2 className="text-center text-[17px] tracking-[0.2em] font-bold">
                    <EditableSpan
                      id="policiesTitle"
                      label="Requests Title"
                      role="body"
                      value={pkg.policiesTitle || 'Additional Requests'}
                      onChange={(val) => updateField('policiesTitle', val)}
                      style={getStyleFor('policiesTitle', 'body', {
                        fontWeight: '700',
                      })}
                      isSelected={isTextSelected('policiesTitle')}
                      onSelect={() =>
                        selectText('policiesTitle', 'Requests Title', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <ul className="space-y-[28px]">
                    {pkg.policies.map((pol, idx) => (
                      <li
                        key={idx}
                        className="text-[14px] tracking-[0.13em] leading-[1.8] opacity-85 flex items-start justify-between gap-2 group/pol"
                      >
                        <div className="flex items-start gap-3">
                          <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0 mt-2.5" />
                          <EditableSpan
                            id={`policy-${idx}`}
                            label="Policy Item"
                            role="body"
                            value={pol}
                            onChange={(val) => {
                              const updated = [...pkg.policies];
                              updated[idx] = val;
                              updateField('policies', updated);
                            }}
                            style={getStyleFor(`policy-${idx}`, 'body')}
                            isSelected={isTextSelected(`policy-${idx}`)}
                            onSelect={() =>
                              selectText(`policy-${idx}`, 'Policy Item', 'body')
                            }
                            isPrintMode={isPrintMode}
                            multiline
                          />
                        </div>
                        {!isPrintMode && (
                          <button
                            type="button"
                            onClick={() =>
                              updateField(
                                'policies',
                                pkg.policies.filter((_, i) => i !== idx)
                              )
                            }
                            className="no-print opacity-0 group-hover/pol:opacity-100 text-gray-400 hover:text-red-500 p-0.5 shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>

                  {!isPrintMode && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField('policies', [
                          ...pkg.policies,
                          'New additional request...',
                        ])
                      }
                      className="no-print text-[11px] text-[#2B2725] font-medium flex items-center gap-1 py-0.5 px-2 rounded border border-dashed border-[#2B2725]/30 hover:bg-black/5"
                    >
                      <Plus className="w-3 h-3" /> Add Request
                    </button>
                  )}
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] sm:text-[11px] tracking-[0.18em] italic opacity-75">
                    <EditableSpan
                      id="polFooter"
                      label="Footer"
                      role="body"
                      value={pkg.whoWeAreFooter || 'Reelman Production'}
                      onChange={(val) => updateField('whoWeAreFooter', val)}
                      style={getStyleFor('polFooter', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('polFooter')}
                      onSelect={() => selectText('polFooter', 'Footer', 'body')}
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* PAGE 8: GET IN TOUCH - Matches PDF Page 8 */}
            {page.type === 'contact' && (
              <>
                <div className="z-10 my-auto text-center space-y-[56px]">
                  <h2 className="text-[20px] tracking-[0.24em] font-light">
                    <EditableSpan
                      id="getInTouchTitle"
                      label="Contact Heading"
                      role="body"
                      value={pkg.getInTouchTitle || 'Get in Touch'}
                      onChange={(val) => updateField('getInTouchTitle', val)}
                      style={getStyleFor('getInTouchTitle', 'body')}
                      isSelected={isTextSelected('getInTouchTitle')}
                      onSelect={() =>
                        selectText('getInTouchTitle', 'Contact Heading', 'body')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <div className="space-y-4">
                    <p className="text-[15px] tracking-[0.18em] italic opacity-85">
                      <EditableSpan
                        id="contactWebsite"
                        label="Website"
                        role="body"
                        value={pkg.contactWebsite}
                        onChange={(val) => updateField('contactWebsite', val)}
                        style={getStyleFor('contactWebsite', 'body', {
                          fontStyle: 'italic',
                        })}
                        isSelected={isTextSelected('contactWebsite')}
                        onSelect={() =>
                          selectText('contactWebsite', 'Website', 'body')
                        }
                        isPrintMode={isPrintMode}
                      />
                    </p>
                    <p className="text-[15px] tracking-[0.2em] opacity-85">
                      <EditableSpan
                        id="contactPhones"
                        label="Phone Numbers"
                        role="body"
                        value={(pkg.contactPhones || []).join(' , ')}
                        onChange={(val) =>
                          updateField(
                            'contactPhones',
                            val
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          )
                        }
                        style={getStyleFor('contactPhones', 'body')}
                        isSelected={isTextSelected('contactPhones')}
                        onSelect={() =>
                          selectText('contactPhones', 'Phone Numbers', 'body')
                        }
                        isPrintMode={isPrintMode}
                      />
                    </p>
                  </div>
                </div>

                <div className="text-center pb-[56px] z-10">
                  <p className="text-[14px] tracking-[0.22em] italic uppercase opacity-80">
                    <EditableSpan
                      id="tagline"
                      label="Tagline"
                      role="body"
                      value={pkg.tagline || 'REEL OF MEMORIES, REAL EMOTIONS'}
                      onChange={(val) => updateField('tagline', val)}
                      style={getStyleFor('tagline', 'body', {
                        fontStyle: 'italic',
                      })}
                      isSelected={isTextSelected('tagline')}
                      onSelect={() => selectText('tagline', 'Tagline', 'body')}
                      isPrintMode={isPrintMode}
                    />
                  </p>
                </div>
              </>
            )}

            {/* CUSTOM USER-ADDED PAGE */}
            {page.type === 'custom' && (
              <>
                <div className="flex-1 flex flex-col justify-center max-w-md mx-auto text-center space-y-4 my-auto z-10">
                  <h2 className="text-lg sm:text-2xl tracking-[0.22em] uppercase font-light">
                    <EditableSpan
                      id={`custom-title-${page.id}`}
                      label="Custom Title"
                      role="headline"
                      value={page.title || 'PAGE TITLE'}
                      onChange={(val) =>
                        handleUpdateCustomPage(page.id, { title: val })
                      }
                      style={getStyleFor(`custom-title-${page.id}`, 'headline')}
                      isSelected={isTextSelected(`custom-title-${page.id}`)}
                      onSelect={() =>
                        selectText(`custom-title-${page.id}`, 'Title', 'headline')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </h2>

                  <p className="text-2xl sm:text-3xl -mt-2 block opacity-90">
                    <EditableSpan
                      id={`custom-sub-${page.id}`}
                      label="Custom Subtitle"
                      role="script"
                      value={page.subtitle || 'Subtitle'}
                      onChange={(val) =>
                        handleUpdateCustomPage(page.id, { subtitle: val })
                      }
                      style={getStyleFor(`custom-sub-${page.id}`, 'script')}
                      isSelected={isTextSelected(`custom-sub-${page.id}`)}
                      onSelect={() =>
                        selectText(`custom-sub-${page.id}`, 'Subtitle', 'script')
                      }
                      isPrintMode={isPrintMode}
                    />
                  </p>

                  <div className="text-[11px] sm:text-xs tracking-[0.12em] leading-[1.9] opacity-85 pt-2">
                    <EditableSpan
                      id={`custom-content-${page.id}`}
                      label="Custom Content"
                      role="body"
                      value={
                        page.content ||
                        'Click here to edit this page content. You can also add photos, text boxes, or dividers from the left sidebar.'
                      }
                      onChange={(val) =>
                        handleUpdateCustomPage(page.id, { content: val })
                      }
                      style={getStyleFor(`custom-content-${page.id}`, 'body')}
                      isSelected={isTextSelected(`custom-content-${page.id}`)}
                      onSelect={() =>
                        selectText(`custom-content-${page.id}`, 'Content', 'body')
                      }
                      isPrintMode={isPrintMode}
                      multiline
                    />
                  </div>
                </div>

                <div className="text-center pb-2 z-10">
                  <p className="text-[10px] tracking-[0.18em] italic opacity-75">
                    {pkg.whoWeAreFooter || 'Reelman Production'}
                  </p>
                </div>
              </>
            )}

            {/* Freeform elements on interior pages */}
            {pageElements.map((el) => (
              <FreeformElement
                key={el.id}
                element={el}
                pageRef={{ current: pageRefs.current[page.id] }}
                isPrintMode={isPrintMode}
                isSelected={
                  selectedTarget?.kind === 'canvas-element' &&
                  selectedTarget.id === el.id
                }
                onSelect={() =>
                  setSelectedTarget({
                    kind: 'canvas-element',
                    id: el.id,
                    elementType: el.type,
                  })
                }
                onChange={(patch) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((item) =>
                      item.id === el.id ? { ...item, ...patch } : item
                    ),
                  }));
                }}
                onDragGuide={setShowCenterGuide}
              />
            ))}
          </>
        )}
      </div>
    );

    if (isPrintMode) {
      return sheetNode;
    }

    return (
      <div
        key={page.id}
        className="w-full relative overflow-visible mx-auto"
        style={{ height: `${Math.round(SHEET_H * sheetScale)}px` }}
      >
        {sheetNode}
      </div>
    );
  };

  if (isPrintMode) {
    return (
      <div className="print-only-container">
        {pagesList.map((page, idx) => renderPageContent(page, idx))}
      </div>
    );
  }

  // Resolve contextual toolbar (Font vs Image)
  const selectedBgPage =
    selectedTarget?.kind === 'bg-image'
      ? pkg.pageBackgrounds?.[selectedTarget.pageId] || {}
      : null;

  const selectedCanvasEl =
    selectedTarget?.kind === 'canvas-element'
      ? (pkg.elements || []).find((e) => e.id === selectedTarget.id)
      : null;

  return (
    <BookletContext.Provider
      value={{
        onDragPosition: (id, offsetX, offsetY) => {
          if (!onUpdatePkg) return;
          onUpdatePkg((prev) => ({
            ...prev,
            textStyles: {
              ...(prev.textStyles || {}),
              [id]: {
                ...(prev.textStyles?.[id] || {}),
                offsetX,
                offsetY,
              },
            },
          }));
        },
        onDragGuide: setShowCenterGuide,
        selectedElementId:
          selectedTarget?.kind === 'text' ? selectedTarget.id : null,
        textStyles: pkg.textStyles || {},
        scale: sheetScale,
      }}
    >
      <div ref={containerRef} className="space-y-3 flex flex-col items-center w-full">
        {/* Contextual Canva Toolbar: Text OR Image */}
        {(selectedTarget?.kind === 'text' ||
          (selectedTarget?.kind === 'canvas-element' &&
            selectedTarget.elementType === 'text')) && (
          <div className="sticky top-2 z-40 w-full flex justify-center px-1">
            <CanvaFontToolbar
              selectedElementId={selectedTarget.id}
              selectedLabel={
                selectedTarget.kind === 'text' ? selectedTarget.label : 'Text Box'
              }
              role={selectedTarget.kind === 'text' ? selectedTarget.role : 'body'}
              currentStyle={getActiveTextStyleConfig()}
              onStyleChange={handleToolbarStyleChange}
              onDelete={
                selectedTarget.kind === 'canvas-element'
                  ? () => {
                      onUpdatePkg?.((prev) => ({
                        ...prev,
                        elements: (prev.elements || []).filter(
                          (e) => e.id !== selectedTarget.id
                        ),
                      }));
                      setSelectedTarget(null);
                    }
                  : undefined
              }
              onDeselect={() => setSelectedTarget(null)}
            />
          </div>
        )}

        {selectedTarget?.kind === 'bg-image' && selectedBgPage && (
          <div className="sticky top-2 z-40 w-full flex justify-center px-1">
            <CanvaImageToolbar
              mode="background"
              label={selectedTarget.label}
              filter={
                selectedBgPage.imageFilter ||
                (selectedTarget.pageId === 'cover' ? 'grayscale' : 'none')
              }
              scale={selectedBgPage.imageScale ?? 1}
              overlayOpacity={
                selectedBgPage.overlayOpacity ??
                (selectedTarget.pageId === 'cover' ? 0.25 : 0.35)
              }
              onReplaceImage={(dataUrl) =>
                handleUpdatePageBg(selectedTarget.pageId, { image: dataUrl })
              }
              onOpenGallery={onOpenImagePicker}
              onChangeFilter={(filter) =>
                handleUpdatePageBg(selectedTarget.pageId, { imageFilter: filter })
              }
              onChangeScale={(scale) =>
                handleUpdatePageBg(selectedTarget.pageId, { imageScale: scale })
              }
              onChangeOverlayOpacity={(overlayOpacity) =>
                handleUpdatePageBg(selectedTarget.pageId, { overlayOpacity })
              }
              onResetPosition={() =>
                handleUpdatePageBg(selectedTarget.pageId, {
                  imagePositionX: 50,
                  imagePositionY: 50,
                  imageScale: 1,
                })
              }
              onDelete={() => {
                handleUpdatePageBg(selectedTarget.pageId, { image: '' });
                setSelectedTarget(null);
              }}
              onDeselect={() => setSelectedTarget(null)}
            />
          </div>
        )}

        {selectedTarget?.kind === 'canvas-element' &&
          selectedCanvasEl?.type === 'image' && (
            <div className="sticky top-2 z-40 w-full flex justify-center px-1">
              <CanvaImageToolbar
                mode="element"
                label="Image"
                filter={selectedCanvasEl.imageFilter || 'none'}
                borderRadius={selectedCanvasEl.borderRadius || 0}
                opacity={selectedCanvasEl.opacity ?? 1}
                onReplaceImage={(dataUrl) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((el) =>
                      el.id === selectedCanvasEl.id ? { ...el, imageUrl: dataUrl } : el
                    ),
                  }));
                }}
                onChangeFilter={(imageFilter) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((el) =>
                      el.id === selectedCanvasEl.id ? { ...el, imageFilter } : el
                    ),
                  }));
                }}
                onChangeBorderRadius={(borderRadius) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((el) =>
                      el.id === selectedCanvasEl.id ? { ...el, borderRadius } : el
                    ),
                  }));
                }}
                onChangeOpacity={(opacity) => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).map((el) =>
                      el.id === selectedCanvasEl.id ? { ...el, opacity } : el
                    ),
                  }));
                }}
                onDelete={() => {
                  onUpdatePkg?.((prev) => ({
                    ...prev,
                    elements: (prev.elements || []).filter(
                      (e) => e.id !== selectedCanvasEl.id
                    ),
                  }));
                  setSelectedTarget(null);
                }}
                onDeselect={() => setSelectedTarget(null)}
              />
            </div>
          )}

        {/* Render Single Page or All Pages */}
        {activePageIndex !== undefined && pagesList[activePageIndex] ? (
          <div className="w-full flex flex-col items-center gap-3">
            {renderPageContent(pagesList[activePageIndex], activePageIndex)}
          </div>
        ) : (
          <div className="space-y-6 flex flex-col items-center w-full">
            {pagesList.map((p, idx) => (
              <div key={p.id} className="w-full">
                {renderPageContent(p, idx)}
              </div>
            ))}
          </div>
        )}

        <ConfirmDialog
          open={Boolean(pageDeleteConfirm)}
          onOpenChange={(open) => {
            if (!open) setPageDeleteConfirm(null);
          }}
          title="Delete Page"
          description={`Are you sure you want to delete Page ${pageDeleteConfirm?.num || ''}? This action cannot be undone.`}
          confirmLabel="Delete"
          variant="destructive"
          onConfirm={() => {
            if (pageDeleteConfirm) {
              handleDeletePage(pageDeleteConfirm.id);
              setPageDeleteConfirm(null);
            }
          }}
        />
      </div>
    </BookletContext.Provider>
  );
}
