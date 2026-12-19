import { useState, useEffect } from "react";
import { getJobImage, DEFAULT_JOB_IMAGE } from "@/lib/job-images";

interface JobImageProps {
  category?: string | null;
  title?: string | null;
  alt?: string;
  className?: string;
  overlay?: boolean;
}

/**
 * Reusable responsive photo thumbnail for job listings and category cards.
 * Uses lazy loading, object-cover, and automatic fallback on image load errors.
 */
export function JobImage({
  category,
  title,
  alt,
  className = "w-full h-36 rounded-xl",
  overlay = false,
}: JobImageProps) {
  const resolved = getJobImage(category, title);
  const [src, setSrc] = useState(resolved);

  useEffect(() => {
    setSrc(resolved);
  }, [resolved]);

  return (
    <div className={`relative overflow-hidden bg-muted shrink-0 ${className}`}>
      <img
        src={src}
        alt={alt || title || category || "Job opportunity"}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        onError={() => {
          if (src !== DEFAULT_JOB_IMAGE) {
            setSrc(DEFAULT_JOB_IMAGE);
          }
        }}
      />
      {overlay && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
      )}
    </div>
  );
}
