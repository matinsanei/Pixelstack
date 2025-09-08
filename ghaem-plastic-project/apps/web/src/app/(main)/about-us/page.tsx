"use client";

import React, { useState, useEffect } from 'react';
import { motion, useAnimation, Variants } from 'framer-motion';
import { useInView } from 'react-intersection-observer';
import Image from 'next/image';

// ------ Types for Props and Data ------
interface SectionTitleProps {
  children: React.ReactNode;
}

interface AnimatedSectionProps {
  children: React.ReactNode;
}

interface Value {
  title: string;
  description: string;
}

interface TeamMember {
  name: string;
  role: string;
  image: string;
}

// ------ Helper Components for Better Readability ------

// Section Title Component
const SectionTitle: React.FC<SectionTitleProps> = ({ children }) => (
  <h2 className="text-3xl font-extrabold text-gray-900 text-center mb-8 md:text-4xl">
    {children}
  </h2>
);

// Animated Section Component
const AnimatedSection: React.FC<AnimatedSectionProps> = ({ children }) => {
  const controls = useAnimation();
  const [ref, inView] = useInView({
    triggerOnce: true,
    threshold: 0.2, // Animation triggers when 20% of the section is visible
  });

  useEffect(() => {
    if (inView) {
      controls.start('visible');
    }
  }, [controls, inView]);

  const variants: Variants = {
    hidden: { opacity: 0, y: 50 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
  };

  return (
    <motion.section
      ref={ref}
      animate={controls}
      initial="hidden"
      variants={variants}
      className="py-16 sm:py-24"
    >
      {children}
    </motion.section>
  );
};

// ------ Skeleton Loader ------
const SkeletonLoader: React.FC = () => (
  <div className="animate-pulse bg-gray-50" dir="rtl">
    <div className="bg-gray-200 h-80 w-full"></div>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="h-8 bg-gray-300 rounded-md w-1/3 mx-auto mb-10"></div>
      <div className="h-24 bg-gray-200 rounded-lg mb-16"></div>
      <div className="grid md:grid-cols-2 gap-10 items-center mb-16">
        <div className="h-64 bg-gray-200 rounded-lg"></div>
        <div className="space-y-4">
          <div className="h-6 bg-gray-300 rounded-md w-3/4"></div>
          <div className="h-4 bg-gray-200 rounded-md w-full"></div>
          <div className="h-4 bg-gray-200 rounded-md w-5/6"></div>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-gray-200 rounded-lg h-56"></div>
        ))}
      </div>
    </div>
  </div>
);

// ------ Page Sections ------

const HeaderSection: React.FC = () => (
  <motion.header
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ duration: 0.8 }}
    className="relative text-center py-28 px-4 sm:py-40 bg-indigo-700 text-white overflow-hidden"
    role="banner"
    aria-label="هدر درباره ما"
  >
    <div className="absolute inset-0">
      <Image
        src="https://images.unsplash.com/photo-1497215728101-856f4ea42174?fit=crop&w=1920&q=80"
        alt="تصویر پس‌زمینه هدر درباره ما"
        fill
        className="object-cover opacity-10"
        priority
      />
    </div>
    <div className="relative max-w-4xl mx-auto">
      <motion.h1
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.2, ease: "easeOut" }}
        className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight"
      >
        درباره فروشگاه آسمان
      </motion.h1>
      <motion.p
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.4, ease: "easeOut" }}
        className="mt-4 text-lg sm:text-xl md:text-2xl"
      >
        ما در فروشگاه آسمان متعهد به ارائه بهترین محصولات و خدمات به مشتریان عزیز هستیم.
      </motion.p>
    </div>
  </motion.header>
);

const MissionSection: React.FC = () => (
  <AnimatedSection>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <SectionTitle>ماموریت ما</SectionTitle>
      <div className="grid md:grid-cols-2 gap-10 items-center">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="order-last md:order-first"
        >
          <Image
            src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?fit=crop&w=600&h=400&q=80"
            alt="تصویر ماموریت ما"
            width={600}
            height={400}
            className="rounded-lg shadow-lg"
          />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="flex flex-col justify-center"
        >
          <p className="text-gray-600 text-lg leading-relaxed">
            ماموریت ما در فروشگاه آسمان، ارائه محصولات با کیفیت بالا و خدمات بی‌نظیر به مشتریان است. ما معتقدیم که هر مشتری شایسته تجربه‌ای منحصر به فرد و رضایت‌بخش است.
          </p>
        </motion.div>
      </div>
    </div>
  </AnimatedSection>
);

const ValuesSection: React.FC = () => {
  const values: Value[] = [
    { title: 'کیفیت', description: 'ما بهترین محصولات را با بالاترین استانداردهای کیفی ارائه می‌دهیم.' },
    { title: 'مشتری‌مداری', description: 'رضایت شما اولویت ماست، و ما همیشه در کنار شما هستیم.' },
    { title: 'نوآوری', description: 'ما در جستجوی راه‌های جدید برای بهبود تجربه خرید شما هستیم.' },
  ];

  return (
    <AnimatedSection>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle>ارزش‌های ما</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {values.map((value, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.15 }}
              className="bg-white p-6 rounded-lg shadow-lg hover:shadow-indigo-100 hover:-translate-y-2 transition-all duration-300"
            >
              <h3 className="text-xl font-semibold text-indigo-600 mb-2">{value.title}</h3>
              <p className="text-gray-600">{value.description}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </AnimatedSection>
  );
};

const TeamSection: React.FC = () => {
  const teamMembers: TeamMember[] = [
    { name: 'علی محمدی', role: 'مدیرعامل', image: 'https://via.placeholder.com/280x280/818cf8/ffffff?text=Ali' },
    { name: 'سارا احمدی', role: 'مدیر محصول', image: 'https://via.placeholder.com/280x280/a5b4fc/ffffff?text=Sara' },
    { name: 'رضا حسینی', role: 'مدیر فنی', image: 'https://via.placeholder.com/280x280/c7d2fe/3730a3?text=Reza' },
    { name: 'مریم رضایی', role: 'مدیر بازاریابی', image: 'https://via.placeholder.com/280x280/e0e7ff/3730a3?text=Maryam' },
  ];

  return (
    <AnimatedSection>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionTitle>تیم متخصص ما</SectionTitle>
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-5 sm:gap-8">
          {teamMembers.map((member, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
              className="group text-center"
              role="article"
              aria-label={`عضو تیم ${member.name}`}
            >
              <div className="relative overflow-hidden rounded-lg">
                <Image
                  src={member.image}
                  alt={member.name}
                  width={280}
                  height={280}
                  className="w-full h-auto object-cover rounded-lg transform group-hover:scale-110 transition-transform duration-300"
                />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-gray-900">{member.name}</h3>
              <p className="text-indigo-600">{member.role}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </AnimatedSection>
  );
};

// ----- Main Page Component ------
const AboutUsPage: React.FC = () => {
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    // Simulate data loading time
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 1200); // Increased time to better observe skeleton

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 font-vazirmatn" dir="rtl">
      {isLoading ? (
        <SkeletonLoader />
      ) : (
        <>
          <HeaderSection />
          <main>
            <MissionSection />
            <div className="bg-gray-100">
              <ValuesSection />
            </div>
            {/* TODO: You can redesign Timeline and Future sections in the same style. */}
            <TeamSection />
          </main>
        </>
      )}
    </div>
  );
};

export default AboutUsPage;