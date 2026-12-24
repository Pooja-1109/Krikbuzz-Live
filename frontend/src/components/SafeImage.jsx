import { useState } from "react";
import fallbackBall from "../assets/images/cricket-ball.webp";

export function SafeImage({
  src,
  alt,
  className = "",
  fallbackSrc = fallbackBall,
  loading = "lazy",
}) {
  const [failed, setFailed] = useState(false);

  return (
    <img
      src={failed ? fallbackSrc : src}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={`object-cover bg-surface-elevated ${className}`}
    />
  );
}
