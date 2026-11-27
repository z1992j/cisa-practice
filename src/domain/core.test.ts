import { describe, expect, it } from 'vitest'
import { DOMAINS, daysUntilExam } from './catalog.ts'
import { drawMockQuestions, mockShortages, mulberry32 } from './paper.ts'
import { scoreItems, unofficialScaledScore } from './scoring.ts'
import { applyAttempt, nextWrongBook, progressForDomain } from './stats.ts'
import { formatClock, mockDurationMs, remainingMs } from './timer.ts'
import { DOMAIN_IDS, type ChoiceKey, type Question } from './types.ts'

function bank(perDomain: number): Question[] {
  return DOMAIN_IDS.flatMap((domain) =>
    Array.from({ length: perDomain }, (_, index) => ({
      id: `d${domain}-${index}`,
      domain,
      stem: `题干 ${domain}-${index}`,
      choices: ['甲', '乙', '丙', '丁'] as [string, string, string, string],
      answer: 'A' as ChoiceKey,
    })),
  )
}

describe('scoring', () => {
  it('maps an empty or zero score to 200 and a perfect score to 800', () => {
    expect(unofficialScaledScore(0, 150)).toBe(200)
    expect(unofficialScaledScore(0, 0)).toBe(200)
    expect(unofficialScaledScore(150, 150)).toBe(800)
  })

  it('rounds the linear estimate and uses 450 as the reference line', () => {
    expect(unofficialScaledScore(62, 150)).toBe(448)
    expect(unofficialScaledScore(63, 150)).toBe(452)
  })

  it('does not subtract wrong or blank answers from the correct count', () => {
    const score = scoreItems([
      { domain: 1, answer: 'A', selected: 'A' },
      { domain: 1, answer: 'A', selected: 'B' },
      { domain: 1, answer: 'C' },
      { domain: 4, answer: 'D', selected: 'D' },
    ])
    expect(score.correct).toBe(2)
    expect(score.incorrect).toBe(1)
    expect(score.unanswered).toBe(1)
    expect(score.total).toBe(4)
    expect(score.unofficialScaled).toBe(unofficialScaledScore(2, 4))
    expect(score.byDomain.find((row) => row.domain === 1)).toMatchObject({
      correct: 1,
      incorrect: 1,
      unanswered: 1,
      total: 3,
    })
    expect(score.byDomain.find((row) => row.domain === 3)?.total).toBe(0)
    expect(score.byDomain.find((row) => row.domain === 3)?.accuracy).toBeNull()
  })
})

describe('timer', () => {
  it('counts down from the start instant and clamps at zero', () => {
    expect(remainingMs(1_000, 5_000, 3_000)).toBe(3_000)
    expect(remainingMs(1_000, 5_000, 7_000)).toBe(0)
    expect(remainingMs(1_000, 0, 1_000)).toBe(0)
  })

  it('formats the 240-minute mock as 04:00:00 and rounds partial seconds up', () => {
    expect(formatClock(240 * 60 * 1000)).toBe('04:00:00')
    expect(formatClock(90_000)).toBe('00:01:30')
    expect(formatClock(1)).toBe('00:00:01')
    expect(formatClock(0)).toBe('00:00:00')
  })

  it('shortens the clock in proportion to a short paper', () => {
    expect(mockDurationMs(150)).toBe(240 * 60 * 1000)
    expect(mockDurationMs(15)).toBe(Math.round((240 * 60 * 1000 * 15) / 150))
    expect(mockDurationMs(0)).toBe(0)
  })
})

describe('paper', () => {
  it('draws the published domain quotas when the bank is full', () => {
    const drawn = drawMockQuestions(bank(40), 'full', mulberry32(7))
    expect(drawn).toHaveLength(150)
    for (const domain of DOMAINS) {
      expect(drawn.filter((question) => question.domain === domain.id)).toHaveLength(domain.quota)
    }
    const again = drawMockQuestions(bank(40), 'full', mulberry32(7))
    expect(again.map((question) => question.id)).toEqual(drawn.map((question) => question.id))
  })

  it('refuses a full mock and allows a short one when a domain is short', () => {
    const questions = bank(10)
    expect(drawMockQuestions(questions, 'full')).toHaveLength(0)
    expect(mockShortages(questions).map((row) => row.domain)).toEqual([1, 2, 3, 4, 5])
    const short = drawMockQuestions(questions, 'short', mulberry32(1))
    expect(short).toHaveLength(50)
    expect(short.filter((question) => question.domain === 4)).toHaveLength(10)
  })

  it('reports an empty bank without throwing', () => {
    expect(mockShortages([])).toHaveLength(5)
    expect(drawMockQuestions([], 'short')).toEqual([])
  })
})

describe('progress', () => {
  it('tracks the latest answer and removes a mastered item from the wrong book', () => {
    const first = applyAttempt(undefined, 'q1', false, 10)
    const second = applyAttempt(first, 'q1', true, 20)
    expect(second).toMatchObject({ attempts: 2, correct: 1, lastCorrect: true, updatedAt: 20 })
    expect(nextWrongBook([], 'q1', false)).toEqual(['q1'])
    expect(nextWrongBook(['q1', 'q2'], 'q1', true)).toEqual(['q2'])
    expect(nextWrongBook(['q1'], 'q1', false)).toEqual(['q1'])
  })

  it('computes attempted count and last-answer accuracy per domain', () => {
    const questions = bank(2)
    const stats = {
      'd1-0': applyAttempt(undefined, 'd1-0', true, 1),
      'd1-1': applyAttempt(undefined, 'd1-1', false, 1),
    }
    expect(progressForDomain(1, questions, stats)).toMatchObject({
      total: 2,
      attempted: 2,
      lastCorrect: 1,
      accuracy: 0.5,
    })
    expect(progressForDomain(2, questions, stats).accuracy).toBeNull()
  })
})

describe('exam date', () => {
  it('counts whole days until 13 December 2026', () => {
    expect(daysUntilExam(new Date(2026, 10, 26), '2026-12-13')).toBe(17)
    expect(daysUntilExam(new Date(2026, 11, 13), '2026-12-13')).toBe(0)
    expect(daysUntilExam(new Date(2026, 11, 14), '2026-12-13')).toBe(-1)
  })
})
