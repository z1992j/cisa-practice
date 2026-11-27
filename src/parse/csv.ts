import { coerceQuestion, stripBom, type ParseIssue, type ParseResult } from './question.ts'
import type { Question } from '../domain/types.ts'

const HEADER_ALIASES: Record<string, string> = {
  id: 'id',
  domain: 'domain',
  领域: 'domain',
  stem: 'stem',
  question: 'stem',
  题干: 'stem',
  choicea: 'choiceA',
  a: 'choiceA',
  选项a: 'choiceA',
  choiceb: 'choiceB',
  b: 'choiceB',
  选项b: 'choiceB',
  choicec: 'choiceC',
  c: 'choiceC',
  选项c: 'choiceC',
  choiced: 'choiceD',
  d: 'choiceD',
  选项d: 'choiceD',
  answer: 'answer',
  答案: 'answer',
  explanation: 'explanation',
  解析: 'explanation',
  source: 'source',
  来源: 'source',
  tags: 'tags',
  标签: 'tags',
}

const REQUIRED = ['domain', 'stem', 'choiceA', 'choiceB', 'choiceC', 'choiceD', 'answer']

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"'
          index += 1
          continue
        }
        inQuotes = false
        continue
      }
      field += char
      continue
    }
    if (char === '"') {
      inQuotes = true
      continue
    }
    if (char === ',') {
      row.push(field)
      field = ''
      continue
    }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      field = ''
      if (row.some((cell) => cell.trim() !== '')) rows.push(row)
      row = []
      continue
    }
    field += char
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field)
    if (row.some((cell) => cell.trim() !== '')) rows.push(row)
  }
  return rows
}

function headerName(cell: string): string | undefined {
  return HEADER_ALIASES[cell.trim().toLowerCase()] ?? HEADER_ALIASES[cell.trim()]
}

export function parseQuestionCsv(text: string): ParseResult {
  const rows = parseCsvRows(stripBom(text))
  if (rows.length === 0) {
    return { questions: [], issues: [{ message: 'CSV 是空的' }] }
  }

  const header = rows[0]!.map((cell) => headerName(cell))
  const missing = REQUIRED.filter((name) => !header.includes(name))
  if (missing.length > 0) {
    return {
      questions: [],
      issues: [{ message: `CSV 表头缺少：${missing.join('、')}` }],
    }
  }

  const questions: Question[] = []
  const issues: ParseIssue[] = []
  const seen = new Map<string, number>()

  rows.slice(1).forEach((cells, index) => {
    const record: Record<string, string> = {}
    header.forEach((name, cellIndex) => {
      if (!name) return
      record[name] = cells[cellIndex] ?? ''
    })
    const where = `CSV 第 ${index + 2} 行`
    const result = coerceQuestion(record, where)
    if (!result.question) {
      issues.push({ line: index + 2, message: result.message ?? `${where}无法读取` })
      return
    }
    const previous = seen.get(result.question.id)
    if (previous !== undefined) {
      questions[previous] = result.question
      issues.push({
        line: index + 2,
        message: `${where}的 id「${result.question.id}」重复，已保留后出现的一题`,
      })
      return
    }
    seen.set(result.question.id, questions.length)
    questions.push(result.question)
  })

  return { questions, issues }
}
