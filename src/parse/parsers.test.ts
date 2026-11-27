import { describe, expect, it } from 'vitest'
import { DEMO_QUESTIONS } from '../data/demoQuestions.ts'
import { DOMAIN_IDS } from '../domain/types.ts'
import { detectImport } from './detect.ts'
import { SAMPLE_CSV, SAMPLE_GIFT, SAMPLE_JSON } from './examples.ts'
import { questionsToCsv, questionsToGift, questionsToJson } from './export.ts'
import { parseQuestionCsv } from './csv.ts'
import { parseGift } from './gift.ts'
import { parseQuestionJson } from './json.ts'

describe('json parser', () => {
  it('reads the documented wrapper and a bare array', () => {
    const wrapped = parseQuestionJson(SAMPLE_JSON)
    expect(wrapped.issues).toEqual([])
    expect(wrapped.questions[0]).toMatchObject({
      id: 'sample-d1-01',
      domain: 1,
      answer: 'B',
      explanation: '适当性看质量：相关、可靠。数量属于充分性。',
    })

    const bare = parseQuestionJson(
      JSON.stringify([
        {
          domain: '领域4',
          stem: '异地备份主要降低什么风险？',
          choiceA: '同一地点灾害同时毁掉生产和备份',
          choiceB: '代码提交变慢',
          choiceC: '密码太短',
          choiceD: '会议室不够',
          answer: 'A',
        },
      ]),
    )
    expect(bare.issues).toEqual([])
    expect(bare.questions[0]?.domain).toBe(4)
    expect(bare.questions[0]?.id).toMatch(/^q_/)
  })

  it('reports an invalid domain without throwing', () => {
    const parsed = parseQuestionJson(
      JSON.stringify({ questions: [{ domain: 9, stem: 'x', choices: ['a', 'b', 'c', 'd'], answer: 'A' }] }),
    )
    expect(parsed.questions).toEqual([])
    expect(parsed.issues[0]?.message).toContain('领域')
  })
})

describe('csv parser', () => {
  it('reads the documented header, quotes, and a Chinese domain name', () => {
    const parsed = parseQuestionCsv(SAMPLE_CSV)
    expect(parsed.issues).toEqual([])
    expect(parsed.questions[0]).toMatchObject({ id: 'sample-d2-01', domain: 2, answer: 'B' })

    const quoted = parseQuestionCsv(
      [
        'domain,stem,choiceA,choiceB,choiceC,choiceD,answer',
        '1,"证据中的逗号, 以及换行\n仍属于同一题",甲,乙,丙,丁,C',
        '信息系统运营与业务韧性,异地备份防什么,场地灾害,提交变慢,密码太短,会议室,A',
      ].join('\n'),
    )
    expect(quoted.issues).toEqual([])
    expect(quoted.questions[0]?.stem).toContain('换行\n仍属于')
    expect(quoted.questions[0]?.answer).toBe('C')
    expect(quoted.questions[1]?.domain).toBe(4)
  })

  it('strips a byte order mark and names the missing column', () => {
    const parsed = parseQuestionCsv('\uFEFFstem,choiceA,choiceB,choiceC,choiceD,answer\n题,甲,乙,丙,丁,A\n')
    expect(parsed.questions).toEqual([])
    expect(parsed.issues[0]?.message).toContain('domain')
  })
})

describe('gift parser', () => {
  it('reads category, title id, and feedback from the documented sample', () => {
    const parsed = parseGift(SAMPLE_GIFT)
    expect(parsed.issues).toEqual([])
    expect(parsed.questions[0]).toMatchObject({
      id: 'sample-d5-01',
      domain: 5,
      answer: 'A',
      explanation: '权限应与职责相称，并保持可复查。',
    })
  })

  it('honors a domain comment, escaped markers, and rejects true/false or a short option list', () => {
    const parsed = parseGift(`
// domain: 3
::demo-escape::变更记录里出现字面量 \\~ 时怎么办？ {
=把它当作普通文字，而不是新选项
~忽略整道题
~当成判断题
~删除花括号
####题干或选项中的 ~ 需要写成 \\~。
}

::tf::这是判断题 {T}

::short::选项不够 {
=只有一个正确
~只有一个错误
~还缺一个
}
`)
    expect(parsed.questions).toHaveLength(1)
    expect(parsed.questions[0]).toMatchObject({
      domain: 3,
      answer: 'A',
      choices: ['把它当作普通文字，而不是新选项', '忽略整道题', '当成判断题', '删除花括号'],
    })
    expect(parsed.questions[0]?.explanation).toContain('~')
    expect(parsed.issues.map((issue) => issue.message).join(' ')).toContain('判断题')
    expect(parsed.issues.map((issue) => issue.message).join(' ')).toContain('4 个选项')
  })

  it('requires a domain and a single correct option', () => {
    const missing = parseGift('::orphan::没有领域 {=对 ~错 ~错 ~错}')
    expect(missing.questions).toEqual([])
    expect(missing.issues[0]?.message).toContain('领域')

    const two = parseGift('$CATEGORY: 领域1\n\n两个答案 {=甲\n=乙\n~丙\n~丁}')
    expect(two.questions).toEqual([])
    expect(two.issues[0]?.message).toContain('1 个正确答案')
  })
})

describe('round trip', () => {
  it('exports and reimports the demo set in JSON, CSV, and GIFT', () => {
    for (const format of ['json', 'csv', 'gift'] as const) {
      const text =
        format === 'json'
          ? questionsToJson(DEMO_QUESTIONS)
          : format === 'csv'
            ? questionsToCsv(DEMO_QUESTIONS)
            : questionsToGift(DEMO_QUESTIONS)
      const parsed = detectImport(text, `demo.${format === 'gift' ? 'gift' : format}`)
      expect(parsed.kind).toBe('questions')
      if (parsed.kind !== 'questions') continue
      expect(parsed.issues).toEqual([])
      expect(parsed.questions).toHaveLength(DEMO_QUESTIONS.length)
      for (const original of DEMO_QUESTIONS) {
        const again = parsed.questions.find((question) => question.id === original.id)
        expect(again).toMatchObject({
          domain: original.domain,
          stem: original.stem,
          choices: original.choices,
          answer: original.answer,
          explanation: original.explanation,
        })
      }
    }
  })

  it('keeps one original demo question in every domain', () => {
    for (const domain of DOMAIN_IDS) {
      expect(DEMO_QUESTIONS.some((question) => question.domain === domain)).toBe(true)
    }
    expect(DEMO_QUESTIONS.every((question) => question.source?.includes('示例题'))).toBe(true)
  })
})

describe('backup detection', () => {
  it('does not treat a backup file as a question bank', () => {
    const parsed = detectImport(
      JSON.stringify({
        format: 'cisa-practice-backup',
        version: 1,
        exportedAt: '2026-11-26T00:00:00.000Z',
        questions: DEMO_QUESTIONS.slice(0, 1),
        stats: [],
        wrongBook: ['demo-d1-01'],
        sessions: [],
      }),
      'backup.json',
    )
    expect(parsed.kind).toBe('backup')
    if (parsed.kind === 'backup') {
      expect(parsed.backup.questions).toHaveLength(1)
      expect(parsed.backup.wrongBook).toEqual(['demo-d1-01'])
    }
  })
})
