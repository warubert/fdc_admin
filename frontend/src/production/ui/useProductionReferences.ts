'use client'

import { useEffect } from 'react'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../../engineering/application/referenceThunks'
import { selectReferenceLookup } from '../../engineering/state/specificationSelectors'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { selectCanReadResources } from '../../resources/state/resourceSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'

/** Rótulos neutros quando o nome não está disponível (ids nunca aparecem — research R11). */
export const MATERIAL_UNAVAILABLE = 'Material indisponível'
export const WORK_CENTER_UNAVAILABLE = 'Centro indisponível'
export const MACHINE_UNAVAILABLE = 'Máquina indisponível'

/**
 * Nomes de materiais, centros e máquinas (research R11): os índices da engenharia só são
 * consultados com a permissão de leitura correspondente. `ready` indica que a página já pode
 * consultar (ordem carregada, sem troca de loja).
 */
export function useProductionReferences(ready: boolean) {
  const dispatch = useAppDispatch()
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const canReadResources = useAppSelector(selectCanReadResources)
  useEffect(() => {
    if (!ready || !canReadMaterials) return
    void dispatch(loadMaterialReferences())
  }, [ready, canReadMaterials, dispatch])
  useEffect(() => {
    if (!ready || !canReadResources) return
    void dispatch(loadWorkCenterReferences())
    void dispatch(loadMachineReferences())
  }, [ready, canReadResources, dispatch])
  const lookup = useAppSelector(selectReferenceLookup)
  return {
    lookup,
    materialName: (id: string) => lookup.materials.get(id)?.text ?? MATERIAL_UNAVAILABLE,
    workCenterName: (id: string) => lookup.workCenters.get(id)?.text ?? WORK_CENTER_UNAVAILABLE,
    machineName: (id: string | null) =>
      id === null ? 'Sem máquina' : (lookup.machines.get(id)?.text ?? MACHINE_UNAVAILABLE),
  }
}
