/** Marca "FDC Admin"; quem usa decide o elemento externo (link ou texto) com `brandClass`. */
export function BrandContent() {
  return (
    <>
      <span
        className="grid size-8 place-items-center rounded-md bg-brand text-[22px] leading-none text-white"
        aria-hidden="true"
      >
        f.
      </span>
      <span>
        FDC <span className="font-medium text-muted">Admin</span>
      </span>
    </>
  )
}
