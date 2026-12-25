import React, { Component, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'خطای غیرمنتظره‌ای رخ داد.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#fafafa] dark:bg-[#09090b] text-[#09090b] dark:text-[#fafafa] p-6"
        >
          <div className="max-w-md w-full border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 bg-white dark:bg-[#111114] space-y-4">
            <h2 className="text-lg font-bold">مشکلی در بارگذاری صفحه پیش آمد</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed break-words">
              لطفاً صفحه را مجدداً بارگذاری کنید. اگر مشکل ادامه داشت، تنظیمات اتصال به پایگاه‌داده را بررسی نمایید.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              بارگذاری مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
