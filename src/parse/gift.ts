import { domainFromLabel } from '../domain/catalog.ts'
import { CHOICE_KEYS, type ChoiceKey, type DomainId, type Question } from '../domain/types.ts'
import { fallbackQuestionId, stripBom, type ParseIssue, type ParseResult } from './question.ts'

function lineNumber(source: string, index: number): number {
  let line = 1
  for (let cursor = 0; cursor < index && cursor < source.length; cursor += 1) {
    if (source[cursor] === '\n') line += 1
  }
  return line
}

function idFromTitle(title: string | undefined, domain: DomainId, stem: string): string {
  if (title && /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/.test(title)) return title
  return fallbackQuestionId(domain, stem)
}

interface GiftBody {
  choices?: [string, string, string, string]
  answer?: ChoiceKey
  explanation?: string
  error?: string
}

function parseGiftBody(body: string): GiftBody {
  const compact = body.trim()
  if (/^(T|F|TRUE|FALSE)(\s|#|$)/i.test(compact) && !/[=]/.test(compact) && !/~/.test(compact)) {
    return { error: '仅支持四选一，不支持判断题' }
  }

  const options: { correct: boolean; text: string }[] = []
  let explanation = ''
  let mode: 'seek' | 'option' | 'feedback' = 'seek'
  let current: { correct: boolean; text: string } | null = null

  const push = () => {
    if (!current) return
    options.push({ correct: current.correct, text: current.text.trim() })
    current = null
  }

  for (let index = 0; index < body.length; index += 1) {
    if (body[index] === '\\' && index + 1 < body.length) {
      const escaped = body[index + 1] ?? ''
      if (mode === 'feedback') explanation += escaped
      else if (current) current.text += escaped
      index += 1
      continue
    }
    if (mode !== 'feedback' && body.startsWith('####', index)) {
      push()
      mode = 'feedback'
      index += 3
      continue
    }
    if (mode === 'feedback') {
      explanation += body[index]
      continue
    }

    const char = body[index]!
    const marker =
      (char === '=' || char === '~') && (index === 0 || /\s/.test(body[index - 1] ?? ''))
    if (marker) {
      if (body[index + 1] === '%') return { error: '不支持带权重的 GIFT 选项' }
      push()
      current = { correct: char === '=', text: '' }
      mode = 'option'
      continue
    }
    if (mode === 'seek' && !/\s/.test(char)) {
      return { error: '选项必须以 = 或 ~ 开头' }
    }
    if (current) current.text += char
  }
  push()

  const correctCount = options.filter((option) => option.correct).length
  if (correctCount !== 1) {
    return { error: `需要且仅能有 1 个正确答案（=），当前 ${correctCount} 个` }
  }
  if (options.length !== 4) return { error: `需要恰好 4 个选项，当前 ${options.length} 个` }
  if (options.some((option) => option.text.length === 0)) return { error: '选项文字不能为空' }

  const answerIndex = options.findIndex((option) => option.correct)
  const answer = CHOICE_KEYS[answerIndex]
  if (!answer) return { error: '无法确定正确答案' }
  const feedback = explanation.trim()
  return {
    choices: options.map((option) => option.text) as [string, string, string, string],
    answer,
    ...(feedback ? { explanation: feedback } : {}),
  }
}

export function parseGift(text: string): ParseResult {
  const source = stripBom(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  const questions: Question[] = []
  const issues: ParseIssue[] = []
  let domain: DomainId | null = null
  let index = 0

  const skipSpace = () => {
    while (index < source.length && /\s/.test(source[index] ?? '')) index += 1
  }

  while (index < source.length) {
    skipSpace()
    if (index >= source.length) break
    const start = index

    if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index)
      const comment = source.slice(index + 2, end === -1 ? source.length : end)
      const marked = comment.match(/domain\s*[:：]\s*([1-5])/i)
      if (marked?.[1]) domain = Number(marked[1]) as DomainId
      index = end === -1 ? source.length : end + 1
      continue
    }

    if (source.startsWith('$CATEGORY:', index)) {
      const end = source.indexOf('\n', index)
      const category = source.slice(index + '$CATEGORY:'.length, end === -1 ? source.length : end).trim()
      const next = domainFromLabel(category)
      if (next) domain = next
      else issues.push({ line: lineNumber(source, start), message: `无法从分类识别领域：${category}` })
      index = end === -1 ? source.length : end + 1
      continue
    }

    let title: string | undefined
    if (source.startsWith('::', index)) {
      const close = source.indexOf('::', index + 2)
      if (close === -1) {
        issues.push({ line: lineNumber(source, start), message: '题目标题缺少结束的 ::' })
        break
      }
      title = source.slice(index + 2, close).trim()
      index = close + 2
    }

    let stem = ''
    let opened = false
    while (index < source.length) {
      if (source[index] === '\\' && index + 1 < source.length) {
        stem += source[index + 1]
        index += 2
        continue
      }
      if (source[index] === '{') {
        opened = true
        index += 1
        break
      }
      stem += source[index]
      index += 1
    }
    if (!opened) {
      issues.push({ line: lineNumber(source, start), message: '题目缺少 { 选项块 }' })
      break
    }

    let body = ''
    let closed = false
    while (index < source.length) {
      if (source[index] === '\\' && index + 1 < source.length && source[index + 1] === '}') {
        body += '}'
        index += 2
        continue
      }
      if (source[index] === '}') {
        closed = true
        index += 1
        break
      }
      body += source[index]
      index += 1
    }
    if (!closed) {
      issues.push({ line: lineNumber(source, start), message: '题目选项块缺少 }' })
      break
    }

    const cleanStem = stem.trim()
    if (!cleanStem) {
      issues.push({ line: lineNumber(source, start), message: '题干不能为空' })
      continue
    }
    if (!domain) {
      issues.push({
        line: lineNumber(source, start),
        message: '题目缺少领域。请先写 $CATEGORY: 领域1（1–5）或 // domain: 1',
      })
      continue
    }

    const parsed = parseGiftBody(body)
    if (!parsed.choices || !parsed.answer || parsed.error) {
      issues.push({
        line: lineNumber(source, start),
        message: parsed.error ?? '无法读取选项',
      })
      continue
    }

    const question: Question = {
      id: idFromTitle(title, domain, cleanStem),
      domain,
      stem: cleanStem,
      choices: parsed.choices,
      answer: parsed.answer,
    }
    if (parsed.explanation) question.explanation = parsed.explanation
    questions.push(question)
  }

  return { questions, issues }
}
