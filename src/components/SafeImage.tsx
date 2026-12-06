'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import { ImageOff } from 'lucide-react';

// next/image dengan cadangan: bila gambar kosong atau gagal dimuat (URL mati), tampilkan kotak netral
// beraksesibilitas, bukan ikon gambar rusak. Selalu unoptimized: foto produk diisi admin dari host mana pun, dan
// daftar host next/image akan menolaknya; membuka daftar itu menjadikan server proxy gambar terbuka.
export default function SafeImage({ alt, ...props }: ImageProps) {
  const src = typeof props.src === 'string' ? props.src : '';
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const emptyUrl = typeof props.src === 'string' && !props.src;
  if (emptyUrl || (src && failedSrc === src)) {
    const sized = props.fill ? undefined : { width: props.width, height: props.height };
    return (
      <div
        role="img"
        aria-label={alt}
        style={sized}
        className={`${props.fill ? 'absolute inset-0' : ''} flex items-center justify-center bg-slate-100 text-slate-400`}
      >
        <ImageOff className="w-1/3 h-1/3 max-w-8 max-h-8" aria-hidden="true" />
      </div>
    );
  }
  return <Image alt={alt} unoptimized {...props} onError={() => setFailedSrc(src)} />;
}
