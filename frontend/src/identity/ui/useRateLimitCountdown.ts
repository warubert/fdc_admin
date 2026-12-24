import { useEffect, useState } from 'react'

const secondsUntil = (until: number | null, now: number) =>
  until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000))

/** Segundos restantes do bloqueio por `Retry-After`, atualizados a cada segundo. */
export function useRateLimitCountdown(until: number | null) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (until === null) return
    const tick = () => {
      const current = Date.now()
      setNow(current)
      if (current >= until) clearInterval(timer)
    }
    const timer = setInterval(tick, 1000)
    tick()
    return () => clearInterval(timer)
  }, [until])

  return secondsUntil(until, now)
}
