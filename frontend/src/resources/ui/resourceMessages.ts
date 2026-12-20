// Textos da área de recursos por operação e erro (contracts/ui-resources.md › Mensagens). Sem
// React. As mensagens nunca repetem valores digitados (nome e matrícula são dados pessoais).
import { isUncertain, type ResourceError } from '../domain/resourceError'

/** Onde a mensagem aparece no formulário. */
export type ResourceMessageField = 'name' | 'code' | 'registration' | 'reference' | 'general'

export interface ResourceMessage {
  readonly field: ResourceMessageField
  readonly text: string
  /** A escrita pode ter sido aplicada: conferir os dados, sem reenvio automático. */
  readonly uncertain: boolean
}

export type ResourceOperation =
  | 'query'
  | 'resource_query'
  | 'work_center_save'
  | 'machine_save'
  | 'job_function_save'
  | 'employee_save'
  | 'status'
  | 'rate_add'
  | 'rate_cancel'

export const RESOURCE_GONE = 'Este recurso não está disponível.'
export const NO_PERMISSION_AREA = 'Você não tem permissão para acessar esta área.'
export const SERVICE_UNAVAILABLE = 'O serviço está indisponível. Tente novamente em instantes.'
const QUERY_FAILED = 'Não foi possível carregar. Tente novamente.'
const SESSION = 'Não foi possível confirmar sua sessão. Envie novamente.'
const FORBIDDEN = 'Você não tem permissão para fazer isso.'
const VALIDATION = 'Confira os dados informados.'
const CONFLICT =
  'Não foi possível salvar por conflito com os dados atuais. Recarregue e tente de novo.'
const UNCERTAIN =
  'Não foi possível confirmar se a alteração foi salva. Recarregue para conferir antes de tentar de novo.'

const message = (text: string, field: ResourceMessageField = 'general', uncertain = false) => ({
  field,
  text,
  uncertain,
})

function queryMessage(error: ResourceError): ResourceMessage {
  switch (error.kind) {
    case 'forbidden':
      return message(NO_PERMISSION_AREA)
    case 'not_found':
      return message(RESOURCE_GONE)
    case 'unavailable':
      return message(SERVICE_UNAVAILABLE)
    default:
      return message(QUERY_FAILED)
  }
}

/** Escrita: o `reason` refinado só vale para a operação que o documenta. */
function writeMessage(
  error: ResourceError,
  reasons: Partial<Record<NonNullable<ResourceError['reason']>, ResourceMessage>> = {},
  /** `404` da referência (centro, função) numa escrita: mensagem junto ao campo. */
  notFound: ResourceMessage = message(RESOURCE_GONE),
): ResourceMessage {
  switch (error.kind) {
    case 'validation':
      return message(VALIDATION)
    case 'forbidden':
      return message(FORBIDDEN)
    case 'unauthorized':
      return message(SESSION)
    case 'unavailable':
      return message(SERVICE_UNAVAILABLE)
    case 'not_found':
      return notFound
    case 'conflict':
      return (error.reason && reasons[error.reason]) || message(CONFLICT)
    default:
      return message(UNCERTAIN, 'general', isUncertain(error))
  }
}

export function resourceErrorMessage(
  operation: ResourceOperation,
  error: ResourceError,
): ResourceMessage {
  switch (operation) {
    case 'query':
      return queryMessage(error)
    case 'resource_query':
      return error.kind === 'not_found' || error.kind === 'forbidden'
        ? message(RESOURCE_GONE)
        : queryMessage(error)
    case 'work_center_save':
      return writeMessage(error, {
        duplicate_code: message('Já existe um centro de trabalho com esse código.', 'code'),
      })
    case 'machine_save':
      return writeMessage(
        error,
        {
          duplicate_code: message('Já existe uma máquina com esse código.', 'code'),
          inactive_reference: message(
            'Esse centro de trabalho está inativo. Escolha um centro ativo.',
            'reference',
          ),
        },
        message('Esse centro de trabalho não está mais disponível.', 'reference'),
      )
    case 'job_function_save':
      return writeMessage(error, {
        duplicate_name: message('Já existe uma função com esse nome.', 'name'),
      })
    case 'employee_save':
      return writeMessage(
        error,
        {
          duplicate_registration_code: message(
            'Já existe um colaborador com essa matrícula.',
            'registration',
          ),
          inactive_reference: message(
            'Essa função está inativa. Escolha uma função ativa.',
            'reference',
          ),
        },
        message('Essa função não está mais disponível.', 'reference'),
      )
    case 'status':
      return writeMessage(error)
    case 'rate_add':
      return writeMessage(error, {
        rate_not_after_latest: message(
          'A nova taxa precisa começar depois do início da última taxa.',
        ),
        rate_before_today: message('A nova taxa não pode começar antes de hoje.'),
        inactive_resource: message('Recursos inativos não recebem taxas novas.'),
        idempotency_key_reused: message(
          'Este envio conflita com um anterior. Confira o histórico e envie de novo.',
        ),
      })
    case 'rate_cancel':
      return writeMessage(error, {
        rate_already_effective: message('Essa taxa já começou a valer e não pode ser cancelada.'),
      })
  }
}

