'use client'

import Link from 'next/link'
import { useCallback } from 'react'
import { selectTenantContextVersion } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { SelectField } from '../../shared/ui/Field'
import { ResourceList } from '../../shared/ui/ResourceList'
import { useListAddress } from '../../shared/ui/useListAddress'
import { useLoad } from '../../shared/ui/useLoad'
import {
  selectCanManageContent,
  selectCanReadStorefront,
} from '../../storefront/state/storefrontSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadBanners } from '../application/bannerThunks'
import { CONTENT_PAGE_SIZE } from '../application/pageThunks'
import { PLACEMENT_LABELS, type BannerPlacement } from '../domain/banner'
import type { ContentError } from '../domain/contentError'
import type { PublicationStatus } from '../domain/publication'
import { selectBanners } from '../state/contentSelectors'
import { contentErrorText } from './contentMessages'
import { bannerPath, BANNERS_PATH, NEW_BANNER_PATH } from './contentRoute'
import { FILTERS_CLASS, MESSAGE_LINK_CLASS } from './contentStyles'
import { STATUS_LABELS, STATUS_OPTIONS } from './statusLabels'

const PLACEMENT_OPTIONS = [
  { value: '', label: 'Todas' },
  ...Object.entries(PLACEMENT_LABELS).map(([value, label]) => ({ value, label })),
]

export function BannersScreen() {
  const canRead = useAppSelector(selectCanReadStorefront)
  const contextVersion = useAppSelector(selectTenantContextVersion)
  if (!canRead) return <AccessDenied />
  return <Content key={contextVersion} />
}

function Content() {
  const dispatch = useAppDispatch()
  const canManage = useAppSelector(selectCanManageContent)
  const address = useListAddress(BANNERS_PATH, {
    situacao: ['draft', 'published', 'scheduled'],
    posicao: Object.keys(PLACEMENT_LABELS),
  })
  const status = (address.values.situacao || undefined) as PublicationStatus | undefined
  const placement = (address.values.posicao || undefined) as BannerPlacement | undefined
  const load = useCallback(
    () => dispatch(loadBanners({ status, placement, page: address.page })),
    [dispatch, status, placement, address.page],
  )
  const { loading, error, waiting, reload } = useLoad<ContentError>(load)
  const items = useAppSelector(selectBanners).items

  return (
    <ResourceList
      title="Banners"
      create={canManage ? { href: NEW_BANNER_PATH, label: 'Novo banner' } : undefined}
      filters={
        <div className={FILTERS_CLASS}>
          <SelectField
            label="Situação"
            value={address.values.situacao}
            options={STATUS_OPTIONS}
            onChange={(situacao) => address.setFilter({ situacao })}
          />
          <SelectField
            label="Posição"
            value={address.values.posicao}
            options={PLACEMENT_OPTIONS}
            onChange={(posicao) => address.setFilter({ posicao })}
          />
        </div>
      }
      loading={loading}
      error={error && contentErrorText(error, {}, waiting)}
      retryDisabled={waiting > 0}
      onRetry={reload}
      emptyText={status || placement ? 'Nenhum banner com esses filtros.' : 'Nenhum banner ainda.'}
      items={items}
      rowKey={(banner) => banner.id}
      columns={[
        {
          label: 'Título',
          cell: (banner) => (
            <Link href={bannerPath(banner.id)} className={MESSAGE_LINK_CLASS}>
              {banner.draft.title}
            </Link>
          ),
        },
        { label: 'Posição', cell: (banner) => PLACEMENT_LABELS[banner.placement] },
        { label: 'Ordem', cell: (banner) => banner.sortOrder },
        { label: 'Imagem', cell: (banner) => (banner.hasImage ? 'Sim' : 'Não') },
        { label: 'Situação', cell: (banner) => STATUS_LABELS[banner.status] },
        { label: 'No ar', cell: (banner) => (banner.isLive ? 'No ar' : 'Fora do ar') },
      ]}
      page={address.page}
      pageSize={CONTENT_PAGE_SIZE}
      onPage={address.setPage}
    />
  )
}
