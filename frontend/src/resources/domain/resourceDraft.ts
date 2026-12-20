// Rascunhos dos formulários de recursos: normalização e validação. Sem dependência de React,
// Next, Redux ou HTTP. Dados de colaborador nunca são registrados.
import type {
  Employee,
  EmployeeInput,
  JobFunction,
  JobFunctionInput,
  Machine,
  MachineInput,
  ResourceStatus,
  WorkCenter,
  WorkCenterInput,
} from './resource'

export const NAME_MAX = 100
export const CODE_MAX = 30
export const DESCRIPTION_MAX = 500
export const EMPLOYEE_NAME_MAX = 200

export type TextError = 'required' | 'too_long'
export type CodeError = TextError | 'control_chars'

/** Caracteres de controle (U+0000–U+001F e U+007F) não são aceitos em códigos. */
function hasControlChars(value: string): boolean {
  for (const char of value) {
    const code = char.charCodeAt(0)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

export function textError(value: string, max: number): TextError | null {
  const text = value.trim()
  if (text === '') return 'required'
  return text.length > max ? 'too_long' : null
}

export function codeError(value: string, max: number): CodeError | null {
  const text = value.trim()
  if (text === '') return 'required'
  if (text.length > max) return 'too_long'
  return hasControlChars(text) ? 'control_chars' : null
}

const blankToNull = (value: string) => (value.trim() === '' ? null : value.trim())

/** Compara dois rascunhos campo a campo (rascunhos têm só campos de texto ou nulos). */
export function isDraftDirty<D extends object>(draft: D, baseline: D): boolean {
  return (Object.keys(draft) as (keyof D)[]).some((key) => draft[key] !== baseline[key])
}

// Centro de trabalho

export interface WorkCenterDraft {
  readonly name: string
  readonly code: string
  readonly description: string
}

export interface WorkCenterDraftErrors {
  readonly name?: TextError
  readonly code?: CodeError
  readonly description?: 'too_long'
}

export function validateWorkCenterDraft(draft: WorkCenterDraft): WorkCenterDraftErrors {
  const errors: { -readonly [K in keyof WorkCenterDraftErrors]: WorkCenterDraftErrors[K] } = {}
  const name = textError(draft.name, NAME_MAX)
  if (name) errors.name = name
  const code = codeError(draft.code, CODE_MAX)
  if (code) errors.code = code
  if (draft.description.trim().length > DESCRIPTION_MAX) errors.description = 'too_long'
  return errors
}

export function toWorkCenterInput(draft: WorkCenterDraft): WorkCenterInput {
  return {
    name: draft.name.trim(),
    code: draft.code.trim(),
    description: blankToNull(draft.description),
  }
}

export function draftFromWorkCenter(item: WorkCenter): WorkCenterDraft {
  return { name: item.name, code: item.code, description: item.description ?? '' }
}

// Máquina

export interface MachineDraft {
  readonly name: string
  readonly code: string
  readonly workCenterId: string
}

export interface MachineDraftErrors {
  readonly name?: TextError
  readonly code?: CodeError
  readonly workCenterId?: 'reference_required'
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] }

export function validateMachineDraft(draft: MachineDraft): MachineDraftErrors {
  const errors: Mutable<MachineDraftErrors> = {}
  const name = textError(draft.name, NAME_MAX)
  if (name) errors.name = name
  const code = codeError(draft.code, CODE_MAX)
  if (code) errors.code = code
  if (draft.workCenterId === '') errors.workCenterId = 'reference_required'
  return errors
}

export function toMachineInput(draft: MachineDraft): MachineInput {
  return {
    name: draft.name.trim(),
    code: draft.code.trim(),
    workCenterId: draft.workCenterId,
  }
}

export function draftFromMachine(item: Machine): MachineDraft {
  return { name: item.name, code: item.code, workCenterId: item.workCenterId }
}

// Função

export interface JobFunctionDraft {
  readonly name: string
}

export interface JobFunctionDraftErrors {
  readonly name?: TextError
}

export function validateJobFunctionDraft(draft: JobFunctionDraft): JobFunctionDraftErrors {
  const name = textError(draft.name, NAME_MAX)
  return name ? { name } : {}
}

export function toJobFunctionInput(draft: JobFunctionDraft): JobFunctionInput {
  return { name: draft.name.trim() }
}

export function draftFromJobFunction(item: JobFunction): JobFunctionDraft {
  return { name: item.name }
}

// Colaborador (dado pessoal: nada daqui é registrado)

export interface EmployeeDraft {
  readonly name: string
  readonly jobFunctionId: string
  readonly registrationCode: string
}

export interface EmployeeDraftErrors {
  readonly name?: TextError
  readonly jobFunctionId?: 'reference_required'
  readonly registrationCode?: 'too_long' | 'control_chars'
}

export function validateEmployeeDraft(draft: EmployeeDraft): EmployeeDraftErrors {
  const errors: Mutable<EmployeeDraftErrors> = {}
  const name = textError(draft.name, EMPLOYEE_NAME_MAX)
  if (name) errors.name = name
  if (draft.jobFunctionId === '') errors.jobFunctionId = 'reference_required'
  if (draft.registrationCode.trim() !== '') {
    const code = codeError(draft.registrationCode, CODE_MAX)
    if (code === 'too_long' || code === 'control_chars') errors.registrationCode = code
  }
  return errors
}

export function toEmployeeInput(draft: EmployeeDraft): EmployeeInput {
  return {
    name: draft.name.trim(),
    jobFunctionId: draft.jobFunctionId,
    registrationCode: blankToNull(draft.registrationCode),
  }
}

export function draftFromEmployee(item: Employee): EmployeeDraft {
  return {
    name: item.name,
    jobFunctionId: item.jobFunctionId,
    registrationCode: item.registrationCode ?? '',
  }
}

// Opções de referência (centro, função)

export interface ReferenceOption<T> {
  readonly id: string
  readonly item: T
  /** A referência atual está inativa: continua escolhida, marcada "(inativo)". */
  readonly inactive: boolean
}

/** Só os ativos mais a referência atual (mesmo inativa), ordenados por `sortKey`. */
export function referenceOptions<T extends { id: string; status: ResourceStatus }>(
  items: readonly T[],
  currentId: string | null,
  sortKey: (item: T) => string,
): ReferenceOption<T>[] {
  return items
    .filter((item) => item.status === 'active' || item.id === currentId)
    .map((item) => ({ id: item.id, item, inactive: item.status === 'inactive' }))
    .sort((a, b) => sortKey(a.item).localeCompare(sortKey(b.item), 'pt-BR'))
}
