# CLAUDE.md — Sistema de Finanças Pessoais

Este arquivo contém o contexto completo do projeto para guiar a implementação via Claude Code.

---

## Visão Geral do Projeto

Aplicação web de finanças pessoais para controle de receitas, despesas, contas bancárias e cartões de crédito, com relatórios e dashboard interativo.

---

## Stack Tecnológica

### Backend
- **Laravel 13** — API REST
- **Laravel Sanctum** — Autenticação via token para SPA
- **PHP 8.3+**
- **PostgreSQL 16** — Banco de dados relacional

### Frontend
- **React + TypeScript**
- **Vite** — Build tool e dev server
- **Axios** — Cliente HTTP para consumo da API

### Testes
- **PHPUnit** — Testes unitários e de integração no backend

### Infraestrutura
- **Docker** com 4 containers:
  - `frontend` — Node.js (Vite dev server / build estático), porta 5173
  - `backend` — PHP 8.3 + Laravel 13, porta 8000
  - `database` — PostgreSQL 16, porta 5432
  - `traefik` — Reverse proxy, roteamento, SSL/TLS

---

## Modelo de Dados

### Tabela: `banks` (referência global, sem user_id)
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| name | string | Ex: Nubank, Itaú |
| code | string | Ex: 260, 341 |
| created_at | timestamp | |

### Tabela: `users`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| name | string | |
| email | string | unique |
| password | string | bcrypt hash |
| created_at | timestamp | |

### Tabela: `user_preferences`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| user_id | int | FK → users (unique) |
| theme | enum | `light` ou `dark` (default: `dark`) |
| created_at | timestamp | |
| updated_at | timestamp | |

Cada usuário tem exatamente um registro de preferências (relação `hasOne`/`belongsTo`). Criado automaticamente após o registro do usuário via evento `User::created` ou seeders. O frontend deve sincronizar o tema da UI com o valor retornado pelo endpoint `/api/auth/me`.

### Tabela: `accounts`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| user_id | int | FK → users |
| bank_id | int | FK → banks |
| name | string | Ex: "Conta Corrente" |
| type | enum | `checking`, `savings`, `cash`, `investment` |
| initial_balance | decimal(15,2) | Saldo inicial cadastrado |
| created_at | timestamp | |

### Tabela: `credit_cards`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| user_id | int | FK → users |
| bank_id | int | FK → banks |
| name | string | Ex: "Nubank Roxinho" |
| limit | decimal(15,2) | Limite total do cartão |
| closing_day | int | Dia do fechamento da fatura (1–28) |
| due_day | int | Dia do vencimento da fatura (1–28) |
| created_at | timestamp | |

### Tabela: `categories`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| user_id | int | FK → users |
| name | string | Ex: "Alimentação", "Salário" |
| type | enum | `income` ou `expense` |
| color | string | Hex color, ex: `#FF6B6B` |
| created_at | timestamp | |

### Tabela: `transactions`
| Campo | Tipo | Observações |
|---|---|---|
| id | int | PK |
| user_id | int | FK → users |
| category_id | int | FK → categories |
| account_id | int\|null | FK → accounts (nullable) |
| credit_card_id | int\|null | FK → credit_cards (nullable) |
| type | enum | `income` ou `expense` |
| amount | decimal(15,2) | Sempre positivo |
| description | string | |
| transaction_date | date | Data da transação |
| created_at | timestamp | |

**Constraint:** `account_id` e `credit_card_id` não podem ser simultaneamente nulos — uma transação deve ter exatamente um dos dois preenchido.

---

## Relacionamentos Eloquent

```
User
 ├── hasOne  → UserPreference
 ├── hasMany → Account
 ├── hasMany → CreditCard
 ├── hasMany → Category
 └── hasMany → Transaction

Bank
 ├── hasMany → Account
 └── hasMany → CreditCard

Account
 ├── belongsTo → User
 ├── belongsTo → Bank
 └── hasMany → Transaction

CreditCard
 ├── belongsTo → User
 ├── belongsTo → Bank
 └── hasMany → Transaction

Category
 ├── belongsTo → User
 └── hasMany → Transaction

Transaction
 ├── belongsTo → User
 ├── belongsTo → Category
 ├── belongsTo → Account (nullable)
 └── belongsTo → CreditCard (nullable)
```

---

## ⚠️ Segurança — PRIORIDADE MÁXIMA

