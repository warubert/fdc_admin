'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { parsePageParam } from '../../catalog/domain/listPagination'

/** Página (`?pagina=N`) e filtros no endereço; um valor desconhecido é ignorado. */
export function useListAddress<K extends string>(
  path: string,
  filters: Record<K, readonly string[]>,
) {
  const router = useRouter()
  const params = useSearchParams()
  const { page } = parsePageParam(params.get('pagina'))
  const values = Object.fromEntries(
    Object.entries<readonly string[]>(filters).map(([key, allowed]) => {
      const raw = params.get(key)
      return [key, raw && allowed.includes(raw) ? raw : '']
    }),
  ) as Record<K, string>

  function go(next: Partial<Record<K, string>>, target = 1) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries({ ...values, ...next })) {
      if (value) query.set(key, value as string)
    }
    if (target > 1) query.set('pagina', String(target))
    const text = query.toString()
    router.push(text ? `${path}?${text}` : path, { scroll: false })
  }

  return { page, values, setFilter: go, setPage: (target: number) => go({}, target) }
}
