'use client'

import { useCallback, useState, type FormEvent } from 'react'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import { isAmbiguous } from '../../shared/application/gatewayThunk'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from '../../content/ui/contentStyles'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import { DataTable, type Column } from '../../shared/ui/DataTable'
import { Field } from '../../shared/ui/Field'
import { LoadFailure, Loading } from '../../shared/ui/ScreenStates'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadDomains, registerDomain, removeDomain } from '../application/settingsThunks'
import {
  MAX_DOMAINS,
  normalizeHostname,
  validateHostname,
  type Domain,
  type HostnameCheck,
} from '../domain/domain'
import type { StorefrontError } from '../domain/publication'
import { selectDomains, selectStoreTimeZone } from '../state/storefrontSelectors'
import { DOMAIN_REASONS, storefrontText } from './storefrontContentMessages'

const ONLY_HOSTNAME =
  'Informe só o domínio, como loja.exemplo.com.br (sem https://, caminho ou porta).'

const HOSTNAME_ERRORS: Record<Exclude<HostnameCheck, 'ok'>, string> = {
  required: 'Informe o domínio.',
  has_scheme_path_or_port: ONLY_HOSTNAME,
  ip_or_localhost: 'Endereços IP e localhost não são aceitos.',
  wildcard: ONLY_HOSTNAME,
  invalid: ONLY_HOSTNAME,
}

const UNCONFIRMED =
  'Não foi possível confirmar o cadastro. Confira a lista antes de tentar de novo.'

export function DomainList({ canManage }: { canManage: boolean }) {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadDomains()), [dispatch])
  const { loading, error, waiting, reload } = useLoad<StorefrontError>(load)
  const domains = useAppSelector(selectDomains).items
  const timeZone = useAppSelector(selectStoreTimeZone)
  const [removing, setRemoving] = useState<Domain | null>(null)
  const remove = useAction<StorefrontError>()

  const columns: Column<Domain>[] = [
    { label: 'Domínio', cell: (row) => <span className="wrap-anywhere">{row.hostname}</span> },
    {
      label: 'Situação',
      cell: (row) => (row.status === 'verified' ? 'Verificado' : 'Aguardando verificação'),
    },
    {
      label: 'Cadastrado em',
      cell: (row) => formatStoreUnix(row.createdAt, timeZone),
    },
  ]
  if (canManage) {
    columns.push({
      label: 'Ações',
      cell: (row) => (
        <button
          type="button"
          className={buttonClass({ size: 'sm' })}
          aria-label={`Remover ${row.hostname}`}
          onClick={() => {
            remove.clear()
            setRemoving(row)
          }}
        >
          Remover
        </button>
      ),
    })
  }

  return (
    <section className={BLOCK_CLASS} aria-label="Domínios">
      <h2 className={SECTION_TITLE_CLASS}>
        {loading || error ? 'Domínios' : `Domínios (${domains.length} de ${MAX_DOMAINS})`}
      </h2>
      <p className={fieldHintClass}>
        Um domínio aguardando verificação não abre a loja. A verificação ainda não está disponível.
      </p>
      {loading && <Loading />}
      {error && (
        <LoadFailure
          message={storefrontText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && (
        <>
          {domains.length === 0 ? (
            <p className={fieldHintClass}>Nenhum domínio cadastrado.</p>
          ) : (
            <DataTable label="Domínios" columns={columns} rows={domains} rowKey={(row) => row.id} />
          )}
          {canManage && <DomainForm full={domains.length >= MAX_DOMAINS} />}
        </>
      )}
      {removing && (
        <ConfirmActionDialog
          title={`Remover ${removing.hostname}?`}
          description="O domínio deixa de estar cadastrado nesta loja."
          confirmLabel="Remover"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            const result = await remove.run(() => dispatch(removeDomain({ id: removing.id })))
            if (result.ok) {
              setRemoving(null)
              return null
            }
            return result.error ? storefrontText(result.error, DOMAIN_REASONS) : null
          }}
        />
      )}
    </section>
  )
}

function DomainForm({ full }: { full: boolean }) {
  const dispatch = useAppDispatch()
  const [hostname, setHostname] = useState('')
  const [fieldError, setFieldError] = useState<string>()
  const [notice, setNotice] = useState<string | null>(null)
  const action = useAction<StorefrontError>()
  useUnsavedChanges(hostname.trim() !== '')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (full || action.blocked) return
    const check = validateHostname(hostname)
    setNotice(null)
    setFieldError(check === 'ok' ? undefined : HOSTNAME_ERRORS[check])
    if (check !== 'ok') return
    const result = await action.run(() =>
      dispatch(registerDomain({ hostname: normalizeHostname(hostname) })),
    )
    if (result.ok) setHostname('')
    else if (result.error && isAmbiguous(result.error)) setNotice(UNCONFIRMED)
  }

  // O `422` é sobre o que foi digitado: aparece no campo (US6/AC3).
  const refused = action.error?.kind === 'validation'
  const message =
    notice ??
    (action.error && !refused ? storefrontText(action.error, DOMAIN_REASONS, action.waiting) : null)

  return (
    <form className="flex flex-col gap-3" noValidate onSubmit={(event) => void submit(event)}>
      <Field
        label="Domínio"
        inputMode="url"
        value={hostname}
        onChange={(value) => {
          setHostname(value)
          action.clear()
        }}
        error={fieldError ?? (refused ? 'Domínio inválido ou limite atingido.' : undefined)}
        disabled={full}
      />
      {message && (
        <p className={formErrorClass} role="alert">
          {message}
        </p>
      )}
      <button
        type="submit"
        className={`${buttonClass({ variant: 'primary' })} self-start`}
        disabled={full || action.blocked}
        aria-busy={action.busy || undefined}
      >
        Cadastrar domínio
      </button>
      {full && <p className={fieldHintClass}>A loja aceita no máximo 5 domínios.</p>}
    </form>
  )
}
