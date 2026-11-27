import { domainFromLabel } from '../domain/catalog.ts'
import {
  CHOICE_KEYS,
  isChoiceKey,
  isDomainId,
  type ChoiceKey,
  type DomainId,
  type Question,
} from '../domain/types.ts'

export interface ParseIssue {
  message: string
  line?: number
}

export interface ParseResult {
  questions: Question[]
  issues: ParseIssue[]
}

export function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

export function fallbackQuestionId(domain: DomainId, stem: string): string {
  const source = `${domain}\u0000${stem.trim()}`
  let high = 0x811c9dc5
  let low = 0x811c9dc5 ^ 0x01000193
  for (let index = 0; index < source.length; index += 1) {
    const code = source.charCodeAt(index)
    high ^= code
    high = Math.imul(high, 0x01000193)
    low ^= code + index
    low = Math.imul(low, 0x01000193)
  }
  const hex = `${(high >>> 0).toString(16).padStart(8, '0')}${(low >>> 0).toString(16).padStart(8, '0')}`
  return `q_${hex}`
}

export function parseDomain(value: unknown): DomainId | null {
  if (typeof value === 'number' && Number.isInteger(value) && isDomainId(value)) return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^[1-5]$/.test(trimmed)) return Number(trimmed) as DomainId
    return domainFromLabel(trimmed)
  }
  return null
}

export function parseAnswer(value: unknown, choices: readonly string[]): ChoiceKey | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  const letter = trimmed.match(/^([A-Da-d])(?:[.、．)\]]|\s|$)/)
  if (letter?.[1] && isChoiceKey(letter[1].toUpperCase())) return letter[1].toUpperCase() as ChoiceKey
  const index = choices.findIndex((choice) => choice === trimmed)
  if (index >= 0) return CHOICE_KEYS[index] ?? null
  return null
}

function asCleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

function readChoices(record: Record<string, unknown>): string[] | null {
  const list = record.choices ?? record.options
  if (Array.isArray(list)) {
    return list.map((item) => (typeof item === 'string' ? item.trim() : ''))
  }
  if (list && typeof list === 'object') {
    const map = list as Record<string, unknown>
    return CHOICE_KEYS.map((key) => asCleanString(map[key] ?? map[key.toLowerCase()]) ?? '')
  }
  const fromFields = [
    record.choiceA ?? record.choicea ?? record.A ?? record.a,
    record.choiceB ?? record.choiceb ?? record.B ?? record.b,
    record.choiceC ?? record.choicec ?? record.C ?? record.c,
    record.choiceD ?? record.choiced ?? record.D ?? record.d,
  ]
  if (fromFields.some((item) => item !== undefined)) {
    return fromFields.map((item) => asCleanString(item) ?? '')
  }
  return null
}

function readTags(value: unknown): string[] | undefined {
  if (Array.isArray(value)) {
    const tags = value.map((item) => asCleanString(item)).filter((item): item is string => Boolean(item))
    return tags.length > 0 ? tags : undefined
  }
  if (typeof value === 'string') {
    const tags = value
      .split(/[;；]/)
      .map((item) => item.trim())
      .filter(Boolean)
    return tags.length > 0 ? tags : undefined
  }
  return undefined
}

export function coerceQuestion(raw: unknown, where: string): { question?: Question; message?: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { message: `${where}不是题目对象` }
  }
  const record = raw as Record<string, unknown>
  const domain = parseDomain(record.domain ?? record.领域)
  if (!domain) return { message: `${where}的领域无效，应为 1–5 或领域名称` }

  const stem = asCleanString(record.stem ?? record.question ?? record.题干)
  if (!stem) return { message: `${where}缺少题干` }

  const choiceList = readChoices(record)
  if (!choiceList || choiceList.length !== 4) {
    return { message: `${where}需要恰好 4 个选项` }
  }
  if (choiceList.some((choice) => choice.length === 0)) {
    return { message: `${where}的选项不能为空` }
  }

  const choices = choiceList as [string, string, string, string]
  const answer = parseAnswer(record.answer ?? record.正确答案, choices)
  if (!answer) return { message: `${where}的答案无效，应为 A、B、C 或 D` }

  const suppliedId = asCleanString(record.id)
  const id = suppliedId ? suppliedId.slice(0, 200) : fallbackQuestionId(domain, stem)
  const explanation = asCleanString(record.explanation ?? record.解析)
  const source = asCleanString(record.source ?? record.来源)
  const tags = readTags(record.tags ?? record.标签)

  const question: Question = { id, domain, stem, choices, answer }
  if (explanation) question.explanation = explanation
  if (source) question.source = source
  if (tags) question.tags = tags
  return { question }
}

export function collectQuestions(rawItems: unknown[], label: string): ParseResult {
  const questions: Question[] = []
  const issues: ParseIssue[] = []
  const seen = new Map<string, number>()

  rawItems.forEach((item, index) => {
    const where = `${label}第 ${index + 1} 题`
    const result = coerceQuestion(item, where)
    if (!result.question) {
      issues.push({ message: result.message ?? `${where}无法读取` })
      return
    }
    const previous = seen.get(result.question.id)
    if (previous !== undefined) {
      questions[previous] = result.question
      issues.push({ message: `${where}的 id「${result.question.id}」重复，已保留后出现的一题` })
      return
    }
    seen.set(result.question.id, questions.length)
    questions.push(result.question)
  })

  return { questions, issues }
}
