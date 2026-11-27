export const DOMAIN_IDS = [1, 2, 3, 4, 5] as const
export type DomainId = (typeof DOMAIN_IDS)[number]

export const CHOICE_KEYS = ['A', 'B', 'C', 'D'] as const
export type ChoiceKey = (typeof CHOICE_KEYS)[number]

export interface Question {
  id: string
  domain: DomainId
  stem: string
  choices: [string, string, string, string]
  answer: ChoiceKey
  explanation?: string
  source?: string
  tags?: string[]
}

export interface QuestionStat {
  questionId: string
  attempts: number
  correct: number
  lastCorrect: boolean
  updatedAt: number
}

export type SessionMode = 'practice' | 'mock' | 'wrong'
export type SessionStatus = 'active' | 'submitted' | 'abandoned'
export type SubmitReason = 'manual' | 'timeout'

export interface Session {
  id: string
  mode: SessionMode
  status: SessionStatus
  domainId?: DomainId
  questionIds: string[]
  cursor: number
  answers: Record<string, ChoiceKey>
  flags: string[]
  revealed: string[]
  startedAt: number
  durationMs: number
  shortfall: boolean
  submittedAt?: number
  submitReason?: SubmitReason
}

export function isDomainId(value: number): value is DomainId {
  return (DOMAIN_IDS as readonly number[]).includes(value)
}

export function isChoiceKey(value: string): value is ChoiceKey {
  return (CHOICE_KEYS as readonly string[]).includes(value)
}
