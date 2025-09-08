'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import CategoriesTemplate from './template';
import Image from 'next/image';

import Icon from '@/components/AppIcon';
import ProductCard from '@/components/ui/ProductCard';

interface CategoryProduct {
  id: string;
  name: string;
  slug: string;
  price: string;
  imageUrl: string;
}

// Product interface matching ProductCard expectations
interface Product {
  id: string;
  name: string;
  slug?: string;
  image?: string;
  price?: number;
  originalPrice?: number;
  rating?: number;
  isAvailable?: boolean;
  stock?: number;
}

interface SubCategory {
  id: string;
  name: string;
  topProducts: CategoryProduct[];
}

interface MainCategory {
  id: string;
  name: string;
  icon: string;
  subCategories: SubCategory[];
}

interface DrilldownData {
  title: string;
  description: string;
  mainCategories: MainCategory[];
}

// Mock data with hierarchical categories and top products
const mockDrilldownData: DrilldownData = {
  title: 'کاوش در دنیای محصولات ما',
  description: 'از طریق دسته‌بندی‌های تخصصی ما، محصول مورد نظر خود را به راحتی پیدا کنید.',
  mainCategories: [
    {
      id: 'main-1',
      name: 'لوازم آشپزخانه',
      icon: 'Coffee',
      subCategories: [
        { id: 'sub-1-1', name: 'ظروف پخت و پز', topProducts: [{ id: 'p1', name: 'سرویس قابلمه ۱۰ پارچه', slug: 'product-1', price: '۲,۵۰۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1590422558554-1b3d1b854374?q=80&w=3540' }] },
        { id: 'sub-1-2', name: 'لوازم برقی کوچک', topProducts: [{ id: 'p2', name: 'مخلوط‌کن حرفه‌ای', slug: 'product-2', price: '۱,۸۰۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1582213793549-a78b4d455476?q=80&w=3540' }] },
        { id: 'sub-1-3', name: 'ابزار آشپزی', topProducts: [] },
      ],
    },
    {
      id: 'main-2',
      name: 'لوازم بهداشتی و حمام',
      icon: 'Wind',
      subCategories: [
        { id: 'sub-2-1', name: 'سطل و فرچه', topProducts: [{ id: 'p3', name: 'ست سطل و فرچه استیل', slug: 'product-3', price: '۷۵۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1604719323714-3a71b2f0a103?q=80&w=3540' }] },
        { id: 'sub-2-2', name: 'قفسه‌بندی حمام', topProducts: [{ id: 'p4', name: 'شلف ضد آب سه طبقه', slug: 'product-4', price: '۴۲۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1595461230282-5813f4166b3f?q=80&w=3540' }] },
      ],
    },
    {
      id: 'main-3',
      name: 'اسباب بازی و سرگرمی',
      icon: 'Smile',
      subCategories: [
        { id: 'sub-3-1', name: 'اسباب بازی‌های آموزشی', topProducts: [{ id: 'p5', name: 'پازل آموزشی', slug: 'product-5', price: '۳۵۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1586216876951-7e855e0e6c49?q=80&w=3540' }] },
        { id: 'sub-3-2', name: 'عروسک‌ها', topProducts: [] },
      ],
    },
    {
      id: 'main-4',
      name: 'مبلمان و دکوراسیون',
      icon: 'Home',
      subCategories: [
        { id: 'sub-4-1', name: 'مبلمان فضای باز', topProducts: [{ id: 'p6', name: 'ست مبلمان باغی', slug: 'product-6', price: '۵,۰۰۰,۰۰۰ تومان', imageUrl: 'https://images.unsplash.com/photo-1617103984240-52063fb4e578?q=80&w=3540' }] },
        { id: 'sub-4-2', name: 'دکور دیواری', topProducts: [] },
      ],
    },
  ],
};

// Helper function to convert CategoryProduct to Product
const convertToProduct = (categoryProduct: CategoryProduct): Product => {
  // Extract numeric price from Persian string (remove تومان and convert to number)
  const priceStr = categoryProduct.price.replace(/[^\d]/g, '');
  const price = parseInt(priceStr, 10) || 0;
  
  return {
    id: categoryProduct.id,
    name: categoryProduct.name,
    slug: categoryProduct.slug,
    price: price,
    image: categoryProduct.imageUrl,
    isAvailable: true, // Default to available
  };
};

