import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyDetail =
        'Something went wrong while communicating with the database. Please refresh and try again.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyDetail = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'resource'})`;
        }
      } catch {
        if (this.state.errorMessage) {
          friendlyDetail = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen bg-[#FAF7F2] text-[#2C1E16] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#F3ECE1] border border-[#2C1E16]/15 rounded-2xl p-8 shadow-sm">
            <p className="text-xs font-medium tracking-wider text-[#96722E] uppercase mb-2">
              SAK Glow &amp; Wellness
            </p>
            <h1 className="font-editorial text-3xl font-semibold mb-3">
              We encountered a service interruption
            </h1>
            <p className="text-sm text-[#5C4738] leading-relaxed mb-6 break-words">
              {friendlyDetail}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="px-5 py-2.5 rounded-lg bg-[#2C1E16] text-[#FAF7F2] text-sm font-medium hover:bg-[#3E2C21] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
