import { useNavigate } from 'react-router-dom'
import { DOMAINS } from '../domain/catalog.ts'
import { createWrongSession } from '../domain/paper.ts'
import { useTitle } from '../lib/useTitle.ts'
import { useBank } from '../state/bank-context.ts'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function WrongBookPage() {
  useTitle('错题本')
  const bank = useBank()
  const navigate = useNavigate()
  const live = bank.wrongBook.filter((id) => bank.questionsById.has(id))
  const dangling = bank.wrongBook.filter((id) => !bank.questionsById.has(id))

  async function retry(ids: string[]) {
    const session = createWrongSession(bank.questions, ids)
    if (!session) return
    await bank.saveSession(session)
    navigate(`/session/${session.id}`)
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-heading text-4xl">错题本</h1>
        <p className="max-w-3xl leading-7">
          练习或模拟里答错的题会进来。再次答对后会移出。未作答的模拟题不会自动进来。你也可以单题移出，或一次清空。
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button type="button" size="study" disabled={live.length === 0} onClick={() => void retry(live)}>
          重练全部 {live.length} 题
        </Button>
        <Button type="button" variant="outline" size="study" disabled={bank.wrongBook.length === 0} onClick={() => void bank.clearWrong()}>
          清空错题本
        </Button>
        {dangling.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void bank.removeWrong(dangling)
            }}
          >
            清理 {dangling.length} 条已不在题库的记录
          </Button>
        ) : null}
      </div>

      {live.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>现在没有错题</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-6 text-muted-foreground">
            做题时答错，题目会在这里出现。题库是空的也可以先打开这一页。
          </CardContent>
        </Card>
      ) : null}

      {DOMAINS.map((domain) => {
        const items = live
          .map((id) => bank.questionsById.get(id))
          .filter((question) => question?.domain === domain.id)
        if (items.length === 0) return null
        return (
          <section key={domain.id} className="grid gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-2xl">
                {domain.id}. {domain.name}
              </h2>
              <Button type="button" variant="outline" onClick={() => void retry(items.map((question) => question!.id))}>
                重练本领域
              </Button>
            </div>
            <ul className="grid gap-2">
              {items.map((question) => (
                <li key={question!.id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-card px-3 py-3">
                  <p className="min-w-0 flex-1 leading-7">{question!.stem}</p>
                  <Button type="button" variant="ghost" onClick={() => void bank.removeWrong(question!.id)}>
                    移出
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
