'use client';

import Link from 'next/link';
import Button from '@/shared/ui/Button';
import Icon from '@/shared/ui/AppIcon';

export default function NotFound() {
  return (
    <div className="min-h-screen relative flex items-center justify-center bg-background px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="absolute inset-0 z-0 opacity-20">
        <div
          className="h-full w-full"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(0,0,0,0.1) 1px, transparent 1px)',
            backgroundSize: '50px 50px',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-2xl mx-auto text-center">
        <div className="relative backdrop-blur-lg bg-white/60 rounded-3xl shadow-2xl p-6 sm:p-10 md:p-14 border border-white/80 overflow-hidden">
          
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[clamp(6rem,20vw,12rem)] font-extrabold text-gray-200 select-none pointer-events-none z-0 leading-none whitespace-nowrap">
            404
          </span>

          <div className="relative z-10 flex flex-col items-center">
            <div className="mb-6 sm:mb-8 p-4 sm:p-6 bg-gray-50 rounded-full inline-flex shadow-inner">
              <Icon
                name="Search"
                className="w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 text-gray-400"
              />
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-gray-900 mb-3 sm:mb-4">
              This page doesn&apos;t exist
            </h1>

            <p className="text-sm sm:text-base md:text-lg text-gray-500 max-w-md leading-relaxed mb-8 sm:mb-10">
              The link you followed may be broken, or the page may have been removed.
              Let&apos;s get you back on a more productive path.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full max-w-xs sm:max-w-none">
              <div className="hover:scale-105 active:scale-98 transition-transform w-full sm:w-auto">
                <Button
                  as={Link}
                  href="/"
                  variant="primary"
                  className="w-full sm:w-auto px-6 py-2.5 sm:px-8 sm:py-3 rounded-full font-semibold shadow-xl shadow-primary-500/20 transition-all text-sm sm:text-base"
                  iconName="ArrowRight"
                  iconPosition="right"
                >
                  Go to Dashboard
                </Button>
              </div>

              <div className="hover:scale-105 active:scale-98 transition-transform w-full sm:w-auto">
                <Button
                  as={Link}
                  href="/support"
                  variant="outline"
                  className="w-full sm:w-auto px-6 py-2.5 sm:px-8 sm:py-3 rounded-full font-medium border-2 border-gray-300 text-gray-700 hover:bg-gray-50 transition-all text-sm sm:text-base"
                  iconName="HelpCircle"
                  iconPosition="right"
                >
                  Visit Help Center
                </Button>
              </div>
            </div>

            <div className="mt-6 sm:mt-8 pt-6 sm:pt-8 border-t border-gray-200/60 w-full max-w-md">
              <Button
                as={Link}
                href="/search"
                variant="ghost"
                className="text-gray-400 hover:text-gray-600 transition-colors text-sm sm:text-base"
              >
                <Icon name="Search" className="w-4 h-4 sm:w-5 sm:h-5 mr-2" />
                Try searching for what you need
              </Button>
            </div>
          </div>
        </div>

        <p className="mt-6 sm:mt-8 text-xs text-gray-400 select-none">
          Error code: 404 • {new Date().getFullYear()} Your Company Name
        </p>
      </div>
    </div>
  );
}