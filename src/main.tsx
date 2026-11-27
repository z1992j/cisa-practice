import { StrictMode, Component, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

interface BoundaryState {
  message: string | null
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { message: null }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { message: error instanceof Error ? error.message : '界面出现了未预料的错误' }
  }

  render() {
    if (this.state.message) {
      return (
        <main className="mx-auto max-w-xl px-4 py-10">
          <h1 className="font-heading text-3xl">页面没能显示出来</h1>
          <p className="mt-3 leading-7">{this.state.message}</p>
        </main>
      )
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (!root) throw new Error('缺少根节点')

createRoot(root).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
