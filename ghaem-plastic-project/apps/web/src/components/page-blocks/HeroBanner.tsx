import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Button from '../ui/Button';

// تعریف نوع برای دکمه‌ها
interface ButtonItem {
  text: string;
  link: string;
}

// تعریف نوع برای پراپ‌های کامپوننت
interface HeroBannerProps {
  title: string;
  subtitle: string;
  main_image: string;
  linked_buttons?: ButtonItem[];
}

const HeroBanner: React.FC<HeroBannerProps> = ({ title, subtitle, main_image, linked_buttons }) => {
  return (
    <div className="relative bg-gray-200 h-96">
      <Image src={main_image} alt={title} className="object-cover" fill sizes="100vw" />
      <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-center text-white p-4">
        <h1 className="text-3xl font-bold text-gray-800">{title}</h1>
        <p className="text-lg text-gray-600 mt-2">{subtitle}</p>
        <div className="flex gap-4 mt-6">
          {(linked_buttons || []).map(button => (
            <Button key={button.link} as={Link} href={button.link} variant="primary">
              {button.text}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default HeroBanner;