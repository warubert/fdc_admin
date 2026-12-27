import { describe, expect, it } from 'vitest'
import { product } from '../application/testing/fakeProductGateway'
import { removeEntityPhoto, uploadEntityPhoto } from '../../media/application/entityPhotoThunks'
import { entityPhoto } from '../../media/application/testing/fakeEntityPhotoGateway'
import type { PhotoOwner } from '../../media/domain/entityPhoto'
import { initialProductsState, productsSlice, type ProductsState } from './productsSlice'

const reducer = productsSlice.reducer
const photo = entityPhoto()

function withProduct(): ProductsState {
  return {
    ...initialProductsState,
    list: { ...initialProductsState.list, items: [product({ id: 'p1' }), product({ id: 'p2' })] },
    current: { ...initialProductsState.current, productId: 'p1', product: product({ id: 'p1' }) },
  }
}

const uploaded = (owner: PhotoOwner, id: string) =>
  uploadEntityPhoto.fulfilled(photo, 'r1', { owner, id, file: new Blob() })
const removed = (owner: PhotoOwner, id: string) =>
  removeEntityPhoto.fulfilled(undefined, 'r1', { owner, id })

describe('productsSlice — foto do produto', () => {
  it('envio aplica a foto ao produto aberto e ao item da lista', () => {
    const state = reducer(withProduct(), uploaded('product', 'p1'))
    expect(state.current.product?.photo).toEqual(photo)
    expect(state.list.items[0].photo).toEqual(photo)
    expect(state.list.items[1].photo).toBeNull()
  })

  it('remoção limpa a foto', () => {
    const withPhoto = reducer(withProduct(), uploaded('product', 'p1'))
    const state = reducer(withPhoto, removed('product', 'p1'))
    expect(state.current.product?.photo).toBeNull()
    expect(state.list.items[0].photo).toBeNull()
  })

  it('foto de material com o mesmo id não altera o produto', () => {
    const state = reducer(withProduct(), uploaded('material', 'p1'))
    expect(state.current.product?.photo).toBeNull()
    expect(state.list.items[0].photo).toBeNull()
  })
})
