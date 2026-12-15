import { render, type RenderOptions } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement, ReactNode } from 'react'
import { Provider } from 'react-redux'
import { makeStore, type AppStore, type StoreDeps } from '../store/store'

interface Options extends Omit<RenderOptions, 'wrapper'> {
  deps?: Partial<StoreDeps>
  store?: AppStore
  /** Opções do userEvent (por exemplo, `advanceTimers` com timers falsos). */
  userOptions?: Parameters<typeof userEvent.setup>[0]
}

/** Renderiza a árvore com um store de teste novo (ou o informado). */
export function renderWithStore(ui: ReactElement, options: Options = {}) {
  const { deps, store = makeStore(deps), userOptions, ...renderOptions } = options
  function Wrapper({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>
  }
  return {
    store,
    user: userEvent.setup(userOptions),
    ...render(ui, { wrapper: Wrapper, ...renderOptions }),
  }
}
