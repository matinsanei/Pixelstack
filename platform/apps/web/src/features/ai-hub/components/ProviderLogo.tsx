'use client';

import React from 'react';
import type { AiModel } from '../data/models';

interface ProviderLogoProps {
  model?: Pick<AiModel, 'logoUrl' | 'monochromeLogo' | 'provider' | 'name'>;
  size?: number;
  className?: string;
}

export default function ProviderLogo({ model, size = 18, className = '' }: ProviderLogoProps) {
  if (!model?.logoUrl) return null;
  return (
    <img
      src={model.logoUrl}
      alt={model.provider || model.name}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain ${model.monochromeLogo ? 'dark:invert' : ''} ${className}`}
    />
  );
}
