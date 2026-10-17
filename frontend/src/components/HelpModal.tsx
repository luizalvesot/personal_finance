import { useState, useMemo } from 'react'
import { X, Search } from 'lucide-react'

interface Topic {
  section: string
  title: string
  keywords: string
  body: string[]
}

const TOPICS: Topic[] = [
  // ── Dashboard ──────────────────────────────────────────────────────
  {
    section: 'Dashboard',
    title: 'Visão geral e KPIs',
    keywords: 'saldo total receitas despesas taxa economia cartão',
    body: [
      'O Dashboard concentra os números mais importantes do mês atual.',
      '**Saldo total** — soma dos saldos atuais de todas as suas contas bancárias.',
      '**Receitas do mês** — entradas registradas em contas no mês corrente.',
      '**Despesas em conta** — saídas diretamente de contas (não incluem cartão de crédito).',
      '**Despesas no cartão** — total de compras lançadas no cartão cuja fatura pertence ao mês atual.',
      '**Total de despesas** — soma das despesas em conta + despesas no cartão.',
      '**Dívida total nos cartões** — soma de todas as faturas do mês atual e dos meses futuros.',
      '**Saldo do mês** — Receitas menos Total de despesas.',
      '**Taxa de economia** — percentual da renda que sobra após todas as despesas. Verde ≥ 20 %, amarelo ≥ 0 %, vermelho = déficit.',
    ],
  },
  {
    section: 'Dashboard',
    title: 'Projeção após faturas',
    keywords: 'projeção fatura cartão saldo futuro',
    body: [
      'A caixa de **Projeção após faturas** aparece quando há faturas de cartão pendentes de pagamento.',
      'O cálculo é: **Saldo total − faturas ainda não pagas do mês atual**.',
      'Faturas já marcadas como pagas não entram no desconto, pois o saldo já foi abatido no momento do pagamento.',
      'Isso mostra quanto sobrará nas suas contas após quitar todas as faturas em aberto.',
    ],
  },
  {
    section: 'Dashboard',
    title: 'Próximos vencimentos',
    keywords: 'fatura vencimento pagar cartão prazo',
    body: [
      'Lista os cartões com fatura vencendo nos próximos **20 dias** ou vencida nos últimos **15 dias**. Faturas vencidas que ficaram sem pagamento registrado continuam aparecendo até você clicar em **Pagar**.',
      'Faturas em vermelho estão urgentes (≤ 2 dias); faturas em verde já foram pagas.',
      'Clique em **Pagar** para registrar o pagamento: informe o valor e a conta debitada. O saldo da conta será descontado automaticamente.',
      'O botão **X** ao lado do valor pago desfaz o pagamento caso tenha registrado por engano.',
    ],
  },

  // ── Contas ────────────────────────────────────────────────────────
  {
    section: 'Contas',
    title: 'Cadastrar e editar contas',
    keywords: 'conta bancária corrente poupança dinheiro investimento saldo inicial banco',
    body: [
      'Acesse **Contas** no menu lateral e clique em **Nova conta**.',
      'Informe o banco, nome da conta, tipo (Corrente, Poupança, Dinheiro ou Investimento) e saldo inicial.',
      'O **saldo inicial** é o valor que a conta tinha quando você começou a usar o sistema.',
      'Para editar, clique no ícone de lápis no card da conta.',
    ],
  },
  {
    section: 'Contas',
    title: 'Saldo atual calculado',
    keywords: 'saldo cálculo atualizado balanço',
    body: [
      'O saldo atual de cada conta é calculado automaticamente como:',
      '**Saldo inicial + Receitas − Despesas + Transferências recebidas − Transferências enviadas − Pagamentos de fatura**.',
      'Você não precisa atualizar o saldo manualmente — basta manter as transações e pagamentos registrados.',
    ],
  },
  {
    section: 'Contas',
    title: 'Transferências entre contas',
    keywords: 'transferência mover dinheiro poupança origem destino',
    body: [
      'Com duas ou mais contas cadastradas, o botão **Transferir** aparece na página de Contas.',
      'Selecione a conta de origem, a conta de destino, o valor, data e uma descrição opcional.',
      'Transferências **não contam como despesa nem como receita** — apenas movem saldo entre contas.',
      'O histórico de transferências é exibido abaixo dos cards de conta e pode ser excluído se necessário.',
    ],
  },

  // ── Cartões ───────────────────────────────────────────────────────
  {
    section: 'Cartões de Crédito',
    title: 'Cadastrar cartões',
    keywords: 'cartão crédito limite fechamento vencimento banco',
    body: [
      'Acesse **Cartões de Crédito** e clique em **Novo cartão**.',
      '**Limite** — valor máximo de crédito disponível.',
      '**Dia de fechamento** — dia em que a fatura fecha (após essa data as compras vão para a próxima fatura).',
      '**Dia de vencimento** — dia em que a fatura deve ser paga.',
      'A **cor** do chip do cartão é definida automaticamente pelo banco: Nubank = roxo, Bradesco = vermelho, Itaú = laranja, Banco do Brasil = amarelo, Sicredi = verde.',
    ],
  },
  {
    section: 'Cartões de Crédito',
    title: 'Pagar a fatura',
    keywords: 'pagar fatura cartão pagamento conta débito',
    body: [
      'O pagamento de fatura é registrado pelo **Dashboard** na seção "Próximos vencimentos", clicando em **Pagar**.',
      'Informe o valor (preenchido automaticamente com o total da fatura), a conta debitada e a data.',
      'O valor é descontado da conta selecionada **sem criar uma despesa avulsa**, evitando contagem dupla com as compras já lançadas.',
      'Para desfazer, clique no **X** ao lado do valor pago.',
    ],
  },

  // ── Transações ────────────────────────────────────────────────────
  {
    section: 'Transações',
    title: 'Registrar receitas e despesas',
    keywords: 'transação receita despesa lançar cadastrar',
    body: [
      'Acesse **Transações** e clique em **Nova transação**.',
      'Escolha o **tipo** (Despesa ou Receita), a **categoria**, se será pago em conta ou no cartão.',
      'Para cartão, escolha qual cartão. Para conta, escolha qual conta.',
      'Informe o valor, descrição e data. O sistema pode **sugerir a categoria** automaticamente com base na descrição digitada.',
    ],
  },
  {
    section: 'Transações',
    title: 'Parcelamento no cartão',
    keywords: 'parcelar parcelas cartão crédito prestação',
    body: [
      'Ao selecionar um cartão e tipo Despesa, aparece a opção de **Parcelado**.',
      'Informe o valor total e o número de parcelas. O sistema cria uma transação por parcela, distribuída nos meses seguintes.',
      'Cada parcela vai para a fatura do mês correspondente de acordo com a data de fechamento do cartão.',
    ],
  },
  {
    section: 'Transações',
    title: 'Filtros e ordenação',
    keywords: 'filtrar buscar ordenar coluna data valor',
    body: [
      'Clique em **Filtros** para filtrar por tipo (receita/despesa) ou por período (mês/ano).',
      'O número no botão de filtros indica quantos filtros estão ativos.',
      'Clique no cabeçalho de qualquer coluna para **ordenar** a tabela por aquele critério. Um segundo clique inverte a ordem.',
    ],
  },
  {
    section: 'Transações',
    title: 'Agrupamento por período',
    keywords: 'agrupar mês fatura passado futuro anterior',
    body: [
      'As transações são agrupadas em três zonas:',
      '**Faturas Futuras** — meses além do atual (expansível).',
      '**Mês atual** — exibido diretamente e expandido por padrão.',
      '**Faturas Anteriores** — meses passados agrupados em um acordeão expansível.',
      'Clique no cabeçalho de cada grupo para expandir ou recolher.',
    ],
  },

  // ── Orçamentos ────────────────────────────────────────────────────
  {
    section: 'Orçamentos',
    title: 'Definir limites por categoria',
    keywords: 'orçamento limite categoria mensal controle',
    body: [
      'Acesse **Orçamentos** e clique em **Novo orçamento**.',
      'Selecione uma categoria de despesa e defina o limite mensal em reais.',
      'A barra de progresso fica verde abaixo de 80 %, amarela entre 80–100 %, e vermelha ao estourar.',
      'Os KPIs no topo mostram o total orçado, o quanto já foi gasto e o saldo disponível no mês.',
    ],
  },
  {
    section: 'Orçamentos',
    title: 'Sugestões automáticas',
    keywords: 'sugestão automática média histórico categoria',
    body: [
      'Clique em **Sugestões** para ver uma análise baseada nos seus gastos dos **últimos 3 meses**.',
      'Para cada categoria, o sistema calcula a média mensal e exibe uma barra de proporção relativa.',
      'Clique em **Aplicar** para definir aquela média como limite orçamentário. O botão vira **Atualizar** se a categoria já tiver um orçamento.',
      'Você pode aplicar várias sugestões de uma vez sem fechar o modal.',
    ],
  },

  // ── Metas ─────────────────────────────────────────────────────────
  {
    section: 'Metas',
    title: 'Criar e acompanhar metas',
    keywords: 'meta objetivo reserva poupança progresso data',
    body: [
      'Acesse **Metas** e clique em **Nova meta**.',
      'Defina o nome, o valor alvo e, opcionalmente, uma data limite.',
      'Use o botão **+ Aportar** para registrar quanto já foi guardado para aquela meta.',
      'A barra de progresso mostra o percentual atingido. A meta fica verde ao ser concluída.',
    ],
  },

  // ── Recorrentes ───────────────────────────────────────────────────
  {
    section: 'Lançamentos Recorrentes',
    title: 'O que são e como criar',
    keywords: 'recorrente fixo mensal aluguel assinatura salário automático',
    body: [
      'Lançamentos recorrentes são receitas ou despesas que se repetem todo mês no mesmo dia.',
      'Acesse **Recorrentes** e clique em **Novo recorrente**.',
      'Configure categoria, conta ou cartão, valor, descrição e o **dia do mês** (1 a 28).',
      'Marque **Ativo** para que o lançamento apareça como pendente todo mês.',
    ],
  },
  {
    section: 'Lançamentos Recorrentes',
    title: 'Gerar transações do mês',
    keywords: 'gerar criar lançar pendente mês atual automático',
    body: [
      'Todo mês, os lançamentos ativos aparecem como **pendentes** no banner no topo da página.',
      'Clique em **Gerar** ao lado de um lançamento para criar a transação individualmente.',
      'Clique em **Gerar todos** para criar de uma vez todas as pendentes do mês.',
      'Após gerado, o status muda para **Gerado** com ícone verde. A transação aparece normalmente em Transações.',
    ],
  },
  {
    section: 'Lançamentos Recorrentes',
    title: 'Totais recorrentes',
    keywords: 'total soma receita despesa saldo mensal',
    body: [
      'Os três cards no topo mostram a soma mensal dos lançamentos **ativos**:',
      '**Receitas recorrentes/mês** — total de entradas fixas.',
      '**Despesas recorrentes/mês** — total de saídas fixas.',
      '**Saldo recorrente/mês** — diferença entre receitas e despesas recorrentes.',
      'Lançamentos **inativos** não entram nessa contagem.',
    ],
  },

  // ── Relatórios ────────────────────────────────────────────────────
  {
    section: 'Relatórios',
    title: 'Receitas × Despesas por mês',
    keywords: 'relatório receita despesa mês tabela saldo',
    body: [
      'Tabela com o resumo mensal de receitas, despesas e saldo (receitas − despesas).',
      'Use os filtros de data no topo da página para definir o período analisado.',
    ],
  },
  {
    section: 'Relatórios',
    title: 'Gastos no cartão por mês',
    keywords: 'relatório cartão gasto fatura mês pago badge',
    body: [
      'Tabela com o total gasto em cada cartão por mês de fatura.',
      'Um **badge verde "Pago"** aparece nas linhas cujo mês de fatura já foi pago.',
      'O chip colorido identifica o banco do cartão.',
    ],
  },
  {
    section: 'Relatórios',
    title: 'Gastos por categoria',
    keywords: 'relatório categoria barra percentual gráfico',
    body: [
      'Barras horizontais com o valor e percentual de cada categoria de despesa no período.',
      'Permite identificar rapidamente onde o dinheiro está indo.',
    ],
  },
  {
    section: 'Relatórios',
    title: 'Evolução do patrimônio',
    keywords: 'relatório patrimônio evolução histórico saldo',
    body: [
      'Gráfico de linha com o saldo acumulado mês a mês.',
      'Começa com a soma dos saldos iniciais de todas as contas e acumula os fluxos de cada mês.',
    ],
  },
  {
    section: 'Relatórios',
    title: 'Comparação por categoria',
    keywords: 'relatório comparação categoria dois meses gráfico barras',
    body: [
      'Gráfico de barras agrupadas comparando os gastos por categoria em dois meses diferentes.',
      'Selecione os dois meses nos campos acima do gráfico.',
      'Útil para identificar variações de comportamento entre períodos.',
    ],
  },
]

