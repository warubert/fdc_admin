import { describe, expect, it } from 'vitest'
import {
  draftFromEmployee,
  draftFromJobFunction,
  draftFromMachine,
  draftFromWorkCenter,
  isDraftDirty,
  referenceOptions,
  toEmployeeInput,
  toJobFunctionInput,
  toMachineInput,
  toWorkCenterInput,
  validateEmployeeDraft,
  validateJobFunctionDraft,
  validateMachineDraft,
  validateWorkCenterDraft,
  type WorkCenterDraft,
} from './resourceDraft'

const base: WorkCenterDraft = { name: 'Costura', code: 'COST', description: '' }

describe('centro de trabalho', () => {
  it('rascunho válido não tem erros', () => {
    expect(validateWorkCenterDraft(base)).toEqual({})
    expect(validateWorkCenterDraft({ ...base, description: 'x'.repeat(500) })).toEqual({})
    expect(
      validateWorkCenterDraft({ name: 'n'.repeat(100), code: 'c'.repeat(30), description: '' }),
    ).toEqual({})
  })

  it('nome e código são obrigatórios depois do trim', () => {
    expect(validateWorkCenterDraft({ ...base, name: '   ', code: '' })).toEqual({
      name: 'required',
      code: 'required',
    })
  })

  it('aplica os limites depois do trim', () => {
    expect(validateWorkCenterDraft({ ...base, name: ` ${'n'.repeat(101)} ` }).name).toBe('too_long')
    expect(validateWorkCenterDraft({ ...base, name: ` ${'n'.repeat(100)} ` }).name).toBeUndefined()
    expect(validateWorkCenterDraft({ ...base, code: 'c'.repeat(31) }).code).toBe('too_long')
    expect(validateWorkCenterDraft({ ...base, description: 'd'.repeat(501) }).description).toBe(
      'too_long',
    )
  })

  it('recusa caracteres de controle no código', () => {
    expect(validateWorkCenterDraft({ ...base, code: 'CO\tST' }).code).toBe('control_chars')
    expect(validateWorkCenterDraft({ ...base, code: 'CO\nST' }).code).toBe('control_chars')
    expect(validateWorkCenterDraft({ ...base, code: 'CO ST' }).code).toBeUndefined()
  })

  it('toWorkCenterInput faz trim e troca descrição vazia por null', () => {
    expect(toWorkCenterInput({ name: ' Costura ', code: ' COST ', description: '   ' })).toEqual({
      name: 'Costura',
      code: 'COST',
      description: null,
    })
    expect(toWorkCenterInput({ ...base, description: ' Linha ' }).description).toBe('Linha')
  })

  it('draftFromWorkCenter usa texto vazio para a descrição nula', () => {
    expect(
      draftFromWorkCenter({
        id: 'x',
        name: 'Costura',
        code: 'COST',
        description: null,
        status: 'active',
      }),
    ).toEqual({ name: 'Costura', code: 'COST', description: '' })
  })

  it('isDraftDirty compara campo a campo', () => {
    expect(isDraftDirty(base, { ...base })).toBe(false)
    expect(isDraftDirty({ ...base, code: 'X' }, base)).toBe(true)
  })
})

describe('máquina', () => {
  const draft = { name: 'Reta 1', code: 'RT1', workCenterId: 'c1' }

  it('rascunho válido não tem erros', () => {
    expect(validateMachineDraft(draft)).toEqual({})
  })

  it('exige nome, código e centro; aplica limites e caracteres de controle', () => {
    expect(validateMachineDraft({ name: ' ', code: '', workCenterId: '' })).toEqual({
      name: 'required',
      code: 'required',
      workCenterId: 'reference_required',
    })
    expect(validateMachineDraft({ ...draft, name: 'n'.repeat(101) }).name).toBe('too_long')
    expect(validateMachineDraft({ ...draft, code: 'c'.repeat(31) }).code).toBe('too_long')
    expect(validateMachineDraft({ ...draft, code: 'R\tT' }).code).toBe('control_chars')
  })

  it('toMachineInput faz trim; draftFromMachine copia o centro', () => {
    expect(toMachineInput({ name: ' Reta ', code: ' RT1 ', workCenterId: 'c1' })).toEqual({
      name: 'Reta',
      code: 'RT1',
      workCenterId: 'c1',
    })
    expect(
      draftFromMachine({
        id: 'm',
        name: 'Reta 1',
        code: 'RT1',
        workCenterId: 'c1',
        workCenterCode: 'COST',
        status: 'active',
      }),
    ).toEqual(draft)
  })
})

