'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Icon from '@/components/AppIcon';

interface SubCategoryItem {
  name: string;
  imageUrl: string;
  linkUrl: string;
}

interface AccordionSection {
  title: string;
  items: SubCategoryItem[];
}

interface MainCategory {
  id: string;
  name: string;
  iconName: string;
  accordionSections: AccordionSection[];
}

interface MobileCategoryMenuProps {
  data: MainCategory[];
}

const MobileCategoryMenu: React.FC<MobileCategoryMenuProps> = ({ data }) => {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const handleCategoryClick = (categoryId: string) => {
    if (activeCategory === categoryId) {
      setActiveCategory(null);
      setActiveSection(null);
    } else {
      setActiveCategory(categoryId);
      setActiveSection(null);
    }
  };

  const handleSectionClick = (sectionTitle: string) => {
    setActiveSection(activeSection === sectionTitle ? null : sectionTitle);
  };

  return (
    <div className="bg-white h-full overflow-y-auto" dir="rtl">
      {/* Categories List */}
      <div className="divide-y divide-gray-100">
        {data.map((category) => (
          <div key={category.id} className="border-b border-gray-100 last:border-b-0">
            {/* Category Header */}
            <button
              onClick={() => handleCategoryClick(category.id)}
              className="w-full flex items-center justify-between p-4 text-right"
            >
              <div className="flex items-center gap-3">
                <Icon name={category.iconName} size={24} className="text-gray-600" />
                <span className="font-medium text-gray-900">{category.name}</span>
              </div>
              <Icon
                name="ChevronDown"
                size={20}
                className={`text-gray-400 transition-transform duration-200 
                  ${activeCategory === category.id ? 'transform rotate-180' : ''}`}
              />
            </button>

            {/* Category Content */}
            {activeCategory === category.id && (
              <div className="bg-gray-50 px-4 pb-2">
                {category.accordionSections.map((section, idx) => (
                  <div key={`${category.id}-section-${idx}`} className="py-2">
                    {/* Section Header */}
                    <button
                      onClick={() => handleSectionClick(section.title)}
                      className="w-full flex items-center justify-between py-2 px-4"
                    >
                      <span className="text-sm font-medium text-gray-700">{section.title}</span>
                      <Icon
                        name="ChevronDown"
                        size={16}
                        className={`text-gray-400 transition-transform duration-200 
                          ${activeSection === section.title ? 'transform rotate-180' : ''}`}
                      />
                    </button>

                    {/* Section Items */}
                    {activeSection === section.title && (
                      <div className="pt-2 pb-3">
                        <div className="grid grid-cols-2 gap-4 px-4">
                          {section.items.map((item, itemIdx) => (
                            <Link
                              key={`${category.id}-${idx}-item-${itemIdx}`}
                              href={item.linkUrl}
                              className="block group"
                            >
                              <div className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                                {/* Image with overlay (Next/Image) */}
                                <Image
                                  src={item.imageUrl}
                                  alt={item.name}
                                  fill
                                  className="object-cover transition-transform duration-200 group-hover:scale-110"
                                  unoptimized
                                />
                                <div className="absolute inset-0 bg-black bg-opacity-20 transition-opacity duration-200 group-hover:bg-opacity-30" />
                              </div>
                              <p className="mt-2 text-sm text-gray-700 text-center line-clamp-2">
                                {item.name}
                              </p>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MobileCategoryMenu;
