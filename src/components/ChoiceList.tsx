import { CHOICE_KEYS, type ChoiceKey } from '../domain/types.ts'
import { Button } from '@/components/ui/button'

interface ChoiceListProps {
  choices: readonly [string, string, string, string]
  selected?: ChoiceKey
  correct?: ChoiceKey
  revealed: boolean
  disabled: boolean
  onSelect: (key: ChoiceKey) => void
}

function tone(key: ChoiceKey, selected: ChoiceKey | undefined, correct: ChoiceKey | undefined, revealed: boolean): string {
  if (!revealed) {
    return selected === key ? 'border-primary bg-primary/15 text-foreground ring-2 ring-primary' : 'text-foreground'
  }
  if (key === correct) return 'border-emerald-900 bg-emerald-100 text-emerald-950 ring-2 ring-emerald-900'
  if (key === selected) return 'border-red-900 bg-red-100 text-red-950 ring-2 ring-red-900'
  return 'text-foreground'
}

export function ChoiceList({ choices, selected, correct, revealed, disabled, onSelect }: ChoiceListProps) {
  return (
    <div className="grid gap-3" role="listbox" aria-label="选项">
      {CHOICE_KEYS.map((key, index) => {
        const active = selected === key
        const locked = disabled || revealed
        return (
          <Button
            key={key}
            type="button"
            variant="outline"
            size="study"
            role="option"
            aria-selected={active}
            aria-disabled={locked}
            disabled={disabled && !revealed}
            onClick={() => {
              if (locked) return
              onSelect(key)
            }}
            className={`h-auto! w-full justify-start gap-3 px-3 py-3 text-left text-base whitespace-normal! ${tone(key, selected, correct, revealed)}`}
          >
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border bg-card font-semibold">
              {key}
            </span>
            <span className="min-w-0 flex-1 leading-7">{choices[index]}</span>
          </Button>
        )
      })}
    </div>
  )
}
