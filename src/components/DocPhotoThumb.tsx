'use client';

import React, { useState } from 'react';
import Image from 'next/image';

interface DocPhotoThumbProps {
  src: string;
  alt: string;
  heightClass?: string;
  sizes?: string;
  hoverZoom?: boolean;
}

export default function DocPhotoThumb({
  src,
  alt,
  heightClass = 'h-32',
  sizes = '(max-width: 640px) 48vw, 220px',
  hoverZoom = true,
}: DocPhotoThumbProps) {
  const [loaded, setLoaded] = useState(false);
  const isBlobUrl =
    src.startsWith('https://') && src.includes('.blob.vercel-storage.com/');

  return (
    <div className={`relative ${heightClass} w-full overflow-hidden bg-[var(--bg-elevated)]`}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-[var(--bg-elevated)]"
        />
      )}
      {isBlobUrl ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          quality={70}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`object-cover transition duration-200 ${
            hoverZoom ? 'group-hover:scale-105' : ''
          } ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setLoaded(true)}
          className={`h-full w-full object-cover transition duration-200 ${
            hoverZoom ? 'group-hover:scale-105' : ''
          } ${loaded ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
}
