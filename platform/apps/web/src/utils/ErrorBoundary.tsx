'use client';

import React from 'react';

interface State {
  hasError: boolean;
}

/**
 * Enterprise‑grade Error Boundary
 * --------------------------------
 * A class component is required because React Hooks
 * do not currently provide an equivalent mechanism
 * for catching render‑time errors in descendant components.
 */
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
    // Trigger fallback UI when a render error occurs
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Production‑ready: log to centralized monitoring (Sentry, Datadog, etc.)
    console.error('Uncaught error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }

    return this.props.children;
  }
}