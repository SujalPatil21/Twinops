import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('TwinOps ErrorBoundary caught error:', error, info);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-[280px] flex items-center justify-center p-6 bg-[var(--color-canvas)] text-[var(--color-text)]"
        >
          <div className="max-w-md w-full border border-[var(--color-line-strong)] bg-[var(--color-paper)] p-6 space-y-4">
            <div className="text-[12px] font-mono-tabular uppercase tracking-wider text-[var(--color-critical-ink)]">
              Interface recovery
            </div>
            <h2 className="text-[18px] font-semibold">
              {this.props.title ?? 'Something went wrong'}
            </h2>
            <p className="text-[14px] text-[var(--color-text-secondary)] break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 h-9 px-4 rounded-[4px] bg-[var(--color-accent-ink)] text-[var(--color-canvas)] text-[13px] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Try again</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-9 px-4 rounded-[4px] border border-[var(--color-line-strong)] text-[13px] font-medium cursor-pointer"
              >
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
