import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected UI error occurred.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Nexo ErrorBoundary caught error:', error, errorInfo);
  }

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '' });
    if (typeof this.props.onReset === 'function') {
      try {
        this.props.onReset();
        return;
      } catch {}
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const isModal = Boolean(this.props.compact);
      return (
        <div
          className={
            isModal
              ? 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans'
              : 'min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[#f0f2f5] dark:bg-[#0b141a] text-[#111b21] dark:text-[#e9edef] font-sans'
          }
        >
          <div className="w-full max-w-md bg-white dark:bg-[#111b21] rounded-2xl p-6 shadow-2xl border border-[#e9edef] dark:border-[#222e35] text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-[18px] font-bold text-[#111b21] dark:text-white">
                {this.props.title || 'Something went wrong in Nexo'}
              </h2>
              <p className="text-[13px] text-[#667781] dark:text-[#8696a0] break-words">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{this.props.buttonLabel || 'Reload Nexo'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