A segurança é **indispensável e inegociável** nesta aplicação. Trata-se de um sistema financeiro com dados sensíveis: cada usuário deve acessar **exclusivamente os seus próprios dados**, e a senha de cada um deve ser protegida adequadamente. Qualquer falha de segurança que permita vazamento de dados entre usuários é considerada um bug crítico.

### Autenticação

- Senhas armazenadas **exclusivamente com bcrypt** via `Hash::make()` do Laravel. Nunca armazenar senha em texto puro ou com MD5/SHA1.
- Login retorna um token Sanctum de acesso. O token deve ser armazenado no frontend em memória ou `httpOnly cookie` — **nunca em `localStorage`**.
- O endpoint `/api/auth/me` deve retornar os dados do usuário autenticado com suas preferências embutidas.
- Implementar **rate limiting** no login (`throttle:5,1`) para mitigar ataques de força bruta.
- Tokens Sanctum devem ter **expiração configurada** (`sanctum.expiration` no config).

### Autorização e Isolamento de Dados

- **Toda query ao banco deve filtrar por `user_id = auth()->id()`**. Sem exceção.
- Usar **Laravel Policies** para todos os recursos (Account, CreditCard, Category, Transaction, UserPreference). O controller nunca deve confiar apenas no ID da URL — deve sempre verificar se o recurso pertence ao usuário autenticado.
- Exemplo obrigatório de verificação em controllers:
  ```php
  // ERRADO — nunca fazer:
  $account = Account::find($id);

  // CORRETO — sempre fazer:
  $account = Account::where('user_id', auth()->id())->findOrFail($id);
  // ou usar policy:
  $this->authorize('view', $account);
  ```
- Nunca expor `user_id` de outros usuários em respostas da API.
- Retornar `403 Forbidden` (nunca `404`) quando um usuário tentar acessar recurso de outro, para não vazar informação sobre a existência do dado.

### Validação de Entrada

- **Todos os inputs** devem ser validados via Form Requests antes de chegar ao Service.
- Nunca confiar em dados enviados pelo frontend para definir `user_id` — sempre usar `auth()->id()` no backend.
- Sanitizar e validar tipos, tamanhos e formatos (ex: `closing_day` entre 1 e 28, `amount` positivo, `type` dentro do enum).

### Headers de Segurança HTTP

Configurar no Traefik ou middleware Laravel:
```
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Content-Security-Policy: default-src 'self'
```

### CORS

- Configurar `config/cors.php` para aceitar requisições **apenas do domínio do frontend**.
- Em produção, nunca usar `allowed_origins: ['*']`.

### Dados Sensíveis

- **Nunca** retornar o campo `password` em responses da API (usar `$hidden` no model User ou excluir no Resource).
- Logs da aplicação **não devem conter** senhas, tokens ou dados financeiros.
- Em produção, `APP_DEBUG=false` — nunca expor stack traces para o cliente.

### Checklist de Segurança (validar antes de cada entrega)

- [ ] Nenhum endpoint retorna dados de outro usuário
- [ ] Senhas armazenadas com bcrypt
- [ ] Token não armazenado em localStorage no frontend
- [ ] Rate limiting ativo no endpoint de login
- [ ] Todas as Policies implementadas e testadas
- [ ] `APP_DEBUG=false` em produção
- [ ] Campo `password` oculto em todas as responses
- [ ] CORS restrito ao domínio do frontend
- [ ] Headers de segurança HTTP configurados
- [ ] Testes de segurança cobrindo acesso cruzado entre usuários

---

## Preferências do Usuário

O usuário pode personalizar a experiência da aplicação. As preferências são salvas no banco de dados e sincronizadas automaticamente ao fazer login.

### Preferências disponíveis

| Preferência | Valores | Padrão | Descrição |
|---|---|---|---|
| `theme` | `light`, `dark` | `dark` | Tema visual da interface |

### Fluxo de sincronização

1. Após login, o frontend recebe as preferências junto com os dados do usuário no retorno de `/api/auth/me`.
2. O tema é aplicado imediatamente na interface (ex: classe `dark` no `<html>`).
3. Quando o usuário altera uma preferência, o frontend chama `PUT /api/user/preferences` e atualiza o estado local.
4. Não há necessidade de recarregar a página.

### Endpoint de preferências
```
GET    /api/user/preferences          # retorna preferências do usuário autenticado
PUT    /api/user/preferences          # atualiza uma ou mais preferências
```

