import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught UI Error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D0D0D] text-[#FAF9F7] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#171717] border border-[#D4AF37]/40 rounded-lg p-8 text-center">
            <h1 className="font-display text-2xl font-bold text-[#D4AF37] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-neutral-300 mb-6 leading-relaxed">
              We ran into a temporary issue loading the store. Refresh the page to continue shopping.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 bg-[#D4AF37] hover:bg-[#C19A22] text-[#0D0D0D] font-semibold px-5 py-2.5 rounded-md text-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
