import { SCALED_DISCLAIMER } from '../content/notices.ts'
import { DOMAINS, PASSING_SCALED_SCORE, domainById } from '../domain/catalog.ts'
import { formatPercent, type ExamScore } from '../domain/scoring.ts'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function Scorecard({
  score,
  shortfall,
  reason,
}: {
  score: ExamScore
  shortfall: boolean
  reason?: 'manual' | 'timeout'
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading text-2xl">模拟成绩</CardTitle>
        {reason === 'timeout' ? <p>时间到，试卷已自动提交。</p> : null}
        {shortfall ? (
          <p>这次是短卷，共 {score.total} 题，不是 150 题的完整模拟。</p>
        ) : (
          <p>共 {score.total} 题。答错不倒扣，未作答不计为正确。</p>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-sm text-muted-foreground">答对</p>
            <p className="font-heading text-4xl">
              {score.correct}
              <span className="text-xl text-muted-foreground"> / {score.total}</span>
            </p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">非官方量表估算</p>
            <p className="font-heading text-4xl">{score.unofficialScaled}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">450 参考线</p>
            <Badge variant={score.meetsUnofficialPass ? 'default' : 'destructive'} className="mt-2 h-7 px-3">
              {score.meetsUnofficialPass ? '估算达到 450' : '估算未到 450'}
            </Badge>
          </div>
        </div>
        <p className="rounded-lg bg-secondary px-3 py-2 text-sm leading-6">{SCALED_DISCLAIMER}</p>
        <p className="text-sm text-muted-foreground">
          答错 {score.incorrect} 题，未作答 {score.unanswered} 题。未作答不会写入错题本。
          {score.missing > 0 ? ` 其中 ${score.missing} 题已经不在题库里，按未作答计。` : ''}
          及格参考线 {PASSING_SCALED_SCORE} 分只用于对照，不是正式成绩。
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
            <caption className="sr-only">分领域成绩</caption>
            <thead>
              <tr className="border-b text-muted-foreground">
                <th className="py-2 font-medium">领域</th>
                <th className="py-2 font-medium">答对</th>
                <th className="py-2 font-medium">答错</th>
                <th className="py-2 font-medium">未答</th>
                <th className="py-2 font-medium">正确率</th>
              </tr>
            </thead>
            <tbody>
              {score.byDomain.map((row) => {
                const domain = domainById(row.domain)
                const outline = DOMAINS.find((item) => item.id === row.domain)
                return (
                  <tr key={row.domain} className="border-b last:border-0">
                    <th className="py-2 pr-3 font-medium text-foreground">
                      {row.domain}. {domain.name}
                      <span className="ml-2 font-normal text-muted-foreground">{outline?.weightLabel}</span>
                    </th>
                    <td className="py-2">{row.total === 0 ? '—' : row.correct}</td>
                    <td className="py-2">{row.total === 0 ? '—' : row.incorrect}</td>
                    <td className="py-2">{row.total === 0 ? '未抽到' : row.unanswered}</td>
                    <td className="py-2">{row.total === 0 ? '未抽到' : formatPercent(row.accuracy)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
