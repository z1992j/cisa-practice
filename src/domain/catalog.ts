import { DOMAIN_IDS, type DomainId } from './types.ts'

export const MOCK_QUESTION_COUNT = 150
export const MOCK_DURATION_MS = 240 * 60 * 1000
export const SCALED_MIN = 200
export const SCALED_MAX = 800
export const PASSING_SCALED_SCORE = 450
export const EXAM_DATE = '2026-12-13'

export interface DomainInfo {
  id: DomainId
  name: string
  shortName: string
  weightLabel: string
  weight: number
  quota: number
  blurb: string
}

export const DOMAINS: readonly DomainInfo[] = [
  {
    id: 1,
    name: '信息系统审计过程',
    shortName: '审计过程',
    weightLabel: '18%',
    weight: 0.18,
    quota: 27,
    blurb: '计划审计工作、取得证据、抽样，并写出有依据的结论。',
  },
  {
    id: 2,
    name: '信息技术治理与管理',
    shortName: '治理与管理',
    weightLabel: '18%',
    weight: 0.18,
    quota: 27,
    blurb: '治理层设定方向与风险边界，管理层负责落实和监督。',
  },
  {
    id: 3,
    name: '信息系统获取、开发与实施',
    shortName: '获取与实施',
    weightLabel: '12%',
    weight: 0.12,
    quota: 18,
    blurb: '从需求、获取、开发到变更上线，把控制留在过程里。',
  },
  {
    id: 4,
    name: '信息系统运营与业务韧性',
    shortName: '运营与韧性',
    weightLabel: '26%',
    weight: 0.26,
    quota: 39,
    blurb: '日常运行、事件处理、备份，以及中断后的恢复目标。',
  },
  {
    id: 5,
    name: '信息资产保护',
    shortName: '资产保护',
    weightLabel: '26%',
    weight: 0.26,
    quota: 39,
    blurb: '访问权限、加密和资产分类，用来降低未经授权的使用。',
  },
]

const LABEL_ALIASES: Record<string, DomainId> = {
  '1': 1,
  d1: 1,
  domain1: 1,
  领域1: 1,
  域1: 1,
  信息系统审计过程: 1,
  isauditprocess: 1,
  '2': 2,
  d2: 2,
  domain2: 2,
  领域2: 2,
  域2: 2,
  信息技术治理与管理: 2,
  it治理与管理: 2,
  itgovernanceandmanagement: 2,
  '3': 3,
  d3: 3,
  domain3: 3,
  领域3: 3,
  域3: 3,
  信息系统获取开发与实施: 3,
  信息系统的获取开发与实施: 3,
  isacquisitiondevelopmentandimplementation: 3,
  '4': 4,
  d4: 4,
  domain4: 4,
  领域4: 4,
  域4: 4,
  信息系统运营与业务韧性: 4,
  isoperationsandbusinessresilience: 4,
  '5': 5,
  d5: 5,
  domain5: 5,
  领域5: 5,
  域5: 5,
  信息资产保护: 5,
  protectionofinformationassets: 5,
}

export function domainById(id: DomainId): DomainInfo {
  const found = DOMAINS.find((domain) => domain.id === id)
  if (!found) {
    throw new Error(`未知领域：${id}`)
  }
  return found
}

export function normalizeDomainLabel(input: string): string {
  const segment = input
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)
    .pop()
  return (segment ?? input).replace(/\$/g, '').replace(/[\s、，,._-]+/g, '').toLowerCase()
}

export function domainFromLabel(input: string): DomainId | null {
  return LABEL_ALIASES[normalizeDomainLabel(input)] ?? null
}

export function daysUntilExam(now = new Date(), examDate = EXAM_DATE): number {
  const [year, month, day] = examDate.split('-').map(Number)
  const target = new Date(year, month - 1, day)
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - start.getTime()) / 86_400_000)
}

export function assertDomainQuotas(): void {
  const quota = DOMAINS.reduce((sum, domain) => sum + domain.quota, 0)
  if (quota !== MOCK_QUESTION_COUNT) {
    throw new Error(`领域题量合计 ${quota}，不是 ${MOCK_QUESTION_COUNT}`)
  }
  for (const id of DOMAIN_IDS) {
    domainById(id)
  }
}
