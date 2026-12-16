import React, { useRef, useState } from "react";

interface TiltGlassCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

/**
 * Spatial UI card with smooth pointer-driven 3D perspective tilt and luminous glass lift.
 * Automatically disables tilt when prefers-reduced-motion is active.
 */
export const TiltGlassCard: React.FC<TiltGlassCardProps> = ({
  children,
  className = "",
  maxTilt = 6,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState("perspective(1000px) rotateX(0deg) rotateY(0deg)");

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    const rx = (-ny * maxTilt * 2).toFixed(2);
    const ry = (nx * maxTilt * 2).toFixed(2);
    setTransform(`perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`);
  };

  const handleLeave = () => {
    setTransform("perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)");
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ transform, transition: "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)" }}
      className={`liquid-spatial-card ${className}`}
    >
      {children}
    </div>
  );
};
