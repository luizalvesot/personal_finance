import { type CSSProperties, type ReactNode } from 'react'
import stackedDark from '../../assets/logo/stacked-dark.svg'

const visuallyHidden: CSSProperties = {
  position: 'absolute', width: 1, height: 1, padding: 0, margin: -1,
  overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0,
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page">
      <h1 style={visuallyHidden}>Personal Finance</h1>
      <div className="auth-brand-panel">
        <img src={stackedDark} alt="Personal Finance" className="auth-brand-logo" />
        <p className="auth-brand-tagline">
          Controle suas receitas, despesas, contas e cartões em um só lugar.
        </p>
      </div>
      <div className="auth-form-panel">{children}</div>
    </div>
  )
}
