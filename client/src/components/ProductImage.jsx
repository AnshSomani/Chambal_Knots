import { useState } from 'react';

const PALETTES = [
  { bg: '#F2E5D9', stroke: '#B85D3B', accent: '#D99B78' },
  { bg: '#E6ECE7', stroke: '#6B7F6E', accent: '#9AB09D' },
  { bg: '#EFE6DA', stroke: '#7A543E', accent: '#C69A7B' },
  { bg: '#EAE3DC', stroke: '#5C4B42', accent: '#B85D3B' },
];

function pickPalette(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return PALETTES[hash % PALETTES.length];
}

export function ProductImage({
  image,
  title = 'Chambal Knots piece',
  className = 'aspect-[4/5]',
  compact = false,
}) {
  const [failed, setFailed] = useState(false);
  const src = typeof image === 'string' ? image : image?.url;
  const alt = typeof image === 'object' && image?.alt ? image.alt : title;

  if (src && !failed) {
    return (
      <div className={`overflow-hidden bg-parchment ${className}`}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
      </div>
    );
  }

  const palette = pickPalette(title);

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden p-6 text-center ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={alt}
    >
      <svg
        viewBox="0 0 120 120"
        className={compact ? 'h-9 w-9 opacity-90' : 'h-24 w-24 opacity-85'}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <circle cx="60" cy="60" r="38" stroke={palette.stroke} strokeWidth="2.5" />
        <path
          d="M28 48C48 34 72 34 92 48M26 62C48 48 72 48 94 62M30 76C50 62 70 62 90 76"
          stroke={palette.stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M42 26C56 48 56 72 42 94M60 22C74 46 74 74 60 98M78 26C64 48 64 72 78 94"
          stroke={palette.accent}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <>
          <span
            className="mt-3 max-w-[180px] font-display text-base font-semibold leading-tight"
            style={{ color: palette.stroke }}
          >
            {title}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.2em] text-charcoal-muted/70">
            Handcrafted in Kota
          </span>
        </>
      )}
    </div>
  );
}
