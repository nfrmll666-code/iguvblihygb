import { useState } from 'react';
import { Package } from 'lucide-react';

interface ResilientImageProps {
  src: string | null;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}

export function ResilientImage({
  src,
  fallbackSrc,
  alt,
  className = '',
  priority = false,
}: ResilientImageProps) {
  const [activeSrc, setActiveSrc] = useState<string | null>(src || fallbackSrc || null);
  const [loaded, setLoaded] = useState(false);
  const [exhausted, setExhausted] = useState(!src && !fallbackSrc);

  const handleError = () => {
    if (activeSrc && fallbackSrc && activeSrc !== fallbackSrc) {
      setActiveSrc(fallbackSrc);
      setLoaded(false);
    } else {
      setExhausted(true);
    }
  };

  if (exhausted || !activeSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E6E8EC] dark:bg-[#21262E] text-[#545B66] dark:text-[#9CA3AF] ${className}`}
      >
        <Package className="w-8 h-8 opacity-45 mb-1.5" strokeWidth={1.5} />
        <span className="text-[11px] font-medium px-3 text-center line-clamp-1 opacity-75">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#E6E8EC] dark:bg-[#21262E] ${className}`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-black/[0.04] to-black/[0.09] dark:from-white/[0.03] dark:to-white/[0.08]"
        />
      )}
      <img
        src={activeSrc}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={handleError}
        className={`h-full w-full object-cover transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
