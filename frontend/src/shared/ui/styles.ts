/**
 * Classes Tailwind reutilizadas por várias telas. Variantes e tamanhos ficam em
 * mapas separados e completos, para que nenhuma combinação gere utilitários em
 * conflito (por exemplo, duas cores de fundo na mesma classe).
 */

export type ButtonVariant = 'default' | 'primary' | 'danger' | 'ghost'
export type ButtonSize = 'md' | 'sm'

const BUTTON_BASE =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-bold disabled:cursor-not-allowed disabled:opacity-60'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  default: 'border-line-strong bg-white text-ink',
  primary: 'border-brand bg-brand text-white',
  danger: 'border-danger bg-danger text-white',
  ghost: 'border-transparent bg-transparent text-brand-ink',
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  md: 'min-h-10 px-4',
  sm: 'min-h-8 px-2',
}

export function buttonClass({
  variant = 'default',
  size = 'md',
}: { variant?: ButtonVariant; size?: ButtonSize } = {}) {
  return `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]}`
}

/** Ação com aparência de link dentro de um texto. */
export const linkButtonClass = 'cursor-pointer font-bold text-brand-ink underline'

/** Link de texto com destaque (ex.: "Voltar à visão geral"). */
export const textLinkClass = 'inline-flex items-center gap-2 font-bold text-brand-ink underline'

export const eyebrowClass = 'mb-2.5 text-[10px] font-bold text-eyebrow'

export const pageTitleClass = 'font-display text-[26px] font-bold'

export const fieldClass = 'flex flex-col gap-1.5'

export const labelClass = 'text-[13px] font-bold'

export const inputClass =
  'min-h-[42px] w-full rounded-md border border-line-strong bg-white px-3 aria-invalid:border-danger'

export const fieldHintClass = 'text-xs text-muted'

export const fieldErrorClass = 'text-[13px] text-danger-ink'

/** Erro geral de formulário ou ação, em destaque. */
export const formErrorClass = 'rounded-md bg-danger-soft px-3.5 py-3 text-sm text-danger-ink'

export const dialogActionsClass = 'flex flex-wrap justify-end gap-2'

/** Camada escura sob diálogos e bloqueios de tela. */
export const overlayClass = 'fixed inset-0 z-50 grid place-items-center bg-ink/35 p-4'

export type DialogSize = 'md' | 'lg'

const DIALOG_SIZES: Record<DialogSize, string> = { md: 'max-w-100', lg: 'max-w-120' }

/** Em telas baixas o conteúdo rola dentro do diálogo, sem sair do alcance. */
export function dialogPanelClass(size: DialogSize = 'md') {
  return `flex max-h-[calc(100dvh-2rem)] w-full flex-col gap-3 overflow-y-auto rounded-[10px] bg-white p-6 ${DIALOG_SIZES[size]}`
}

export const dialogTitleClass = 'font-display text-lg font-bold'

export const dialogTextClass = 'text-sm text-ink-soft'
