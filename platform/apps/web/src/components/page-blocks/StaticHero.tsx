// src/components/blog/StaticHero.tsx

import React from 'react';
import Link from 'next/link';
import Button from '../ui/Button';
import SmartImage from '../ui/SmartImage';

interface ButtonItem {
  text: string;
  link: string;
}

interface StaticHeroProps {
  title: string;
  subtitle: string;
  main_image: {
    url: string;
    alternativeText?: string;
  };
  linked_buttons?: ButtonItem[];
}

const StaticHero: React.FC<StaticHeroProps> = ({ title, subtitle, main_image, linked_buttons = [] }) => {
  return (
    <section className="relative w-full h-[70vh] min-h-[500px] flex items-center justify-center text-white rounded-3xl shadow-md hover:shadow-xl transition-all duration-300">
      <div className="absolute inset-0 rounded-3xl overflow-hidden">
        <SmartImage src={main_image.url} alt={main_image.alternativeText || title} className="w-full h-full object-cover rounded-3xl" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/30 rounded-3xl"></div>
      </div>
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl font-bold text-gray-800 mb-4">{title}</h2>
        <p className="text-lg md:text-xl mb-8 text-white">{subtitle}</p>
        <div className="flex flex-wrap justify-center gap-4">
          {linked_buttons
            .filter((b) => b.text && b.link)
            .map((button, i) => (
              <Button
                key={i}
                as={Link}
                href={button.link}
                variant={i === 0 ? 'primary' : 'outline'}
                size="lg"
                className="font-bold border-white text-white rounded-lg shadow-md hover:shadow-xl transition-all duration-300"
              >
                {button.text}
              </Button>
            ))}
        </div>
      </div>
    </section>
  );
};

export default StaticHero;