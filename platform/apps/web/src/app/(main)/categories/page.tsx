'use client';

import React, { useState } from 'react';
import CategoriesTemplate from './template';
import Image from 'next/image';
import Icon from '@/components/AppIcon';
import { useRouter } from 'next/navigation';

interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  image: string;
  productCount: number;
  description: string;
}

const categories: Category[] = [
  {
    id: '1',
    name: 'Gaming Mice',
    slug: 'gaming-mice',
    icon: 'Mouse',
    image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=800',
    productCount: 45,
    description: 'High-precision gaming mice with RGB lighting'
  },
  {
    id: '2',
    name: 'Gaming Keyboards',
    slug: 'gaming-keyboards',
    icon: 'Keyboard',
    image: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=800',
    productCount: 38,
    description: 'Mechanical keyboards for competitive gaming'
  },
  {
    id: '3',
    name: 'Gaming Headsets',
    slug: 'gaming-headsets',
    icon: 'Headphones',
    image: 'https://images.unsplash.com/photo-1599669454699-248893623440?w=800',
    productCount: 52,
    description: 'Immersive audio for gaming and streaming'
  },
  {
    id: '4',
    name: 'Gaming Monitors',
    slug: 'gaming-monitors',
    icon: 'Monitor',
    image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=800',
    productCount: 29,
    description: 'High refresh rate displays for smooth gameplay'
  },
  {
    id: '5',
    name: 'Gaming Chairs',
    slug: 'gaming-chairs',
    icon: 'Armchair',
    image: 'https://images.unsplash.com/photo-1598550476439-6847785fcea6?w=800',
    productCount: 18,
    description: 'Ergonomic seating for long gaming sessions'
  },
  {
    id: '6',
    name: 'Streaming Equipment',
    slug: 'streaming',
    icon: 'Video',
    image: 'https://images.unsplash.com/photo-1625948515291-69613efd103f?w=800',
    productCount: 34,
    description: 'Professional streaming gear and accessories'
  },
  {
    id: '7',
    name: 'PC Components',
    slug: 'pc-components',
    icon: 'Cpu',
    image: 'https://images.unsplash.com/photo-1587202372634-32705e3bf49c?w=800',
    productCount: 67,
    description: 'Graphics cards, processors, and more'
  },
  {
    id: '8',
    name: 'Gaming Laptops',
    slug: 'gaming-laptops',
    icon: 'Laptop',
    image: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=800',
    productCount: 23,
    description: 'Portable gaming powerhouses'
  },
  {
    id: '9',
    name: 'Controllers & Gamepads',
    slug: 'controllers',
    icon: 'Gamepad2',
    image: 'https://images.unsplash.com/photo-1592840496694-26d035b52b48?w=800',
    productCount: 41,
    description: 'Console and PC gaming controllers'
  },
  {
    id: '10',
    name: 'Gaming Desks',
    slug: 'gaming-desks',
    icon: 'Table',
    image: 'https://images.unsplash.com/photo-1595515106969-1ce29566ff1c?w=800',
    productCount: 15,
    description: 'Spacious desks for your gaming setup'
  },
  {
    id: '11',
    name: 'RGB Lighting',
    slug: 'rgb-lighting',
    icon: 'Lightbulb',
    image: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=800',
    productCount: 28,
    description: 'LED strips and ambient lighting'
  },
  {
    id: '12',
    name: 'Cable Management',
    slug: 'cable-management',
    icon: 'Cable',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800',
    productCount: 19,
    description: 'Keep your setup clean and organized'
  },
];

const CategoryExplorer: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();

  const filteredCategories = categories.filter(category =>
    category.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    category.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCategoryClick = (slug: string) => {
    router.push(`/products?category=${slug}`);
  };

  return (
    <CategoriesTemplate>
      <div className="min-h-screen bg-white dark:bg-gray-950 pt-16" dir="ltr">
        
        {/* Header */}
        <div className="bg-gradient-to-br from-gray-900 to-gray-800 dark:from-gray-950 dark:to-gray-900 text-white py-16">
          <div className="max-w-7xl mx-auto px-4">
            <h1 className="text-4xl font-bold mb-4">Browse Categories</h1>
            <p className="text-gray-300 text-lg mb-6">
              Explore our wide range of gaming products and accessories
            </p>
            
            {/* Search */}
            <div className="relative max-w-xl">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search categories..."
                className="w-full h-12 pl-12 pr-4 bg-white/10 border border-white/20 rounded-lg
                         text-white placeholder:text-gray-400
                         focus:outline-none focus:border-white/40 focus:bg-white/15"
              />
              <Icon name="Search" size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            </div>
          </div>
        </div>

        {/* Categories Grid */}
        <div className="max-w-7xl mx-auto px-4 py-12">
          {filteredCategories.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredCategories.map((category) => (
                <div
                  key={category.id}
                  onClick={() => handleCategoryClick(category.slug)}
                  className="group cursor-pointer bg-white dark:bg-gray-900 rounded-xl overflow-hidden 
                           border border-gray-200 dark:border-gray-800 
                           hover:border-gray-300 dark:hover:border-gray-700
                           hover:shadow-lg transition-all duration-200"
                >
                  {/* Image */}
                  <div className="relative h-48 bg-gray-100 dark:bg-gray-800 overflow-hidden">
                    <Image
                      src={category.image}
                      alt={category.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                    
                    {/* Icon Badge */}
                    <div className="absolute top-4 right-4 w-12 h-12 bg-white dark:bg-gray-900 rounded-full 
                                  flex items-center justify-center shadow-lg">
                      <Icon name={category.icon} size={24} className="text-gray-900 dark:text-white" />
                    </div>

                    {/* Product Count */}
                    <div className="absolute bottom-4 left-4 bg-white/90 dark:bg-gray-900/90 backdrop-blur-sm 
                                  px-3 py-1 rounded-full text-sm font-medium text-gray-900 dark:text-white">
                      {category.productCount} products
                    </div>
                  </div>

                  {/* Info */}
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {category.name}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                      {category.description}
                    </p>
                    
                    {/* View Button */}
                    <div className="mt-4 flex items-center text-blue-600 dark:text-blue-400 text-sm font-medium">
                      <span>View Products</span>
                      <Icon name="ArrowRight" size={16} className="ml-1 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20">
              <Icon name="Search" size={64} className="text-gray-300 dark:text-gray-700 mb-4" />
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No categories found</h3>
              <p className="text-gray-600 dark:text-gray-400">Try adjusting your search</p>
            </div>
          )}
        </div>

        {/* Stats Section */}
        <div className="bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 py-12">
          <div className="max-w-7xl mx-auto px-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">12</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Categories</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">450+</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Products</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">50+</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Brands</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-gray-900 dark:text-white mb-2">24/7</div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Support</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CategoriesTemplate>
  );
};

export default CategoryExplorer;
