"use client";

import React, { Component, ReactNode } from "react";
import Icon from "@/components/AppIcon";

/**
 * Extend the native Error type to include an internal marker
 * used to identify errors already handled by ErrorBoundary.
 */
interface CustomError extends Error {
  __ErrorBoundary?: boolean;
}

/**
 * Extend the global Window interface to support a centralized
 * component error handler hook if the host application provides one.
 */
declare global {
  interface Window {
    __COMPONENT_ERROR__?: (
      error: CustomError,
      errorInfo: React.ErrorInfo
    ) => void;
  }
}

interface ErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  message?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * ErrorBoundary
 *
 * A resilient UI safety wrapper that prevents the entire React tree
 * from crashing when a child component throws a runtime error.
 *
 * Features:
 * - Captures rendering errors from child components
 * - Reports errors to a global error handler (if defined)
 * - Displays a user-friendly fallback UI
 */
class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  /**
   * React lifecycle hook triggered when a descendant throws.
   * Updates state to trigger the fallback UI.
   */
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  /**
   * Capture error details and forward them to the global
   * error reporting mechanism if available.
   */
  componentDidCatch(error: CustomError, errorInfo: React.ErrorInfo): void {
    error.__ErrorBoundary = true;

    if (typeof window !== "undefined") {
      window.__COMPONENT_ERROR__?.(error, errorInfo);
    }

    // Optional: integrate with external logging systems
    // Example: Sentry, Datadog, OpenTelemetry logging pipeline
    // logger.error("ErrorBoundary captured error", { error, errorInfo });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      const {
        title = "Something went wrong",
        message =
          "An unexpected error occurred while processing your request.",
      } = this.props;

      return (
        <div className="min-h-screen flex items-center justify-center bg-neutral-50">
          <div className="text-center p-8 max-w-md">
            <div className="flex justify-center items-center mb-2">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="42px"
                height="42px"
                viewBox="0 0 32 33"
                fill="none"
              >
                <path
                  d="M16 28.5C22.6274 28.5 28 23.1274 28 16.5C28 9.87258 22.6274 4.5 16 4.5C9.37258 4.5 4 9.87258 4 16.5C4 23.1274 9.37258 28.5 16 28.5Z"
                  stroke="#343330"
                  strokeWidth="2"
                  strokeMiterlimit="10"
                />
                <path
                  d="M11.5 15.5C12.3284 15.5 13 14.8284 13 14C13 13.1716 12.3284 12.5 11.5 12.5C10.6716 12.5 10 13.1716 10 14C10 14.8284 10.6716 15.5 11.5 15.5Z"
                  fill="#343330"
                />
                <path
                  d="M20.5 15.5C21.3284 15.5 22 14.8284 22 14C22 13.1716 21.3284 12.5 20.5 12.5C19.6716 12.5 19 13.1716 19 14C19 14.8284 19.6716 15.5 20.5 15.5Z"
                  fill="#343330"
                />
                <path
                  d="M21 22.5C19.9625 20.7062 18.2213 19.5 16 19.5C13.7787 19.5 12.0375 20.7062 11 22.5"
                  stroke="#343330"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="flex flex-col gap-1 text-center">
              <h1 className="text-2xl font-medium text-neutral-800">
                {title}
              </h1>
              <p className="text-neutral-600 text-base w-8/12 mx-auto">
                {message}
              </p>
            </div>

            <div className="flex justify-center items-center mt-6">
              <button
                onClick={() => {
                  window.location.href = "/";
                }}
                className="bg-blue-500 hover:bg-blue-600 text-white font-medium py-2 px-4 rounded flex items-center gap-2 transition-colors duration-200 shadow-sm"
              >
                <Icon name="ArrowLeft" size={18} color="#fff" />
                Back
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;