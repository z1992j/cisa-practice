import { DOMAINS, PASSING_SCALED_SCORE, SCALED_MAX, SCALED_MIN } from './catalog.ts'
import { DOMAIN_IDS, type ChoiceKey, type DomainId } from './types.ts'

export interface DomainScore {
  domain: DomainId
  correct: number
  incorrect: number
  unanswered: number
  total: number
  accuracy: number | null
}

export interface ExamScore {
  correct: number
  incorrect: number
  unanswered: number
  missing: number
  total: number
  accuracy: number | null
  unofficialScaled: number
  meetsUnofficialPass: boolean
  byDomain: DomainScore[]
}

export interface ScoredItem {
  domain?: DomainId
  answer?: ChoiceKey
  selected?: ChoiceKey
  missing?: boolean
}

export function unofficialScaledScore(correct: number, total: number): number {
  if (total <= 0 || correct <= 0) return SCALED_MIN
  const ratio = Math.min(1, correct / total)
  return Math.round(SCALED_MIN + ratio * (SCALED_MAX - SCALED_MIN))
}

export function meetsUnofficialPass(scaled: number): boolean {
  return scaled >= PASSING_SCALED_SCORE
}

export function scoreItems(items: readonly ScoredItem[]): ExamScore {
  const byDomain = new Map<DomainId, DomainScore>()
  for (const domain of DOMAIN_IDS) {
    byDomain.set(domain, {
      domain,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      total: 0,
      accuracy: null,
    })
  }

  let correct = 0
  let incorrect = 0
  let unanswered = 0
  let missing = 0

  for (const item of items) {
    if (item.missing || !item.domain || !item.answer) {
      missing += 1
      unanswered += 1
      continue
    }
    const bucket = byDomain.get(item.domain)
    if (!bucket) continue
    bucket.total += 1
    if (!item.selected) {
      bucket.unanswered += 1
      unanswered += 1
      continue
    }
    if (item.selected === item.answer) {
      bucket.correct += 1
      correct += 1
    } else {
      bucket.incorrect += 1
      incorrect += 1
    }
  }

  for (const bucket of byDomain.values()) {
    bucket.accuracy = bucket.total === 0 ? null : bucket.correct / bucket.total
  }

  const total = items.length
  const accuracy = total === 0 ? null : correct / total
  const unofficialScaled = unofficialScaledScore(correct, total)

  return {
    correct,
    incorrect,
    unanswered,
    missing,
    total,
    accuracy,
    unofficialScaled,
    meetsUnofficialPass: meetsUnofficialPass(unofficialScaled),
    byDomain: DOMAINS.map((domain) => byDomain.get(domain.id)!),
  }
}

export function formatPercent(ratio: number | null): string {
  if (ratio === null || Number.isNaN(ratio)) return '—'
  return `${Math.round(ratio * 100)}%`
}