### Exemplo de payload
```json
// PUT /api/user/preferences
{ "theme": "light" }

// Response
{
  "data": {
    "theme": "light",
    "updated_at": "2025-06-09T12:00:00Z"
  }
}
```

### No frontend (React)

- Criar um `ThemeContext` (ou Zustand store) que lê o tema inicial das preferências retornadas pelo login.
- Persistir a preferência via API a cada troca de tema — **não usar `localStorage` como fonte primária**.
- Aplicar o tema via classe CSS no elemento raiz (`document.documentElement.classList`).

---



### 1. Saldo Calculado (Nunca Persistido)
O saldo atual de uma conta **não é salvo** no banco. É calculado em runtime:

```
saldo_atual = initial_balance
            + SUM(amount WHERE type = 'income')
            - SUM(amount WHERE type = 'expense')
```

Apenas transações com `account_id` preenchido impactam o saldo da conta.

### 2. Categoria: Receita ≠ Despesa
- Categorias têm um `type` fixo: `income` ou `expense`.
- Uma transação do tipo `expense` **deve usar** uma categoria do tipo `expense`.
- Uma transação do tipo `income` **deve usar** uma categoria do tipo `income`.
- Validação obrigatória no backend (Form Request).

### 3. Cartão de Crédito ≠ Despesa Imediata
- Compra no cartão: `credit_card_id` preenchido, `account_id` = null.
- **Não impacta** o saldo da conta no momento da compra.
- Impacta apenas a **fatura do cartão** (soma das transações no período de fatura).
- Quando a fatura é paga, registra-se uma nova transação de `expense` vinculada à conta (`account_id`) que debita o saldo.

### 4. Fatura do Cartão
- A fatura aberta é composta pelas transações com `credit_card_id` cujo `transaction_date` está entre a data de abertura e a data de fechamento vigentes.
- Datas de abertura/fechamento são calculadas a partir de `closing_day`.

### 5. Isolamento por Usuário
- Todas as queries **devem filtrar por `user_id`** do usuário autenticado via Sanctum.
- Nunca retornar dados de outro usuário. Usar policies do Laravel.

---

## Relatórios

### R1 — Gastos por Categoria
```sql
SELECT c.name, SUM(t.amount) AS total
FROM transactions t
JOIN categories c ON t.category_id = c.id
WHERE t.type = 'expense'
  AND t.user_id = :user_id
  AND t.transaction_date BETWEEN :inicio AND :fim
GROUP BY c.name
ORDER BY total DESC
```

### R2 — Saldo por Conta
```sql
SELECT a.name,
  a.initial_balance
  + COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)
  - COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)
  AS saldo_atual
FROM accounts a
LEFT JOIN transactions t ON t.account_id = a.id
WHERE a.user_id = :user_id
GROUP BY a.id, a.name, a.initial_balance
```

### R3 — Gastos no Cartão por Mês
```sql
SELECT cc.name,
  TO_CHAR(t.transaction_date, 'YYYY-MM') AS mes,
  SUM(t.amount) AS total
FROM transactions t
JOIN credit_cards cc ON t.credit_card_id = cc.id
WHERE t.user_id = :user_id
GROUP BY cc.name, mes
ORDER BY mes DESC
```

### R4 — Fatura Aberta de um Cartão
```sql
SELECT t.description, t.amount, t.transaction_date, c.name AS categoria
FROM transactions t
JOIN categories c ON t.category_id = c.id
WHERE t.credit_card_id = :card_id
  AND t.transaction_date BETWEEN :data_abertura AND :data_fechamento
ORDER BY t.transaction_date DESC
```

### R5 — Receitas × Despesas por Período
```sql
SELECT
  TO_CHAR(transaction_date, 'YYYY-MM') AS mes,
  SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS receitas,
  SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS despesas
FROM transactions
WHERE user_id = :user_id
  AND transaction_date BETWEEN :inicio AND :fim
GROUP BY mes
ORDER BY mes
```

---

## Arquitetura do Backend (Laravel 13)

