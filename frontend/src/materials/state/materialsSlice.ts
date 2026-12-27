import { createSlice, type Draft } from '@reduxjs/toolkit'
import type { CatalogError } from '../../catalog/domain/category'
import { removeEntityPhoto, uploadEntityPhoto } from '../../media/application/entityPhotoThunks'
import type { EntityPhoto } from '../../media/domain/entityPhoto'
import { sessionEnded, tenantContextReset } from '../../identity/state/events'
import {
  changeMaterialStatus,
  createMaterial,
  enableConversion,
  loadMaterial,
  loadMaterialPage,
  loadMaterialUnits,
  removeConversion,
  updateMaterial,
} from '../application/materialThunks'
import type { Material, MaterialDetails, MaterialStatus } from '../domain/material'
import type { Unit } from '../domain/unit'

type LoadStatus = 'idle' | 'loading' | 'ready' | 'failed'

/** data-model.md → slice `materials`. Dados da loja ativa, só em memória. */
export interface MaterialsState {
  units: {
    status: LoadStatus
    items: Unit[]
    error: CatalogError | null
    requestId: string | null
  }
  page: {
    status: LoadStatus
    /** Página pedida (vem do endereço). */
    number: number
    filter: MaterialStatus | null
    items: Material[]
    error: CatalogError | null
    requestId: string | null
    /** Após trocar de loja, até a tela voltar o endereço para a página 1 sem filtro. */
    firstPageRequired: boolean
  }
  current: {
    id: string | null
    status: LoadStatus
    details: MaterialDetails | null
    error: CatalogError | null
    requestId: string | null
  }
  /** Após trocar de loja, a página do material volta a `/materiais`. */
  listRequired: boolean
  /** Aviso exibido uma única vez na página do material criado. */
  notice: { materialId: string; kind: 'created' } | null
}

export const initialMaterialsState: MaterialsState = {
  units: { status: 'idle', items: [], error: null, requestId: null },
  page: {
    status: 'idle',
    number: 1,
    filter: null,
    items: [],
    error: null,
    requestId: null,
    firstPageRequired: false,
  },
  current: { id: null, status: 'idle', details: null, error: null, requestId: null },
  listRequired: false,
  notice: null,
}

const asDraft = <T>(value: T) => value as Draft<T>

/** Substitui o material aberto (e o item da página) pelo estado devolvido pelo servidor. */
function applyDetails(state: Draft<MaterialsState>, details: MaterialDetails) {
  if (state.current.id === details.material.id) state.current.details = asDraft(details)
  const index = state.page.items.findIndex((item) => item.id === details.material.id)
  if (index >= 0) state.page.items[index] = asDraft(details.material)
}

/** Aplica a foto nova (ou a remoção) ao material aberto e ao item da página. */
function applyPhoto(state: Draft<MaterialsState>, id: string, photo: EntityPhoto | null) {
  const details = state.current.details
  if (details?.material.id === id) details.material.photo = asDraft(photo)
  const item = state.page.items.find((material) => material.id === id)
  if (item) item.photo = asDraft(photo)
}

export const materialsSlice = createSlice({
  name: 'materials',
  initialState: initialMaterialsState,
  reducers: {
    materialsFirstPageApplied(state) {
      state.page.firstPageRequired = false
    },
    materialListApplied(state) {
      state.listRequired = false
    },
    materialNoticeShown(state) {
      state.notice = null
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(tenantContextReset, (_, action) => {
        const switched = action.payload.reason === 'switch'
        return {
          ...initialMaterialsState,
          page: { ...initialMaterialsState.page, firstPageRequired: switched },
          listRequired: switched,
        }
      })
      .addCase(sessionEnded, () => initialMaterialsState)
      .addCase(uploadEntityPhoto.fulfilled, (state, action) => {
        const { owner, id } = action.meta.arg
        if (owner === 'material') applyPhoto(state, id, action.payload)
      })
      .addCase(removeEntityPhoto.fulfilled, (state, action) => {
        const { owner, id } = action.meta.arg
        if (owner === 'material') applyPhoto(state, id, null)
      })
      .addCase(loadMaterialUnits.pending, (state, action) => {
        state.units.status = 'loading'
        state.units.requestId = action.meta.requestId
      })
      .addCase(loadMaterialUnits.fulfilled, (state, action) => {
        if (state.units.requestId !== action.meta.requestId) return
        state.units.status = 'ready'
        state.units.items = asDraft(action.payload)
        state.units.error = null
      })
      .addCase(loadMaterialUnits.rejected, (state, action) => {
        if (state.units.requestId !== action.meta.requestId || action.meta.discarded) return
        state.units.status = 'failed'
        state.units.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadMaterialPage.pending, (state, action) => {
        state.page.status = 'loading'
        state.page.number = action.meta.arg.page
        state.page.filter = action.meta.arg.status
        state.page.requestId = action.meta.requestId
      })
      .addCase(loadMaterialPage.fulfilled, (state, action) => {
        if (state.page.requestId !== action.meta.requestId) return
        state.page.status = 'ready'
        state.page.items = asDraft(action.payload)
        state.page.error = null
      })
      .addCase(loadMaterialPage.rejected, (state, action) => {
        if (state.page.requestId !== action.meta.requestId || action.meta.discarded) return
        state.page.status = 'failed'
        state.page.error = action.payload ?? { kind: 'unexpected' }
      })
      .addCase(loadMaterial.pending, (state, action) => {
        const { id } = action.meta.arg
        if (state.current.id !== id) {
          state.current.details = null
          state.current.error = null
        }
        state.current.id = id
        state.current.status = 'loading'
        state.current.requestId = action.meta.requestId
      })
      .addCase(loadMaterial.fulfilled, (state, action) => {
        if (state.current.requestId !== action.meta.requestId) return
        state.current.status = 'ready'
        state.current.details = asDraft(action.payload)
        state.current.error = null
      })
      .addCase(loadMaterial.rejected, (state, action) => {
        if (state.current.requestId !== action.meta.requestId || action.meta.discarded) return
        const error = action.payload ?? { kind: 'unexpected' }
        state.current.status = 'failed'
        state.current.error = error
        if (error.kind === 'not_found') state.current.details = null
      })
      .addCase(createMaterial.fulfilled, (state, action) => {
        state.notice = { materialId: action.payload.material.id, kind: 'created' }
      })
      .addCase(updateMaterial.fulfilled, (state, action) => applyDetails(state, action.payload))
      .addCase(changeMaterialStatus.fulfilled, (state, action) =>
        applyDetails(state, action.payload),
      )
      .addCase(enableConversion.fulfilled, (state, action) => {
        const { details } = state.current
        if (state.current.id !== action.meta.arg.id || !details) return
        const added = action.payload
        if (details.conversions.some((item) => item.unitCode === added.unitCode)) return
        details.conversions.push(asDraft(added))
      })
      .addCase(removeConversion.fulfilled, (state, action) => {
        const { details } = state.current
        if (state.current.id !== action.meta.arg.id || !details) return
        details.conversions = details.conversions.filter(
          (item) => item.unitCode !== action.meta.arg.unitCode,
        )
      })
  },
})

export const { materialsFirstPageApplied, materialListApplied, materialNoticeShown } =
  materialsSlice.actions