const CategoryExplorer: React.FC = () => {
  const { title, description, mainCategories } = mockDrilldownData;
  const [activeMainCategoryId, setActiveMainCategoryId] = useState<string | null>(null);
  const [activeSubCategoryId, setActiveSubCategoryId] = useState<string | null>(null);

  // Activate the first main category on mount
  useEffect(() => {
    if (mainCategories.length > 0) {
      setActiveMainCategoryId(mainCategories[0].id);
    }
  }, [mainCategories]);

  // Memoize active categories to prevent unnecessary re-renders
  const activeMainCategory = useMemo<MainCategory | undefined>(
    () => mainCategories.find((cat) => cat.id === activeMainCategoryId),
    [mainCategories, activeMainCategoryId]
  );

  const activeSubCategory = useMemo<SubCategory | undefined>(
    () => activeMainCategory?.subCategories.find((sub) => sub.id === activeSubCategoryId),
    [activeMainCategory, activeSubCategoryId]
  );

  const productsToShow: Product[] = activeSubCategory?.topProducts.map(convertToProduct) || [];

  // Handlers for category navigation
  const handleSelectMainCategory = (id: string) => {
    setActiveMainCategoryId(id);
    setActiveSubCategoryId(null);
  };

  const handleSelectSubCategory = (id: string) => {
    setActiveSubCategoryId(id);
  };

  return (
    <CategoriesTemplate>
      <div
        className="bg-gray-100 min-h-screen flex flex-col"
        dir="rtl"
        style={{
          minHeight: '100dvh',
          height: '100dvh',
        }}
      >
        <div
          className="flex-1 flex flex-col"
          style={{
            height: '100%',
          }}
        >
          <div className="mx-auto w-full max-w-7xl lg:px-8 flex-1 flex flex-col relative pb-20">
            {/* Explore Grid Mockup */}
            <div className="hidden lg:block mb-12">
              <h3 className="text-xl font-bold mb-2 text-gray-800">{title}</h3>
              <p className="text-sm text-gray-600 mb-6">{description}</p>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                {mainCategories.map((cat) => {
                  // Pick first product image as preview, fallback to a default
                  const previewImg = cat.subCategories[0]?.topProducts[0]?.imageUrl || 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=3540';
                  return (
                    <div
                      key={cat.id}
                      className="group relative rounded-2xl overflow-hidden shadow-lg bg-white cursor-pointer transition-transform hover:scale-105 border border-gray-100"
                      onClick={() => handleSelectMainCategory(cat.id)}
                      style={{ minHeight: 220 }}
                    >
                      <div className="relative w-full h-40">
                        <Image src={previewImg} alt={cat.name} fill className="object-cover group-hover:brightness-90 transition" unoptimized />
                      </div>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute bottom-0 left-0 right-0 p-4 flex items-center justify-between">
                        <span className="text-white font-bold text-lg drop-shadow-lg">{cat.name}</span>
                        <Icon name={cat.icon} size={28} className="text-white drop-shadow-lg" />
                      </div>
                      {/* Quick preview of a top product */}
                      {cat.subCategories[0]?.topProducts[0] && (
                        <div className="absolute top-4 left-4 bg-white/80 rounded-lg px-3 py-1 text-xs font-semibold text-gray-700 shadow">
                          {cat.subCategories[0].topProducts[0].name}
                        </div>
                      )}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center bg-black/40">
                        <span className="text-white font-bold text-lg mb-2">مشاهده دسته‌بندی</span>
                        <Icon name="ChevronLeft" size={32} className="text-white animate-bounce" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>


            <div className="bg-white lg:rounded-2xl shadow-xl overflow-hidden min-h-[60vh] flex flex-col lg:flex-row flex-1">
              {/* Desktop Sidebar: Main Categories */}
              <aside className="hidden lg:block w-1/5 bg-gray-50 border-r border-gray-200 overflow-y-auto">
                <ul className="p-6 space-y-3">
                  {mainCategories.map((cat) => (
                    <li key={cat.id}>
                      <button
                        onClick={() => handleSelectMainCategory(cat.id)}
                        className={`w-full flex items-center gap-3 p-4 rounded-lg text-right font-semibold transition-colors hover:bg-indigo-50 focus:bg-indigo-100 ${
                          activeMainCategoryId === cat.id ? 'bg-indigo-100 text-indigo-700' : 'text-gray-700'
                        }`}
                        aria-current={activeMainCategoryId === cat.id ? 'true' : 'false'}
                      >
                        <Icon name={cat.icon} size={20} />
                        <span>{cat.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>

              {/* Desktop Sidebar: Subcategories */}
              <aside className="hidden lg:block w-1/5 bg-gray-50 border-r border-gray-200 overflow-y-auto">
                {activeMainCategory && (
                  <ul className="p-6 space-y-3">
                    {activeMainCategory.subCategories.map((sub) => (
                      <li key={sub.id}>
                        <button
                          onClick={() => handleSelectSubCategory(sub.id)}
                          className={`w-full text-right p-4 rounded-lg transition-colors hover:bg-indigo-50 focus:bg-indigo-100 ${
                            activeSubCategoryId === sub.id ? 'bg-indigo-100 text-indigo-700' : 'text-gray-700'
                          }`}
                          aria-current={activeSubCategoryId === sub.id ? 'true' : 'false'}
                        >
                          {sub.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </aside>

              {/* Desktop Main Content: Products */}
              <main className="hidden lg:block flex-1 p-8 bg-gray-50">
                {productsToShow.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6">
                    {productsToShow.map((p) => (
                      <div key={p.id} className="transform hover:scale-105 transition duration-300">
                        <ProductCard 
                          product={p} 
                          onAddToCart={() => {}} 
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center flex flex-col justify-center items-center h-full">
                    <Icon name="Search" size={48} className="text-gray-300" />
                    <p className="mt-4 text-gray-500">
                      {activeSubCategoryId ? 'محصولی برای نمایش وجود ندارد.' : 'یک زیرشاخه را برای دیدن محصولات انتخاب کنید.'}
                    </p>
                  </div>
                )}
              </main>

              {/* Mobile View */}
              <div className="lg:hidden flex-1 flex flex-col min-h-0" style={{height:'100%', minHeight:0}}>
                <div className="flex h-full overflow-hidden flex-1 min-h-0">
                  {/* Main Categories Column */}
                  <div className="bg-neutral-100 shrink-0 overflow-y-auto hide-scrollbar w-20">
                    {mainCategories.map((cat) => (
                      <div 
                        key={cat.id}
                        onClick={() => handleSelectMainCategory(cat.id)}
                        className={`flex flex-col items-center py-3 px-2 border-b border-gray-200 ${
                          activeMainCategoryId === cat.id 
                            ? 'bg-white text-primary-500' 
                            : 'bg-neutral-100 border-l text-neutral-700'
                        }`}
                      >
                        <div className="flex mb-1">
                          <Icon 
                            name={cat.icon} 
                            size={16} 
                            className={activeMainCategoryId === cat.id ? 'text-primary-500' : 'text-gray-600'}
                          />
                        </div>
                        <span className="text-[11px] text-center truncate w-full">{cat.name}</span>
                      </div>
                    ))}
                  </div>

                  {/* Subcategories Column */}
                  <div className="grow mr-2 overflow-y-auto hide-scrollbar min-h-0" style={{height:'100%', minHeight:0}}>
                    <AnimatePresence mode="wait">
                      {activeMainCategory && (
                        <motion.div
                          key={activeMainCategory.id}
                          initial={{ opacity: 0, x: 50 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -50 }}
                          transition={{ duration: 0.2 }}
                          className="grow flex flex-col items-stretch px-2"
                        >
                          <div className="py-3 border-b">
                            <div className="flex items-center">
                              <p className="grow text-xs font-medium text-secondary-700 truncate pl-2">
                                همه محصولات {activeMainCategory.name}
                              </p>
                              <motion.div
                                whileHover={{ x: -3 }}
                                whileTap={{ x: -6 }}
                                className="flex mr-2 shrink-0"
                              >
                                <Icon name="ChevronLeft" size={16} className="text-secondary-700" />
                              </motion.div>
                            </div>
                          </div>
                          
                          {activeMainCategory.subCategories.map((sub) => (
                          <div key={sub.id} className="border-b">
                            <div 
                              onClick={() => setActiveSubCategoryId(activeSubCategoryId === sub.id ? null : sub.id)}
                              className="break-words py-3"
                            >
                              <div className="flex items-center">
                                <p className="grow text-sm font-medium text-neutral-900 truncate pl-2">
                                  {sub.name}
                                </p>
                                <div className="flex mr-2 shrink-0">
                                  <motion.div
                                    animate={{ rotate: activeSubCategoryId === sub.id ? 180 : 0 }}
                                    transition={{ duration: 0.2 }}
                                  >
                                    <Icon 
                                      name="ChevronDown"
                                      size={20} 
                                      className="text-gray-600" 
                                    />
                                  </motion.div>
                                </div>
                              </div>
                            </div>
                            
                            <AnimatePresence>
                              {activeSubCategoryId === sub.id && sub.topProducts.length > 0 && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.3, ease: "easeInOut" }}
                                  className="overflow-hidden"
                                >
                                  <div className="grid grid-cols-3 gap-2 p-2">
                                    {sub.topProducts.map((product, prodIdx) => (
                                      <motion.a
                                        initial={{ scale: 0.8, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        transition={{ delay: prodIdx * 0.1 }}
                                        key={`${product.id}-${prodIdx}`}
                                        href={`/products/${product.slug}`}
                                        className="flex flex-col items-center p-2 text-caption text-neutral-900 text-center hover:bg-neutral-50 rounded-lg transition-colors"
                                      >
                                        <motion.div 
                                          whileHover={{ scale: 1.1 }}
                                          className="relative flex items-center justify-center bg-neutral-100 mb-2 rounded-circle w-[45px] h-[45px]"
                                        >
                                          <Image src={product.imageUrl} alt={product.name} width={45} height={45} className="w-full h-full object-contain" unoptimized />
                                        </motion.div>
                                        <motion.span 
                                          initial={{ opacity: 0 }}
                                          animate={{ opacity: 1 }}
                                          transition={{ delay: prodIdx * 0.1 + 0.2 }}
                                          className="text-[10px] leading-tight truncate w-full text-center px-1"
                                        >
                                          {product.name}
                                        </motion.span>
                                      </motion.a>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Action Buttons */}
          {/* Desktop Action Buttons */}
          <div className="hidden lg:block bg-white border-t border-gray-200 mt-8 py-8">
            <div className="max-w-7xl mx-auto px-8">
              <div className="grid grid-cols-3 gap-8">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center justify-center gap-3 bg-gradient-to-br from-blue-500 to-blue-600 text-white py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl hover:shadow-blue-200/40 transition-all duration-300 group"
                >
                  <Icon name="Phone" size={24} className="group-hover:scale-110 transition-transform" />
                  <span className="text-base font-semibold">تماس با ما</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center justify-center gap-3 bg-gradient-to-br from-green-500 to-green-600 text-white py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl hover:shadow-green-200/40 transition-all duration-300 group"
                >
                  <Icon name="MessageCircle" size={24} className="group-hover:scale-110 transition-transform" />
                  <span className="text-base font-semibold">ارتباط آنلاین</span>
                </motion.button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center justify-center gap-3 bg-gradient-to-br from-purple-500 to-purple-600 text-white py-4 px-8 rounded-2xl shadow-lg hover:shadow-xl hover:shadow-purple-200/40 transition-all duration-300 group"
                >
                  <Icon name="Grid" size={24} className="group-hover:scale-110 transition-transform" />
                  <span className="text-base font-semibold">تمام محصولات</span>
                </motion.button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </CategoriesTemplate>
  );
};

export default CategoryExplorer;