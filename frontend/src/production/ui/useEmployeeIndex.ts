'use client'

import { useEffect, useState } from 'react'
import { selectCanReadEmployees } from '../../resources/state/resourceSelectors'
import { useAppDispatch, useAppSelector } from '../../store/hooks'
import { loadEmployeeReferences } from '../application/employeeReferences'
import { outcomeOf } from './outcome'

export interface EmployeeEntry {
  id: string
  name: string
  active: boolean
}

/**
 * Índice de colaboradores em estado local (dado pessoal: nunca no store). Só é consultado com
 * `resources.employees.read`; sem a permissão, `canRead` é falso e nada é pedido.
 */
export function useEmployeeIndex(enabled: boolean) {
  const dispatch = useAppDispatch()
  const canRead = useAppSelector(selectCanReadEmployees)
  const [employees, setEmployees] = useState<EmployeeEntry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [reloads, setReloads] = useState(0)
  const active = enabled && canRead

  useEffect(() => {
    if (!active) return
    let current = true
    void dispatch(loadEmployeeReferences()).then((result) => {
      if (!current) return
      const outcome = outcomeOf<{ items: { id: string; name: string; status: string }[] }>(result)
      if (outcome.kind === 'discarded') return
      if (outcome.kind === 'failed') {
        setFailed(true)
        return
      }
      setFailed(false)
      setEmployees(
        outcome.value.items.map((item) => ({
          id: item.id,
          name: item.name,
          active: item.status === 'active',
        })),
      )
    })
    return () => {
      current = false
    }
  }, [active, dispatch, reloads])

  return {
    canRead,
    employees: canRead ? employees : null,
    failed: canRead && failed,
    retry: () => {
      setFailed(false)
      setReloads((count) => count + 1)
    },
    nameOf: (id: string): string | null =>
      canRead ? (employees?.find((item) => item.id === id)?.name ?? null) : null,
  }
}
