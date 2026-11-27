import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { pagesBaseUrl, routerBasename } from './lib/basename.ts'
import { Layout } from './components/Layout.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { ImportPage } from './pages/ImportPage.tsx'
import { MockPage } from './pages/MockPage.tsx'
import { SessionPage } from './pages/SessionPage.tsx'
import { WrongBookPage } from './pages/WrongBookPage.tsx'
import { BankProvider } from './state/BankProvider.tsx'
import { Button } from '@/components/ui/button'

function NotFound() {
  return (
    <div className="grid gap-3">
      <h1 className="font-heading text-3xl">没有这一页</h1>
      <Button asChild size="study">
        <Link to="/">回首页</Link>
      </Button>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={routerBasename(pagesBaseUrl)}>
      <BankProvider>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/import" element={<ImportPage />} />
            <Route path="/mock" element={<MockPage />} />
            <Route path="/wrong" element={<WrongBookPage />} />
            <Route path="/session/:id" element={<SessionPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </BankProvider>
    </BrowserRouter>
  )
}
