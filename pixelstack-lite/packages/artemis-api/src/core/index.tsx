/**
 * @fileoverview Artemis Core HOC & Error Boundary
 * @module artemis/core
 * 
 * Wrappers for dynamically loaded plugin components
 * - Error Boundary: Catches and displays component errors
 * - withArtemisData: HOC that injects Artemis runtime context
 * 
 * Phase 26: The Reverse-Plugin Engine & Hot-Sync
 */

import React, { Component, ComponentType, ReactNode } from 'react';

/**
 * Error Boundary Component
 * 
 * Catches errors in child components and displays fallback UI
 */
interface ErrorBoundaryProps {
  children: ReactNode;
  componentName?: string;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    const { componentName, onError } = this.props;

    console.error(
      `[Artemis Error Boundary] Error in component: ${componentName || 'Unknown'}`,
      error,
      errorInfo
    );

    this.setState({
      error,
      errorInfo,
    });

    // Call optional error handler
    if (onError) {
      onError(error, errorInfo);
    }

    // Send error to monitoring service (if configured)
    this.sendErrorReport(error, errorInfo);
  }

  private sendErrorReport(error: Error, errorInfo: React.ErrorInfo): void {
    // TODO: Send to monitoring service (Sentry, LogRocket, etc.)
    try {
      const payload = {
        component: this.props.componentName || 'Unknown',
        error: {
          message: error.message,
          stack: error.stack,
        },
        componentStack: errorInfo.componentStack,
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
      };

      console.log('[Artemis] Error report:', payload);

      // Example: Send to API
      // fetch('/api/errors/report', {
      //   method: 'POST',
      //   headers: { 'Content-Type': 'application/json' },
      //   body: JSON.stringify(payload),
      // });
    } catch (reportError) {
      console.error('[Artemis] Failed to send error report:', reportError);
    }
  }

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  render(): ReactNode {
    const { hasError, error, errorInfo } = this.state;
    const { children, fallback, componentName } = this.props;

    if (hasError) {
      // Custom fallback UI
      if (fallback) {
        return fallback;
      }

      // Default error UI
      return (
        <div
          style={{
            padding: '20px',
            margin: '10px',
            border: '2px solid #ef4444',
            borderRadius: '8px',
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h3 style={{ margin: '0 0 10px 0', fontSize: '18px', fontWeight: 600 }}>
            ⚠️ Component Error: {componentName || 'Unknown Component'}
          </h3>
          <p style={{ margin: '0 0 10px 0', fontSize: '14px' }}>
            <strong>Error:</strong> {error?.message || 'Unknown error'}
          </p>
          {process.env.NODE_ENV === 'development' && (
            <>
              <details style={{ marginTop: '10px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                  Error Stack
                </summary>
                <pre
                  style={{
                    marginTop: '10px',
                    padding: '10px',
                    backgroundColor: '#fff',
                    border: '1px solid #fca5a5',
                    borderRadius: '4px',
                    overflow: 'auto',
                    fontSize: '12px',
                    maxHeight: '200px',
                  }}
                >
                  {error?.stack}
                </pre>
              </details>
              <details style={{ marginTop: '10px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                  Component Stack
                </summary>
                <pre
                  style={{
                    marginTop: '10px',
                    padding: '10px',
                    backgroundColor: '#fff',
                    border: '1px solid #fca5a5',
                    borderRadius: '4px',
                    overflow: 'auto',
                    fontSize: '12px',
                    maxHeight: '200px',
                  }}
                >
                  {errorInfo?.componentStack}
                </pre>
              </details>
            </>
          )}
          <button
            onClick={this.handleReset}
            style={{
              marginTop: '15px',
              padding: '8px 16px',
              backgroundColor: '#dc2626',
              color: '#fff',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 600,
            }}
          >
            Try Again
          </button>
        </div>
      );
    }

    return children;
  }
}

/**
 * Artemis Runtime Context
 * 
 * Provides runtime data and utilities to plugin components
 */
export interface ArtemisContext {
  // Component metadata
  componentId?: string;
  componentName?: string;
  
  // Runtime data
  state?: Record<string, any>;
  props?: Record<string, any>;
  
  // API methods
  updateState?: (updates: Record<string, any>) => void;
  emitEvent?: (eventName: string, payload?: any) => void;
  fetchData?: (endpoint: string, options?: RequestInit) => Promise<any>;
  
  // Theme & styling
  theme?: Record<string, any>;
  
  // User context
  user?: {
    id: string;
    name: string;
    email: string;
    [key: string]: any;
  };
}

/**
 * Higher-Order Component (HOC) that injects Artemis context
 * 
 * Usage:
 * ```tsx
 * const EnhancedComponent = withArtemisData(MyComponent);
 * ```
 */
export function withArtemisData<P extends object>(
  WrappedComponent: ComponentType<P & { artemis?: ArtemisContext }>
): ComponentType<P> {
  return class WithArtemisData extends Component<P> {
    private artemisContext: ArtemisContext;

    constructor(props: P) {
      super(props);

      // Initialize Artemis context
      this.artemisContext = this.buildArtemisContext();
    }

    /**
     * Build Artemis runtime context
     */
    private buildArtemisContext(): ArtemisContext {
      return {
        componentId: (this.props as any).componentId || undefined,
        componentName: WrappedComponent.displayName || WrappedComponent.name,
        state: this.getInitialState(),
        props: this.props,
        updateState: this.handleUpdateState,
        emitEvent: this.handleEmitEvent,
        fetchData: this.handleFetchData,
        theme: this.getTheme(),
        user: this.getUser(),
      };
    }

    /**
     * Get initial state from props or localStorage
     */
    private getInitialState(): Record<string, any> {
      const componentId = (this.props as any).componentId;
      
      if (componentId && typeof window !== 'undefined') {
        try {
          const savedState = localStorage.getItem(`artemis:state:${componentId}`);
          if (savedState) {
            return JSON.parse(savedState);
          }
        } catch (error) {
          console.warn('[Artemis] Failed to load state from localStorage:', error);
        }
      }

      return {};
    }

    /**
     * Update component state
     */
    private handleUpdateState = (updates: Record<string, any>): void => {
      const componentId = this.artemisContext.componentId;

      // Merge updates
      this.artemisContext.state = {
        ...this.artemisContext.state,
        ...updates,
      };

      // Persist to localStorage
      if (componentId && typeof window !== 'undefined') {
        try {
          localStorage.setItem(
            `artemis:state:${componentId}`,
            JSON.stringify(this.artemisContext.state)
          );
        } catch (error) {
          console.warn('[Artemis] Failed to save state to localStorage:', error);
        }
      }

      // Trigger re-render
      this.forceUpdate();

      console.log('[Artemis] State updated:', updates);
    };

    /**
     * Emit custom event
     */
    private handleEmitEvent = (eventName: string, payload?: any): void => {
      const event = new CustomEvent(`artemis:${eventName}`, {
        detail: {
          componentId: this.artemisContext.componentId,
          componentName: this.artemisContext.componentName,
          payload,
          timestamp: new Date().toISOString(),
        },
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(event);
      }

      console.log('[Artemis] Event emitted:', eventName, payload);
    };

    /**
     * Fetch data from API
     */
    private handleFetchData = async (
      endpoint: string,
      options?: RequestInit
    ): Promise<any> => {
      try {
        const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3100';
        const url = endpoint.startsWith('http') ? endpoint : `${baseUrl}${endpoint}`;

        console.log('[Artemis] Fetching data:', url);

        const response = await fetch(url, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            ...options?.headers,
          },
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        console.log('[Artemis] Data fetched:', data);

        return data;
      } catch (error) {
        console.error('[Artemis] Fetch error:', error);
        throw error;
      }
    };

    /**
     * Get current theme
     */
    private getTheme(): Record<string, any> {
      if (typeof window !== 'undefined') {
        try {
          const savedTheme = localStorage.getItem('artemis:theme');
          if (savedTheme) {
            return JSON.parse(savedTheme);
          }
        } catch (error) {
          console.warn('[Artemis] Failed to load theme:', error);
        }
      }

      // Default theme
      return {
        primaryColor: '#3b82f6',
        secondaryColor: '#8b5cf6',
        backgroundColor: '#ffffff',
        textColor: '#1f2937',
      };
    }

    /**
     * Get current user
     */
    private getUser(): ArtemisContext['user'] {
      // TODO: Integrate with auth system
      // For now, return mock user or from props
      const userFromProps = (this.props as any).user;
      
      if (userFromProps) {
        return userFromProps;
      }

      // Try to get from localStorage
      if (typeof window !== 'undefined') {
        try {
          const savedUser = localStorage.getItem('artemis:user');
          if (savedUser) {
            return JSON.parse(savedUser);
          }
        } catch (error) {
          console.warn('[Artemis] Failed to load user:', error);
        }
      }

      return undefined;
    }

    render() {
      return (
        <WrappedComponent
          {...this.props}
          artemis={this.artemisContext}
        />
      );
    }
  };
}

/**
 * Artemis Provider Component
 * 
 * Provides global Artemis context to all child components
 */
interface ArtemisProviderProps {
  children: ReactNode;
  config?: Partial<ArtemisContext>;
}

export const ArtemisProvider: React.FC<ArtemisProviderProps> = ({ children, config }) => {
  // TODO: Implement React Context provider
  // For now, just pass through children
  return <>{children}</>;
};

/**
 * Hook to access Artemis context
 */
export function useArtemis(): ArtemisContext {
  // TODO: Implement useContext hook
  // For now, return empty context
  console.warn('[Artemis] useArtemis hook not yet implemented, returning empty context');
  return {};
}

/**
 * Export all utilities
 */
export default {
  ErrorBoundary,
  withArtemisData,
  ArtemisProvider,
  useArtemis,
};
