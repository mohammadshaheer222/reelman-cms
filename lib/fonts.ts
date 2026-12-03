export interface FontOption {
  family: string;
  label: string;
  category:
    | 'Serif & Luxury'
    | 'Script & Calligraphy'
    | 'Sans-Serif & Modern'
    | 'Display & Editorial'
    | 'Monospace';
}

export const ALL_FONTS: FontOption[] = [
  // --- Serif & Luxury ---
  { family: 'Italiana', label: 'Italiana (Editorial Hairline)', category: 'Serif & Luxury' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond (Editorial Serif)', category: 'Serif & Luxury' },
  { family: 'Playfair Display', label: 'Playfair Display (High Contrast)', category: 'Serif & Luxury' },
  { family: 'Bodoni Moda', label: 'Bodoni Moda (Vogue Luxury)', category: 'Serif & Luxury' },
  { family: 'Cinzel', label: 'Cinzel (Classical Roman)', category: 'Serif & Luxury' },
  { family: 'Cinzel Decorative', label: 'Cinzel Decorative (Ornate Titling)', category: 'Serif & Luxury' },
  { family: 'Prata', label: 'Prata (Didone Elegance)', category: 'Serif & Luxury' },
  { family: 'Marcellus', label: 'Marcellus (Sculpted Trajan)', category: 'Serif & Luxury' },
  { family: 'Lora', label: 'Lora (Contemporary Serif)', category: 'Serif & Luxury' },
  { family: 'EB Garamond', label: 'EB Garamond (Classic Renaissance)', category: 'Serif & Luxury' },
  { family: 'Merriweather', label: 'Merriweather (Warm Serif)', category: 'Serif & Luxury' },
  { family: 'Libre Baskerville', label: 'Libre Baskerville (Traditional Book)', category: 'Serif & Luxury' },
  { family: 'DM Serif Display', label: 'DM Serif Display (Poster Serif)', category: 'Serif & Luxury' },
  { family: 'Spectral', label: 'Spectral (Literary Serif)', category: 'Serif & Luxury' },
  { family: 'Castoro', label: 'Castoro (Classic Venetian)', category: 'Serif & Luxury' },
  { family: 'Vollkorn', label: 'Vollkorn (Quietly Confident)', category: 'Serif & Luxury' },
  { family: 'Oranienbaum', label: 'Oranienbaum (Antiqua Style)', category: 'Serif & Luxury' },
  { family: 'Abril Fatface', label: 'Abril Fatface (Bold Didone)', category: 'Serif & Luxury' },
  { family: 'Crimson Pro', label: 'Crimson Pro (Editorial Book)', category: 'Serif & Luxury' },
  { family: 'Cormorant', label: 'Cormorant (Display Serif)', category: 'Serif & Luxury' },
  { family: 'Cardo', label: 'Cardo (Classic Scholarly)', category: 'Serif & Luxury' },
  { family: 'Gilda Display', label: 'Gilda Display (High-Fashion Serif)', category: 'Serif & Luxury' },
  { family: 'Forum', label: 'Forum (Antique Roman)', category: 'Serif & Luxury' },
  { family: 'Tenor Sans', label: 'Tenor Sans (Editorial)', category: 'Serif & Luxury' },
  { family: 'Fraunces', label: 'Fraunces (Soft Wonky Serif)', category: 'Serif & Luxury' },
  { family: 'Bitter', label: 'Bitter (Slab Serif)', category: 'Serif & Luxury' },
  { family: 'Newsreader', label: 'Newsreader (Editorial)', category: 'Serif & Luxury' },
  { family: 'Yeseva One', label: 'Yeseva One (Feminine Display)', category: 'Serif & Luxury' },

  // --- Script & Calligraphy ---
  { family: 'Alex Brush', label: 'Alex Brush (Fluid Calligraphy)', category: 'Script & Calligraphy' },
  { family: 'Great Vibes', label: 'Great Vibes (Flowing Signature)', category: 'Script & Calligraphy' },
  { family: 'Allura', label: 'Allura (Soft Invitation Script)', category: 'Script & Calligraphy' },
  { family: 'Dancing Script', label: 'Dancing Script (Playful Casual)', category: 'Script & Calligraphy' },
  { family: 'Pinyon Script', label: 'Pinyon Script (Victorian Formal)', category: 'Script & Calligraphy' },
  { family: 'Parisienne', label: 'Parisienne (French Romance)', category: 'Script & Calligraphy' },
  { family: 'Sacramento', label: 'Sacramento (Monoline Casual)', category: 'Script & Calligraphy' },
  { family: 'Tangerine', label: 'Tangerine (Delicate Chancery)', category: 'Script & Calligraphy' },
  { family: 'Rochester', label: 'Rochester (Early Victorian)', category: 'Script & Calligraphy' },
  { family: 'Satisfy', label: 'Satisfy (Brush Script)', category: 'Script & Calligraphy' },
  { family: 'WindSong', label: 'WindSong (Elongated Calligraphy)', category: 'Script & Calligraphy' },
  { family: 'MonteCarlo', label: 'MonteCarlo (Charming Cursive)', category: 'Script & Calligraphy' },
  { family: 'Monsieur La Doulaise', label: 'Monsieur La Doulaise (Vintage Swashes)', category: 'Script & Calligraphy' },
  { family: 'Arizonia', label: 'Arizonia (Sign Painting Script)', category: 'Script & Calligraphy' },
  { family: 'Marck Script', label: 'Marck Script (Modern Cursive)', category: 'Script & Calligraphy' },
  { family: 'Herr Von Muellerhoff', label: 'Herr Von Muellerhoff (Calligraphic Flourish)', category: 'Script & Calligraphy' },
  { family: 'Italianno', label: 'Italianno (Slender Italian Hand)', category: 'Script & Calligraphy' },
  { family: 'Pacifico', label: 'Pacifico (Retro Brush)', category: 'Script & Calligraphy' },
  { family: 'Caveat', label: 'Caveat (Handwritten Note)', category: 'Script & Calligraphy' },
  { family: 'Kalam', label: 'Kalam (Handwriting)', category: 'Script & Calligraphy' },
  { family: 'Amatic SC', label: 'Amatic SC (Condensed Hand)', category: 'Script & Calligraphy' },
  { family: 'Shadows Into Light', label: 'Shadows Into Light', category: 'Script & Calligraphy' },
  { family: 'Indie Flower', label: 'Indie Flower', category: 'Script & Calligraphy' },
  { family: 'Kaushan Script', label: 'Kaushan Script', category: 'Script & Calligraphy' },
  { family: 'Courgette', label: 'Courgette', category: 'Script & Calligraphy' },
  { family: 'Lobster', label: 'Lobster', category: 'Script & Calligraphy' },

  // --- Sans-Serif & Modern ---
  { family: 'Montserrat', label: 'Montserrat (Urban Modernist)', category: 'Sans-Serif & Modern' },
  { family: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans (Clean Geometric)', category: 'Sans-Serif & Modern' },
  { family: 'DM Sans', label: 'DM Sans (Low-Contrast Modern)', category: 'Sans-Serif & Modern' },
  { family: 'Inter', label: 'Inter (Precision Neutral)', category: 'Sans-Serif & Modern' },
  { family: 'Lato', label: 'Lato (Humanist Warmth)', category: 'Sans-Serif & Modern' },
  { family: 'Raleway', label: 'Raleway (Elegant Thin/Bold)', category: 'Sans-Serif & Modern' },
  { family: 'Poppins', label: 'Poppins (Geometric Round)', category: 'Sans-Serif & Modern' },
  { family: 'Roboto', label: 'Roboto (Neo-Grotesque)', category: 'Sans-Serif & Modern' },
  { family: 'Open Sans', label: 'Open Sans (Neutral Legible)', category: 'Sans-Serif & Modern' },
  { family: 'Nunito', label: 'Nunito (Friendly Rounded)', category: 'Sans-Serif & Modern' },
  { family: 'Work Sans', label: 'Work Sans (Optimized Screen)', category: 'Sans-Serif & Modern' },
  { family: 'Oswald', label: 'Oswald (Condensed Gothic)', category: 'Sans-Serif & Modern' },
  { family: 'Quicksand', label: 'Quicksand (Minimalist Soft)', category: 'Sans-Serif & Modern' },
  { family: 'Urbanist', label: 'Urbanist (Ultra-clean Grotesk)', category: 'Sans-Serif & Modern' },
  { family: 'Jost', label: 'Jost (Futura Inspired)', category: 'Sans-Serif & Modern' },
  { family: 'Outfit', label: 'Outfit (Modern Studio)', category: 'Sans-Serif & Modern' },
  { family: 'Cabin', label: 'Cabin (Humanist Sans)', category: 'Sans-Serif & Modern' },
  { family: 'Manrope', label: 'Manrope (Modern Semi-condensed)', category: 'Sans-Serif & Modern' },
  { family: 'Syne', label: 'Syne (Avant-Garde Art)', category: 'Sans-Serif & Modern' },
  { family: 'Space Grotesk', label: 'Space Grotesk (Tech Editorial)', category: 'Sans-Serif & Modern' },
  { family: 'Josefin Sans', label: 'Josefin Sans (Geometric Vintage)', category: 'Sans-Serif & Modern' },
  { family: 'Mulish', label: 'Mulish (Minimalist Sans)', category: 'Sans-Serif & Modern' },
  { family: 'Barlow', label: 'Barlow (Grotesk)', category: 'Sans-Serif & Modern' },
  { family: 'Rubik', label: 'Rubik (Rounded Geometric)', category: 'Sans-Serif & Modern' },
  { family: 'Karla', label: 'Karla (Grotesque)', category: 'Sans-Serif & Modern' },
  { family: 'Figtree', label: 'Figtree (Clean Geometric)', category: 'Sans-Serif & Modern' },
  { family: 'Sora', label: 'Sora (Modern Sans)', category: 'Sans-Serif & Modern' },

  // --- Display & Editorial ---
  { family: 'Poiret One', label: 'Poiret One (Art Deco Thin)', category: 'Display & Editorial' },
  { family: 'Julius Sans One', label: 'Julius Sans One (Fine Stroke)', category: 'Display & Editorial' },
  { family: 'Bebas Neue', label: 'Bebas Neue (Tall Condensed)', category: 'Display & Editorial' },
  { family: 'Anton', label: 'Anton (Bold Impact)', category: 'Display & Editorial' },
  { family: 'Righteous', label: 'Righteous (Modern Display)', category: 'Display & Editorial' },
  { family: 'Unbounded', label: 'Unbounded (Wide Display)', category: 'Display & Editorial' },
  { family: 'Comfortaa', label: 'Comfortaa (Rounded Display)', category: 'Display & Editorial' },

  // --- Monospace ---
  { family: 'JetBrains Mono', label: 'JetBrains Mono', category: 'Monospace' },
  { family: 'Space Mono', label: 'Space Mono', category: 'Monospace' },
  { family: 'IBM Plex Mono', label: 'IBM Plex Mono', category: 'Monospace' },
];

export const FONT_WEIGHTS = [
  { value: '300', label: 'Light 300' },
  { value: '400', label: 'Regular 400' },
  { value: '500', label: 'Medium 500' },
  { value: '600', label: 'SemiBold 600' },
  { value: '700', label: 'Bold 700' },
  { value: '800', label: 'ExtraBold 800' },
];

export const FONT_SIZES = [
  8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 36, 40, 48, 56, 64, 72, 84, 96,
];

export const LUXURY_COLORS = [
  { label: 'Studio Obsidian', value: '#111827' },
  { label: 'Studio Green', value: '#2C8567' },
  { label: 'Deep Forest', value: '#1b5643' },
  { label: 'Dark Charcoal', value: '#1F1C1B' },
  { label: 'Deep Neutral', value: '#2B2725' },
  { label: 'Muted Brown', value: '#4A4441' },
  { label: 'Warm Sand', value: '#8C827C' },
  { label: 'Pure White', value: '#FFFFFF' },
  { label: 'Champagne Gold', value: '#C5A880' },
  { label: 'Golden Bronze', value: '#9A7B4F' },
  { label: 'Classic Black', value: '#000000' },
];

// Dynamically load any Google Font on demand into the document head
export function ensureGoogleFontLoaded(family: string) {
  if (typeof document === 'undefined' || !family) return;
  const fontId = `google-font-${family.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  if (document.getElementById(fontId)) return;

  const link = document.createElement('link');
  link.id = fontId;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@300;400;500;600;700&display=swap`;
  link.onerror = () => {
    // Fallback for single-weight fonts (e.g. Alex Brush, Italiana, Great Vibes)
    link.onerror = null;
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}&display=swap`;
  };
  document.head.appendChild(link);
}

// In-memory cache of the full free Google Fonts catalog (~1,600+ fonts)
let cachedFullFontList: FontOption[] | null = null;
let fetchPromise: Promise<FontOption[]> | null = null;

function mapFontsourceCategory(cat?: string): FontOption['category'] {
  switch (cat) {
    case 'serif':
      return 'Serif & Luxury';
    case 'handwriting':
      return 'Script & Calligraphy';
    case 'display':
      return 'Display & Editorial';
    case 'monospace':
      return 'Monospace';
    default:
      return 'Sans-Serif & Modern';
  }
}

export async function fetchAllGoogleFonts(): Promise<FontOption[]> {
  if (cachedFullFontList) return cachedFullFontList;
  if (fetchPromise) return fetchPromise;

  fetchPromise = (async () => {
    try {
      const res = await fetch('https://api.fontsource.org/v1/fonts');
      if (!res.ok) throw new Error('Failed to load Google Fonts catalog');
      const data: Array<{ family: string; category?: string }> = await res.json();
      const existingSet = new Set(ALL_FONTS.map((f) => f.family.toLowerCase()));
      const extra: FontOption[] = [];

      for (const item of data) {
        if (!item.family) continue;
        if (existingSet.has(item.family.toLowerCase())) continue;
        existingSet.add(item.family.toLowerCase());
        extra.push({
          family: item.family,
          label: item.family,
          category: mapFontsourceCategory(item.category),
        });
      }

      cachedFullFontList = [...ALL_FONTS, ...extra];
      return cachedFullFontList;
    } catch {
      return ALL_FONTS;
    }
  })();

  return fetchPromise;
}
