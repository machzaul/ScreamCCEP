import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Unexpected application error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Scream Meter ErrorBoundary caught:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetAndReload = () => {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh w-screen items-center justify-center bg-[#050811] p-6 text-[#f8fafc]">
          <div className="max-w-lg rounded-2xl border border-[#ff2e63]/50 bg-[#0b1120] p-8 text-center shadow-2xl">
            <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-[#ff2e63]" />
            <h1 className="text-xl font-extrabold tracking-wider uppercase">
              Application Recovery Required
            </h1>
            <p className="mt-2 text-sm text-[#cbd5e1]">{this.state.message}</p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#00e5ff] px-5 py-3 text-sm font-bold text-[#050811] uppercase"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reload App</span>
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="rounded-xl border border-[#38bdf8]/30 bg-[#111a30] px-5 py-3 text-sm font-bold text-[#cbd5e1] uppercase"
              >
                Reset Settings & Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
