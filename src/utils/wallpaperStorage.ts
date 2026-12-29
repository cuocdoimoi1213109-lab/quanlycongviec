export interface WallpaperPreset {
  id: string;
  name: string;
  subtitle: string;
  category: 'scenic' | 'gradient';
  backgroundImage: string;
  thumbnailBg: string;
}

// High-craft dark-soothing scenic SVG data URIs (instant offline load, 60fps, zero broken links)
function encodeSvg(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}")`;
}

const ALPINE_DUSK_SVG = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" stop-color="#0B1124"/>
      <stop offset="32%" stop-color="#1E2949"/>
      <stop offset="56%" stop-color="#5B3A5E"/>
      <stop offset="72%" stop-color="#B05D63"/>
      <stop offset="86%" stop-color="#28233C"/>
      <stop offset="100%" stop-color="#0B0F1A"/>
    </linearGradient>
    <radialGradient id="sunGlow" cx="62%" cy="62%" r="42%">
      <stop offset="0%" stop-color="#FDBA74" stop-opacity="0.52"/>
      <stop offset="45%" stop-color="#E8796F" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#1E1B3A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="m1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3B3258"/>
      <stop offset="100%" stop-color="#18192C"/>
    </linearGradient>
    <linearGradient id="m2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#25243F"/>
      <stop offset="100%" stop-color="#101322"/>
    </linearGradient>
    <linearGradient id="m3" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#15192B"/>
      <stop offset="100%" stop-color="#090C14"/>
    </linearGradient>
  </defs>
  <rect width="900" height="1600" fill="url(#sky)"/>
  <rect width="900" height="1600" fill="url(#sunGlow)"/>
  <g fill="#F8FAFC" opacity="0.55">
    <circle cx="140" cy="180" r="1.6"/><circle cx="290" cy="120" r="1.2"/><circle cx="460" cy="210" r="1.8"/>
    <circle cx="640" cy="150" r="1.3"/><circle cx="780" cy="260" r="1.6"/><circle cx="210" cy="310" r="1.1"/>
    <circle cx="530" cy="340" r="1.4"/><circle cx="720" cy="390" r="1.2"/><circle cx="95" cy="410" r="1.5"/>
  </g>
  <path d="M0 980 L150 820 L290 910 L470 740 L640 870 L780 790 L900 880 L900 1600 L0 1600 Z" fill="url(#m1)"/>
  <path d="M470 740 L515 795 L485 805 L465 785 L435 810 Z" fill="#FDE4D0" opacity="0.32"/>
  <path d="M150 820 L185 865 L155 870 L132 852 Z" fill="#FDE4D0" opacity="0.24"/>
  <path d="M0 1090 L190 940 L370 1040 L560 890 L760 1020 L900 960 L900 1600 L0 1600 Z" fill="url(#m2)"/>
  <path d="M0 1230 L240 1120 L480 1210 L710 1100 L900 1190 L900 1600 L0 1600 Z" fill="url(#m3)"/>
</svg>
`);

const AUTUMN_FOREST_SVG = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0%" stop-color="#1A1214"/>
      <stop offset="35%" stop-color="#3B211C"/>
      <stop offset="68%" stop-color="#6B3725"/>
      <stop offset="100%" stop-color="#120E10"/>
    </linearGradient>
    <radialGradient id="mist" cx="45%" cy="46%" r="55%">
      <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#C2410C" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#1A1214" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="900" height="1600" fill="url(#bg)"/>
  <rect width="900" height="1600" fill="url(#mist)"/>
  <g fill="#2A1614" opacity="0.72">
    <path d="M-20 1600 L60 760 L140 1600 Z"/>
    <path d="M120 1600 L220 680 L320 1600 Z"/>
    <path d="M340 1600 L430 740 L520 1600 Z"/>
    <path d="M560 1600 L660 640 L760 1600 Z"/>
    <path d="M720 1600 L820 790 L920 1600 Z"/>
  </g>
  <ellipse cx="450" cy="1080" rx="520" ry="180" fill="#FDBA74" opacity="0.12"/>
  <g fill="#160C0D" opacity="0.92">
    <path d="M-40 1600 L90 980 L210 1600 Z"/>
    <path d="M230 1600 L350 920 L470 1600 Z"/>
    <path d="M490 1600 L610 950 L730 1600 Z"/>
    <path d="M680 1600 L810 1010 L940 1600 Z"/>
  </g>
</svg>
`);

