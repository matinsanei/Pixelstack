// File: src/pages/NotFound.jsx
// Author: Matin — Enterprise version by GapGPT
// Description: Modern & elegant 404 page with motion, gradients, and responsive typography

import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from 'components/ui/Button';
import Icon from 'components/AppIcon';

/**
 * A stylish 404 page with motion effects and enterprise-grade design.
 */
const NotFound = () => {
  const navigate = useNavigate();

  const handleGoHome = () => {
    navigate('/');
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-background to-muted/40 px-6 text-center">
      {/* Glow background decoration */}
      <div className="absolute inset-0 overflow-hidden z-0">
        <div className="absolute top-1/4 -left-20 w-96 h-96 bg-primary/30 rounded-full blur-3xl opacity-30 animate-pulse"></div>
        <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-accent/25 rounded-full blur-3xl opacity-40 animate-pulse"></div>
      </div>

      {/* Content container */}
      <div className="relative z-10 max-w-lg">
        {/* Giant 404 number */}
        <h1 className="text-[8rem] sm:text-[10rem] font-extrabold text-primary/30 select-none tracking-tighter leading-none drop-shadow-lg">
          404
        </h1>

        {/* Title */}
        <h2 className="mt-4 text-3xl sm:text-4xl font-semibold text-foreground leading-tight">
          Oops! Page Not Found
        </h2>

        {/* Description */}
        <p className="mt-3 text-foreground/70 text-base sm:text-lg">
          The page you’re looking for doesn’t exist or may have been moved.<br />
          Let’s get you back on track.
        </p>

        {/* Action buttons */}
        <div className="mt-8 flex flex-col sm:flex-row justify-center gap-4">
          <Button
            variant="primary"
            size="lg"
            className="shadow-md hover:shadow-xl transition-all duration-300"
            icon={<Icon name="ArrowLeft" />}
            iconPosition="left"
            onClick={() => window.history?.back()}
          >
            Go Back
          </Button>

          <Button
            variant="outline"
            size="lg"
            className="hover:bg-muted/50 hover:text-primary transition-all duration-300"
            icon={<Icon name="Home" />}
            iconPosition="left"
            onClick={handleGoHome}
          >
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
