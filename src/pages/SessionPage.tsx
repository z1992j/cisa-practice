import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChoiceList } from '../components/ChoiceList.tsx'
import { Scorecard } from '../components/Scorecard.tsx'
import { domainById } from '../domain/catalog.ts'
import { scoreItems, type ScoredItem } from '../domain/scoring.ts'
import { formatClock, remainingMs } from '../domain/timer.ts'
import {
  CHOICE_KEYS,
  type ChoiceKey,
  type Question,
  type Session,
  type SubmitReason,
} from '../domain/types.ts'
import { useTitle } from '../lib/useTitle.ts'
import { useBank } from '../state/bank-context.ts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

type ReviewFilter = 'all' | 'wrong' | 'blank' | 'flagged'

function itemsFor(session: Session, questionsById: ReadonlyMap<string, Question>): ScoredItem[] {
  return session.questionIds.map((id) => {
    const question = questionsById.get(id)
    if (!question) return { missing: true }
    const countable = session.mode === 'mock' || session.revealed.includes(id)
    return {
      domain: question.domain,
      answer: question.answer,
      ...(countable && session.answers[id] ? { selected: session.answers[id] } : {}),
    }
  })
}

function modeTitle(session: Session): string {
  if (session.mode === 'mock') return session.shortfall ? '短卷模拟' : '模拟考试'
  if (session.mode === 'wrong') return '错题重练'
  if (session.domainId) return domainById(session.domainId).name
  return '练习'
}

export function SessionPage() {
  useTitle('做题')
  const { id } = useParams()
  const bank = useBank()
  if (!bank.ready) return <p>正在读取本机题库…</p>
  const session = bank.sessions.find((item) => item.id === id)
  if (!session) {
    return (
      <p className="leading-7">
        没有这场练习。 <Link className="text-primary underline-offset-4 hover:underline" to="/">回首页</Link>
      </p>
    )
  }
  return <Runner key={session.id} initial={session} />
}

