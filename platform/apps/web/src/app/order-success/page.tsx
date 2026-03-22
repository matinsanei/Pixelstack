// app/order-success/page.tsx
import React from 'react';
import Link from 'next/link';
import MainHeader from '@/components/ui/Mainheader';
import Icon from '@/components/AppIcon';
import Button from '@/components/ui/Button';

export default function OrderSuccessPage() {
  return (
    <div className="min-h-screen bg-background">
      <MainHeader />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center">
          {/* Success Icon */}
          <div className="mx-auto flex items-center justify-center h-24 w-24 rounded-full bg-green-100 mb-8">
            <Icon name="CheckCircle" size={48} className="text-green-600" />
          </div>
          
          {/* Success Message */}
          <h1 className="text-3xl font-bold text-text-primary mb-4">
            Your order has been placed successfully!
          </h1>
          
          <p className="text-lg text-text-secondary mb-8 max-w-2xl mx-auto">
            Thank you for your purchase. Your order is being processed and will be shipped soon.  
            You will receive an email containing your order number and additional details.
          </p>
          
          {/* Order Details */}
          <div className="bg-surface border border-border rounded-lg p-6 mb-8 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-text-primary mb-4">Next Steps</h2>
            <div className="space-y-3 text-sm text-text-secondary">
              <div className="flex items-center">
                <Icon name="Package" size={16} className="text-primary-600 ml-2" />
                <span>Order packaging and preparation</span>
              </div>
              <div className="flex items-center">
                <Icon name="Truck" size={16} className="text-primary-600 ml-2" />
                <span>Shipment via courier or postal service</span>
              </div>
              <div className="flex items-center">
                <Icon name="Home" size={16} className="text-primary-600 ml-2" />
                <span>Delivery to your provided address</span>
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/products">
              <Button variant="primary" size="lg">
                Continue Shopping
              </Button>
            </Link>
            
            <Link href="/dashboard">
              <Button variant="outline" size="lg">
                View Orders
              </Button>
            </Link>
          </div>
          
          {/* Additional Info */}
          <div className="mt-12 text-sm text-text-secondary">
            <p>If you have any questions, feel free to contact our support team:</p>
            <p className="font-medium text-primary-600 mt-1">+98 21 1234 5678</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export const metadata = {
  title: 'Order Successful | PixelStack Store',
  description: 'Your order has been placed successfully. Thank you for shopping with us.',
};