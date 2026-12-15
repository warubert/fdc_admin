import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import Home from './page'
import NotFound from './not-found'

describe('Next routes', () => {
  it('renders the admin home', () => {
    expect(renderToStaticMarkup(createElement(Home))).toContain('Visão geral')
  })

  it('renders the not-found page with a return link', () => {
    const markup = renderToStaticMarkup(createElement(NotFound))
    expect(markup).toContain('Página não encontrada')
    expect(markup).toContain('href="/"')
  })
})
