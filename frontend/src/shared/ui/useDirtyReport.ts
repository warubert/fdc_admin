'use client'

import { useEffect, useRef } from 'react'

/** Avisa quem contém o formulário se há alterações não salvas. */
export function useDirtyReport(dirty: boolean, report?: (dirty: boolean) => void) {
  const reportRef = useRef(report)
  useEffect(() => {
    reportRef.current = report
  }, [report])
  useEffect(() => {
    reportRef.current?.(dirty)
  }, [dirty])
}