export const RESOURCE_SUCCESS = {
  workCenterCreated: 'Centro de trabalho criado.',
  workCenterUpdated: 'Centro de trabalho atualizado.',
  workCenterInactivated: 'Centro de trabalho inativado.',
  workCenterReactivated: 'Centro de trabalho reativado.',
  machineCreated: 'Máquina criada.',
  machineUpdated: 'Máquina atualizada.',
  machineInactivated: 'Máquina inativada.',
  machineReactivated: 'Máquina reativada.',
  jobFunctionCreated: 'Função criada.',
  jobFunctionUpdated: 'Função atualizada.',
  jobFunctionInactivated: 'Função inativada.',
  jobFunctionReactivated: 'Função reativada.',
  employeeCreated: 'Colaborador criado.',
  employeeUpdated: 'Colaborador atualizado.',
  employeeInactivated: 'Colaborador inativado.',
  employeeReactivated: 'Colaborador reativado.',
  rateAdded: 'Taxa incluída.',
  rateCancelled: 'Taxa cancelada.',
} as const

/** Erros de campo dos formulários (domínio → texto). */
export const FIELD_ERRORS = {
  name: { required: 'Informe o nome.', too_long: 'Use no máximo 100 caracteres.' },
  code: {
    required: 'Informe o código.',
    too_long: 'Use no máximo 30 caracteres.',
    control_chars: 'O código não pode ter caracteres de controle.',
  },
  description: { too_long: 'Use no máximo 500 caracteres.' },
  workCenterId: { reference_required: 'Escolha o centro de trabalho.' },
} as const

/** Campos do colaborador (nome de até 200; matrícula opcional). */
export const EMPLOYEE_FIELD_ERRORS = {
  name: { required: 'Informe o nome.', too_long: 'Use no máximo 200 caracteres.' },
  jobFunctionId: { reference_required: 'Escolha a função.' },
  registrationCode: {
    too_long: 'Use no máximo 30 caracteres.',
    control_chars: 'A matrícula não pode ter caracteres de controle.',
  },
} as const

export interface StatusCopy {
  readonly title: string
  readonly text: string
  readonly button: string
}

/** Confirmação de mudança de estado: texto de consequências por recurso (FR-007). */
export const WORK_CENTER_STATUS_COPY: Record<'active' | 'inactive', StatusCopy> = {
  inactive: {
    title: 'Inativar centro de trabalho?',
    text: 'O centro continua consultável, mas não receberá taxas novas nem poderá ser escolhido para novas máquinas. As máquinas e as taxas existentes não mudam.',
    button: 'Inativar',
  },
  active: {
    title: 'Reativar centro de trabalho?',
    text: 'O centro volta a receber taxas novas e a ser escolhido para máquinas.',
    button: 'Reativar',
  },
}

export const MACHINE_STATUS_COPY: Record<'active' | 'inactive', StatusCopy> = {
  inactive: {
    title: 'Inativar máquina?',
    text: 'A máquina continua consultável, mas não receberá taxas novas. As taxas existentes não mudam.',
    button: 'Inativar',
  },
  active: {
    title: 'Reativar máquina?',
    text: 'A máquina volta a receber taxas novas.',
    button: 'Reativar',
  },
}

export const JOB_FUNCTION_STATUS_COPY: Record<'active' | 'inactive', StatusCopy> = {
  inactive: {
    title: 'Inativar função?',
    text: 'A função não poderá ser escolhida para novos colaboradores. Os colaboradores que já a têm não mudam.',
    button: 'Inativar',
  },
  active: {
    title: 'Reativar função?',
    text: 'A função volta a poder ser escolhida para colaboradores.',
    button: 'Reativar',
  },
}

export const EMPLOYEE_STATUS_COPY: Record<'active' | 'inactive', StatusCopy> = {
  inactive: {
    title: 'Inativar colaborador?',
    text: 'O colaborador continua consultável, mas fica marcado como inativo.',
    button: 'Inativar',
  },
  active: {
    title: 'Reativar colaborador?',
    text: 'O colaborador volta a ficar ativo.',
    button: 'Reativar',
  },
}

export const NEEDS_FUNCTIONS_READ =
  'Você precisa de permissão para consultar funções para cadastrar colaboradores.'
export const NEEDS_ACTIVE_CENTER =
  'Cadastre ou reative um centro de trabalho antes de criar máquinas.'
export const NEEDS_ACTIVE_FUNCTION = 'Cadastre ou reative uma função antes de criar colaboradores.'
export const INDEX_TRUNCATED =
  'Mostrando as primeiras 1.000 opções: há mais itens do que o limite carregado.'

/** Erros de campo do formulário de taxa (domínio → texto). */
export const RATE_FIELD_ERRORS = {
  value: {
    required: 'Informe o valor.',
    negative: 'O valor não pode ser negativo.',
    invalid: 'Use apenas números, com vírgula para os centavos.',
    too_many_decimals: 'Use no máximo seis casas decimais.',
    too_large: 'O valor máximo é 999.999.999,999999.',
    ambiguous_dot: 'Use vírgula para as casas decimais.',
  },
  date: {
    required: 'Informe a data de início.',
    invalid: 'Data inválida.',
    out_of_range: 'Use uma data entre 01/01/2000 e 31/12/9999.',
  },
} as const

export const MACHINE_RATE_FIELDS = {
  depreciation: 'Depreciação (R$ por hora)',
  energy: 'Energia (R$ por hora)',
  maintenance: 'Manutenção (R$ por hora)',
} as const

export const RATE_UTC_NOTE = 'As datas de vigência seguem o calendário UTC.'
export const RATES_LOADING = 'Carregando taxas…'
export const RATES_EMPTY = 'Nenhuma taxa registrada.'
export const RATES_TRUNCATED =
  'Mostrando as primeiras 1.000 taxas: há mais taxas do que o limite carregado.'
export const NO_EFFECTIVE_RATE = 'Sem taxa vigente'
export const INACTIVE_OWNER_RATE: Record<'work_center' | 'machine', string> = {
  work_center: 'Centros inativos não recebem taxas novas.',
  machine: 'Máquinas inativas não recebem taxas novas.',
}