function Runner({ initial }: { initial: Session }) {
  const bank = useBank()
  const [draft, setDraft] = useState(initial)
  const draftRef = useRef(initial)
  const scored = useRef(initial.status === 'submitted')
  const [submitOpen, setSubmitOpen] = useState(false)
  const [abandonOpen, setAbandonOpen] = useState(false)
  const [filter, setFilter] = useState<ReviewFilter>('all')
  const stemRef = useRef<HTMLHeadingElement>(null)
  const [now, setNow] = useState(() => Date.now())
  const actions = useRef<{
    submit: (reason: SubmitReason) => void
    move: (delta: number) => void
    choose: (key: ChoiceKey) => void
    mark: () => void
    reveal: () => void
  }>({
    submit: () => undefined,
    move: () => undefined,
    choose: () => undefined,
    mark: () => undefined,
    reveal: () => undefined,
  })

  function commit(next: Session) {
    draftRef.current = next
    setDraft(next)
    void bank.saveSession(next)
  }

  function submit(reason: SubmitReason) {
    const current = draftRef.current
    if (current.status !== 'active' || current.mode !== 'mock' || scored.current) return
    scored.current = true
    const next: Session = {
      ...current,
      status: 'submitted',
      submittedAt: Date.now(),
      submitReason: reason,
    }
    commit(next)
    setSubmitOpen(false)
    const results = next.questionIds.flatMap((questionId) => {
      const question = bank.questionsById.get(questionId)
      const selected = next.answers[questionId]
      if (!question || !selected) return []
      return [{ questionId, correct: selected === question.answer }]
    })
    void bank.recordAttempts(results)
  }

  useEffect(() => {
    if (draft.mode !== 'mock' || draft.status !== 'active') return
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [draft.mode, draft.status])

  useEffect(() => {
    if (draft.mode !== 'mock' || draft.status !== 'active') return
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [draft.mode, draft.status])

  useEffect(() => {
    stemRef.current?.focus()
  }, [draft.cursor, draft.status])

  function move(delta: number) {
    const current = draftRef.current
    const cursor = Math.min(Math.max(current.cursor + delta, 0), current.questionIds.length - 1)
    commit({ ...current, cursor })
  }

  function jump(index: number) {
    const current = draftRef.current
    commit({ ...current, cursor: index })
  }

  function choose(key: ChoiceKey) {
    const current = draftRef.current
    if (current.status !== 'active') return
    const questionId = current.questionIds[current.cursor]
    if (!questionId || current.revealed.includes(questionId)) return
    const answers = { ...current.answers }
    if (current.mode === 'mock' && answers[questionId] === key) delete answers[questionId]
    else answers[questionId] = key
    commit({ ...current, answers })
  }

  function reveal() {
    const current = draftRef.current
    if (current.mode === 'mock' || current.status !== 'active') return
    const questionId = current.questionIds[current.cursor]
    const question = questionId ? bank.questionsById.get(questionId) : undefined
    const selected = questionId ? current.answers[questionId] : undefined
    if (!questionId || !question || !selected || current.revealed.includes(questionId)) return
    commit({ ...current, revealed: [...current.revealed, questionId] })
    void bank.recordAttempts([{ questionId, correct: selected === question.answer }])
  }

  function mark() {
    const current = draftRef.current
    const questionId = current.questionIds[current.cursor]
    if (!questionId || current.status === 'abandoned') return
    const flags = current.flags.includes(questionId)
      ? current.flags.filter((item) => item !== questionId)
      : [...current.flags, questionId]
    commit({ ...current, flags })
  }

  function finishPractice() {
    const current = draftRef.current
    if (current.status !== 'active' || current.mode === 'mock') return
    commit({ ...current, status: 'submitted', submittedAt: Date.now(), submitReason: 'manual' })
  }

  function abandon() {
    const current = draftRef.current
    if (current.status !== 'active') return
    commit({ ...current, status: 'abandoned' })
    setAbandonOpen(false)
  }

  useEffect(() => {
    actions.current = { submit, move, choose, mark, reveal }
  })

  useEffect(() => {
    if (draft.mode !== 'mock' || draft.status !== 'active') return
    if (remainingMs(draft.startedAt, draft.durationMs, now) === 0) actions.current.submit('timeout')
  }, [actions, draft.durationMs, draft.mode, draft.startedAt, draft.status, now])

  useEffect(() => {
    if (draft.status !== 'active') return
    const onKey = (event: KeyboardEvent) => {
      if (submitOpen || abandonOpen) return
      const target = event.target
      if (target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'arrowright') {
        event.preventDefault()
        actions.current.move(1)
      } else if (key === 'arrowleft') {
        event.preventDefault()
        actions.current.move(-1)
      } else if (key === 'f') {
        event.preventDefault()
        actions.current.mark()
      } else if (CHOICE_KEYS.some((choice) => choice.toLowerCase() === key)) {
        event.preventDefault()
        actions.current.choose(key.toUpperCase() as ChoiceKey)
      } else if (key === 'enter' && draftRef.current.mode !== 'mock') {
        event.preventDefault()
        actions.current.reveal()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [abandonOpen, actions, draft.status, submitOpen])

  if (draft.status === 'abandoned') {
    return (
      <div className="grid gap-3">
        <h1 className="font-heading text-3xl">这场模拟已放弃</h1>
        <p>没有计分，错题本也没有因为这场考试而更新。</p>
        <Button asChild size="study">
          <Link to="/mock">回模拟考试</Link>
        </Button>
      </div>
    )
  }

  const score = scoreItems(itemsFor(draft, bank.questionsById))
  const questionId = draft.questionIds[draft.cursor]
  const question = questionId ? bank.questionsById.get(questionId) : undefined
  const revealed = questionId ? draft.revealed.includes(questionId) || draft.status === 'submitted' : false
  const selected = questionId ? draft.answers[questionId] : undefined
  const left = remainingMs(draft.startedAt, draft.durationMs, now)
  const unanswered = draft.questionIds.filter((id) => !draft.answers[id]).length
  const judged = draft.revealed.length
  const judgedCorrect = draft.revealed.filter((id) => {
    const item = bank.questionsById.get(id)
    return item && draft.answers[id] === item.answer
  }).length

  const palette = (
    <QuestionPalette
      session={draft}
      questionsById={bank.questionsById}
      onJump={(index) => {
        jump(index)
        setFilter('all')
      }}
    />
  )

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{modeTitle(draft)}</p>
          <h1 className="font-heading text-3xl">
            {draft.status === 'submitted' ? '成绩与回顾' : `第 ${draft.cursor + 1} / ${draft.questionIds.length} 题`}
          </h1>
        </div>
        {draft.mode === 'mock' && draft.status === 'active' ? (
          <p
            className={`font-mono text-3xl tabular-nums ${left <= 5 * 60 * 1000 ? 'text-destructive' : left <= 30 * 60 * 1000 ? 'text-amber-800' : ''}`}
            aria-label={`剩余时间 ${formatClock(left)}`}
          >
            {formatClock(left)}
          </p>
        ) : null}
      </div>

      {draft.status === 'submitted' && draft.mode === 'mock' ? (
        <Scorecard score={score} shortfall={draft.shortfall} reason={draft.submitReason} />
      ) : null}

      {draft.status === 'submitted' && draft.mode !== 'mock' ? (
        <p className="rounded-lg border bg-card px-3 py-3 leading-7">
          这次看过答案的有 {judged} 题，其中答对 {judgedCorrect} 题。答错的已进入错题本；后来答对的会从错题本移出。
        </p>
      ) : null}

      {draft.status === 'active' ? (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <article className="grid gap-4 rounded-xl border bg-card p-4">
            {question ? (
              <>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="secondary">领域 {question.domain}</Badge>
                  {question.source?.includes('示例题') ? <Badge variant="outline">示例题</Badge> : null}
                  {draft.mode !== 'mock' ? (
                    <span>
                      已判定 {judged} · 答对 {judgedCorrect}
                    </span>
                  ) : (
                    <span>未作答 {unanswered}</span>
                  )}
                </div>
                <h2 ref={stemRef} tabIndex={-1} className="text-xl leading-8 font-medium whitespace-pre-wrap outline-none">
                  {question.stem}
                </h2>
                <ChoiceList
                  choices={question.choices}
                  selected={selected}
                  correct={question.answer}
                  revealed={revealed}
                  disabled={draft.status !== 'active' || revealed}
                  onSelect={choose}
                />
                {revealed ? (
                  <div className="rounded-lg bg-secondary px-3 py-3 leading-7">
                    <p className="font-medium">
                      {selected === question.answer ? '答对了。' : '答错了。'} 正确答案是 {question.answer}。
                    </p>
                    <p className="mt-2">{question.explanation ?? '这道题没有解析。'}</p>
                  </div>
                ) : null}
              </>
            ) : (
              <p>这道题已经不在题库里。可以跳到下一题，或结束本次练习。</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => move(-1)} disabled={draft.cursor === 0}>
                上一题
              </Button>
              {draft.mode !== 'mock' ? (
                <Button type="button" onClick={reveal} disabled={!selected || revealed}>
                  确认答案
                </Button>
              ) : null}
              <Button type="button" variant="outline" onClick={mark} aria-pressed={questionId ? draft.flags.includes(questionId) : false}>
                {questionId && draft.flags.includes(questionId) ? '取消标记' : '标记'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => move(1)}
                disabled={draft.cursor >= draft.questionIds.length - 1}
              >
                下一题
              </Button>
              {draft.mode === 'mock' ? (
                <Button type="button" className="ml-auto" onClick={() => setSubmitOpen(true)}>
                  交卷
                </Button>
              ) : (
                <Button type="button" variant="secondary" className="ml-auto" onClick={finishPractice}>
                  结束并查看小结
                </Button>
              )}
              {draft.mode === 'mock' ? (
                <Button type="button" variant="ghost" onClick={() => setAbandonOpen(true)}>
                  放弃
                </Button>
              ) : null}
            </div>
            <p className="text-xs leading-5 text-muted-foreground">快捷键：A–D 选择，Enter 确认（练习），F 标记，左右方向键换题。</p>
          </article>
          <aside className="hidden lg:block">{palette}</aside>
          <details className="rounded-lg border bg-card px-3 py-2 lg:hidden">
            <summary className="cursor-pointer py-1 text-sm font-medium">题目卡</summary>
            <div className="pt-3">{palette}</div>
          </details>
        </div>
      ) : (
        <ReviewList
          session={draft}
          questionsById={bank.questionsById}
          filter={filter}
          onFilter={setFilter}
        />
      )}

      <Dialog open={submitOpen} onOpenChange={setSubmitOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>现在交卷？</DialogTitle>
            <DialogDescription className="leading-6">
              未作答 {unanswered} 题，已标记 {draft.flags.length} 题。未作答不算正确，也不会进入错题本。答错不倒扣。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSubmitOpen(false)}>
              再看看
            </Button>
            <Button type="button" onClick={() => submit('manual')}>
              确认交卷
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={abandonOpen} onOpenChange={setAbandonOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>放弃这场模拟？</DialogTitle>
            <DialogDescription className="leading-6">放弃后不记分，已选答案不会写入错题本。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAbandonOpen(false)}>
              继续做
            </Button>
            <Button type="button" variant="destructive" onClick={abandon}>
              放弃
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function QuestionPalette({
  session,
  questionsById,
  onJump,
}: {
  session: Session
  questionsById: ReadonlyMap<string, Question>
  onJump: (index: number) => void
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5" aria-label="题目导航">
      {session.questionIds.map((id, index) => {
        const question = questionsById.get(id)
        const answered = Boolean(session.answers[id])
        const current = index === session.cursor
        const flagged = session.flags.includes(id)
        const revealed = session.revealed.includes(id)
        const correct = question && session.answers[id] === question.answer
        let tone = 'bg-card'
        if (current) tone = 'bg-primary text-primary-foreground'
        else if (revealed && correct) tone = 'bg-emerald-100 text-emerald-950'
        else if (revealed) tone = 'bg-red-100 text-red-950'
        else if (answered) tone = 'bg-secondary'
        return (
          <button
            key={id}
            type="button"
            onClick={() => onJump(index)}
            aria-current={current ? 'true' : undefined}
            aria-label={`第 ${index + 1} 题${flagged ? '，已标记' : ''}${answered ? '，已作答' : ''}`}
            className={`relative h-9 rounded-md border text-sm ${tone}`}
          >
            {index + 1}
            {flagged ? <span className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-destructive" /> : null}
          </button>
        )
      })}
    </div>
  )
}

function ReviewList({
  session,
  questionsById,
  filter,
  onFilter,
}: {
  session: Session
  questionsById: ReadonlyMap<string, Question>
  filter: ReviewFilter
  onFilter: (filter: ReviewFilter) => void
}) {
  const rows = session.questionIds.map((id, index) => {
    const question = questionsById.get(id)
    const selected = session.answers[id]
    const countable = session.mode === 'mock' || session.revealed.includes(id)
    const wrong = Boolean(question && countable && selected && selected !== question.answer)
    const blank = !selected || !countable
    return { id, index, question, selected, wrong, blank, flagged: session.flags.includes(id) }
  })
  const visible = rows.filter((row) => {
    if (filter === 'wrong') return row.wrong
    if (filter === 'blank') return row.blank
    if (filter === 'flagged') return row.flagged
    return true
  })
  const filters: { id: ReviewFilter; label: string }[] = [
    { id: 'all', label: '全部' },
    { id: 'wrong', label: '答错' },
    { id: 'blank', label: '未作答' },
    { id: 'flagged', label: '标记' },
  ]

  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="回顾筛选">
        {filters.map((item) => (
          <Button
            key={item.id}
            type="button"
            size="sm"
            variant={filter === item.id ? 'default' : 'outline'}
            onClick={() => onFilter(item.id)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      {visible.length === 0 ? <p className="text-sm text-muted-foreground">这个筛选下没有题目。</p> : null}
      <ol className="grid gap-3">
        {visible.map((row) => (
          <li key={row.id} className="grid gap-3 rounded-xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">第 {row.index + 1} 题{row.flagged ? ' · 已标记' : ''}</p>
            {row.question ? (
              <>
                <p className="text-lg leading-8 whitespace-pre-wrap">{row.question.stem}</p>
                <ChoiceList
                  choices={row.question.choices}
                  selected={row.selected}
                  correct={row.question.answer}
                  revealed
                  disabled
                  onSelect={() => undefined}
                />
                <p className="leading-7">
                  你的选择：{row.selected ?? '未作答'}。正确答案：{row.question.answer}。
                  {row.question.explanation ? ` ${row.question.explanation}` : ' 这道题没有解析。'}
                </p>
              </>
            ) : (
              <p>这道题已经不在题库里。</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