const NIGHT_CITY_SVG = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#070B18"/>
      <stop offset="45%" stop-color="#111C38"/>
      <stop offset="78%" stop-color="#1D2B4E"/>
      <stop offset="100%" stop-color="#090D19"/>
    </linearGradient>
    <radialGradient id="b1" cx="25%" cy="62%" r="28%">
      <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#F59E0B" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="b2" cx="75%" cy="55%" r="32%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="b3" cx="55%" cy="76%" r="30%">
      <stop offset="0%" stop-color="#FB7185" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="#FB7185" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="900" height="1600" fill="url(#sky)"/>
  <rect width="900" height="1600" fill="url(#b1)"/>
  <rect width="900" height="1600" fill="url(#b2)"/>
  <rect width="900" height="1600" fill="url(#b3)"/>
  <g fill="#0D1426" opacity="0.88">
    <rect x="40" y="960" width="95" height="640"/>
    <rect x="150" y="880" width="110" height="720"/>
    <rect x="280" y="1020" width="85" height="580"/>
    <rect x="385" y="830" width="125" height="770"/>
    <rect x="530" y="940" width="105" height="660"/>
    <rect x="655" y="890" width="115" height="710"/>
    <rect x="785" y="990" width="95" height="610"/>
  </g>
  <g opacity="0.45">
    <circle cx="195" cy="940" r="24" fill="#FDE68A"/>
    <circle cx="445" cy="910" r="32" fill="#7DD3FC"/>
    <circle cx="695" cy="980" r="28" fill="#FDA4AF"/>
    <circle cx="320" cy="1120" r="20" fill="#FDBA74"/>
    <circle cx="585" cy="1080" r="26" fill="#93C5FD"/>
  </g>