describe('função', () => {
  it('nome obrigatório de até 100 caracteres', () => {
    expect(validateJobFunctionDraft({ name: 'Costureira' })).toEqual({})
    expect(validateJobFunctionDraft({ name: '  ' })).toEqual({ name: 'required' })
    expect(validateJobFunctionDraft({ name: 'n'.repeat(101) })).toEqual({ name: 'too_long' })
  })

  it('toJobFunctionInput faz trim; draftFromJobFunction copia o nome', () => {
    expect(toJobFunctionInput({ name: ' Costureira ' })).toEqual({ name: 'Costureira' })
    expect(draftFromJobFunction({ id: 'f', name: 'Costureira', status: 'active' })).toEqual({
      name: 'Costureira',
    })
  })
})

describe('colaborador', () => {
  const draft = { name: 'Maria Souza', jobFunctionId: 'f1', registrationCode: '' }

  it('matrícula é opcional; nome tem até 200 caracteres; função é obrigatória', () => {
    expect(validateEmployeeDraft(draft)).toEqual({})
    expect(validateEmployeeDraft({ ...draft, name: 'n'.repeat(200) })).toEqual({})
    expect(validateEmployeeDraft({ name: '', jobFunctionId: '', registrationCode: '' })).toEqual({
      name: 'required',
      jobFunctionId: 'reference_required',
    })
    expect(validateEmployeeDraft({ ...draft, name: 'n'.repeat(201) }).name).toBe('too_long')
  })

  it('valida a matrícula quando informada', () => {
    expect(validateEmployeeDraft({ ...draft, registrationCode: 'm'.repeat(31) })).toEqual({
      registrationCode: 'too_long',
    })
    expect(validateEmployeeDraft({ ...draft, registrationCode: 'M\n1' })).toEqual({
      registrationCode: 'control_chars',
    })
  })

  it('matrícula vazia vira null; draftFromEmployee usa texto vazio', () => {
    expect(toEmployeeInput({ ...draft, registrationCode: '  ' }).registrationCode).toBeNull()
    expect(toEmployeeInput({ ...draft, registrationCode: ' M-1 ' })).toEqual({
      name: 'Maria Souza',
      jobFunctionId: 'f1',
      registrationCode: 'M-1',
    })
    expect(
      draftFromEmployee({
        id: 'e',
        name: 'Maria Souza',
        jobFunctionId: 'f1',
        jobFunctionName: 'Costureira',
        registrationCode: null,
        status: 'active',
      }),
    ).toEqual(draft)
  })
})

describe('referenceOptions', () => {
  const items = [
    { id: 'b', code: 'B', status: 'active' as const },
    { id: 'a', code: 'A', status: 'active' as const },
    { id: 'x', code: 'X', status: 'inactive' as const },
    { id: 'c', code: 'C', status: 'inactive' as const },
  ]
  const key = (item: { code: string }) => item.code

  it('oferece só os ativos, ordenados', () => {
    expect(referenceOptions(items, null, key).map((option) => option.id)).toEqual(['a', 'b'])
  })

  it('mantém a referência atual inativa, marcada', () => {
    const options = referenceOptions(items, 'c', key)
    expect(options.map((option) => [option.id, option.inactive])).toEqual([
      ['a', false],
      ['b', false],
      ['c', true],
    ])
  })

  it('atual ausente do índice não gera opção', () => {
    expect(referenceOptions(items, 'zz', key).map((option) => option.id)).toEqual(['a', 'b'])
  })
})
