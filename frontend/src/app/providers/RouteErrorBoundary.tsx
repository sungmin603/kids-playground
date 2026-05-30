import { Component, ErrorInfo, ReactNode } from 'react';
import { trackException } from '../../shared/lib/analytics';
import { Button } from '../../shared/ui/Button';

type Props = {
  children: ReactNode;
};

type State = {
  error: Error | null;
};

export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    trackException(error, { source: 'route_error_boundary', componentStack: info.componentStack });
  }

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <main className="fatal-state" role="alert">
        <p className="eyebrow">Something went wrong</p>
        <h1>The studio needs a quick refresh.</h1>
        <p>{this.state.error.message}</p>
        <Button onClick={() => window.location.reload()}>Refresh</Button>
      </main>
    );
  }
}
