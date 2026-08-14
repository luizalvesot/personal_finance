import { useState, useEffect, useRef, type FormEvent } from 'react'
import { Pencil, Trash2, Plus, X, Check } from 'lucide-react'
import { getCategories, createCategory, updateCategory, deleteCategory } from '../api/categories'
import { useConfirm } from '../contexts/ConfirmContext'
import { useSuccess } from '../contexts/SuccessContext'
import type { Category } from '../types'

// Paleta curada: saturação 60-70 %, luminosidade 50-58 % — visível em fundo escuro e claro
const PALETTE = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', '#ef4444', '#f97316',
  '#f59e0b', '#84cc16', '#22c55e', '#10b981',
  '#14b8a6', '#06b6d4', '#0ea5e9', '#3b82f6',
  '#60a5fa', '#c084fc', '#f472b6', '#fb923c',
  '#34d399', '#a3e635',
]

// Espelha os valores de --cat-1..--cat-8 (src/styles/theme.css) — precisa ser hex literal
// porque o backend valida color como #RRGGBB (não aceita var()) e vira um valor persistido.
const CAT_TOKEN_FALLBACK = [
  '#0F766E', '#EA580C', '#2563EB', '#CA8A04', '#7C3AED', '#DB2777', '#0891B2', '#65A30D',
]

function pickColor(usedColors: string[]): string {
  const used = new Set(usedColors.map((c) => c.toLowerCase()))
  const available = PALETTE.filter((c) => !used.has(c.toLowerCase()))
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)]
  }
  const availableCat = CAT_TOKEN_FALLBACK.filter((c) => !used.has(c.toLowerCase()))
  if (availableCat.length > 0) {
    return availableCat[Math.floor(Math.random() * availableCat.length)]
  }
  return CAT_TOKEN_FALLBACK[usedColors.length % CAT_TOKEN_FALLBACK.length]
}

interface ColorPickerProps {
  value: string
  onChange: (color: string) => void
}

function ColorPicker({ value, onChange }: ColorPickerProps) {
  const customRef = useRef<HTMLInputElement>(null)

  return (
    <div className="color-picker">
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          className={`color-swatch${value.toLowerCase() === color.toLowerCase() ? ' selected' : ''}`}
          style={{ background: color }}
          onClick={() => onChange(color)}
          title={color}
        >
          {value.toLowerCase() === color.toLowerCase() && <Check size={12} strokeWidth={3} />}
        </button>
      ))}

      {/* Swatch personalizado — abre o color picker nativo */}
      <button
        type="button"
        className={`color-swatch color-swatch--custom${!PALETTE.includes(value.toLowerCase()) && !PALETTE.map(c => c.toLowerCase()).includes(value.toLowerCase()) ? ' selected' : ''}`}
        style={{ background: PALETTE.includes(value) ? 'var(--surface-2)' : value }}
        onClick={() => customRef.current?.click()}
        title="Cor personalizada"
      >
        {!PALETTE.map(c => c.toLowerCase()).includes(value.toLowerCase())
          ? <Check size={12} strokeWidth={3} />
          : <Plus size={12} strokeWidth={2.5} />
        }
        <input
          ref={customRef}
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ position: 'absolute', width: 0, height: 0, opacity: 0, pointerEvents: 'none' }}
          tabIndex={-1}
        />
      </button>
    </div>
  )
}

interface FormState { name: string; type: 'income' | 'expense'; color: string }

export default function Categories() {
  const confirmAction = useConfirm()
  const showSuccess = useSuccess()
  const [categories, setCategories] = useState<Category[]>([])
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [form, setForm] = useState<FormState>({ name: '', type: 'expense', color: PALETTE[0] })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function load() {
    const res = await getCategories()
    setCategories(res.data.data)
  }

  useEffect(() => { load() }, [])

  function openCreate() {
    setEditing(null)
    const usedColors = categories.map((c) => c.color)
    setForm({ name: '', type: 'expense', color: pickColor(usedColors) })
    setError('')
    setShowModal(true)
  }

  function openEdit(cat: Category) {
    setEditing(cat)
    setForm({ name: cat.name, type: cat.type, color: cat.color })
    setError('')
    setShowModal(true)
  }

  async function handleDelete(cat: Category) {
    const count = cat.transactions_count ?? 0
    const message = count > 0
      ? `Excluir esta categoria? Ela tem ${count} ${count === 1 ? 'transação vinculada' : 'transações vinculadas'} — elas continuam no histórico, mas a categoria não aparece mais pra novos lançamentos.`
      : 'Excluir esta categoria?'
    if (!(await confirmAction(message, { danger: true }))) return
    await deleteCategory(cat.id)
    load()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (editing) await updateCategory(editing.id, form)
      else await createCategory(form)
      setShowModal(false)
      showSuccess(editing ? 'Categoria atualizada!' : 'Categoria cadastrada!')
      load()
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } })?.response?.data
      if (data?.errors) setError(Object.values(data.errors).flat().join(' '))
      else setError(data?.message ?? 'Erro ao salvar.')
    } finally {
      setLoading(false)
    }
  }

  const expenses = categories.filter((c) => c.type === 'expense')
  const incomes = categories.filter((c) => c.type === 'income')

  function CategoryList({ items }: { items: Category[] }) {
    return (
      <div className="category-list">
        {items.map((cat) => (
          <div key={cat.id} className="category-item">
            <span className="category-color" style={{ background: cat.color }} />
            <span className="category-name">{cat.name}</span>
            <button className="btn btn-icon" onClick={() => openEdit(cat)}><Pencil size={15} /></button>
            <button className="btn btn-icon danger" onClick={() => handleDelete(cat)}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page-header">
        <h2>Categorias</h2>
        <button className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Nova categoria</button>
      </div>

      <div className="two-col">
        <div className="section">
          <h3 className="section-title expense">Despesas</h3>
          <CategoryList items={expenses} />
        </div>
        <div className="section">
          <h3 className="section-title income">Receitas</h3>
          <CategoryList items={incomes} />
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editing ? 'Editar categoria' : 'Nova categoria'}</h3>
              <button className="btn btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              {error && <p className="form-error">{error}</p>}
              <label className="form-label">
                Nome
                <input className="form-input" type="text" value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required autoFocus />
              </label>
              <label className="form-label">
                Tipo
                <select className="form-input" value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as 'income' | 'expense' }))}>
                  <option value="expense">Despesa</option>
                  <option value="income">Receita</option>
                </select>
              </label>
              <div className="form-label">
                Cor
                <div style={{ marginTop: 6 }}>
                  <ColorPicker value={form.color} onChange={(color) => setForm((f) => ({ ...f, color }))} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <span className="category-color" style={{ background: form.color, width: 16, height: 16 }} />
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{form.color}</span>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Salvando…' : 'Salvar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
