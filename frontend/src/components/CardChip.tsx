import { CreditCard } from 'lucide-react'
import { bankColor } from '../utils/bankColors'

interface Props {
  name: string
  size?: number
}

export default function CardChip({ name, size = 24 }: Props) {
  return (
    <span
      title={name}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: 5,
        background: bankColor(name),
        flexShrink: 0,
      }}
    >
      <CreditCard size={Math.round(size * 0.55)} color="#fff" strokeWidth={2} />
    </span>
  )
}
