import { COPYRIGHT_NOTICE } from '../content/notices.ts'

export function CopyrightNotice({ compact = false }: { compact?: boolean }) {
  return (
    <p className={compact ? 'text-sm leading-6 text-muted-foreground' : 'text-sm leading-6'}>
      {COPYRIGHT_NOTICE}
    </p>
  )
}
