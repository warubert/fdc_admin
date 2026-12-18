import { eyebrowClass, pageTitleClass } from '../../shared/ui/styles'

export default function OverviewPage() {
  return (
    <>
      <div className="border-b border-line pb-6">
        <p className={eyebrowClass}>ADMINISTRAÇÃO</p>
        <h1 className={pageTitleClass}>Visão geral</h1>
      </div>
      <div className="flex min-h-60 flex-col items-center justify-center text-[13px] font-semibold text-faint sm:min-h-72">
        <span
          className="grid size-13 place-items-center rounded-lg border border-line bg-brand-soft font-display text-[27px] font-extrabold text-brand-mark"
          aria-hidden="true"
        >
          f.
        </span>
        <p className="mt-3.5">FDC Admin</p>
      </div>
    </>
  )
}
