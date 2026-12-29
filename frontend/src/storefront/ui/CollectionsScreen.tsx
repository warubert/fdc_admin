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
import { FILTERS_CLASS, MESSAGE_LINK_CLASS } from '../../content/ui/contentStyles'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { COLLECTIONS_PAGE_SIZE, loadCollections } from '../application/collectionThunks'
import type { CollectionStatus } from '../domain/collection'
import type { StorefrontError } from '../domain/publication'
import {
  selectCanManageContent,
  selectCanReadStorefront,
  selectCollections,
  selectStoreTimeZone,
} from '../state/storefrontSelectors'
import { storefrontText } from './storefrontContentMessages'
import { collectionPath, COLLECTIONS_PATH, NEW_COLLECTION_PATH } from './storefrontRoute'

const COLLECTION_STATUS_LABELS: Record<CollectionStatus, string> = {
  draft: 'Rascunho',
  published: 'Publicada',
}

export function CollectionsScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const timeZone = useAppSelector(selectStoreTimeZone)
  const address = useListAddress(COLLECTIONS_PATH, { situacao: ['draft', 'published'] })
  const status = (address.values.situacao || undefined) as CollectionStatus | undefined
  const load = useCallback(
    () => dispatch(loadCollections({ status, page: address.page })),
    [dispatch, status, address.page],
  )
  const { loading, error, waiting, reload } = useLoad<StorefrontError>(load)
  const items = useAppSelector(selectCollections).items

  return (
    <ResourceList
      title="Coleções"
      create={canManage ? { href: NEW_COLLECTION_PATH, label: 'Nova coleção' } : undefined}
      filters={
        <div className={FILTERS_CLASS}>
          <SelectField
            label="Situação"
            value={address.values.situacao}
            options={[
              { value: '', label: 'Todas' },
              { value: 'draft', label: 'Rascunho' },
              { value: 'published', label: 'Publicada' },
            ]}
            onChange={(situacao) => address.setFilter({ situacao })}
          />
        </div>
      }
      loading={loading}
      error={error && storefrontText(error, {}, waiting)}
      retryDisabled={waiting > 0}
      onRetry={reload}
      emptyText={status ? 'Nenhuma coleção com essa situação.' : 'Nenhuma coleção ainda.'}
      items={items}
      rowKey={(item) => item.id}
      columns={[
        {
          label: 'Nome',
          cell: (item) => (
            <Link href={collectionPath(item.id)} className={MESSAGE_LINK_CLASS}>
              {item.name}
            </Link>
          ),
        },
        { label: 'Endereço', cell: (item) => `/${item.slug}` },
        { label: 'Produtos', cell: (item) => item.productCount },
        { label: 'Situação', cell: (item) => COLLECTION_STATUS_LABELS[item.status] },
        { label: 'Atualizada em', cell: (item) => formatStoreUnix(item.updatedAt, timeZone) },
      ]}
      page={address.page}
      pageSize={COLLECTIONS_PAGE_SIZE}
      onPage={address.setPage}
    />
  )
}
