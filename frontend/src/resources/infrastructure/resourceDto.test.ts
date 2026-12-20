import { describe, expect, it } from 'vitest'
import { toEmployee, toJobFunction, toList, toMachine, toWorkCenter } from './resourceDto'

const ID = '11111111-1111-4111-8111-111111111111'
const CENTER = '22222222-2222-4222-8222-222222222222'
const stamps = { created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z' }

const workCenterDto = {
  id: ID,
  name: 'Costura',
  code: 'COST',
  description: 'Linha de costura',
  status: 'active',
  ...stamps,
}
const machineDto = {
  id: ID,
  name: 'Reta 1',
  code: 'RT1',
  work_center_id: CENTER,
  work_center_code: 'COST',
  status: 'inactive',
  ...stamps,
}
const jobFunctionDto = { id: ID, name: 'Costureira', status: 'active', ...stamps }
const employeeDto = {
  id: ID,
  name: 'Maria Souza',
  job_function_id: CENTER,
  job_function_name: 'Costureira',
  registration_code: 'M-001',
  status: 'active',
  ...stamps,
}

describe('toWorkCenter', () => {
  it('converte para camelCase', () => {
    expect(toWorkCenter(workCenterDto)).toEqual({
      id: ID,
      name: 'Costura',
      code: 'COST',
      description: 'Linha de costura',
      status: 'active',
    })
  })

  it('aceita descrição nula', () => {
    expect(toWorkCenter({ ...workCenterDto, description: null })?.description).toBeNull()
  })

  it.each([
    ['estado desconhecido', { status: 'archived' }],
    ['id ausente', { id: undefined }],
    ['nome com tipo errado', { name: 3 }],
    ['código ausente', { code: undefined }],
    ['descrição ausente', { description: undefined }],
    ['descrição com tipo errado', { description: 7 }],
  ])('%s → null', (_, patch) => {
    expect(toWorkCenter({ ...workCenterDto, ...patch })).toBeNull()
  })

  it('valor que não é objeto → null', () => {
    expect(toWorkCenter(null)).toBeNull()
    expect(toWorkCenter('x')).toBeNull()
  })
})

describe('toMachine', () => {
  it('converte com o código do centro', () => {
    expect(toMachine(machineDto)).toEqual({
      id: ID,
      name: 'Reta 1',
      code: 'RT1',
      workCenterId: CENTER,
      workCenterCode: 'COST',
      status: 'inactive',
    })
  })

  it.each([
    ['sem código do centro', { work_center_code: undefined }],
    ['sem centro', { work_center_id: undefined }],
    ['estado desconhecido', { status: 'x' }],
  ])('%s → null', (_, patch) => {
    expect(toMachine({ ...machineDto, ...patch })).toBeNull()
  })
})

describe('toJobFunction', () => {
  it('converte', () => {
    expect(toJobFunction(jobFunctionDto)).toEqual({ id: ID, name: 'Costureira', status: 'active' })
  })
  it('nome ausente → null', () => {
    expect(toJobFunction({ ...jobFunctionDto, name: undefined })).toBeNull()
  })
})

describe('toEmployee', () => {
  it('converte com função e matrícula', () => {
    expect(toEmployee(employeeDto)).toEqual({
      id: ID,
      name: 'Maria Souza',
      jobFunctionId: CENTER,
      jobFunctionName: 'Costureira',
      registrationCode: 'M-001',
      status: 'active',
    })
  })

  it('aceita matrícula nula', () => {
    expect(toEmployee({ ...employeeDto, registration_code: null })?.registrationCode).toBeNull()
  })

  it.each([
    ['matrícula ausente', { registration_code: undefined }],
    ['matrícula com tipo errado', { registration_code: 1 }],
    ['nome da função ausente', { job_function_name: undefined }],
    ['estado desconhecido', { status: 'x' }],
  ])('%s → null', (_, patch) => {
    expect(toEmployee({ ...employeeDto, ...patch })).toBeNull()
  })
})

describe('toList', () => {
  it('converte todos os itens', () => {
    expect(toList([jobFunctionDto, jobFunctionDto], toJobFunction)).toHaveLength(2)
  })
  it('um item inválido invalida a lista; não-lista → null', () => {
    expect(toList([jobFunctionDto, { id: 1 }], toJobFunction)).toBeNull()
    expect(toList({}, toJobFunction)).toBeNull()
  })
})
