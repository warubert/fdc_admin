'use client'

import { useEffect, type RefObject } from 'react'
import {
  loadMachineReferences,
  loadMaterialReferences,
  loadWorkCenterReferences,
} from '../../engineering/application/referenceThunks'
import { selectReferenceLookup } from '../../engineering/state/specificationSelectors'
import { selectCanReadMaterials } from '../../materials/state/materialSelectors'
import { selectCanReadResources } from '../../resources/state/resourceSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'

/**
 * Nomes de materiais, centros e máquinas da composição (research R7): os índices da engenharia
 * só são consultados com a permissão de leitura correspondente; sem nome, a tela mostra o id
 * abreviado. `ready` indica que a página já pode consultar (variante localizada, sem bloqueio).
 */
export function useCostReferences(ready: boolean, leftRef: RefObject<boolean>) {
  const dispatch = useAppDispatch()
  const canReadMaterials = useAppSelector(selectCanReadMaterials)
  const canReadResources = useAppSelector(selectCanReadResources)
  useEffect(() => {
    if (!ready || leftRef.current || !canReadMaterials) return
    void dispatch(loadMaterialReferences())
  }, [ready, canReadMaterials, dispatch, leftRef])
  useEffect(() => {
    if (!ready || leftRef.current || !canReadResources) return
    void dispatch(loadWorkCenterReferences())
    void dispatch(loadMachineReferences())
  }, [ready, canReadResources, dispatch, leftRef])
  return useAppSelector(selectReferenceLookup)
}
