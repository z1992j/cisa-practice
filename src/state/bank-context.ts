import { createContext, useContext } from 'react'
import type { BackupFile } from '../parse/backup.ts'
import type { DomainId, Question, QuestionStat, Session } from '../domain/types.ts'

export interface BankValue {
  ready: boolean
  loadError: string | null
  questions: Question[]
  stats: Record<string, QuestionStat>
  wrongBook: string[]
  sessions: Session[]
  questionsById: ReadonlyMap<string, Question>
  importQuestions: (questions: Question[]) => Promise<{ added: number; updated: number }>
  removeQuestions: (ids: string[]) => Promise<void>
  recordAttempts: (results: { questionId: string; correct: boolean }[]) => Promise<void>
  removeWrong: (questionId: string | readonly string[]) => Promise<void>
  clearWrong: () => Promise<void>
  saveSession: (session: Session) => Promise<void>
  restoreBackup: (backup: BackupFile) => Promise<void>
  clearAll: () => Promise<void>
  buildBackup: () => BackupFile
  progress: (domain: DomainId) => {
    total: number
    attempted: number
    accuracy: number | null
  }
}

export const BankContext = createContext<BankValue | null>(null)

export function useBank(): BankValue {
  const value = useContext(BankContext)
  if (!value) throw new Error('题库尚未就绪')
  return value
}
