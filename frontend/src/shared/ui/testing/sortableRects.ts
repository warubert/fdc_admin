// Apenas para testes: o jsdom não calcula layout, e o arraste por teclado precisa das posições.
import { vi } from 'vitest'

/** Cada item de lista ocupa uma faixa de 50px conforme a posição atual entre os irmãos. */
export function mockSortableRects() {
  return vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    const item = this.closest('li')
    const index = item?.parentElement ? [...item.parentElement.children].indexOf(item) : 0
    const top = index * 50
    return {
      x: 0,
      y: top,
      top,
      left: 0,
      bottom: top + 50,
      right: 200,
      width: 200,
      height: 50,
      toJSON: () => ({}),
    } as DOMRect
  })
}

/** Pega o item pela alça e o move `steps` posições (negativo sobe), só com o teclado. */
export async function moveByKeyboard(
  user: { keyboard: (text: string) => Promise<void> },
  handle: HTMLElement,
  steps: number,
  finish: '[Space]' | '[Escape]' = '[Space]',
) {
  const { act } = await import('@testing-library/react')
  const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 10)))
  handle.focus()
  await user.keyboard('[Space]')
  await settle()
  for (let index = 0; index < Math.abs(steps); index++) {
    await user.keyboard(steps > 0 ? '[ArrowDown]' : '[ArrowUp]')
    await settle()
  }
  await user.keyboard(finish)
  await settle()
}
