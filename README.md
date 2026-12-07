# Finanças App

App para enviar faturas e extratos bancários (PDF), extrair as transações e unificá-las em um banco de dados local.

## Backend (FastAPI + SQLite)

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API em `http://localhost:8000`. Banco SQLite e arquivos enviados ficam em `backend/data/`.

### Endpoints principais
- `POST /api/faturas/upload` — envia um PDF de fatura
- `POST /api/extratos/upload` — envia um PDF de extrato
- `GET /api/faturas` / `GET /api/extratos` — lista arquivos enviados
- `DELETE /api/faturas/{id}` / `DELETE /api/extratos/{id}` — remove um arquivo
- `POST /api/processar` — extrai o texto dos PDFs pendentes e cria transações na tabela unificada
- `GET /api/transacoes` — lista as transações unificadas
- `GET /api/resumo` — totais por mês, por origem e maiores gastos (usado pela aba Gráficos)

## Frontend (React + Vite)

```bash
cd frontend
npm install
npm run dev
```

App em `http://localhost:5173`. Menu lateral com três abas:
- **Enviar** — upload de PDFs de faturas/extratos e processamento
- **Gráficos** — entradas x saídas por mês, distribuição por origem e maiores gastos
- **Explorar** — tabela de todas as transações unificadas, com busca, filtro por origem e ordenação por coluna

## Como funciona

1. Na aba **Enviar**, arraste ou selecione PDFs de faturas e extratos.
2. Clique em **Processar e unificar** — o backend extrai o texto de cada PDF e usa uma heurística (procura linhas com data + valor monetário) para identificar transações.
3. As transações extraídas são salvas na tabela `transacoes`, unificando dados vindos de faturas e extratos.

A extração é genérica (baseada em padrões de data `dd/mm/aaaa` e valor `R$ 0,00`); PDFs com layouts muito diferentes podem precisar de ajustes em `backend/app/pdf_parser.py`.
