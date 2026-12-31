import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}
interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-[#1a1420] p-6 text-center text-white/90">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="max-w-xs text-xs text-white/60">{this.state.error.message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-full bg-[#ff7a59] px-4 py-1.5 text-sm font-medium text-white hover:opacity-90"
        >
          Reload app
        </button>
      </div>
    );
  }
}
