'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Save,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Upload,
  Eye,
  Type,
  Image as ImageIcon,
  Layers,
  UserCheck,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  X,
  Sparkles,
  Copy,
  ArrowUp,
  ArrowDown,
  Minus,
  Check,
  Search,
} from 'lucide-react';
import { PackageData, Client, CanvasElement, BookletPageItem } from '@/types';
import { DEFAULT_PACKAGE, DEFAULT_BOOKLET_PAGES } from '@/lib/defaultPackage';
import { ALL_FONTS, ensureGoogleFontLoaded, fetchAllGoogleFonts, FontOption } from '@/lib/fonts';
import { PackageBooklet } from './PackageBooklet';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

const CURATED_COVERS = [
  {
    name: 'Classic B&W Couple',
    url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Golden Hour Silhouette',
    url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Editorial Luxury Wedding',
    url: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&q=80&w=1200',
  },
  {
    name: 'Intimate Ceremony',
    url: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&q=80&w=1200',
  },
];

const FONT_PAIRINGS = [
  {
    name: 'Reelman Editorial (PDF)',
    headline: 'Italiana',
    script: 'Alex Brush',
    body: 'Montserrat',
  },
  {
    name: 'Vogue Luxury',
    headline: 'Bodoni Moda',
    script: 'Great Vibes',
    body: 'DM Sans',
  },
  {
    name: 'Classical Roman',
    headline: 'Cinzel',
    script: 'Parisienne',
    body: 'Plus Jakarta Sans',
  },
  {
    name: 'Modern Romantic',
    headline: 'Playfair Display',
    script: 'Sacramento',
    body: 'Raleway',
  },
];

const PAGE_LABELS: Record<string, string> = {
  cover: 'Cover',
  story: 'Who We Are',
  scope: 'Pricelist',
  deliverables: 'Deliverables',
  terms: 'Terms',
  delivery: 'Delivery',
  policies: 'Requests',
  contact: 'Contact',
  custom: 'Custom',
};

type RailTab = 'text' | 'photos' | 'elements' | 'fonts' | 'client' | 'pages' | null;

interface PackageBuilderProps {
  initialData?: PackageData;
  clients?: Client[];
  onSaved?: (savedPkg: PackageData) => void;
}

