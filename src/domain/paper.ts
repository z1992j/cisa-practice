import { DOMAINS, MOCK_QUESTION_COUNT } from './catalog.ts'
import { mockDurationMs } from './timer.ts'
import { DOMAIN_IDS, type DomainId, type Question, type Session } from './types.ts'

export interface Shortage {
  domain: DomainId
  have: number
  need: number
}

export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(rng() * (index + 1))
    const current = copy[index]!
    copy[index] = copy[swap]!
    copy[swap] = current
  }
  return copy
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state |= 0
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export function mockShortages(questions: readonly Question[]): Shortage[] {
  return DOMAINS.map((domain) => ({
    domain: domain.id,
    have: questions.filter((question) => question.domain === domain.id).length,
    need: domain.quota,
  })).filter((row) => row.have < row.need)
}

export function canStartFullMock(questions: readonly Question[]): boolean {
  return mockShortages(questions).length === 0
}

function sampleDomain(
  questions: readonly Question[],
  domain: DomainId,
  count: number,
  rng: () => number,
): Question[] {
  const pool = questions.filter((question) => question.domain === domain)
  return shuffle(pool, rng).slice(0, Math.min(count, pool.length))
}

export function drawMockQuestions(
  questions: readonly Question[],
  mode: 'full' | 'short',
  rng: () => number = Math.random,
): Question[] {
  if (mode === 'full' && !canStartFullMock(questions)) return []
  const picked = DOMAIN_IDS.flatMap((domain) => {
    const need = DOMAINS.find((item) => item.id === domain)?.quota ?? 0
    const available = questions.filter((question) => question.domain === domain).length
    const count = mode === 'full' ? need : Math.min(need, available)
    return sampleDomain(questions, domain, count, rng)
  })
  if (mode === 'full' && picked.length !== MOCK_QUESTION_COUNT) return []
  return shuffle(picked, rng)
}

export function createId(): string {
  return crypto.randomUUID()
}

export function createPracticeSession(
  questions: readonly Question[],
  domainId: DomainId,
  now = Date.now(),
  rng: () => number = Math.random,
): Session | null {
  const pool = questions.filter((question) => question.domain === domainId)
  if (pool.length === 0) return null
  return {
    id: createId(),
    mode: 'practice',
    status: 'active',
    domainId,
    questionIds: shuffle(pool, rng).map((question) => question.id),
    cursor: 0,
    answers: {},
    flags: [],
    revealed: [],
    startedAt: now,
    durationMs: 0,
    shortfall: false,
  }
}

export function createWrongSession(
  questions: readonly Question[],
  wrongIds: readonly string[],
  now = Date.now(),
  rng: () => number = Math.random,
): Session | null {
  const available = new Set(questions.map((question) => question.id))
  const ids = wrongIds.filter((id) => available.has(id))
  if (ids.length === 0) return null
  return {
    id: createId(),
    mode: 'wrong',
    status: 'active',
    questionIds: shuffle(ids, rng),
    cursor: 0,
    answers: {},
    flags: [],
    revealed: [],
    startedAt: now,
    durationMs: 0,
    shortfall: false,
  }
}

export function createMockSession(
  questions: readonly Question[],
  mode: 'full' | 'short',
  now = Date.now(),
  rng: () => number = Math.random,
): Session | null {
  const drawn = drawMockQuestions(questions, mode, rng)
  if (drawn.length === 0) return null
  return {
    id: createId(),
    mode: 'mock',
    status: 'active',
    questionIds: drawn.map((question) => question.id),
    cursor: 0,
    answers: {},
    flags: [],
    revealed: [],
    startedAt: now,
    durationMs: mockDurationMs(drawn.length),
    shortfall: mode === 'short' || drawn.length < MOCK_QUESTION_COUNT,
  }
}
