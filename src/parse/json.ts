import { collectQuestions, stripBom, type ParseResult } from './question.ts'

export function parseQuestionJson(text: string): ParseResult {
  let data: unknown
  try {
    data = JSON.parse(stripBom(text))
  } catch (error) {
    const message = error instanceof Error ? error.message : '无法解析'
    return { questions: [], issues: [{ message: `JSON 无法解析：${message}` }] }
  }

  if (Array.isArray(data)) return collectQuestions(data, 'JSON ')
  if (data && typeof data === 'object' && Array.isArray((data as { questions?: unknown }).questions)) {
    return collectQuestions((data as { questions: unknown[] }).questions, 'JSON ')
  }
  return {
    questions: [],
    issues: [{ message: 'JSON 须为题目数组，或包含 questions 数组的对象' }],
  }
}