### Estrutura de Diretórios (padrão adotado)
```
app/
├── Http/
│   ├── Controllers/
│   │   └── Api/
│   │       ├── AuthController.php
│   │       ├── AccountController.php
│   │       ├── BankController.php
│   │       ├── CategoryController.php
│   │       ├── CreditCardController.php
│   │       ├── TransactionController.php
│   │       ├── ReportController.php
│   │       └── UserPreferenceController.php
│   ├── Requests/
│   │   ├── StoreAccountRequest.php
│   │   ├── StoreCreditCardRequest.php
│   │   ├── StoreCategoryRequest.php
│   │   └── StoreTransactionRequest.php
│   └── Resources/
│       ├── AccountResource.php
│       ├── CreditCardResource.php
│       ├── CategoryResource.php
│       └── TransactionResource.php
├── Models/
│   ├── User.php
│   ├── Bank.php
│   ├── Account.php
│   ├── CreditCard.php
│   ├── Category.php
│   ├── Transaction.php
│   └── UserPreference.php
├── Services/
│   ├── AccountService.php
│   ├── CreditCardService.php
│   ├── TransactionService.php
│   └── ReportService.php
└── Policies/
    ├── AccountPolicy.php
    ├── CreditCardPolicy.php
    ├── CategoryPolicy.php
    ├── TransactionPolicy.php
    └── UserPreferencePolicy.php
```

### Boas Práticas
- **Service Layer**: regras de negócio nos Services, Controllers apenas orquestram.
- **Form Requests**: validação centralizada com mensagens de erro claras.
- **API Resources**: transformação de modelos em JSON padronizado.
- **Policies**: autorização por recurso, garantindo isolamento de usuários.
- **Repository Pattern**: opcional, mas preferível para queries complexas de relatórios.

---

## Endpoints da API (REST)

### Autenticação
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
GET    /api/auth/me
```

### Banks (leitura pública/autenticada)
```
GET    /api/banks
```

### Accounts
```
GET    /api/accounts
POST   /api/accounts
GET    /api/accounts/{id}
PUT    /api/accounts/{id}
DELETE /api/accounts/{id}
```

### Credit Cards
```
GET    /api/credit-cards
POST   /api/credit-cards
GET    /api/credit-cards/{id}
PUT    /api/credit-cards/{id}
DELETE /api/credit-cards/{id}
GET    /api/credit-cards/{id}/invoice         # fatura aberta
```

### Categories
```
GET    /api/categories
POST   /api/categories
GET    /api/categories/{id}
PUT    /api/categories/{id}
DELETE /api/categories/{id}
```

### Transactions
```
GET    /api/transactions          # com filtros: period, category, account, credit_card, type
POST   /api/transactions
GET    /api/transactions/{id}
PUT    /api/transactions/{id}
DELETE /api/transactions/{id}
```

### Reports
```
GET    /api/reports/expenses-by-category    # ?start_date=&end_date=
GET    /api/reports/balance-by-account
GET    /api/reports/card-expenses-by-month  # ?credit_card_id=
GET    /api/reports/card-invoice            # ?credit_card_id=&month=YYYY-MM
GET    /api/reports/income-vs-expenses      # ?start_date=&end_date=
```

---

## Arquitetura do Frontend (React + TypeScript)

### Estrutura de Diretórios
```
src/
├── api/
│   ├── axios.ts               # instância Axios com baseURL e interceptors
│   ├── auth.ts
│   ├── accounts.ts
│   ├── creditCards.ts
│   ├── categories.ts
│   ├── transactions.ts
│   └── reports.ts
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   └── Header.tsx
│   └── ui/                    # componentes reutilizáveis
├── hooks/
│   ├── useAuth.ts
│   ├── useAccounts.ts
│   ├── useCreditCards.ts
│   ├── useCategories.ts
│   ├── useTransactions.ts
│   └── useTheme.ts
├── pages/
│   ├── Dashboard.tsx
│   ├── Transactions.tsx
│   ├── Accounts.tsx
│   ├── CreditCards.tsx
│   ├── Categories.tsx
│   └── Reports.tsx
├── types/
│   └── index.ts               # interfaces TypeScript para todos os modelos
└── App.tsx
```

### Convenções
- Custom hooks para encapsular lógica de negócio e chamadas à API.
- TypeScript strict mode ativado.
- Axios interceptors para injetar token Sanctum e tratar erros 401.

---

## Infraestrutura Docker

### Containers
| Container | Imagem | Porta | Função |
|---|---|---|---|
| frontend | node:20-alpine | 5173 | Vite dev server / build estático |
| backend | php:8.3-fpm + nginx | 8000 | Laravel 13 API REST |
| database | postgres:16-alpine | 5432 | PostgreSQL |
| traefik | traefik:v3 | 80/443 | Reverse proxy, SSL, roteamento |

### Variáveis de Ambiente (.env backend)
```
APP_NAME="Finanças Pessoais"
APP_ENV=local
APP_KEY=
APP_DEBUG=true
APP_URL=http://localhost

