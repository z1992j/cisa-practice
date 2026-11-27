import { MOCK_DURATION_MS, MOCK_QUESTION_COUNT } from './catalog.ts'

export function remainingMs(startedAt: number, durationMs: number, now: number): number {
  if (durationMs <= 0) return 0
  return Math.max(0, durationMs - (now - startedAt))
}

export function isExpired(startedAt: number, durationMs: number, now: number): boolean {
  return durationMs > 0 && remainingMs(startedAt, durationMs, now) === 0
}

export function formatClock(ms: number): string {
  const safe = Math.max(0, ms)
  const totalSeconds = Math.ceil(safe / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':')
}

export function mockDurationMs(questionCount: number): number {
  if (questionCount <= 0) return 0
  if (questionCount >= MOCK_QUESTION_COUNT) return MOCK_DURATION_MS
  return Math.max(60_000, Math.round((MOCK_DURATION_MS * questionCount) / MOCK_QUESTION_COUNT))
}
