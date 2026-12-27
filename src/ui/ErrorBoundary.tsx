import React from 'react';
import { RotateCcw, TriangleAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Неизвестная ошибка WebGL' };
  }

  componentDidCatch(error: Error): void {
    console.error('RustMobileWeb runtime error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#141311] p-6 text-center text-[#ede6da]">
          <TriangleAlert className="mb-3 h-12 w-12 text-[#cd412b]" />
          <h1 className="mb-2 text-2xl font-bold tracking-wider uppercase">
            Ошибка рендера игры
          </h1>
          <p className="font-ui mb-5 max-w-md text-sm text-[#9f9688]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex min-h-[44px] items-center gap-2 rounded-sm bg-[#cd412b] px-5 font-bold tracking-wider uppercase text-white hover:bg-[#e04f37]"
          >
            <RotateCcw className="h-4 w-4" />
            Перезагрузить
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
