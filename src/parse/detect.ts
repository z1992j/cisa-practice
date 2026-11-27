import { parseBackup, type BackupFile } from './backup.ts'
import { parseQuestionCsv } from './csv.ts'
import { parseGift } from './gift.ts'
import { parseQuestionJson } from './json.ts'
import { isBackupPayload } from './backup.ts'
import { stripBom, type ParseIssue } from './question.ts'
import type { Question } from '../domain/types.ts'

export type ImportParse =
  | { kind: 'backup'; backup: BackupFile; issues: ParseIssue[] }
  | { kind: 'questions'; format: 'json' | 'csv' | 'gift'; questions: Question[]; issues: ParseIssue[] }
  | { kind: 'error'; issues: ParseIssue[] }

function extensionOf(filename?: string): string {
  const match = filename?.toLowerCase().match(/\.([a-z0-9]+)$/)
  return match?.[1] ?? ''
}

export function detectImport(text: string, filename?: string): ImportParse {
  const source = stripBom(text).trim()
  if (!source) return { kind: 'error', issues: [{ message: '内容是空的' }] }

  const extension = extensionOf(filename)
  if (source.startsWith('{') || source.startsWith('[')) {
    try {
      const data: unknown = JSON.parse(source)
      if (isBackupPayload(data)) {
        const parsed = parseBackup(data)
        if (!parsed.backup) return { kind: 'error', issues: parsed.issues }
        return { kind: 'backup', backup: parsed.backup, issues: parsed.issues }
      }
      const parsed = parseQuestionJson(source)
      if (parsed.questions.length === 0 && parsed.issues.length > 0 && extension === 'csv') {
        return { kind: 'questions', format: 'csv', ...parseQuestionCsv(source) }
      }
      return { kind: 'questions', format: 'json', ...parsed }
    } catch {
      if (extension !== 'json') {
        // A brace can also appear in a non-JSON paste; fall through.
      } else {
        return parseQuestionJson(source).questions.length >= 0
          ? { kind: 'questions', format: 'json', ...parseQuestionJson(source) }
          : { kind: 'error', issues: [{ message: 'JSON 无法解析' }] }
      }
    }
  }

  const looksGift =
    extension === 'gift' ||
    source.includes('$CATEGORY:') ||
    /::[^\n]*::/.test(source) ||
    /(^|\n)\s*=/.test(source) && source.includes('~')

  if (looksGift && extension !== 'csv') {
    return { kind: 'questions', format: 'gift', ...parseGift(source) }
  }

  return { kind: 'questions', format: 'csv', ...parseQuestionCsv(source) }
}
