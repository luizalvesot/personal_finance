import { useEffect, useRef, type ChangeEvent, type InputHTMLAttributes } from 'react'

interface CurrencyInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number
  onChange: (value: number) => void
}

function formatCents(cents: number) {
  return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/**
 * Campo de valor monetário no estilo apps de banco: os dígitos digitados
 * preenchem a partir dos centavos, sem o usuário precisar digitar vírgula.
 */
export default function CurrencyInput({ value, onChange, ...rest }: CurrencyInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const cents = Math.round((value || 0) * 100)
  const display = formatCents(cents)

  useEffect(() => {
    const el = inputRef.current
    if (el && document.activeElement === el) {
      el.setSelectionRange(display.length, display.length)
    }
  }, [display])

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const digits = e.target.value.replace(/\D/g, '')
    const newCents = digits === '' ? 0 : parseInt(digits, 10)
    onChange(newCents / 100)
  }

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={display}
      onChange={handleChange}
      {...rest}
    />
  )
}
