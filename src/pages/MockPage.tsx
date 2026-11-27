import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DOMAINS, MOCK_DURATION_MS, MOCK_QUESTION_COUNT, PASSING_SCALED_SCORE } from '../domain/catalog.ts'
import { canStartFullMock, createMockSession, mockShortages } from '../domain/paper.ts'
import { formatClock, mockDurationMs } from '../domain/timer.ts'
import { useTitle } from '../lib/useTitle.ts'
import { useBank } from '../state/bank-context.ts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export function MockPage() {
  useTitle('模拟考试')
  const bank = useBank()
  const navigate = useNavigate()
  const shortages = mockShortages(bank.questions)
  const full = canStartFullMock(bank.questions)
  const active = bank.sessions
    .filter((session) => session.mode === 'mock' && session.status === 'active')
    .sort((a, b) => b.startedAt - a.startedAt)[0]
  const [pendingMode, setPendingMode] = useState<'full' | 'short' | null>(null)
  const shortCount = DOMAINS.reduce(
    (sum, domain) => sum + Math.min(domain.quota, bank.questions.filter((question) => question.domain === domain.id).length),
    0,
  )

  async function start(mode: 'full' | 'short') {
    if (active) {
      setPendingMode(mode)
      return
    }
    await launch(mode)
  }

  async function launch(mode: 'full' | 'short') {
    if (active) await bank.saveSession({ ...active, status: 'abandoned' })
    const session = createMockSession(bank.questions, mode)
    if (!session) return
    await bank.saveSession(session)
    navigate(`/session/${session.id}`)
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-heading text-4xl">模拟考试</h1>
        <p className="max-w-3xl leading-7">
          完整模拟是 {MOCK_QUESTION_COUNT} 道四选一，限时 {formatClock(MOCK_DURATION_MS)}。答错不倒扣。可以标记题目、提前交卷，交卷后按领域看成绩。
          对照用的及格参考是 200–800 量表上的 {PASSING_SCALED_SCORE} 分；本页如果给出量表分，会标明那是非官方估算。
        </p>
      </section>

      {active ? (
        <Card>
          <CardHeader>
            <CardTitle>继续未完成的模拟</CardTitle>
            <CardDescription>
              开始于 {new Date(active.startedAt).toLocaleString('zh-CN')}，共 {active.questionIds.length} 题。重新开始会放弃这一场，且不记分。
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-wrap gap-2">
            <Button asChild size="study">
              <Link to={`/session/${active.id}`}>继续这场</Link>
            </Button>
          </CardFooter>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>各领域题量</CardTitle>
          <CardDescription>完整模拟按大纲比例抽题：27 / 27 / 18 / 39 / 39。</CardDescription>
        </CardHeader>
        <CardContent>
          <table className="w-full text-left text-sm">
            <caption className="sr-only">模拟考试所需题量</caption>
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 font-medium">领域</th>
                <th className="py-2 font-medium">需要</th>
                <th className="py-2 font-medium">现有</th>
              </tr>
            </thead>
            <tbody>
              {DOMAINS.map((domain) => {
                const have = bank.questions.filter((question) => question.domain === domain.id).length
                const short = shortages.some((row) => row.domain === domain.id)
                return (
                  <tr key={domain.id} className="border-b last:border-0">
                    <th className="py-2 font-medium">
                      {domain.id}. {domain.name}
                    </th>
                    <td className="py-2">{domain.quota}</td>
                    <td className={`py-2 ${short ? 'text-destructive' : ''}`}>{have}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </CardContent>
        <CardFooter className="flex flex-wrap gap-2">
          <Button type="button" size="study" disabled={!full} onClick={() => void start('full')}>
            开始 150 题模拟
          </Button>
          <Button type="button" size="study" variant="outline" disabled={shortCount === 0} onClick={() => void start('short')}>
            用现有 {shortCount} 题开始短卷
          </Button>
        </CardFooter>
      </Card>

      <Dialog open={pendingMode !== null} onOpenChange={(open) => { if (!open) setPendingMode(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>放弃未交卷的模拟？</DialogTitle>
            <DialogDescription className="leading-6">
              现在还有一场没交卷。开始新的一场会放弃它，并且不记分。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPendingMode(null)}>
              留下这一场
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                const mode = pendingMode
                setPendingMode(null)
                if (mode) void launch(mode)
              }}
            >
              放弃并开始新的
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!full ? (
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          题量不足时不能开始完整模拟。短卷会在每个领域里尽量抽到大纲题量，并把 {formatClock(MOCK_DURATION_MS)} 按题量比例缩短
          {shortCount > 0 ? `，这次大约 ${formatClock(mockDurationMs(shortCount))}` : ''}。成绩页会写明这不是完整模拟。
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">五个领域都够抽题，可以开始完整模拟。</p>
      )}
    </div>
  )
}
