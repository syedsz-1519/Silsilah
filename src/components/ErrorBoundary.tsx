import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected studio error occurred.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed && parsed.error) {
        readable = `${parsed.operationType ? `[${parsed.operationType}] ` : ''}${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Studio ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FBF8FF] p-6 text-[#1A1B22] dark:bg-[#121319] dark:text-[#E3E1EB]">
          <div className="w-full max-w-md rounded-2xl border border-[#C5C5D5] bg-[#F4F2FC] p-6 shadow-xl dark:border-[#444653] dark:bg-[#1A1B22]">
            <h1 className="font-headline text-base font-bold">
              Studio Recovery Notice
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#444653] dark:text-[#C5C5D5]">
              {this.state.message}
            </p>
            <div className="mt-5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[36px] cursor-pointer rounded-lg bg-[#3953BD] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#B9C3FF] dark:text-[#002388]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[36px] cursor-pointer rounded-lg border border-[#C5C5D5] bg-[#FBF8FF] px-4 py-1.5 text-xs font-semibold text-[#1A1B22] transition hover:bg-[#E3E1EB] dark:border-[#444653] dark:bg-[#121319] dark:text-[#E3E1EB]"
              >
                Reload Studio
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