interface HelpModalProps {
  onClose: () => void
}

function highlight(text: string, query: string) {
  if (!query) return <>{text}</>
  const parts = text.split(new RegExp(`(${query})`, 'gi'))
  return (
    <>
      {parts.map((p, i) =>
        p.toLowerCase() === query.toLowerCase()
          ? <mark key={i} style={{ background: 'var(--invoice-bg)', color: 'var(--invoice-fg)', borderRadius: 2, padding: '0 1px' }}>{p}</mark>
          : p
      )}
    </>
  )
}

function renderLine(line: string, query: string) {
  const boldParts = line.split(/\*\*(.+?)\*\*/g)
  return (
    <>
      {boldParts.map((part, i) =>
        i % 2 === 1
          ? <strong key={i}>{highlight(part, query)}</strong>
          : highlight(part, query)
      )}
    </>
  )
}

export default function HelpModal({ onClose }: HelpModalProps) {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return TOPICS
    return TOPICS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.section.toLowerCase().includes(q) ||
        t.keywords.toLowerCase().includes(q) ||
        t.body.some((line) => line.toLowerCase().includes(q))
    )
  }, [query])

  const sections = useMemo(() => {
    const map: Record<string, Topic[]> = {}
    for (const t of filtered) {
      if (!map[t.section]) map[t.section] = []
      map[t.section].push(t)
    }
    return map
  }, [filtered])

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        style={{ maxWidth: 700, width: '95vw', maxHeight: '88vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── Header ── */}
        <div className="modal-header" style={{ flexShrink: 0 }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Manual do sistema
          </h3>
          <button className="btn btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        {/* ── Search ── */}
        <div style={{ padding: '12px 20px 0', flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search size={15} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            <input
              className="form-input"
              placeholder="Pesquisar no manual…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
              style={{ paddingLeft: 32 }}
            />
          </div>
        </div>

        {/* ── Content ── */}
        <div style={{ overflowY: 'auto', flex: 1, padding: '16px 20px 20px' }}>
          {Object.keys(sections).length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
              Nenhum resultado para "<strong>{query}</strong>".
            </p>
          ) : (
            Object.entries(sections).map(([section, topics]) => (
              <div key={section} style={{ marginBottom: 28 }}>
                <div style={{
                  fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: '0.08em', color: 'var(--text-muted)',
                  marginBottom: 12, paddingBottom: 6,
                  borderBottom: '1px solid var(--border)',
                }}>
                  {section}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {topics.map((topic) => (
                    <div key={topic.title} style={{
                      background: 'var(--surface-2)',
                      borderRadius: 'var(--radius)',
                      padding: '12px 16px',
                      border: '1px solid var(--border)',
                    }}>
                      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8, color: 'var(--text)' }}>
                        {highlight(topic.title, query.trim())}
                      </div>
                      <ul style={{ display: 'flex', flexDirection: 'column', gap: 5, paddingLeft: 0, listStyle: 'none' }}>
                        {topic.body.map((line, i) => (
                          <li key={i} style={{ fontSize: 13, color: 'var(--text-muted)', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                            <span style={{ color: 'var(--text-muted)', marginTop: 1, flexShrink: 0 }}>·</span>
                            <span style={{ color: 'var(--text)' }}>{renderLine(line, query.trim())}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* ── Footer ── */}
        <div className="modal-footer" style={{ flexShrink: 0, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
          <button className="btn btn-secondary" onClick={onClose}>Fechar</button>
        </div>
      </div>
    </div>
  )
}
