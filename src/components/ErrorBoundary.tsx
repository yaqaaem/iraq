import React from 'react';
import { RefreshCw } from 'lucide-react';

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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره در نمایش صفحه رخ داد.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[var(--paper)] text-[var(--ink)] p-6"
        >
          <div className="jk-card max-w-md w-full p-6 space-y-4 text-center">
            <h1 className="text-lg font-black">مشکلی در بارگذاری این بخش پیش آمد</h1>
            <p className="text-xs text-[var(--ink-2)] leading-relaxed">
              ممکن است بخشی از داده‌ها در حال به‌روزرسانی باشد. با بارگذاری مجدد یا بازگشت به داشبورد، سامانه دوباره آماده کار می‌شود.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  window.location.hash = '#/';
                  window.location.reload();
                }}
                className="jk-btn jk-btn-primary"
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                <span>بارگذاری مجدد عراقیار</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
