'use client'

import { useEffect, useState } from 'react'
import { loadMaterialUnits } from '../../engineering/application/referenceThunks'
import { useAppDispatch } from '../../store/hooks'
import { outcomeOf } from './outcome'

type Units =
  { status: 'failed'; materialId: string } | { status: 'ready'; materialId: string; list: string[] }

/** Unidades do material escolhido (a base e as conversões), em estado local. */
export function useMaterialUnits(materialId: string) {
  const dispatch = useAppDispatch()
  const [units, setUnits] = useState<Units | null>(null)
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    if (materialId === '') return
    let active = true
    void dispatch(loadMaterialUnits({ materialId })).then((result) => {
      if (!active) return
      const outcome = outcomeOf<string[]>(result)
      if (outcome.kind === 'discarded') return
      setUnits(
        outcome.kind === 'failed'
          ? { status: 'failed', materialId }
          : { status: 'ready', materialId, list: outcome.value },
      )
    })
    return () => {
      active = false
    }
  }, [materialId, reloads, dispatch])

  const current = materialId !== '' && units?.materialId === materialId ? units : null
  return {
    allowed: current?.status === 'ready' ? current.list : null,
    loading: materialId !== '' && current === null,
    failed: current?.status === 'failed',
    retry: () => {
      setUnits(null)
      setReloads((count) => count + 1)
    },
  }
}
