// components/cart/EmptyCart.tsx
"use client";

import React, { useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Icon from "@/components/AppIcon";
import Button from "@/components/ui/Button";
import Image from "next/image";

/**
 * PixelStack Store
 * Empty Cart UI Component
 * Displays product discovery options when the cart is empty.
 */

interface Category {
  name: string;
  icon: string;
  path: string;
  description: string;
}

interface PopularProduct {
  id: number;
  name: string;
  image: string;
  price: number;
  originalPrice?: number | null;
}

const categories: Category[] = [
  {
    name: "Plastic Containers",
    icon: "Package",
    path: "/products?category=containers",
    description: "Food storage and meal containers",
  },
  {
    name: "Bags & Packaging",
    icon: "ShoppingBag",
    path: "/products?category=bags",
    description: "Shopping bags and packaging materials",
  },
  {
    name: "Bottles & Jars",
    icon: "Bottle",
    path: "/products?category=bottles",
    description: "Water bottles and liquid containers",
  },
  {
    name: "Household Items",
    icon: "Home",
    path: "/products?category=household",
    description: "Kitchen tools and household utilities",
  },
];

const popularProducts: PopularProduct[] = [
  {
    id: 1,
    name: "1L Food Storage Container",
    image:
      "https://images.unsplash.com/photo-1584464491033-06628f3a6b7b?w=300&h=300&fit=crop",
    price: 4.5,
    originalPrice: 5.5,
  },
  {
    id: 2,
    name: "Heavy Duty Shopping Bag",
    image:
      "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=300&h=300&fit=crop",
    price: 2.5,
    originalPrice: null,
  },
  {
    id: 3,
    name: "1L Water Bottle",
    image:
      "https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=300&h=300&fit=crop",
    price: 3.5,
    originalPrice: 4.0,
  },
];

const EmptyCart: React.FC = () => {
  const router = useRouter();

  const formatPrice = useCallback((price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(price);
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Empty Cart Illustration */}
      <div className="text-center mb-8">
        <div className="w-32 h-32 mx-auto mb-6 bg-secondary-100 rounded-full flex items-center justify-center">
          <Icon name="ShoppingCart" size={64} className="text-secondary-400" />
        </div>

        <h1 className="text-2xl font-bold text-text-primary mb-2">
          Your Cart Is Empty
        </h1>

        <p className="text-secondary-600 mb-6 max-w-md mx-auto">
          You have not added any products to your cart yet. Browse our product
          catalog and start shopping.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button
            variant="primary"
            size="lg"
            onClick={() => router.push("/products")}
            iconName="ArrowRight"
            iconPosition="right"
          >
            Browse Products
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={() => router.push("/home-page")}
            iconName="Home"
            iconPosition="right"
          >
            Return to Homepage
          </Button>
        </div>
      </div>

      {/* Product Categories */}
      <div className="mb-12">
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
          Product Categories
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((category, index) => (
            <Link
              key={index}
              href={category.path}
              className="p-6 bg-surface border border-border rounded-lg hover:shadow-elevation-2 hover:border-primary-200 transition-all duration-200 text-center group"
            >
              <div className="w-12 h-12 mx-auto mb-3 bg-primary-50 rounded-lg flex items-center justify-center group-hover:bg-primary-100 transition-colors duration-200">
                <Icon
                  name={category.icon}
                  size={24}
                  className="text-primary-600"
                />
              </div>

              <h3 className="font-medium text-text-primary mb-1 group-hover:text-primary-700 transition-colors duration-200">
                {category.name}
              </h3>

              <p className="text-sm text-secondary-600">
                {category.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* Popular Products */}
      <div className="mb-8">
        <h2 className="text-xl font-semibold text-text-primary mb-6 text-center">
          Popular Products
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularProducts.map((product) => (
            <div
              key={product.id}
              className="bg-surface border border-border rounded-lg overflow-hidden hover:shadow-elevation-2 transition-all duration-200 group cursor-pointer"
              onClick={() => router.push(`/product-detail-page/${product.id}`)}
            >
              <div className="aspect-square relative overflow-hidden bg-secondary-50">
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  style={{ objectFit: "cover" }}
                  className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                />
              </div>

              <div className="p-4">
                <h3 className="font-medium text-text-primary mb-2 line-clamp-2 group-hover:text-primary-700 transition-colors duration-200">
                  {product.name}
                </h3>

                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-lg font-semibold text-primary-700">
                      {formatPrice(product.price)}
                    </span>

                    {product.originalPrice && (
                      <span className="text-sm text-secondary-500 line-through">
                        {formatPrice(product.originalPrice)}
                      </span>
                    )}
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    iconName="Plus"
                    className="opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                  >
                    Add
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Support Section */}
      <div className="bg-secondary-50 rounded-lg p-6 text-center">
        <Icon
          name="HelpCircle"
          size={32}
          className="text-secondary-500 mx-auto mb-3"
        />

        <h3 className="font-medium text-text-primary mb-2">
          Need Assistance?
        </h3>

        <p className="text-secondary-600 mb-4">
          Our support team is available to help you with your purchase.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button variant="outline" size="md" iconName="Phone" iconPosition="right">
            Contact Support
          </Button>

          <Button variant="ghost" size="md" iconName="MessageCircle" iconPosition="right">
            Live Chat
          </Button>
        </div>
      </div>
    </div>
  );
};

export default EmptyCart;
