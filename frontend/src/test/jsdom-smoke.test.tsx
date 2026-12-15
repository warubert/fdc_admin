// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

afterEach(cleanup)

function Counter() {
  const [count, setCount] = useState(0)
  return (
    <button type="button" onClick={() => setCount((value) => value + 1)}>
      Cliques: {count}
    </button>
  )
}

describe('ambiente jsdom', () => {
  it('renderiza e reage a eventos do usuário', async () => {
    const user = userEvent.setup()
    render(<Counter />)

    await user.click(screen.getByRole('button'))

    expect(screen.getByRole('button').textContent).toBe('Cliques: 1')
  })
})
