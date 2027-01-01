import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// O Next publica `favicon.ico` e `icon.svg` desta pasta e os liga no <head> de todas as páginas.
const arquivo = (nome: string) => new URL(nome, import.meta.url)

describe('ícone do painel', () => {
  it('tem favicon.ico com os tamanhos de aba, barra de tarefas e atalho', () => {
    expect(existsSync(arquivo('./favicon.ico'))).toBe(true)
    const ico = readFileSync(arquivo('./favicon.ico'))
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2)]).toEqual([0, 1])
    const larguras = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16])
    expect(larguras.sort((a, b) => a! - b!)).toEqual([16, 32, 48])
  })

  it('tem icon.svg na cor da marca do painel', () => {
    expect(existsSync(arquivo('./icon.svg'))).toBe(true)
    const marca = /--color-brand: (#[0-9a-f]{6});/.exec(
      readFileSync(arquivo('./globals.css'), 'utf8'),
    )?.[1]
    expect(marca).toBeTruthy()
    expect(readFileSync(arquivo('./icon.svg'), 'utf8')).toContain(`fill="${marca}"`)
  })
})
