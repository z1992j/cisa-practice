import type { ReactNode } from 'react'
import { NavLink } from 'react-router-dom'
import { daysUntilExam, EXAM_DATE } from '../domain/catalog.ts'
import { CopyrightNotice } from './CopyrightNotice.tsx'

const LINKS = [
  { to: '/', label: '首页', end: true },
  { to: '/import', label: '导入', end: false },
  { to: '/mock', label: '模拟考试', end: false },
  { to: '/wrong', label: '错题本', end: false },
]

function examLabel(days: number): string {
  if (days > 0) return `距 ${EXAM_DATE} 还有 ${days} 天`
  if (days === 0) return `今天是考试日 ${EXAM_DATE}`
  return `${EXAM_DATE} 已过 ${Math.abs(days)} 天`
}

export function Layout({ children }: { children: ReactNode }) {
  const days = daysUntilExam()
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        跳到内容
      </a>
      <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 pl-5">
          <NavLink to="/" className="font-heading text-2xl tracking-wide text-foreground">
            审练
          </NavLink>
          <nav className="flex flex-wrap gap-1" aria-label="主导航">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-secondary'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <p className="ml-auto text-sm font-medium text-foreground">{examLabel(days)}</p>
        </div>
      </header>
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pl-5">
        {children}
      </main>
      <footer className="border-t bg-card">
        <div className="mx-auto w-full max-w-6xl px-4 py-4 pl-5">
          <CopyrightNotice compact />
        </div>
      </footer>
    </div>
  )
}