DB_CONNECTION=pgsql
DB_HOST=database
DB_PORT=5432
DB_DATABASE=financas
DB_USERNAME=postgres
DB_PASSWORD=secret

SANCTUM_STATEFUL_DOMAINS=localhost:5173
FRONTEND_URL=http://localhost:5173
```

---

## Testes (PHPUnit)

### Cobertura esperada
- **Unit Tests**: Services (cálculo de saldo, validação de categoria, lógica de fatura)
- **Feature Tests**: todos os endpoints da API (autenticação, CRUD, relatórios)
- **Factory + Seeders**: dados realistas para desenvolvimento e testes

### Nomenclatura
```
tests/
├── Unit/
│   ├── AccountServiceTest.php
│   ├── TransactionServiceTest.php
│   └── ReportServiceTest.php
└── Feature/
    ├── AuthTest.php
    ├── AccountTest.php
    ├── CreditCardTest.php
    ├── CategoryTest.php
    ├── TransactionTest.php
    └── ReportTest.php
```

---

## Checklist de Implementação

### Fase 1 — Backend (Base)
- [ ] Setup Laravel 13 + Sanctum + PostgreSQL
- [ ] Migrations para todas as tabelas (incluindo `user_preferences`)
- [ ] Models com relacionamentos Eloquent
- [ ] Factories e Seeders (incluindo seed de banks brasileiros)
- [ ] Autenticação (register, login, logout, me) com criação automática de `user_preferences`
- [ ] Rate limiting no endpoint de login
- [ ] Configuração de expiração de tokens Sanctum

### Fase 2 — Backend (CRUD)
- [ ] CRUD de Accounts com Policy (filtro obrigatório por user_id)
- [ ] CRUD de CreditCards com Policy (filtro obrigatório por user_id)
- [ ] CRUD de Categories com Policy (filtro obrigatório por user_id)
- [ ] CRUD de Transactions com validações de regras de negócio
- [ ] Endpoint GET/PUT de UserPreferences
- [ ] Form Requests para todos os endpoints
- [ ] API Resources para todas as entidades (campo `password` nunca exposto)

### Fase 3 — Backend (Relatórios e Segurança)
- [ ] ReportService com os 5 relatórios
- [ ] ReportController com endpoints documentados
- [ ] Testes unitários dos Services
- [ ] Testes de feature de todos os endpoints
- [ ] Testes de segurança: acesso cruzado entre usuários deve retornar 403
- [ ] Testes de segurança: endpoints sem token devem retornar 401

### Fase 4 — Frontend
- [ ] Setup React + TypeScript + Vite
- [ ] Configuração do Axios com interceptors (token + tratamento de 401/403)
- [ ] Tipos TypeScript para todos os modelos
- [ ] Autenticação (login, registro, logout)
- [ ] Token armazenado em memória ou httpOnly cookie — nunca em localStorage
- [ ] ThemeContext com sincronização via API (não localStorage)
- [ ] Hook `useTheme` para troca e persistência de tema (light/dark)
- [ ] Páginas: Dashboard, Transações, Contas, Cartões, Categorias, Relatórios
- [ ] Custom hooks para todas as entidades

### Fase 5 — Infraestrutura
- [ ] docker-compose.yml com os 4 containers
- [ ] Configuração do Traefik
- [ ] Variáveis de ambiente para produção
- [ ] README com instruções de setup

---

## Observações Importantes

1. **`amount` sempre positivo**: o campo `type` (`income`/`expense`) define a direção da movimentação.
2. **Decimal para dinheiro**: usar `decimal(15,2)` no PostgreSQL, nunca `float`.
3. **`closing_day` e `due_day`**: valores entre 1 e 28 (evitar problemas com meses curtos).
4. **Soft deletes**: considerar `SoftDeletes` nos models para não perder histórico ao deletar contas/cartões.
5. **Timezone**: configurar `APP_TIMEZONE=America/Sao_Paulo` no Laravel.
6. **CORS**: configurar para permitir requisições **apenas** do domínio do frontend.
7. **Segurança é prioridade**: qualquer implementação que viole o isolamento de dados entre usuários deve ser tratada como bug crítico e corrigida imediatamente, antes de qualquer outra feature.
8. **Preferências criadas no registro**: ao criar um novo usuário, criar automaticamente um registro em `user_preferences` com os valores padrão (tema `dark`).