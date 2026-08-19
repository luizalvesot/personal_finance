<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>Relatório financeiro</title>
    <style>
        body { font-family: sans-serif; font-size: 12px; color: #1c1917; }
        h1 { font-size: 18px; margin-bottom: 4px; }
        .meta { color: #57534e; font-size: 11px; margin-bottom: 20px; }
        h2 { font-size: 14px; margin-top: 24px; margin-bottom: 8px; border-bottom: 1px solid #e7e5e4; padding-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #e7e5e4; font-size: 11px; }
        th { background: #f5f5f4; font-weight: 600; }
        .amount { text-align: right; }
        .income { color: #15803d; }
        .expense { color: #b91c1c; }
    </style>
</head>
<body>
    <h1>Relatório financeiro</h1>
    <p class="meta">
        Período: {{ \Carbon\Carbon::parse($startDate)->format('d/m/Y') }} a {{ \Carbon\Carbon::parse($endDate)->format('d/m/Y') }}<br>
        Gerado em {{ $generatedAt->format('d/m/Y H:i') }} · {{ $user->name }}
    </p>

    <h2>Receitas x despesas por mês</h2>
    <table>
        <thead>
            <tr>
                <th>Mês</th>
                <th class="amount">Receitas</th>
                <th class="amount">Despesas</th>
                <th class="amount">Saldo</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($incomeVsExpenses as $row)
                <tr>
                    <td>{{ $row->mes }}</td>
                    <td class="amount income">R$ {{ number_format((float) $row->receitas, 2, ',', '.') }}</td>
                    <td class="amount expense">R$ {{ number_format((float) $row->despesas, 2, ',', '.') }}</td>
                    <td class="amount">R$ {{ number_format((float) $row->receitas - (float) $row->despesas, 2, ',', '.') }}</td>
                </tr>
            @empty
                <tr><td colspan="4">Nenhum dado no período.</td></tr>
            @endforelse
        </tbody>
    </table>

    <h2>Gastos por categoria</h2>
    <table>
        <thead>
            <tr>
                <th>Categoria</th>
                <th class="amount">Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($expensesByCategory as $row)
                <tr>
                    <td>{{ $row->name }}</td>
                    <td class="amount expense">R$ {{ number_format((float) $row->total, 2, ',', '.') }}</td>
                </tr>
            @empty
                <tr><td colspan="2">Nenhum gasto no período.</td></tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
