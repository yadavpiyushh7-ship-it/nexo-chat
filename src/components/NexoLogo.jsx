import React from 'react';

export default function NexoLogo({ size = 38, className = '' }) {
  return (
    <img
      src="/logo.png"
      alt="Nexo"
      width={size}
      height={size}
      style={{ width: `${size}px`, height: `${size}px` }}
      className={`object-contain select-none flex-shrink-0 drop-shadow-sm ${className}`}
    />
  );
}
