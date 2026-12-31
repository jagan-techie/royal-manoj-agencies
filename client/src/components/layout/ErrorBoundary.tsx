import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected interface error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#060B16] px-6 text-center text-white">
          <AlertTriangle className="mb-4 h-12 w-12 text-[#F49B5A]" />
          <h1 className="font-display text-4xl font-bold uppercase">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-[#96A5BD]">{this.state.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="btn-primary mt-6"
          >
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
