import { Link, useNavigate } from 'react-router-dom'
import { DOMAINS, EXAM_DATE } from '../domain/catalog.ts'
import { createPracticeSession } from '../domain/paper.ts'
import { formatPercent } from '../domain/scoring.ts'
import { STUDY_NOTE } from '../content/notices.ts'
import { useTitle } from '../lib/useTitle.ts'
import { useBank } from '../state/bank-context.ts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

export function HomePage() {
  useTitle('首页')
  const bank = useBank()
  const navigate = useNavigate()
  const activeMock = bank.sessions
    .filter((session) => session.mode === 'mock' && session.status === 'active')
    .sort((a, b) => b.startedAt - a.startedAt)[0]
  const recent = bank.sessions
    .filter((session) => session.mode === 'mock' && session.status === 'submitted')
    .sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0))
    .slice(0, 3)

  async function startDomain(domainId: (typeof DOMAINS)[number]['id']) {
    const session = createPracticeSession(bank.questions, domainId)
    if (!session) return
    await bank.saveSession(session)
    navigate(`/session/${session.id}`)
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-3">
        <p className="text-sm font-medium tracking-wide text-primary">CISA 自用练习册</p>
        <h1 className="font-heading text-4xl leading-tight sm:text-5xl">五个领域，自己的题。</h1>
        <p className="max-w-3xl text-base leading-7">
          按 2024 年 8 月 1 日生效的大纲分域练习。题库由你导入，进度、错题和未完成的模拟考试都保存在这台浏览器里。考试日 {EXAM_DATE}。
        </p>
        <p className="max-w-3xl rounded-lg border bg-card px-3 py-2 text-sm leading-6">{STUDY_NOTE}</p>
      </section>

      {!bank.ready ? <p>正在读取本机题库…</p> : null}
      {bank.loadError ? (
        <p className="rounded-lg border border-destructive px-3 py-2 text-sm text-destructive" role="alert">
          {bank.loadError}
        </p>
      ) : null}

      {bank.ready && bank.questions.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>题库还是空的</CardTitle>
            <CardDescription className="text-sm leading-6 text-muted-foreground">
              五个领域已经列在下面。导入 JSON、CSV 或 GIFT 之后就能练习；也可以先载入 12 道自编示例题，用来走通导入、做题和错题本。
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-wrap gap-2">
            <Button asChild size="study">
              <Link to="/import">导入题目</Link>
            </Button>
            <Button asChild variant="outline" size="study">
              <Link to="/import#demo">载入示例题</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : null}

      {activeMock ? (
        <Card>
          <CardHeader>
            <CardTitle>有一场模拟还没交卷</CardTitle>
            <CardDescription>
              {activeMock.questionIds.length} 题
              {activeMock.shortfall ? '短卷' : '完整模拟'}，计时从开始时刻连续计算，刷新页面不会重置。
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button asChild size="study">
              <Link to={`/session/${activeMock.id}`}>继续答题</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : null}

      <section className="grid gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="font-heading text-2xl">五个领域</h2>
          <p className="text-sm text-muted-foreground">
            题库 {bank.questions.length} 题 · 错题 {bank.wrongBook.length} 题
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {DOMAINS.map((domain) => {
            const progress = bank.progress(domain.id)
            const ratio = progress.total === 0 ? 0 : (progress.attempted / progress.total) * 100
            return (
              <Card key={domain.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-lg">
                      {domain.id}. {domain.name}
                    </CardTitle>
                    <Badge variant="secondary">{domain.weightLabel}</Badge>
                  </div>
                  <CardDescription className="leading-6">{domain.blurb}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2">
                  <div className="flex justify-between text-sm">
                    <span>题目 {progress.total}</span>
                    <span>已练 {progress.attempted}</span>
                    <span>最近正确率 {formatPercent(progress.accuracy)}</span>
                  </div>
                  <Progress value={ratio} aria-label={`${domain.shortName}已练比例`} />
                </CardContent>
                <CardFooter>
                  <Button
                    type="button"
                    size="study"
                    disabled={!bank.ready || progress.total === 0}
                    onClick={() => void startDomain(domain.id)}
                  >
                    {progress.total === 0 ? '本领域还没有题' : '练习本领域'}
                  </Button>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      </section>

      {recent.length > 0 ? (
        <section className="grid gap-2">
          <h2 className="font-heading text-2xl">最近的模拟</h2>
          <ul className="grid gap-2">
            {recent.map((session) => (
              <li key={session.id}>
                <Link className="text-primary underline-offset-4 hover:underline" to={`/session/${session.id}`}>
                  {new Date(session.submittedAt ?? session.startedAt).toLocaleString('zh-CN')} · {session.questionIds.length} 题
                  {session.shortfall ? ' · 短卷' : ''}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
