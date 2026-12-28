import { cn } from "@/lib/utils";

interface ContainedPhotoProps {
  src: string;
  alt: string;
  className?: string;
  /** Fond optionnel derrière la photo ; transparent par défaut (couleur de la carte). */
  backdropClassName?: string;
  loading?: "lazy" | "eager";
  onError?: () => void;
}

/**
 * Shows a photo in full (never cropped, never distorted) inside a fixed-size frame.
 * The frame is transparent: empty bands take the colour of what sits behind it.
 */
const ContainedPhoto = ({ src, alt, className, backdropClassName, loading = "lazy", onError }: ContainedPhotoProps) => (
  <div className={cn("relative w-full h-full overflow-hidden", backdropClassName, className)}>
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      width={400}
      height={400}
      onError={onError}
      className="h-full w-full object-contain"
    />
  </div>
);

export default ContainedPhoto;
