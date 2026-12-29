import { useEffect, useRef, useState } from 'react'

/** Depois de uma validação recusada, o foco vai ao primeiro campo inválido do formulário. */
export function useFocusInvalid() {
  const formRef = useRef<HTMLFormElement>(null)
  const [rejections, setRejections] = useState(0)

  useEffect(() => {
    if (rejections === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [rejections])

  return { formRef, reject: () => setRejections((count) => count + 1) }
}