export function PackageBuilder({
  initialData,
  clients = [],
  onSaved,
}: PackageBuilderProps) {
  const [pkg, setPkg] = useState<PackageData>(() => {
    const base = initialData || DEFAULT_PACKAGE;
    const pageBgs = { ...(base.pageBackgrounds || {}) };
    if (base.coverImage && pageBgs.cover && !pageBgs.cover.image) {
      pageBgs.cover = { ...pageBgs.cover, image: base.coverImage };
    }
    return {
      ...base,
      pagesList:
        base.pagesList && base.pagesList.length > 0
          ? base.pagesList
          : DEFAULT_BOOKLET_PAGES,
      pageBackgrounds: pageBgs,
      elements: base.elements || [],
    };
  });

  // Undo / Redo history
  const [history, setHistory] = useState<PackageData[]>([]);
  const [redoStack, setRedoStack] = useState<PackageData[]>([]);

  const updatePkgWithHistory = useCallback(
    (updater: (prev: PackageData) => PackageData) => {
      setPkg((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-24), prev]);
        setRedoStack([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1];
      setPkg((current) => {
        setRedoStack((r) => [...r, current]);
        return previous;
      });
      return h.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((r) => {
      if (r.length === 0) return r;
      const next = r[r.length - 1];
      setPkg((current) => {
        setHistory((h) => [...h, current]);
        return next;
      });
      return r.slice(0, -1);
    });
  }, []);

  const [currentPage, setCurrentPage] = useState(0);
  const [viewAll, setViewAll] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [saving, setSaving] = useState(false);
  const [activeRailTab, setActiveRailTab] = useState<RailTab>(null);
  const [fontSearch, setFontSearch] = useState('');
  const [allFonts, setAllFonts] = useState<FontOption[]>(ALL_FONTS);
  const [pageDeleteIdx, setPageDeleteIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (activeRailTab === 'fonts' && allFonts.length <= ALL_FONTS.length) {
      fetchAllGoogleFonts().then(setAllFonts);
    }
  }, [activeRailTab, allFonts.length]);
  const coverUploadRef = useRef<HTMLInputElement>(null);
  const elementImageUploadRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Keyboard shortcuts for Undo / Redo
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        const tag = (e.target as HTMLElement)?.tagName;
        const isEditable = (e.target as HTMLElement)?.isContentEditable;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || isEditable) return;
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  useEffect(() => {
    if (pkg.headlineFont) ensureGoogleFontLoaded(pkg.headlineFont);
    if (pkg.scriptFont) ensureGoogleFontLoaded(pkg.scriptFont);
    if (pkg.bodyFont) ensureGoogleFontLoaded(pkg.bodyFont);
  }, [pkg.headlineFont, pkg.scriptFont, pkg.bodyFont]);

  const pagesList: BookletPageItem[] =
    pkg.pagesList && pkg.pagesList.length > 0 ? pkg.pagesList : DEFAULT_BOOKLET_PAGES;

  const activePage = pagesList[currentPage] || pagesList[0];

  // Add Freeform Text Box
  const handleAddTextElement = (preset: 'heading' | 'script' | 'body') => {
    const id = `el-${Date.now()}`;
    const newEl: CanvasElement = {
      id,
      pageId: activePage.id,
      type: 'text',
      x: 50,
      y: 50,
      content:
        preset === 'heading'
          ? 'NEW HEADING'
          : preset === 'script'
          ? 'Signature Script'
          : 'Tap to edit text',
      style: {
        fontFamily:
          preset === 'heading'
            ? pkg.headlineFont || 'Cormorant Garamond'
            : preset === 'script'
            ? pkg.scriptFont || 'Alex Brush'
            : pkg.bodyFont || 'Montserrat',
        fontSize: preset === 'heading' ? 24 : preset === 'script' ? 32 : 13,
        fontWeight: '300',
        letterSpacing: preset === 'script' ? '0em' : '0.16em',
        color: activePage.type === 'cover' ? '#FFFFFF' : '#2B2725',
        textAlign: 'center',
      },
    };
    updatePkgWithHistory((prev) => ({
      ...prev,
      elements: [...(prev.elements || []), newEl],
    }));
    toast.success('Text added — drag anywhere to position');
  };

  // Add Freeform Image Element
  const handleAddImageElement = (dataUrl: string) => {
    const id = `img-${Date.now()}`;
    const newEl: CanvasElement = {
      id,
      pageId: activePage.id,
      type: 'image',
      x: 50,
      y: 50,
      width: 42,
      imageUrl: dataUrl,
      imageFilter: 'none',
      borderRadius: 0,
      opacity: 1,
    };
    updatePkgWithHistory((prev) => ({
      ...prev,
      elements: [...(prev.elements || []), newEl],
    }));
    toast.success('Photo added — drag to move, corner handle to resize');
  };

  // Add Divider Line
  const handleAddDivider = () => {
    const id = `div-${Date.now()}`;
    const newEl: CanvasElement = {
      id,
      pageId: activePage.id,
      type: 'divider',
      x: 50,
      y: 50,
      width: 45,
      opacity: 0.35,
      style: {
        color: activePage.type === 'cover' ? '#FFFFFF' : '#2B2725',
      },
    };
    updatePkgWithHistory((prev) => ({
      ...prev,
      elements: [...(prev.elements || []), newEl],
    }));
    toast.success('Divider added');
  };

  // Set Background Photo for current page (or cover)
  const handleSetPageBackgroundPhoto = (url: string) => {
    updatePkgWithHistory((prev) => ({
      ...prev,
      ...(activePage.type === 'cover' ? { coverImage: url } : {}),
      pageBackgrounds: {
        ...(prev.pageBackgrounds || {}),
        [activePage.id]: {
          ...(prev.pageBackgrounds?.[activePage.id] || {}),
          image: url,
        },
      },
    }));
    toast.success('Page photo updated');
  };

  // Page management
  const handleAddPage = () => {
    const newId = `page-${Date.now()}`;
    const newPage: BookletPageItem = {
      id: newId,
      type: 'custom',
      title: 'SPECIAL HIGHLIGHTS',
      subtitle: 'Memories & Notes',
      content:
        'Click to customize this page. You can add photos, text boxes, or dividers from the left sidebar.',
    };
    const updated = [...pagesList, newPage];
    updatePkgWithHistory((prev) => ({ ...prev, pagesList: updated }));
    setCurrentPage(updated.length - 1);
  };

  const handleDuplicatePage = (idx: number) => {
    const source = pagesList[idx];
    const newId = `page-${Date.now()}`;
    const cloned: BookletPageItem = {
      ...source,
      id: newId,
      type: source.type === 'cover' ? 'custom' : source.type,
      title: source.title ? `${source.title} (Copy)` : 'DUPLICATE PAGE',
    };
    const updated = [...pagesList];
    updated.splice(idx + 1, 0, cloned);
    updatePkgWithHistory((prev) => ({ ...prev, pagesList: updated }));
    setCurrentPage(idx + 1);
  };

  const handleMovePage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= pagesList.length) return;
    const updated = [...pagesList];
    const [moved] = updated.splice(idx, 1);
    updated.splice(target, 0, moved);
    updatePkgWithHistory((prev) => ({ ...prev, pagesList: updated }));
    setCurrentPage(target);
  };

  const handleDeletePage = (idx: number) => {
    if (pagesList.length <= 1) {
      toast.error('Booklet must have at least 1 page');
      return;
    }
    const updated = pagesList.filter((_, i) => i !== idx);
    updatePkgWithHistory((prev) => ({ ...prev, pagesList: updated }));
    setCurrentPage(Math.max(0, Math.min(idx, updated.length - 1)));
  };

  // Print PDF
  const handlePrintPDF = async () => {
    const toastId = toast.loading('Preparing high-resolution proposal PDF...');
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
      await new Promise((resolve) => setTimeout(resolve, 300));
    } catch (err) {
      console.error('Error preparing print:', err);
    } finally {
      toast.dismiss(toastId);
    }
    window.print();
  };

  // Save to DB
  const handleSave = async () => {
    setSaving(true);
    try {
      const url = pkg._id ? `/api/packages/${pkg._id}` : '/api/packages';
      const method = pkg._id ? 'PATCH' : 'POST';

      const cleanPageBackgrounds = { ...(pkg.pageBackgrounds || {}) };
      if (pkg.coverImage) {
        cleanPageBackgrounds.cover = {
          ...(cleanPageBackgrounds.cover || {}),
          image: pkg.coverImage,
        };
      } else if (cleanPageBackgrounds.cover) {
        cleanPageBackgrounds.cover = {
          ...(cleanPageBackgrounds.cover || {}),
          image: '',
        };
      }

      const payload = {
        ...pkg,
        pagesList:
          pkg.pagesList && pkg.pagesList.length > 0
            ? pkg.pagesList
            : DEFAULT_BOOKLET_PAGES,
        pageBackgrounds: cleanPageBackgrounds,
      };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save package');

      toast.success(pkg._id ? 'Package updated' : 'Package saved successfully');
      setPkg(data.data);
      onSaved?.(data.data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving package';
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const filteredFonts = (
    fontSearch
      ? allFonts.filter(
          (f) =>
            f.label.toLowerCase().includes(fontSearch.toLowerCase()) ||
            f.family.toLowerCase().includes(fontSearch.toLowerCase())
        )
      : allFonts
  ).slice(0, 120);

  const toggleRailTab = (tab: RailTab) => {
    setActiveRailTab((prev) => (prev === tab ? null : tab));
  };

  return (
    <div className="space-y-3">
      {/* Hidden file inputs */}
      <input
        ref={coverUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            if (ev.target?.result) {
              handleSetPageBackgroundPhoto(ev.target.result as string);
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />
      <input
        ref={elementImageUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            if (ev.target?.result) {
              handleAddImageElement(ev.target.result as string);
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
      />

      {/* TOP CANVA STUDIO BAR */}
      <div className="no-print bg-white dark:bg-[#14171d] px-3 py-2.5 rounded-2xl border border-gray-200 dark:border-neutral-800 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Input
            value={pkg.title}
            onChange={(e) =>
              updatePkgWithHistory((prev) => ({ ...prev, title: e.target.value }))
            }
            className="h-8 text-xs sm:text-sm font-bold border-transparent hover:border-gray-200 focus:border-violet-500 bg-transparent px-2 w-44 sm:w-60 truncate"
            placeholder="Package Title"
          />

          <div className="hidden sm:flex items-center gap-1 border-l border-gray-200 dark:border-neutral-800 pl-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 text-gray-600 dark:text-neutral-300 cursor-pointer"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 text-gray-600 dark:text-neutral-300 cursor-pointer"
              title="Redo (Ctrl+Shift+Z)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Zoom Controls */}
          <div className="hidden md:flex items-center gap-1 bg-gray-100 dark:bg-neutral-800 rounded-xl px-1.5 h-8">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(60, z - 15))}
              className="p-1 hover:bg-white dark:hover:bg-neutral-700 rounded-lg text-gray-600 dark:text-neutral-300 cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-semibold w-10 text-center text-gray-700 dark:text-neutral-200">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(130, z + 15))}
              className="p-1 hover:bg-white dark:hover:bg-neutral-700 rounded-lg text-gray-600 dark:text-neutral-300 cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewAll(!viewAll)}
            className="text-xs h-8 px-2.5 rounded-xl border-gray-200 dark:border-neutral-700"
          >
            <Eye className="w-3.5 h-3.5 mr-1.5" />
            {viewAll ? 'Single' : `All (${pagesList.length})`}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handlePrintPDF}
            className="text-xs h-8 px-3 rounded-xl border-gray-200 dark:border-neutral-700"
          >
            <Printer className="w-3.5 h-3.5 mr-1.5" />
            PDF
          </Button>

          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving}
            className="text-xs h-8 px-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-semibold shadow-xs cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 mr-1.5" />
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </div>

      {/* MAIN CANVA WORKSPACE: LEFT RAIL (BOTTOM ON MOBILE) + DRAWER + CANVAS */}
      <div className="no-print flex flex-col-reverse lg:flex-row gap-3 items-stretch min-h-[75vh]">
        {/* Canva Left Icon Rail (Sticky Bottom Bar on mobile, Vertical Rail on desktop) */}
        <div className="sticky bottom-2 z-30 lg:static bg-white/95 dark:bg-[#14171d]/95 backdrop-blur-md border border-gray-200 dark:border-neutral-800 rounded-2xl p-1.5 flex lg:flex-col items-center justify-around lg:justify-start gap-1 lg:w-[68px] shrink-0 shadow-lg lg:shadow-xs">
          {(
            [
              { id: 'text', icon: Type, label: 'Text' },
              { id: 'photos', icon: ImageIcon, label: 'Photos' },
              { id: 'elements', icon: Sparkles, label: 'Elements' },
              { id: 'fonts', icon: Type, label: 'Fonts' },
              { id: 'client', icon: UserCheck, label: 'Client' },
              { id: 'pages', icon: Layers, label: 'Pages' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeRailTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleRailTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 px-2.5 lg:w-full rounded-xl text-[10px] font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-gray-600 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Collapsible Canva Tool Drawer */}
        {activeRailTab && (
          <div className="bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-800 rounded-2xl p-4 w-full lg:w-[290px] shrink-0 shadow-lg space-y-4 max-h-[75vh] overflow-y-auto modal-scroll animate-in fade-in slide-in-from-left-2 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-neutral-800">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-800 dark:text-white">
                {activeRailTab === 'text' && 'Add Text'}
                {activeRailTab === 'photos' && 'Photos & Cover'}
                {activeRailTab === 'elements' && 'Elements & Quick Edit'}
                {activeRailTab === 'fonts' && 'Font Pairings'}
                {activeRailTab === 'client' && 'Link Client'}
                {activeRailTab === 'pages' && 'Manage Pages'}
              </span>
              <button
                type="button"
                onClick={() => setActiveRailTab(null)}
                className="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-gray-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* TEXT TAB */}
            {activeRailTab === 'text' && (
              <div className="space-y-2.5">
                <p className="text-[11px] text-gray-500">
                  Add a new draggable text box to Page {currentPage + 1}, or tap any existing text on the page to edit its font & position.
                </p>
                <button
                  type="button"
                  onClick={() => handleAddTextElement('heading')}
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-violet-500 hover:bg-violet-50/40 dark:hover:bg-violet-950/20 text-left transition-all cursor-pointer"
                >
                  <span
                    className="text-lg tracking-[0.2em] uppercase block text-gray-900 dark:text-white"
                    style={{ fontFamily: pkg.headlineFont || 'Cormorant Garamond' }}
                  >
                    Add Heading
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTextElement('script')}
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-violet-500 hover:bg-violet-50/40 dark:hover:bg-violet-950/20 text-left transition-all cursor-pointer"
                >
                  <span
                    className="text-2xl block text-gray-900 dark:text-white"
                    style={{ fontFamily: pkg.scriptFont || 'Alex Brush' }}
                  >
                    Add Script Accent
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddTextElement('body')}
                  className="w-full p-3 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-violet-500 hover:bg-violet-50/40 dark:hover:bg-violet-950/20 text-left transition-all cursor-pointer"
                >
                  <span
                    className="text-xs tracking-[0.14em] block text-gray-700 dark:text-neutral-300"
                    style={{ fontFamily: pkg.bodyFont || 'Montserrat' }}
                  >
                    Add body text block
                  </span>
                </button>
              </div>
            )}

            {/* PHOTOS TAB */}
            {activeRailTab === 'photos' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => elementImageUploadRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Insert Photo on Page {currentPage + 1}
                  </button>
                  <button
                    type="button"
                    onClick={() => coverUploadRef.current?.click()}
                    className="w-full py-2 px-3 rounded-xl border border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-800 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Set Page {currentPage + 1} Background Photo
                  </button>
                </div>

                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Curated Wedding Photos (Click to apply)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {CURATED_COVERS.map((c) => (
                      <button
                        key={c.url}
                        type="button"
                        onClick={() => handleSetPageBackgroundPhoto(c.url)}
                        className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-gray-200 hover:ring-2 hover:ring-violet-500 transition-all cursor-pointer"
                      >
                        <img
                          src={c.url}
                          alt={c.name}
                          className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all"
                        />
                        <span className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-[9px] py-1 px-1.5 truncate">
                          {c.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ELEMENTS TAB */}
            {activeRailTab === 'elements' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={handleAddDivider}
                  className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-violet-500 text-xs font-semibold flex items-center gap-2 cursor-pointer"
                >
                  <Minus className="w-4 h-4 text-violet-600" />
                  Add Horizontal Divider Line
                </button>

                <div className="pt-2 border-t border-gray-100 dark:border-neutral-800 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    Quick Price & Website
                  </span>
                  <div>
                    <label className="text-[10px] text-gray-500">Total Amount</label>
                    <Input
                      value={pkg.totalAmount}
                      onChange={(e) =>
                        updatePkgWithHistory((prev) => ({
                          ...prev,
                          totalAmount: e.target.value,
                        }))
                      }
                      className="h-8 text-xs mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500">Website</label>
                    <Input
                      value={pkg.contactWebsite}
                      onChange={(e) =>
                        updatePkgWithHistory((prev) => ({
                          ...prev,
                          contactWebsite: e.target.value,
                        }))
                      }
                      className="h-8 text-xs mt-0.5"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray-500">Phones (comma separated)</label>
                    <Input
                      value={(pkg.contactPhones || []).join(', ')}
                      onChange={(e) =>
                        updatePkgWithHistory((prev) => ({
                          ...prev,
                          contactPhones: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        }))
                      }
                      className="h-8 text-xs mt-0.5"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* FONTS TAB */}
            {activeRailTab === 'fonts' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                    1-Click Luxury Pairings
                  </span>
                  {FONT_PAIRINGS.map((pair) => (
                    <button
                      key={pair.name}
                      type="button"
                      onClick={() => {
                        ensureGoogleFontLoaded(pair.headline);
                        ensureGoogleFontLoaded(pair.script);
                        ensureGoogleFontLoaded(pair.body);
                        updatePkgWithHistory((prev) => ({
                          ...prev,
                          headlineFont: pair.headline,
                          scriptFont: pair.script,
                          bodyFont: pair.body,
                        }));
                        toast.success(`Applied ${pair.name}`);
                      }}
                      className="w-full p-2.5 rounded-xl border border-gray-200 dark:border-neutral-700 hover:border-violet-500 text-left space-y-0.5 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-gray-900 dark:text-white">
                        {pair.name}
                      </div>
                      <div className="text-[10px] text-gray-500">
                        {pair.headline} • {pair.script} • {pair.body}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-gray-100 dark:border-neutral-800 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                    <Input
                      value={fontSearch}
                      onChange={(e) => setFontSearch(e.target.value)}
                      placeholder="Search Google Fonts..."
                      className="h-8 pl-8 text-xs"
                    />
                  </div>
                  <div className="max-h-52 overflow-y-auto space-y-1">
                    {filteredFonts.map((f) => (
                      <button
                        key={f.family}
                        type="button"
                        onMouseEnter={() => ensureGoogleFontLoaded(f.family)}
                        onClick={() => {
                          ensureGoogleFontLoaded(f.family);
                          if (f.category === 'Script & Calligraphy') {
                            updatePkgWithHistory((prev) => ({
                              ...prev,
                              scriptFont: f.family,
                            }));
                          } else if (f.category === 'Sans-Serif & Modern') {
                            updatePkgWithHistory((prev) => ({
                              ...prev,
                              bodyFont: f.family,
                            }));
                          } else {
                            updatePkgWithHistory((prev) => ({
                              ...prev,
                              headlineFont: f.family,
                            }));
                          }
                          toast.success(`Updated font to ${f.family}`);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-neutral-800 text-xs flex items-center justify-between cursor-pointer"
                        style={{ fontFamily: f.family }}
                      >
                        <span className="truncate">{f.family}</span>
                        <span className="text-[9px] text-gray-400 font-sans">
                          {f.category.split(' ')[0]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CLIENT TAB */}
            {activeRailTab === 'client' && (
              <div className="space-y-2">
                <p className="text-[11px] text-gray-500">
                  Select a CRM client to auto-fill their name and quoted amount into this proposal.
                </p>
                {clients.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">
                    No clients found.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-96 overflow-y-auto">
                    {clients.map((c) => (
                      <button
                        key={c._id}
                        type="button"
                        onClick={() => {
                          updatePkgWithHistory((prev) => ({
                            ...prev,
                            clientId: c._id,
                            clientName: c.name || 'Client',
                            totalAmount: c.workPrice
                              ? `${Number(c.workPrice).toLocaleString('en-IN')}/-`
                              : prev.totalAmount,
                          }));
                          toast.success(`Linked to ${c.name || 'Client'}`);
                        }}
                        className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          pkg.clientId === c._id
                            ? 'border-violet-500 bg-violet-50/50 dark:bg-violet-950/30'
                            : 'border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate text-gray-900 dark:text-white">
                            {c.name || c.clientId}
                          </div>
                          <div className="text-[10px] text-gray-500 truncate">
                            {c.phone || c.packageDetails || 'Wedding'}
                          </div>
                        </div>
                        {pkg.clientId === c._id && (
                          <Check className="w-4 h-4 text-violet-600 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PAGES TAB */}
            {activeRailTab === 'pages' && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleAddPage}
                  className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Blank Page
                </button>

                <div className="space-y-1.5 pt-1">
                  {pagesList.map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => setCurrentPage(idx)}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-1 cursor-pointer transition-all ${
                        currentPage === idx
                          ? 'border-violet-500 bg-violet-50/50 dark:bg-violet-950/25'
                          : 'border-gray-200 dark:border-neutral-700 hover:bg-gray-50 dark:hover:bg-neutral-800'
                      }`}
                    >
                      <span className="text-xs font-medium truncate">
                        {idx + 1}. {p.title || PAGE_LABELS[p.type] || 'Page'}
                      </span>
                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => handleMovePage(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 rounded hover:bg-gray-200 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMovePage(idx, 1)}
                          disabled={idx === pagesList.length - 1}
                          className="p-1 rounded hover:bg-gray-200 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicatePage(idx)}
                          className="p-1 rounded hover:bg-gray-200"
                          title="Duplicate"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        {pagesList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPageDeleteIdx(idx)}
                            className="p-1 rounded hover:bg-red-100 text-red-500"
                            title="Delete"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* CENTER CANVA CANVAS WORKSPACE */}
        <div className="flex-1 min-w-0 p-1 sm:p-4 flex flex-col items-center overflow-x-clip">
          <div
            className="w-full transition-transform duration-150 origin-top"
            style={{
              maxWidth: `${Math.round(580 * (zoom / 100))}px`,
            }}
          >
            <PackageBooklet
              pkg={pkg}
              activePageIndex={viewAll ? undefined : currentPage}
              onUpdatePkg={updatePkgWithHistory}
              onOpenImagePicker={() => setActiveRailTab('photos')}
              onNavigatePage={(idx) => setCurrentPage(idx)}
            />
          </div>
        </div>
      </div>

      {/* BOTTOM CANVA PAGE STRIP */}
      {!viewAll && (
        <div className="no-print bg-white dark:bg-[#14171d] border border-gray-200 dark:border-neutral-800 rounded-2xl p-2 flex items-center gap-2 overflow-x-auto visible-horizontal-scrollbar shadow-xs">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
            disabled={currentPage === 0}
            className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 flex-1">
            {pagesList.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setCurrentPage(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 ${
                  currentPage === idx
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-gray-100 dark:bg-neutral-800 text-gray-600 dark:text-neutral-300 hover:bg-gray-200 dark:hover:bg-neutral-700'
                }`}
              >
                <span className="opacity-70">{idx + 1}</span>
                <span>{p.title || PAGE_LABELS[p.type] || 'Page'}</span>
              </button>
            ))}

            <button
              type="button"
              onClick={handleAddPage}
              className="px-2.5 py-1.5 rounded-xl border border-dashed border-gray-300 dark:border-neutral-700 hover:border-violet-500 text-xs font-semibold text-gray-600 dark:text-neutral-300 flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Page
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setCurrentPage((p) => Math.min(pagesList.length - 1, p + 1))
            }
            disabled={currentPage === pagesList.length - 1}
            className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-neutral-800 disabled:opacity-30 shrink-0 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* DEDICATED PRINT PORTAL */}
      {mounted &&
        createPortal(
          <div id="print-root" className="hidden print:block bg-white">
            <PackageBooklet pkg={pkg} isPrintMode={true} />
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={pageDeleteIdx !== null}
        onOpenChange={(open) => {
          if (!open) setPageDeleteIdx(null);
        }}
        title="Delete Page"
        description={`Are you sure you want to delete Page ${(pageDeleteIdx ?? 0) + 1}? This action cannot be undone.`}
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pageDeleteIdx !== null) {
            handleDeletePage(pageDeleteIdx);
            setPageDeleteIdx(null);
          }
        }}
      />
    </div>
  );
}
