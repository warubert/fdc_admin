'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { selectActiveMembership, selectIsSwitchingTenant } from '../../identity/state/selectors'
import { AccessDenied } from '../../identity/ui/Notices'
import { useAppSelector } from '../../store/hooks'
import { firstVisibleSection } from '../domain/resourceAreas'

/** `/recursos`: leva à primeira entrada permitida; sem nenhuma, informa a falta de permissão. */
export function ResourcesIndexScreen() {
  const router = useRouter()
  const membership = useAppSelector(selectActiveMembership)
  const switching = useAppSelector(selectIsSwitchingTenant)
  const first = membership ? firstVisibleSection(membership) : null
  const target = first?.href ?? null

  useEffect(() => {
    if (!switching && target) router.replace(target)
  }, [switching, target, router])

  if (!target) return <AccessDenied />
  return null
}
