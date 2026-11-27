import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Question, QuestionStat, Session } from '../domain/types.ts'

const DB_NAME = 'cisa-practice'
const DB_VERSION = 1
const WRONG_BOOK_KEY = 'wrongBook'

interface MetaRow {
  key: string
  value: string[]
}

interface PracticeDB extends DBSchema {
  questions: { key: string; value: Question }
  stats: { key: string; value: QuestionStat }
  sessions: { key: string; value: Session }
  meta: { key: string; value: MetaRow }
}

export interface PersistedState {
  questions: Question[]
  stats: QuestionStat[]
  sessions: Session[]
  wrongBook: string[]
}

let databasePromise: Promise<IDBPDatabase<PracticeDB>> | null = null

function database(): Promise<IDBPDatabase<PracticeDB>> {
  databasePromise ??= openDB<PracticeDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('questions')) db.createObjectStore('questions', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('stats')) db.createObjectStore('stats', { keyPath: 'questionId' })
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' })
    },
  })
  return databasePromise
}

export async function loadPersisted(): Promise<PersistedState> {
  const db = await database()
  const [questions, stats, sessions, wrong] = await Promise.all([
    db.getAll('questions'),
    db.getAll('stats'),
    db.getAll('sessions'),
    db.get('meta', WRONG_BOOK_KEY),
  ])
  return {
    questions,
    stats,
    sessions,
    wrongBook: wrong?.value ?? [],
  }
}

export async function upsertQuestions(questions: readonly Question[]): Promise<void> {
  if (questions.length === 0) return
  const db = await database()
  const tx = db.transaction('questions', 'readwrite')
  for (const question of questions) tx.store.put(question)
  await tx.done
}

export async function deleteQuestions(ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return
  const db = await database()
  const tx = db.transaction(['questions', 'stats'], 'readwrite')
  for (const id of ids) {
    tx.objectStore('questions').delete(id)
    tx.objectStore('stats').delete(id)
  }
  await tx.done
}

export async function putStat(stat: QuestionStat): Promise<void> {
  const db = await database()
  await db.put('stats', stat)
}

export async function putSession(session: Session): Promise<void> {
  const db = await database()
  await db.put('sessions', session)
}

export async function putWrongBook(ids: readonly string[]): Promise<void> {
  const db = await database()
  await db.put('meta', { key: WRONG_BOOK_KEY, value: [...ids] })
}

export async function replacePersisted(state: PersistedState): Promise<void> {
  const db = await database()
  const tx = db.transaction(['questions', 'stats', 'sessions', 'meta'], 'readwrite')
  await Promise.all([
    tx.objectStore('questions').clear(),
    tx.objectStore('stats').clear(),
    tx.objectStore('sessions').clear(),
    tx.objectStore('meta').clear(),
  ])
  for (const question of state.questions) tx.objectStore('questions').put(question)
  for (const stat of state.stats) tx.objectStore('stats').put(stat)
  for (const session of state.sessions) tx.objectStore('sessions').put(session)
  tx.objectStore('meta').put({ key: WRONG_BOOK_KEY, value: state.wrongBook })
  await tx.done
}

export async function clearPersisted(): Promise<void> {
  const db = await database()
  const tx = db.transaction(['questions', 'stats', 'sessions', 'meta'], 'readwrite')
  await Promise.all([
    tx.objectStore('questions').clear(),
    tx.objectStore('stats').clear(),
    tx.objectStore('sessions').clear(),
    tx.objectStore('meta').clear(),
    tx.done,
  ])
}
