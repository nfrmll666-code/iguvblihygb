import React, { useEffect, useState } from 'react';
import heroImg from '../assets/images/hero_snp_prestige_1796838470504.jpg';
import clutchImg from '../assets/images/parts_clutch_suspension_studio_1796838472337.jpg';
import hoseImg from '../assets/images/parts_hydraulic_hose_studio_1796838471129.jpg';
import filterImg from '../assets/images/parts_oil_filter_studio_1796838471123.jpg';

const FALLBACKS = [heroImg, clutchImg, hoseImg, filterImg];

function pickLocalFallback(hint?: string): string {
  const s = (hint || '').toLowerCase();
  if (/hero|banner|snp|prestige|fleet|truck/.test(s)) return heroImg;
  if (/clutch|сцепл|подвес|suspens/.test(s)) return clutchImg;
  if (/hose|шланг|рвд|гидравл|hydraul/.test(s)) return hoseImg;
  if (/filter|фильтр|oil|масл/.test(s)) return filterImg;

  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return FALLBACKS[hash % FALLBACKS.length];
}

function resolveInitialSrc(src?: string, alt?: string): string {
  if (!src) return pickLocalFallback(alt);
  const raw = src.trim();
  if (!raw) return pickLocalFallback(alt);

  const lower = raw.toLowerCase();
  if (lower.includes('hero_snp_prestige_1796838470504.jpg')) return heroImg;
  if (lower.includes('parts_clutch_suspension_studio_1796838472337.jpg')) return clutchImg;
  if (lower.includes('parts_hydraulic_hose_studio_1796838471129.jpg')) return hoseImg;
  if (lower.includes('parts_oil_filter_studio_1796838471123.jpg')) return filterImg;

  if (raw.startsWith('/api/') || raw.startsWith('api/')) {
    return pickLocalFallback(`${alt || ''} ${raw}`);
  }

  return raw;
}

export interface ResilientImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fallbackSrc?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  fallbackSrc,
  onError,
  ...rest
}) => {
  const resolved = resolveInitialSrc(typeof src === 'string' ? src : undefined, alt);
  const [currentSrc, setCurrentSrc] = useState<string>(resolved);

  useEffect(() => {
    setCurrentSrc(resolveInitialSrc(typeof src === 'string' ? src : undefined, alt));
  }, [src, alt]);

  const handleError: React.ReactEventHandler<HTMLImageElement> = (e) => {
    const nextFallback = fallbackSrc
      ? resolveInitialSrc(fallbackSrc, alt)
      : pickLocalFallback(`${alt || ''} ${typeof src === 'string' ? src : ''}`);

    if (currentSrc !== nextFallback) {
      setCurrentSrc(nextFallback);
    } else if (currentSrc !== heroImg) {
      setCurrentSrc(heroImg);
    }

    onError?.(e);
  };

  return <img {...rest} src={currentSrc} alt={alt ?? ''} onError={handleError} />;
};

export default ResilientImage;
