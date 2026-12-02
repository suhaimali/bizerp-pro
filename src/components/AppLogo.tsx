import React from 'react';

interface AppLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export default function AppLogo({ size = 'md', className = '' }: AppLogoProps) {
  const dims = {
    sm: 'w-8 h-8 rounded-lg',
    md: 'w-10 h-10 rounded-xl',
    lg: 'w-16 h-16 rounded-2xl'
  }[size];

  return (
    <img
      src="/icons/icon-192x192.png"
      alt="BizERP Pro Logo"
      onError={(e) => {
        (e.currentTarget as HTMLImageElement).src = '/icons/icon.svg';
      }}
      className={`${dims} object-cover shadow-md shadow-indigo-500/20 ring-1 ring-indigo-500/15 shrink-0 ${className}`}
    />
  );
}
