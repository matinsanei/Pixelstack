import React from 'react';

interface LogoProps {
  locale?: string;
  showText?: boolean;
  size?: number;
}

export default function Logo({ locale = 'en', showText = true, size = 28 }: LogoProps) {
  const homeHref = `/${locale}`;

  return (
    <a
      href={homeHref}
      className="flex items-center gap-2.5 focus:outline-none group"
      aria-label="PixelStack Home"
    >
      <div
        className="rounded-lg bg-transparent flex items-center justify-center transition-transform group-hover:scale-105 overflow-hidden relative"
        style={{ width: size, height: size }}
      >
        <img
          src="/images/logo.png"
          alt="PixelStack"
          width={size}
          height={size}
          className="object-contain hidden dark:block"
        />
        <img
          src="/images/logo-dark.png"
          alt="PixelStack"
          width={size}
          height={size}
          className="object-contain dark:hidden"
        />
      </div>
      {showText && (
        <div className="flex items-center gap-1.5">
          <span className="font-extrabold text-lg text-zinc-900 dark:text-white tracking-tight">
            PixelStack
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-zinc-100 dark:bg-zinc-800 text-zinc-500 border border-zinc-200 dark:border-zinc-700">
            Enterprise
          </span>
        </div>
      )}
    </a>
  );
}
