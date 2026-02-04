import React from 'react';

// HeroSection: A layout component
// Demonstrates structural changes (alignment) driven by strict props

interface HeroProps {
  title: string;
  subtitle: string;
  theme: 'light' | 'dark' | 'brand';
  align: 'left' | 'center';
}

export const HeroSection: React.FC<HeroProps> = ({
  title = "Welcome",
  subtitle = "Start building",
  theme = "light",
  align = "center"
}) => {
  
  const themes = {
    light: 'bg-white text-gray-900',
    dark: 'bg-gray-900 text-white',
    brand: 'bg-indigo-600 text-white'
  };

  const alignment = {
    left: 'text-left items-start',
    center: 'text-center items-center'
  };

  return (
    <div className={`w-full py-24 sm:py-32 relative overflow-hidden isolate ${themes[theme]}`}>
      
      {/* Background Decor (only visible on brand theme) */}
      {theme === 'brand' && (
         <div className="absolute inset-x-0 -top-40 -z-10 transform-gpu overflow-hidden blur-3xl sm:-top-80" aria-hidden="true">
            <div className="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#ff80b5] to-[#9089fc] opacity-30 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]" style={{clipPath: 'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)'}}></div>
         </div>
      )}

      <div className={`mx-auto max-w-7xl px-6 lg:px-8 flex flex-col ${alignment[align]}`}>
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">
          {title}
        </h1>
        <p className={`mt-6 text-lg leading-8 ${theme === 'light' ? 'text-gray-600' : 'text-gray-200'} max-w-2xl`}>
          {subtitle}
        </p>
        <div className="mt-10 flex items-center gap-x-6">
           <button className={`rounded-md px-3.5 py-2.5 text-sm font-semibold shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
             theme === 'light' 
              ? 'bg-indigo-600 text-white hover:bg-indigo-500 focus-visible:outline-indigo-600' 
              : 'bg-white text-gray-900 hover:bg-gray-100 focus-visible:outline-white'
           }`}>
             Get Started
           </button>
           <button className={`text-sm font-semibold leading-6 ${theme === 'light' ? 'text-gray-900' : 'text-white'}`}>
             Learn more <span aria-hidden="true">→</span>
           </button>
        </div>
      </div>
    </div>
  );
};

export default HeroSection;
