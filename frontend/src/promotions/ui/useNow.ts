'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAppDispatch } from '../../store/hooks'
import { currentSeconds } from '../application/couponThunks'

const REFRESH_MS = 30_000

/** Instante atual em segundos, renovado para os rótulos calculados não envelhecerem na tela. */
export function useNow(): number {
  const dispatch = useAppDispatch()
  const read = useCallback(() => dispatch(currentSeconds()), [dispatch])
  const [now, setNow] = useState(read)
  useEffect(() => {
    const timer = setInterval(() => setNow(read()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [read])
  return now
}
