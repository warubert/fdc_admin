import { useId } from 'react'
import { fieldHintClass, labelClass } from '../../shared/ui/styles'
import { TONE_PALETTE } from '../domain/tonePalette'
import { ToneSwatch } from './ToneSwatch'

export interface TonePickerProps {
  legend: string
  /** `null` é "sem tom": a loja mostra só o nome. */
  tone: string | null
  onChange: (tone: string | null) => void
}

const FOCUS_CLASS =
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand'

/** Paleta de bolinhas da opção de cor, com um tom livre para o que não está nela. */
export function TonePicker({ legend, tone, onChange }: TonePickerProps) {
  const id = useId()
  const custom = tone !== null && !TONE_PALETTE.some((item) => item.tone === tone)
  return (
    <fieldset className="flex min-w-0 basis-full flex-col gap-2">
      <legend className={labelClass}>{legend}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        <label className="relative">
          <input
            type="radio"
            name={id}
            className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            checked={tone === null}
            onChange={() => onChange(null)}
          />
          <span
            className={`inline-flex h-9 items-center rounded-full border border-line-strong px-3 text-sm peer-checked:border-brand peer-checked:font-semibold ${FOCUS_CLASS}`}
          >
            Sem tom
          </span>
        </label>
        {TONE_PALETTE.map((item) => (
          <label key={item.tone} className="relative" title={item.label}>
            <input
              type="radio"
              name={id}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0"
              aria-label={item.label}
              checked={tone === item.tone}
              onChange={() => onChange(item.tone)}
            />
            <span
              className={`flex rounded-full border-2 border-transparent p-0.5 peer-checked:border-brand ${FOCUS_CLASS}`}
            >
              <ToneSwatch tone={item.tone} large />
            </span>
          </label>
        ))}
        <span className="inline-flex items-center gap-2 text-sm">
          <label htmlFor={`${id}-outro`}>Outro tom</label>
          <input
            id={`${id}-outro`}
            type="color"
            className="h-9 w-11 cursor-pointer"
            value={tone ?? '#7f7f7f'}
            onChange={(event) => onChange(event.target.value.toLowerCase())}
          />
        </span>
      </div>
      {custom && (
        <p className="flex items-center gap-2 text-sm">
          <ToneSwatch tone={tone} />
          <span>Tom: {tone}</span>
        </p>
      )}
      <p className={fieldHintClass}>
        Aparece como bolinha ao lado do nome na loja e vale para todas as variantes deste produto
        com a mesma cor. Estampas podem ficar sem tom.
      </p>
    </fieldset>
  )
}
