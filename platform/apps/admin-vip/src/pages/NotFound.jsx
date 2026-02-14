import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';
import Icon from '../components/AppIcon';
import Footer from '../components/ui/Footer';

const NotFound = () => {
  const navigate = useNavigate();

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background text-text-primary persian-font flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center p-4 pb-8">
        <div className="text-center max-w-md">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <h1 className="text-9xl font-bold text-primary opacity-20">404</h1>
            </div>
          </div>

          <h2 className="text-2xl font-medium text-text-primary mb-2">صفحه یافت نشد</h2>
          <p className="text-text-secondary mb-8">
            صفحه‌ای که به دنبال آن هستید وجود ندارد. بیایید شما را به خانه برگردانیم!
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              variant="primary"
              iconName="ArrowLeft"
              iconPosition="left"
              onClick={() => window.history.back()}
            >
              بازگشت
            </Button>

            <Button
              variant="outline"
              iconName="Home"
              iconPosition="left"
              onClick={handleGoHome}
            >
              بازگشت به خانه
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default NotFound;
