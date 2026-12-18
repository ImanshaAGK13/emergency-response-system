import React from 'react';
import { AppIcon } from './AppIcon';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected console error.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-background text-on-background flex items-center justify-center p-gutter-lg">
          <main className="max-w-md w-full bg-surface-container border border-fire/40 rounded-lg p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center gap-3 text-fire">
              <AppIcon name="error" className="text-[28px]" />
              <h1 className="font-headline text-headline-md text-on-surface">
                Console Recovery Mode
              </h1>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Aegis Command intercepted a rendering fault to prevent data loss.
            </p>
            <p className="font-mono text-mono-sm text-fire bg-surface-container-lowest border border-outline p-3 rounded-sm break-words">
              {this.state.message}
            </p>
            <div className="flex flex-wrap gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.hash = '#/incidents';
                }}
                className="flex-1 px-4 py-2 rounded-sm bg-primary text-on-primary hover:bg-fire font-label text-label-md cursor-pointer"
              >
                Return to Incidents
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-sm bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-md cursor-pointer"
              >
                Reload Terminal
              </button>
            </div>
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
