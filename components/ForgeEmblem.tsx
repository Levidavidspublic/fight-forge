import React from "react";

// Original mark: a hairline ring, an open brush arc and three strokes (a forge spark).
// No real kamon, no brand or school emblem.
export const ForgeEmblem: React.FC<{ size?: number; className?: string; title?: string }> = ({ size = 32, className, title }) => (
  <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 48 48"
    role={title ? "img" : undefined}
    aria-label={title}
    aria-hidden={title ? undefined : true}
  >
    <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="1" />
    <path d="M10 30 A15 15 0 1 1 36 33" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
    <path d="M19 30 L23 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 31 L27 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M29 32 L31 25" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);