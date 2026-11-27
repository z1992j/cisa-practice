import { useMemo, useState } from 'react'
import { pagesBaseUrl } from '../lib/basename.ts'
import { DEMO_LABEL, COPYRIGHT_NOTICE } from '../content/notices.ts'
import { DEMO_QUESTIONS } from '../data/demoQuestions.ts'
import { downloadText } from '../lib/download.ts'
import { useTitle } from '../lib/useTitle.ts'
import { detectImport, type ImportParse } from '../parse/detect.ts'
import { SAMPLE_CSV, SAMPLE_GIFT, SAMPLE_JSON } from '../parse/examples.ts'
import { questionsToCsv, questionsToGift, questionsToJson } from '../parse/export.ts'
import { useBank } from '../state/bank-context.ts'
import { CopyrightNotice } from '../components/CopyrightNotice.tsx'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'

const FORMAT_LABEL = { json: 'JSON', csv: 'CSV', gift: 'GIFT' } as const

export function ImportPage() {
  useTitle('导入')
  const bank = useBank()
  const [text, setText] = useState('')
  const [filename, setFilename] = useState<string | undefined>()
  const [notice, setNotice] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmRestore, setConfirmRestore] = useState(false)
  const parsed = useMemo<ImportParse | null>(() => (text.trim() ? detectImport(text, filename) : null), [filename, text])
  const demoCount = bank.questions.filter((question) => question.source === DEMO_LABEL).length

  async function onFile(file: File | undefined) {
    if (!file) return
    setFilename(file.name)
    setText(await file.text())
    setNotice(null)
  }

  async function importParsed() {
    if (!parsed || parsed.kind !== 'questions') return
    const result = await bank.importQuestions(parsed.questions)
    setNotice(`已导入 ${parsed.questions.length} 题：新增 ${result.added}，覆盖 ${result.updated}。相同 id 会更新原题。`)
  }

  async function restore() {
    if (!parsed || parsed.kind !== 'backup') return
    await bank.restoreBackup(parsed.backup)
    setConfirmRestore(false)
    setNotice('已用备份覆盖本机的题库、进度、错题本和考试记录。')
  }

  async function loadDemo() {
    const result = await bank.importQuestions(DEMO_QUESTIONS)
    setNotice(`已载入示例题：新增 ${result.added}，更新 ${result.updated}。这些题只用于演示界面。`)
  }

  async function removeDemo() {
    const ids = bank.questions.filter((question) => question.source === DEMO_LABEL).map((question) => question.id)
    await bank.removeQuestions(ids)
    setNotice('已移除示例题。你导入的其他题目还在。')
  }

  return (
    <div className="grid gap-6">
      <section className="grid gap-2">
        <h1 className="font-heading text-4xl">导入题目</h1>
        <p className="max-w-3xl leading-7">
          支持 JSON、CSV 和 Moodle GIFT 的四选一子集。文件只在这台浏览器里解析，不会上传。
        </p>
      </section>

      <Alert>
        <AlertTitle>导入前请确认来源</AlertTitle>
        <AlertDescription className="leading-6">{COPYRIGHT_NOTICE}</AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>粘贴或选择文件</CardTitle>
          <CardDescription>也可以先看下面的格式样例，确认字段后再导入自己的题。</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <input
            type="file"
            accept=".json,.csv,.gift,.txt,application/json,text/csv,text/plain"
            aria-label="选择题目文件"
            className="text-sm"
            onChange={(event) => void onFile(event.target.files?.[0])}
          />
          <Textarea
            value={text}
            onChange={(event) => {
              setFilename(undefined)
              setText(event.target.value)
              setNotice(null)
            }}
            placeholder="把 JSON、CSV 或 GIFT 粘贴到这里"
            className="min-h-48 font-mono text-sm"
            aria-label="题目文本"
          />
          {parsed?.kind === 'questions' ? (
            <div className="grid gap-2 text-sm leading-6">
              <p>
                识别为 {FORMAT_LABEL[parsed.format]}，可导入 {parsed.questions.length} 题
                {parsed.issues.length > 0 ? `，另有 ${parsed.issues.length} 条问题` : ''}。
              </p>
              <ul className="grid gap-1">
                {parsed.questions.slice(0, 3).map((question) => (
                  <li key={question.id} className="truncate">
                    领域 {question.domain} · {question.stem}
                  </li>
                ))}
              </ul>
              {parsed.issues.length > 0 ? (
                <ul className="grid max-h-40 gap-1 overflow-auto text-destructive">
                  {parsed.issues.slice(0, 12).map((issue, index) => (
                    <li key={`${issue.message}-${index}`}>{issue.line ? `第 ${issue.line} 行：` : ''}{issue.message}</li>
                  ))}
                </ul>
              ) : null}
              <Button type="button" size="study" disabled={parsed.questions.length === 0} onClick={() => void importParsed()}>
                导入这 {parsed.questions.length} 题
              </Button>
            </div>
          ) : null}
          {parsed?.kind === 'backup' ? (
            <div className="grid gap-2 text-sm leading-6">
              <p>
                这是审练备份：{parsed.backup.questions.length} 题，错题 {parsed.backup.wrongBook.length} 条，考试记录{' '}
                {parsed.backup.sessions.length} 份。恢复会覆盖当前本机数据。
              </p>
              <Button type="button" size="study" variant="destructive" onClick={() => setConfirmRestore(true)}>
                恢复这份备份
              </Button>
            </div>
          ) : null}
          {parsed?.kind === 'error' ? (
            <p className="text-sm text-destructive" role="alert">
              {parsed.issues[0]?.message}
            </p>
          ) : null}
          {notice ? <p className="text-sm">{notice}</p> : null}
        </CardContent>
      </Card>

      <Card id="demo">
        <CardHeader>
          <CardTitle>示例题</CardTitle>
          <CardDescription className="leading-6">
            {DEMO_QUESTIONS.length} 道题覆盖五个领域，来源标明「{DEMO_LABEL}」。它们是为了演示导入和界面而写的，不是官方题，也不是任何习题集的改写。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" size="study" onClick={() => void loadDemo()}>
            直接载入示例题
          </Button>
          <Button type="button" variant="outline" size="study" disabled={demoCount === 0} onClick={() => void removeDemo()}>
            移除示例题{demoCount > 0 ? `（${demoCount}）` : ''}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => downloadText('cisa-demo.json', questionsToJson(DEMO_QUESTIONS), 'application/json')}
          >
            下载 JSON
          </Button>
          <Button type="button" variant="outline" onClick={() => downloadText('cisa-demo.csv', questionsToCsv(DEMO_QUESTIONS), 'text/csv')}>
            下载 CSV
          </Button>
          <Button type="button" variant="outline" onClick={() => downloadText('cisa-demo.gift', questionsToGift(DEMO_QUESTIONS), 'text/plain')}>
            下载 GIFT
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>格式样例</CardTitle>
          <CardDescription>下面每份只有一题，用来对照字段。完整说明在 README。</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="json">
            <TabsList>
              <TabsTrigger value="json">JSON</TabsTrigger>
              <TabsTrigger value="csv">CSV</TabsTrigger>
              <TabsTrigger value="gift">GIFT</TabsTrigger>
            </TabsList>
            <TabsContent value="json">
              <pre className="overflow-auto rounded-lg bg-secondary p-3 text-xs leading-5">{SAMPLE_JSON}</pre>
              <a className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline" href={`${pagesBaseUrl}samples/questions.json`} download>
                下载 questions.json
              </a>
            </TabsContent>
            <TabsContent value="csv">
              <pre className="overflow-auto rounded-lg bg-secondary p-3 text-xs leading-5">{SAMPLE_CSV}</pre>
              <a className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline" href={`${pagesBaseUrl}samples/questions.csv`} download>
                下载 questions.csv
              </a>
            </TabsContent>
            <TabsContent value="gift">
              <pre className="overflow-auto rounded-lg bg-secondary p-3 text-xs leading-5">{SAMPLE_GIFT}</pre>
              <a className="mt-2 inline-block text-sm text-primary underline-offset-4 hover:underline" href={`${pagesBaseUrl}samples/questions.gift`} download>
                下载 questions.gift
              </a>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>本机数据</CardTitle>
          <CardDescription className="leading-6">
            当前 {bank.questions.length} 题。备份是一个 JSON 文件，含题目、作答统计、错题本和考试记录。清空后无法从本站找回，除非你留有备份。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="study"
            onClick={() => downloadText(`cisa-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(bank.buildBackup(), null, 2), 'application/json')}
          >
            导出备份
          </Button>
          <Button type="button" variant="destructive" size="study" onClick={() => setConfirmClear(true)}>
            清空本机数据
          </Button>
        </CardContent>
      </Card>

      <CopyrightNotice />

      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>清空本机数据？</DialogTitle>
            <DialogDescription className="leading-6">
              题目、进度、错题本和模拟考试记录都会从这台浏览器删除。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmClear(false)}>
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                void bank.clearAll()
                setConfirmClear(false)
                setNotice('已清空本机数据。')
              }}
            >
              确认清空
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmRestore} onOpenChange={setConfirmRestore}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>用备份覆盖本机数据？</DialogTitle>
            <DialogDescription className="leading-6">当前题库和进度会被这份备份替换。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmRestore(false)}>
              取消
            </Button>
            <Button type="button" onClick={() => void restore()}>
              确认恢复
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
