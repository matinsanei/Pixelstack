'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';

const STATIC_DATA = [
  {
    title: 'ASUS WS X299 SAGE',
    subtitle: 'Quad-GPU Support 256GB DDR4 RAM',
    imageUrl: 'https://media.pixelstack.cloud/strapi-uploads/medium_8603e1c60fd736f98e8971b41dd290d8bf23ba06_1776683394_653f320757.webp',
  },
  {
    title: 'Custom Liquid Cooling',
    subtitle: null,
    imageUrl: 'https://media.pixelstack.cloud/strapi-uploads/small_608ace6a51a08bd587cacc3595ca478f4b6b0fb1_1781107061_4106e3a264.jpg',
  },
  {
    title: 'Hardware Components Detail',
    subtitle: null,
    imageUrl: 'https://media.pixelstack.cloud/strapi-uploads/small_735423eead822e3738dc7cda997e66f71fce25b6_1781713501_4e40c1665e.jpg',
  },
  {
    title: null,
    subtitle: null,
    imageUrl: 'https://media.pixelstack.cloud/strapi-uploads/small_Chat_GPT_Image_Jun_7_2026_10_50_13_PM_296a0b931f_cbbeaee352.jpg',
  },
];

export default function TestHeroPage() {
  const [currentIndex, setCurrentIndex] = useState(0);

  const goToSlide = (index: number) => {
    setCurrentIndex(index % STATIC_DATA.length);
  };

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % STATIC_DATA.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + STATIC_DATA.length) % STATIC_DATA.length);
  };

  useEffect(() => {
    const timer = setInterval(nextSlide, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === 'ArrowRight') nextSlide();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div style={{ margin: 0, padding: 0 }}>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
        .carousel-container { width: 100%; height: 600px; position: relative; overflow: hidden; }
        .carousel-wrapper { display: flex; height: 100%; transition: transform 0.5s ease-out; }
        .slide { flex: 0 0 100%; position: relative; width: 100%; height: 100%; }
        .slide-content { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.4); display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 60px; color: white; }
        .slide-content h2 { font-size: 48px; font-weight: 700; margin-bottom: 16px; max-width: 600px; }
        .slide-content p { font-size: 20px; margin-bottom: 24px; max-width: 600px; }
        .controls { position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; z-index: 10; }
        .dot { width: 12px; height: 12px; border-radius: 50%; background: rgba(255,255,255,0.5); cursor: pointer; transition: background 0.3s; border: none; padding: 0; }
        .dot:hover { background: rgba(255,255,255,0.8); }
        .dot.active { background: rgba(255,255,255,1); }
      `}</style>

      <div className="carousel-container">
        <div
          className="carousel-wrapper"
          style={{
            transform: `translateX(${-currentIndex * 100}%)`,
          }}
        >
          {STATIC_DATA.map((slide, idx) => (
            <div key={idx} className="slide">
              <Image
                src={slide.imageUrl}
                alt={slide.title || 'Slide'}
                fill
                priority={idx === 0}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                sizes="100vw"
                style={{ objectFit: 'cover' }}
              />
              {(slide.title || slide.subtitle) && (
                <div className="slide-content">
                  {slide.title && <h2>{slide.title}</h2>}
                  {slide.subtitle && <p>{slide.subtitle}</p>}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="controls">
          {STATIC_DATA.map((_, idx) => (
            <button
              key={idx}
              className={`dot ${idx === currentIndex ? 'active' : ''}`}
              onClick={() => goToSlide(idx)}
              aria-label={`Go to slide ${idx + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
