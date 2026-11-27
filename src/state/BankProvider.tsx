import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { BACKUP_FORMAT, BACKUP_VERSION, type BackupFile } from '../parse/backup.ts'
import {
  clearPersisted,
  deleteQuestions,
  loadPersisted,
  putSession,
  putStat,
  putWrongBook,
  replacePersisted,
  upsertQuestions,
} from '../data/db.ts'
import { progressForDomain, applyAttempt, nextWrongBook } from '../domain/stats.ts'
import type { DomainId, Question, QuestionStat, Session } from '../domain/types.ts'
import { BankContext, type BankValue } from './bank-context.ts'

export function BankProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [stats, setStats] = useState<Record<string, QuestionStat>>({})
  const [wrongBook, setWrongBook] = useState<string[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const chain = useRef(Promise.resolve())
  const questionsRef = useRef<Question[]>([])
  const statsRef = useRef<Record<string, QuestionStat>>({})
  const wrongRef = useRef<string[]>([])

  useEffect(() => {
    let cancelled = false
    loadPersisted()
      .then((state) => {
        if (cancelled) return
        questionsRef.current = state.questions
        statsRef.current = Object.fromEntries(state.stats.map((stat) => [stat.questionId, stat]))
        wrongRef.current = state.wrongBook
        setQuestions(questionsRef.current)
        setStats(statsRef.current)
        setWrongBook(wrongRef.current)
        setSessions(state.sessions)
        setReady(true)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError(error instanceof Error ? error.message : '无法打开这台浏览器里的题库')
        setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const enqueue = useCallback((task: () => Promise<void>) => {
    chain.current = chain.current.then(task).catch((error: unknown) => {
      setLoadError(error instanceof Error ? error.message : '保存到本地失败')
    })
    return chain.current
  }, [])

  const importQuestions = useCallback(
    async (incoming: Question[]) => {
      const existing = new Map(questionsRef.current.map((question) => [question.id, question]))
      let added = 0
      let updated = 0
      for (const question of incoming) {
        if (existing.has(question.id)) updated += 1
        else added += 1
        existing.set(question.id, question)
      }
      const known = new Set(questionsRef.current.map((question) => question.id))
      const next = questionsRef.current.map((question) => existing.get(question.id) ?? question)
      for (const question of incoming) {
        if (!known.has(question.id)) next.push(question)
      }
      questionsRef.current = next
      setQuestions(next)
      await enqueue(() => upsertQuestions(incoming))
      return { added, updated }
    },
    [enqueue],
  )

  const removeQuestions = useCallback(
    async (ids: string[]) => {
      const dropping = new Set(ids)
      const nextQuestions = questionsRef.current.filter((question) => !dropping.has(question.id))
      const nextStats = { ...statsRef.current }
      for (const id of ids) delete nextStats[id]
      const remainingWrong = wrongRef.current.filter((id) => !dropping.has(id))
      questionsRef.current = nextQuestions
      statsRef.current = nextStats
      wrongRef.current = remainingWrong
      setQuestions(nextQuestions)
      setStats(nextStats)
      setWrongBook(remainingWrong)
      await enqueue(async () => {
        await deleteQuestions(ids)
        await putWrongBook(remainingWrong)
      })
    },
    [enqueue],
  )

  const recordAttempts = useCallback(
    async (results: { questionId: string; correct: boolean }[]) => {
      if (results.length === 0) return
      const now = Date.now()
      const nextStats = { ...statsRef.current }
      let book = wrongRef.current
      for (const result of results) {
        nextStats[result.questionId] = applyAttempt(nextStats[result.questionId], result.questionId, result.correct, now)
        book = nextWrongBook(book, result.questionId, result.correct)
      }
      statsRef.current = nextStats
      wrongRef.current = book
      setStats(nextStats)
      setWrongBook(book)
      const savedStats = results.map((result) => nextStats[result.questionId]!)
      const savedBook = book
      await enqueue(async () => {
        for (const stat of savedStats) await putStat(stat)
        await putWrongBook(savedBook)
      })
    },
    [enqueue],
  )

  const removeWrong = useCallback(
    async (questionId: string | readonly string[]) => {
      const dropping = new Set(typeof questionId === 'string' ? [questionId] : questionId)
      const next = wrongRef.current.filter((id) => !dropping.has(id))
      wrongRef.current = next
      setWrongBook(next)
      await enqueue(() => putWrongBook(next))
    },
    [enqueue],
  )

  const clearWrong = useCallback(async () => {
    wrongRef.current = []
    setWrongBook([])
    await enqueue(() => putWrongBook([]))
  }, [enqueue])

  const saveSession = useCallback(
    async (session: Session) => {
      setSessions((current) => {
        const index = current.findIndex((item) => item.id === session.id)
        if (index === -1) return [...current, session]
        const copy = current.slice()
        copy[index] = session
        return copy
      })
      await enqueue(() => putSession(session))
    },
    [enqueue],
  )

  const restoreBackup = useCallback(
    async (backup: BackupFile) => {
      const nextStats = Object.fromEntries(backup.stats.map((stat) => [stat.questionId, stat]))
      questionsRef.current = backup.questions
      statsRef.current = nextStats
      wrongRef.current = backup.wrongBook
      setQuestions(backup.questions)
      setStats(nextStats)
      setWrongBook(backup.wrongBook)
      setSessions(backup.sessions)
      await enqueue(() =>
        replacePersisted({
          questions: backup.questions,
          stats: backup.stats,
          sessions: backup.sessions,
          wrongBook: backup.wrongBook,
        }),
      )
    },
    [enqueue],
  )

  const clearAll = useCallback(async () => {
    questionsRef.current = []
    statsRef.current = {}
    wrongRef.current = []
    setQuestions([])
    setStats({})
    setWrongBook([])
    setSessions([])
    await enqueue(() => clearPersisted())
  }, [enqueue])

  const buildBackup = useCallback((): BackupFile => {
    return {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      questions,
      stats: Object.values(stats),
      wrongBook,
      sessions,
    }
  }, [questions, sessions, stats, wrongBook])

  const questionsById = useMemo(
    () => new Map(questions.map((question) => [question.id, question])),
    [questions],
  )

  const progress = useCallback(
    (domain: DomainId) => {
      const row = progressForDomain(domain, questions, stats)
      return { total: row.total, attempted: row.attempted, accuracy: row.accuracy }
    },
    [questions, stats],
  )

  const value = useMemo<BankValue>(
    () => ({
      ready,
      loadError,
      questions,
      stats,
      wrongBook,
      sessions,
      questionsById,
      importQuestions,
      removeQuestions,
      recordAttempts,
      removeWrong,
      clearWrong,
      saveSession,
      restoreBackup,
      clearAll,
      buildBackup,
      progress,
    }),
    [
      ready,
      loadError,
      questions,
      stats,
      wrongBook,
      sessions,
      questionsById,
      importQuestions,
      removeQuestions,
      recordAttempts,
      removeWrong,
      clearWrong,
      saveSession,
      restoreBackup,
      clearAll,
      buildBackup,
      progress,
    ],
  )

  return <BankContext.Provider value={value}>{children}</BankContext.Provider>
}
