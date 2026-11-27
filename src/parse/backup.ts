import type { Question, QuestionStat, Session } from '../domain/types.ts'
import { collectQuestions, type ParseIssue } from './question.ts'

export const BACKUP_FORMAT = 'cisa-practice-backup'
export const BACKUP_VERSION = 1

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  questions: Question[]
  stats: QuestionStat[]
  wrongBook: string[]
  sessions: Session[]
}

export function isBackupPayload(value: unknown): boolean {
  return Boolean(
    value &&
      typeof value === 'object' &&
      (value as { format?: unknown }).format === BACKUP_FORMAT,
  )
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string' && item.length > 0)
}

export function parseBackup(value: unknown): { backup?: BackupFile; issues: ParseIssue[] } {
  if (!isBackupPayload(value)) {
    return { issues: [{ message: '这不是审练备份文件' }] }
  }
  const record = value as Partial<BackupFile>
  if (record.version !== BACKUP_VERSION) {
    return { issues: [{ message: `不支持的备份版本：${String(record.version)}` }] }
  }
  const parsed = collectQuestions(Array.isArray(record.questions) ? record.questions : [], '备份')
  const stats = Array.isArray(record.stats)
    ? record.stats.filter(
        (item): item is QuestionStat =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as QuestionStat).questionId === 'string' &&
          typeof (item as QuestionStat).attempts === 'number',
      )
    : []
  const sessions = Array.isArray(record.sessions)
    ? record.sessions.filter(
        (item): item is Session =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as Session).id === 'string' &&
          Array.isArray((item as Session).questionIds),
      )
    : []

  return {
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : new Date(0).toISOString(),
      questions: parsed.questions,
      stats,
      wrongBook: asStringArray(record.wrongBook),
      sessions,
    },
    issues: parsed.issues,
  }
}
