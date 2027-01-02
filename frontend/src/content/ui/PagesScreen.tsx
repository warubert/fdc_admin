'use client'

import Link from 'next/link'
import { useCallback } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { formatStoreUnix } from '../../shared/domain/storeTime'
import { SelectField } from '../../shared/ui/Field'
import { ResourceList } from '../../shared/ui/ResourceList'
import { useListAddress } from '../../shared/ui/useListAddress'
import { useLoad } from '../../shared/ui/useLoad'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectStoreTimeZone,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { CONTENT_PAGE_SIZE, loadPages } from '../application/pageThunks'
import type { ContentError } from '../domain/contentError'
import { pagePlacement } from '../domain/page'
import type { PublicationStatus } from '../domain/publication'
import { selectPages } from '../state/contentSelectors'
import { contentErrorText } from './contentMessages'
import { NEW_PAGE_PATH, pagePath, PAGES_PATH } from './contentRoute'
import { FILTERS_CLASS, MESSAGE_LINK_CLASS } from './contentStyles'
import { STATUS_LABELS, STATUS_OPTIONS } from './statusLabels'

const PLACEMENT_LABELS = { menu: 'Menu', footer: 'Rodapé', none: '—' } as const

export function PagesScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const address = useListAddress(PAGES_PATH, {
    situacao: ['draft', 'published', 'scheduled'],
  })
  const status = (address.values.situacao || undefined) as PublicationStatus | undefined
  const load = useCallback(
    () => dispatch(loadPages({ status, page: address.page })),
    [dispatch, status, address.page],
  )
  const { loading, error, waiting, reload } = useLoad<ContentError>(load)
  const items = useAppSelector(selectPages).items

  return (
    <ResourceList
      title="Páginas"
      create={canManage ? { href: NEW_PAGE_PATH, label: 'Nova página' } : undefined}
      filters={
        <div className={FILTERS_CLASS}>
          <SelectField
            label="Situação"
            value={address.values.situacao}
            options={STATUS_OPTIONS}
            onChange={(situacao) => address.setFilter({ situacao })}
          />
        </div>
      }
      loading={loading}
      error={error && contentErrorText(error, {}, waiting)}
      retryDisabled={waiting > 0}
      onRetry={reload}
      emptyText={status ? 'Nenhuma página com essa situação.' : 'Nenhuma página ainda.'}
      items={items}
      rowKey={(page) => page.id}
      columns={[
        {
          label: 'Título',
          cell: (page) => (
            <Link href={pagePath(page.id)} className={MESSAGE_LINK_CLASS}>
              {page.draft.title}
            </Link>
          ),
        },
        { label: 'Endereço', cell: (page) => `/${page.slug}` },
        { label: 'Situação', cell: (page) => STATUS_LABELS[page.status] },
        { label: 'No ar', cell: (page) => (page.isLive ? 'No ar' : 'Fora do ar') },
        { label: 'Aparece em', cell: (page) => PLACEMENT_LABELS[pagePlacement(page) ?? 'none'] },
        { label: 'Atualizada em', cell: (page) => formatStoreUnix(page.updatedAt, timeZone) },
      ]}
      page={address.page}
      pageSize={CONTENT_PAGE_SIZE}
      onPage={address.setPage}
    />
  )
}
