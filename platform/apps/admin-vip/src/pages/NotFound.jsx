import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Button from '../components/ui/Button';
import Icon from '../components/AppIcon';

const NotFound = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background text-text-primary flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center p-4 pb-8">
        <div className="text-center max-w-md">
          <div className="flex justify-center mb-6">
            <div className="relative">
              <h1 className="text-9xl font-bold text-primary opacity-20">404</h1>
            </div>
          </div>

          <h2 className="text-2xl font-medium text-text-primary mb-2">{t('notFound:title')}</h2>
          <p className="text-text-secondary mb-8">
            {t('notFound:description')}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              variant="primary"
              iconName={i18n.dir() === 'rtl' ? 'ArrowRight' : 'ArrowLeft'}
              iconPosition="left"
              onClick={() => window.history.back()}
            >
              {t('notFound:back')}
            </Button>

            <Button
              variant="outline"
              iconName="Home"
              iconPosition="left"
              onClick={handleGoHome}
            >
              {t('notFound:backHome')}
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotFound;