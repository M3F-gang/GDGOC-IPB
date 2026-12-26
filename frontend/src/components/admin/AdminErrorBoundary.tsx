import { Component, type ErrorInfo, type ReactNode } from 'react'

interface AdminErrorBoundaryProps {
  children: ReactNode
}

interface AdminErrorBoundaryState {
  error: Error | null
  componentStack: string
}

export class AdminErrorBoundary extends Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  state: AdminErrorBoundaryState = { error: null, componentStack: '' }

  static getDerivedStateFromError(error: Error): Partial<AdminErrorBoundaryState> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.setState({ componentStack: info.componentStack ?? '' })
    console.error('Admin error boundary:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="grid min-h-svh place-items-center bg-[#F0F7FA] p-6 text-[#0B2545]">
          <div className="w-full max-w-lg rounded-xl border border-[#F5B8A8] bg-white p-6">
            <h1 className="text-[18px] font-bold text-[#A33D26]">
              Halaman Admin Gagal Dimuat
            </h1>
            <p className="mt-2 text-[13px] text-[#4B6584]">
              Terjadi kendala saat menampilkan halaman ini. Hentikan dev server (Ctrl+C), jalankan ulang dengan <code>--force</code>, lalu muat ulang halaman.
            </p>
            <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-[#F7FBFC] p-3 font-mono text-[11px] text-[#0B2545]">
              {this.state.error.message}
              {this.state.componentStack ? `\n${this.state.componentStack.trim()}` : ''}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[38px] rounded-lg bg-[#134074] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#1D4E89]"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
