import { LayoutGrid } from 'lucide-react'
import Link from 'next/link'

export default function Home() {
  return (
    <div className="workspace">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="FDC Admin, início">
          <span className="brand-mark" aria-hidden="true">
            f.
          </span>
          <span>
            FDC <span className="brand-light">Admin</span>
          </span>
        </Link>
        <span className="topbar-label">Administração</span>
      </header>
      <div className="workspace-body">
        <aside className="sidebar">
          <span className="sidebar-label">PAINEL</span>
          <nav aria-label="Navegação principal">
            <Link href="/" className="nav-item" aria-current="page">
              <LayoutGrid size={18} aria-hidden="true" />
              Visão geral
            </Link>
          </nav>
        </aside>
        <main className="main-content">
          <div className="page-heading">
            <p className="eyebrow">ADMINISTRAÇÃO</p>
            <h1>Visão geral</h1>
          </div>
          <div className="workspace-empty">
            <span className="empty-mark" aria-hidden="true">
              f.
            </span>
            <p>FDC Admin</p>
          </div>
        </main>
      </div>
    </div>
  )
}
