import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { clampPhotoRatio, PLACEHOLDER_PHOTO_RATIO } from "@/lib/photoRatio";

interface AdaptivePhotoProps {
  src: string;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  onError?: () => void;
}

/**
 * Shows a photo in full inside a frame that takes the photo's own ratio,
 * bounded between 3/4 and 4/3. Until the photo loads the frame is 4/5 on a
 * light neutral background, so the page does not jump.
 */
const AdaptivePhoto = ({ src, alt, className, loading = "lazy", onError }: AdaptivePhotoProps) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [ratio, setRatio] = useState<number | null>(null);

  const measure = () => {
    const img = imgRef.current;
    if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
      setRatio(clampPhotoRatio(img.naturalWidth, img.naturalHeight));
    }
  };

  // Photo déjà en cache : onLoad peut ne pas se déclencher.
  useEffect(() => {
    if (imgRef.current?.complete) measure();
  }, [src]);

  return (
    <div
      className={cn("relative w-full overflow-hidden", ratio === null && "bg-photo-backdrop", className)}
      style={{ aspectRatio: ratio ?? PLACEHOLDER_PHOTO_RATIO }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        onLoad={measure}
        onError={onError}
        className="h-full w-full object-contain"
      />
    </div>
  );
};

export default AdaptivePhoto;
