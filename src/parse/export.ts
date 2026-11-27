import { DOMAINS } from '../domain/catalog.ts'
import { CHOICE_KEYS, DOMAIN_IDS, type Question } from '../domain/types.ts'

export const CSV_HEADERS = [
  'id',
  'domain',
  'stem',
  'choiceA',
  'choiceB',
  'choiceC',
  'choiceD',
  'answer',
  'explanation',
  'source',
  'tags',
] as const

export function escapeGift(text: string): string {
  return text.replace(/[\\~=#{}:]/g, (char) => `\\${char}`)
}

function csvField(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function questionsToJson(questions: readonly Question[]): string {
  return `${JSON.stringify({ questions }, null, 2)}\n`
}

export function questionsToCsv(questions: readonly Question[]): string {
  const lines = [CSV_HEADERS.join(',')]
  for (const question of questions) {
    const cells = [
      question.id,
      String(question.domain),
      question.stem,
      question.choices[0],
      question.choices[1],
      question.choices[2],
      question.choices[3],
      question.answer,
      question.explanation ?? '',
      question.source ?? '',
      question.tags?.join(';') ?? '',
    ]
    lines.push(cells.map(csvField).join(','))
  }
  return `${lines.join('\n')}\n`
}

export function questionsToGift(questions: readonly Question[]): string {
  const lines = ['// 审练可导入的 GIFT 子集。用 $CATEGORY: 领域1 到 领域5 标明领域。', '']
  for (const domain of DOMAIN_IDS) {
    const group = questions.filter((question) => question.domain === domain)
    if (group.length === 0) continue
    const info = DOMAINS.find((item) => item.id === domain)
    lines.push(`$CATEGORY: 领域${domain}`)
    if (info) lines.push(`// ${info.name}`)
    lines.push('')
    for (const question of group) {
      const title = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/.test(question.id) ? question.id : ''
      lines.push(`::${title}::${escapeGift(question.stem)} {`)
      question.choices.forEach((choice, index) => {
        const mark = CHOICE_KEYS[index] === question.answer ? '=' : '~'
        lines.push(`${mark}${escapeGift(choice)}`)
      })
      if (question.explanation) lines.push(`####${escapeGift(question.explanation)}`)
      lines.push('}')
      lines.push('')
    }
  }
  return `${lines.join('\n')}\n`
}
