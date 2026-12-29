'use client'

import { useCallback, useState } from 'react'
import { ConfirmActionDialog } from '../../content/ui/ConfirmActionDialog'
import { BLOCK_CLASS, SECTION_TITLE_CLASS } from '../../content/ui/contentStyles'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { useUnsavedChanges } from '../../identity/ui/unsavedChangesContext'
import { SelectField } from '../../shared/ui/Field'
import { ReadFields } from '../../shared/ui/ReadFields'
import { LoadFailure, Loading, ScreenHeader } from '../../shared/ui/ScreenStates'
import { buttonClass, fieldHintClass, formErrorClass } from '../../shared/ui/styles'
import { useAction } from '../../shared/ui/useAction'
import { useLoad } from '../../shared/ui/useLoad'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadStorefrontSettings, saveStorefrontSettings } from '../application/settingsThunks'
import type { StorefrontError } from '../domain/publication'
import { timeZoneLabel, timeZoneOptions, type StorefrontSettings } from '../domain/settings'
import {
  selectCanManageStorefrontSettings,
  selectCanReadStorefront,
  selectStorefrontSettings,
} from '../state/storefrontSelectors'
import { DomainList } from './DomainList'
import { storefrontText } from './storefrontContentMessages'

/** `/vitrine/configuracoes`: situação da vitrine, fuso e domínios. */
export function SettingsScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const load = useCallback(() => dispatch(loadStorefrontSettings()), [dispatch])
  const { loading, error, waiting, reload } = useLoad<StorefrontError>(load)
  const settings = useAppSelector(selectStorefrontSettings).data
  const canManage = useAppSelector(selectCanManageStorefrontSettings)

  return (
    <section>
      <ScreenHeader title="Configurações" />
      {loading && <Loading />}
      {error && (
        <LoadFailure
          message={storefrontText(error, {}, waiting)}
          disabled={waiting > 0}
          onRetry={reload}
        />
      )}
      {!loading && !error && settings && (
        <>
          <PublicSettings settings={settings} canManage={canManage} />
          <DomainList canManage={canManage} />
        </>
      )}
    </section>
  )
}

function PublicSettings({
  settings,
  canManage,
}: {
  settings: StorefrontSettings
  canManage: boolean
}) {
  const dispatch = useAppDispatch()
  const action = useAction<StorefrontError>()
  const [chosen, setChosen] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const zone = chosen ?? settings.timezone
  const dirty = zone !== settings.timezone
  useUnsavedChanges(dirty)
  const open = settings.isOpen

  async function saveZone() {
    const result = await action.run(() =>
      dispatch(saveStorefrontSettings({ isOpen: settings.isOpen, timezone: zone })),
    )
    if (result.ok) setChosen(null)
  }

  return (
    <section className={BLOCK_CLASS} aria-label="Vitrine">
      <h2 className={SECTION_TITLE_CLASS}>Vitrine</h2>
      <ReadFields
        fields={[
          ['Endereço público', settings.publicSlug],
          ['Situação', open ? 'Aberta' : 'Fechada'],
          ['Moeda', 'Real (BRL)'],
          ...(canManage ? [] : [['Fuso horário', timeZoneLabel(settings.timezone)] as const]),
        ]}
      />
      <p className={fieldHintClass}>O endereço público não pode ser alterado.</p>
      {canManage && (
        <>
          <button
            type="button"
            className={`${buttonClass()} self-start`}
            disabled={action.blocked}
            onClick={() => {
              action.clear()
              setConfirming(true)
            }}
          >
            {open ? 'Fechar a vitrine' : 'Abrir a vitrine'}
          </button>
          <SelectField
            label="Fuso horário"
            value={zone}
            options={timeZoneOptions(settings.timezone).map(({ id, label }) => ({
              value: id,
              label,
            }))}
            onChange={setChosen}
          />
          {!confirming && action.error && (
            <p className={formErrorClass} role="alert">
              {storefrontText(action.error, {}, action.waiting)}
            </p>
          )}
          <button
            type="button"
            className={`${buttonClass({ variant: 'primary' })} self-start`}
            disabled={!dirty || action.blocked}
            aria-busy={action.busy || undefined}
            onClick={() => void saveZone()}
          >
            Salvar fuso
          </button>
        </>
      )}
      {confirming && (
        <ConfirmActionDialog
          title={open ? 'Fechar a vitrine?' : 'Abrir a vitrine?'}
          description={
            open
              ? 'A loja deixa de aparecer para os clientes.'
              : 'Os produtos publicados ficam visíveis para qualquer pessoa.'
          }
          confirmLabel={open ? 'Fechar' : 'Abrir'}
          danger={open}
          onClose={() => {
            setConfirming(false)
            action.clear()
          }}
          onConfirm={async () => {
            const result = await action.run(() =>
              dispatch(saveStorefrontSettings({ isOpen: !open, timezone: settings.timezone })),
            )
            if (result.ok) {
              setConfirming(false)
              return null
            }
            return result.error ? storefrontText(result.error) : null
          }}
        />
      )}
    </section>
  )
}
