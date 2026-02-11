'use client';

import React from 'react';

interface State {
  hasError: boolean;
}

// این یک Class Component است چون هوک‌های معادل برای این کار وجود ندارند
export class ErrorBoundary extends React.Component<
  {
    children: React.ReactNode;
    fallback: React.ReactNode;
  },
  State
> {
  public state: State = {
    hasError: false,
  };

  public static getDerivedStateFromError(): State {
    // رندر کردن UI جایگزین در صورت بروز خطا
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // شما می‌توانید خطا را در اینجا به سرویس‌های لاگ ارسال کنید
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}