</svg>
`);

const AURORA_LAKE_SVG = encodeSvg(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#050C14"/>
      <stop offset="48%" stop-color="#0B222C"/>
      <stop offset="100%" stop-color="#060B12"/>
    </linearGradient>
    <radialGradient id="a1" cx="35%" cy="32%" r="48%">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.38"/>
      <stop offset="55%" stop-color="#0EA5E9" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#050C14" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="a2" cx="72%" cy="44%" r="45%">
      <stop offset="0%" stop-color="#818CF8" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#050C14" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="900" height="1600" fill="url(#sky)"/>
  <rect width="900" height="1600" fill="url(#a1)"/>
  <rect width="900" height="1600" fill="url(#a2)"/>
  <path d="M0 1020 Q220 910 460 990 T900 960 L900 1600 L0 1600 Z" fill="#0A141E" opacity="0.92"/>
  <rect x="0" y="1120" width="900" height="480" fill="#07121C" opacity="0.88"/>
  <ellipse cx="420" cy="1260" rx="340" ry="60" fill="#34D399" opacity="0.12"/>
</svg>
`);

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'alpine-dusk',
    name: 'Núi tuyết hoàng hôn',
    subtitle: 'Thiên nhiên dịu mắt',
    category: 'scenic',
    backgroundImage: ALPINE_DUSK_SVG,
    thumbnailBg: ALPINE_DUSK_SVG,
  },
  {
    id: 'autumn-forest',
    name: 'Rừng thu ấm áp',
    subtitle: 'Sắc cam trầm dịu',
    category: 'scenic',
    backgroundImage: AUTUMN_FOREST_SVG,
    thumbnailBg: AUTUMN_FOREST_SVG,
  },
  {
    id: 'night-city',
    name: 'Phố đêm ánh đèn',
    subtitle: 'Bokeh tối hiện đại',
    category: 'scenic',
    backgroundImage: NIGHT_CITY_SVG,
    thumbnailBg: NIGHT_CITY_SVG,
  },
  {
    id: 'aurora-lake',
    name: 'Hồ đêm cực quang',
    subtitle: 'Xanh ngọc thanh tĩnh',
    category: 'scenic',
    backgroundImage: AURORA_LAKE_SVG,
    thumbnailBg: AURORA_LAKE_SVG,
  },
  {
    id: 'midnight-ocean',
    name: 'Midnight Ocean',
    subtitle: 'Mesh Gradient',
    category: 'gradient',
    backgroundImage:
      'radial-gradient(at 18% 20%, rgba(56, 189, 248, 0.34) 0px, transparent 52%), radial-gradient(at 84% 28%, rgba(99, 102, 241, 0.36) 0px, transparent 50%), radial-gradient(at 52% 85%, rgba(15, 118, 110, 0.3) 0px, transparent 55%), linear-gradient(160deg, #070D1D 0%, #0E172A 50%, #080E1B 100%)',
    thumbnailBg:
      'radial-gradient(at 20% 20%, #38BDF8 0px, transparent 60%), radial-gradient(at 80% 30%, #6366F1 0px, transparent 60%), linear-gradient(160deg, #070D1D, #0E172A)',
  },
  {
    id: 'deep-forest',
    name: 'Deep Forest',
    subtitle: 'Mesh Gradient',
    category: 'gradient',
    backgroundImage:
      'radial-gradient(at 22% 18%, rgba(16, 185, 129, 0.3) 0px, transparent 52%), radial-gradient(at 82% 72%, rgba(20, 83, 45, 0.45) 0px, transparent 55%), radial-gradient(at 60% 28%, rgba(13, 148, 136, 0.22) 0px, transparent 48%), linear-gradient(165deg, #061310 0%, #0B1F1B 52%, #07100E 100%)',
    thumbnailBg:
      'radial-gradient(at 20% 20%, #10B981 0px, transparent 60%), radial-gradient(at 80% 75%, #166534 0px, transparent 65%), linear-gradient(165deg, #061310, #0B1F1B)',
  },
  {
    id: 'warm-dusk',
    name: 'Warm Dusk',
    subtitle: 'Mesh Gradient',
    category: 'gradient',
    backgroundImage:
      'radial-gradient(at 20% 24%, rgba(244, 63, 94, 0.28) 0px, transparent 52%), radial-gradient(at 82% 32%, rgba(245, 158, 11, 0.24) 0px, transparent 50%), radial-gradient(at 48% 82%, rgba(139, 92, 246, 0.26) 0px, transparent 55%), linear-gradient(160deg, #160D19 0%, #211425 50%, #120C14 100%)',
    thumbnailBg:
      'radial-gradient(at 20% 25%, #F43F5E 0px, transparent 60%), radial-gradient(at 80% 35%, #F59E0B 0px, transparent 60%), linear-gradient(160deg, #160D19, #211425)',
  },
  {
    id: 'obsidian-minimal',
    name: 'Obsidian Minimal',
    subtitle: 'Tối giản sâu lắng',
    category: 'gradient',
    backgroundImage:
      'radial-gradient(at 50% 10%, rgba(148, 163, 184, 0.16) 0px, transparent 52%), radial-gradient(at 85% 85%, rgba(71, 85, 105, 0.18) 0px, transparent 55%), linear-gradient(180deg, #0A0C12 0%, #11141D 55%, #07090E 100%)',
    thumbnailBg:
      'radial-gradient(at 50% 15%, #475569 0px, transparent 65%), linear-gradient(180deg, #0A0C12, #151923)',
  },
];

// --- IndexedDB Storage with localStorage fallback ---
const DB_NAME = 'qlcv_wallpapers_db';
const DB_VERSION = 1;
const STORE_NAME = 'wallpapers';
const FALLBACK_PREFIX = 'qlcv_wp_fallback_';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function compressImageFile(file: File, maxEdge = 1920, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải định dạng ảnh hợp lệ'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          const ratio = Math.min(maxEdge / width, maxEdge / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function saveWallpaperData(id: string, dataUrl: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(`${FALLBACK_PREFIX}${id}`, dataUrl);
    } catch {
      // Ignore quota exceeded on fallback
    }
  }
}

export async function loadWallpaperData(id: string): Promise<string | null> {
  try {
    const db = await openDB();
    const result = await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as string) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) return result;
  } catch {
    // Fallback below
  }
  try {
    return localStorage.getItem(`${FALLBACK_PREFIX}${id}`);
  } catch {
    return null;
  }
}

export async function deleteWallpaperData(id: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(`${FALLBACK_PREFIX}${id}`);
  } catch {
    // Ignore
  }
}
