import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || 'Something went wrong' };
  }

  componentDidCatch(err, info) {
    console.error('ErrorBoundary:', err, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex items-center justify-center px-6 py-16">
          <div className="max-w-md text-center bg-dark-800 border border-dark-border rounded-2xl p-8">
            <h1 className="font-heading text-xl font-bold mb-2">Something broke</h1>
            <p className="text-slate-400 text-sm mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-gradient-primary text-white rounded-full font-semibold"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
