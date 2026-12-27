import { describe, expect, it } from 'vitest'
import { removeEntityPhoto, uploadEntityPhoto } from '../../media/application/entityPhotoThunks'
import { entityPhoto } from '../../media/application/testing/fakeEntityPhotoGateway'
import type { PhotoOwner } from '../../media/domain/entityPhoto'
import { material, materialDetails } from '../application/testing/fakeMaterialGateway'
import { initialMaterialsState, materialsSlice, type MaterialsState } from './materialsSlice'

const reducer = materialsSlice.reducer
const photo = entityPhoto()

function withMaterial(): MaterialsState {
  return {
    ...initialMaterialsState,
    page: {
      ...initialMaterialsState.page,
      items: [material({ id: 'm1' }), material({ id: 'm2' })],
    },
    current: { ...initialMaterialsState.current, id: 'm1', details: materialDetails({ id: 'm1' }) },
  }
}

const uploaded = (owner: PhotoOwner, id: string) =>
  uploadEntityPhoto.fulfilled(photo, 'r1', { owner, id, file: new Blob() })
const removed = (owner: PhotoOwner, id: string) =>
  removeEntityPhoto.fulfilled(undefined, 'r1', { owner, id })

describe('materialsSlice — foto do material', () => {
  it('envio aplica a foto ao material aberto e ao item da página', () => {
    const state = reducer(withMaterial(), uploaded('material', 'm1'))
    expect(state.current.details?.material.photo).toEqual(photo)
    expect(state.page.items[0].photo).toEqual(photo)
    expect(state.page.items[1].photo).toBeNull()
  })

  it('remoção limpa a foto', () => {
    const withPhoto = reducer(withMaterial(), uploaded('material', 'm1'))
    const state = reducer(withPhoto, removed('material', 'm1'))
    expect(state.current.details?.material.photo).toBeNull()
    expect(state.page.items[0].photo).toBeNull()
  })

  it('foto de produto com o mesmo id não altera o material', () => {
    const state = reducer(withMaterial(), uploaded('product', 'm1'))
    expect(state.current.details?.material.photo).toBeNull()
  })
})
