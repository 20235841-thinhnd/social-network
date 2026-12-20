import { ImageOff } from 'lucide-react';
import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';

export function ImageWithFallback({
  src,
  alt = '',
  className = '',
  fallback,
  onError,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & { fallback?: ReactNode }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (!src || failedSource === src) {
    return (
      fallback ?? (
        <div
          role="img"
          aria-label={`${alt || 'Image'} unavailable`}
          className={`flex min-h-36 flex-col items-center justify-center gap-2 bg-slate-100 px-4 py-6 text-center text-slate-400 ${className}`}
        >
          <ImageOff className="size-7 shrink-0" aria-hidden="true" />
          <span className="text-xs font-medium">Image unavailable</span>
        </div>
      )
    );
  }
  return (
    <img
      {...props}
      src={src}
      alt={alt}
      className={className}
      onError={event => {
        setFailedSource(src);
        onError?.(event);
      }}
    />
  );
}
