import type { DomainId, Question, QuestionStat } from './types.ts'

export interface DomainProgress {
  domain: DomainId
  total: number
  attempted: number
  lastCorrect: number
  accuracy: number | null
}

export function applyAttempt(
  previous: QuestionStat | undefined,
  questionId: string,
  correct: boolean,
  now = Date.now(),
): QuestionStat {
  return {
    questionId,
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + (correct ? 1 : 0),
    lastCorrect: correct,
    updatedAt: now,
  }
}

export function nextWrongBook(ids: readonly string[], questionId: string, correct: boolean): string[] {
  if (correct) return ids.filter((id) => id !== questionId)
  if (ids.includes(questionId)) return [...ids]
  return [...ids, questionId]
}

export function progressForDomain(
  domain: DomainId,
  questions: readonly Question[],
  stats: Readonly<Record<string, QuestionStat>>,
): DomainProgress {
  const inDomain = questions.filter((question) => question.domain === domain)
  const attemptedStats = inDomain
    .map((question) => stats[question.id])
    .filter((stat): stat is QuestionStat => stat !== undefined && stat.attempts > 0)
  const lastCorrect = attemptedStats.filter((stat) => stat.lastCorrect).length
  return {
    domain,
    total: inDomain.length,
    attempted: attemptedStats.length,
    lastCorrect,
    accuracy: attemptedStats.length === 0 ? null : lastCorrect / attemptedStats.length,
  }
}
