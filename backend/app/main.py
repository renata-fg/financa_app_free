import os
import re

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from .categorias import CATEGORIAS, grupo_padrao
from .database import Base, engine, SessionLocal
from .models import Categoria, CategoriaGrupo
from .routers import (
    faturas,
    extratos,
    processar,
    categorias as categorias_router,
    metas,
    pagamentos,
    sugestoes,
    perguntas,
    regras,
)

Base.metadata.create_all(bind=engine)

# Migração leve: adiciona colunas novas em bancos já existentes (SQLAlchemy só cria
# tabelas que faltam, não altera tabelas já existentes). Só se aplica a bancos
# SQLite antigos — um Postgres novo já nasce com o schema atual via create_all.
if engine.dialect.name == "sqlite":
    with engine.begin() as conn:
        colunas = {row[1] for row in conn.execute(text("PRAGMA table_info(transacoes)"))}
        if "categoria" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN categoria VARCHAR"))
        if "parcela_atual" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN parcela_atual INTEGER"))
        if "parcela_total" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN parcela_total INTEGER"))
        if "tipo" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN tipo VARCHAR"))
        if "categoria_banco" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN categoria_banco VARCHAR"))
        if "cidade_fatura" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN cidade_fatura VARCHAR"))
        if "apelido" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN apelido VARCHAR"))
        if "nota" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN nota VARCHAR"))
        if "local" not in colunas:
            conn.execute(text("ALTER TABLE transacoes ADD COLUMN local VARCHAR"))

        # Migração única: a coluna "nota" antiga (uma só, sobrescrita a cada
        # resposta) virou a tabela notas_transacao (várias notas por transação).
        # Só copia quem ainda não tem nenhuma linha migrada, pra não duplicar.
        linhas_nota_antiga = conn.execute(
            text("SELECT id, nota, criado_em FROM transacoes WHERE nota IS NOT NULL AND trim(nota) != ''")
        ).fetchall()
        for id_, texto_nota, criado_em in linhas_nota_antiga:
            ja_migrada = conn.execute(
                text("SELECT 1 FROM notas_transacao WHERE transacao_id = :id"), {"id": id_}
            ).first()
            if not ja_migrada:
                conn.execute(
                    text(
                        "INSERT INTO notas_transacao (transacao_id, texto, criado_em) "
                        "VALUES (:id, :texto, :criado_em)"
                    ),
                    {"id": id_, "texto": texto_nota, "criado_em": criado_em},
                )

        # "nome_original" (nome do arquivo como foi enviado, nunca renomeado) —
        # pra quem já tinha arquivos enviados antes dessa coluna existir, dá pra
        # recuperar o nome original a partir do caminho salvo em disco, que segue
        # o padrão "<uuid hex>_<nome original>.pdf".
        PREFIXO_UUID_RE = re.compile(r"^[0-9a-f]{32}_")
        for tabela in ("faturas", "extratos"):
            colunas_tabela = {row[1] for row in conn.execute(text(f"PRAGMA table_info({tabela})"))}
            if "nome_original" not in colunas_tabela:
                conn.execute(text(f"ALTER TABLE {tabela} ADD COLUMN nome_original VARCHAR"))

            linhas = conn.execute(
                text(f"SELECT id, caminho_arquivo FROM {tabela} WHERE nome_original IS NULL")
            ).fetchall()
            for id_, caminho in linhas:
                nome_base = os.path.basename(caminho or "")
                nome_original = PREFIXO_UUID_RE.sub("", nome_base) or nome_base
                conn.execute(
                    text(f"UPDATE {tabela} SET nome_original = :nome WHERE id = :id"),
                    {"nome": nome_original, "id": id_},
                )

        colunas_categorias = {row[1] for row in conn.execute(text("PRAGMA table_info(categorias)"))}
        if "descricao" not in colunas_categorias:
            conn.execute(text("ALTER TABLE categorias ADD COLUMN descricao TEXT"))
        if "cor" not in colunas_categorias:
            conn.execute(text("ALTER TABLE categorias ADD COLUMN cor VARCHAR"))

        colunas_gastos = {row[1] for row in conn.execute(text("PRAGMA table_info(gastos_recorrentes)"))}
        if "ativo" not in colunas_gastos:
            conn.execute(text("ALTER TABLE gastos_recorrentes ADD COLUMN ativo BOOLEAN DEFAULT 1 NOT NULL"))

        colunas_faturas = {row[1] for row in conn.execute(text("PRAGMA table_info(faturas)"))}
        if "rascunho_transacoes" not in colunas_faturas:
            conn.execute(text("ALTER TABLE faturas ADD COLUMN rascunho_transacoes TEXT"))

        colunas_extratos = {row[1] for row in conn.execute(text("PRAGMA table_info(extratos)"))}
        if "rascunho_transacoes" not in colunas_extratos:
            conn.execute(text("ALTER TABLE extratos ADD COLUMN rascunho_transacoes TEXT"))

        colunas_metas = {row[1] for row in conn.execute(text("PRAGMA table_info(metas)"))}
        if "mes_inicio" not in colunas_metas:
            conn.execute(text("ALTER TABLE metas ADD COLUMN mes_inicio VARCHAR"))
        if "mes_fim" not in colunas_metas:
            conn.execute(text("ALTER TABLE metas ADD COLUMN mes_fim VARCHAR"))
        if "tipo" not in colunas_metas:
            conn.execute(text("ALTER TABLE metas ADD COLUMN tipo VARCHAR DEFAULT 'manual'"))

        # Metas passaram a poder ter mais de um período por categoria — remove a
        # constraint antiga UNIQUE(categoria), que o SQLite só permite tirar
        # reconstruindo a tabela.
        sql_tabela = conn.execute(
            text("SELECT sql FROM sqlite_master WHERE name = 'metas'")
        ).scalar()
        if sql_tabela and "UNIQUE" in sql_tabela:
            conn.execute(text("ALTER TABLE metas RENAME TO metas_old_unique"))
            conn.execute(
                text(
                    """
                    CREATE TABLE metas (
                        id INTEGER NOT NULL PRIMARY KEY,
                        categoria VARCHAR NOT NULL,
                        valor_limite FLOAT NOT NULL,
                        mes_inicio VARCHAR,
                        mes_fim VARCHAR,
                        tipo VARCHAR DEFAULT 'manual'
                    )
                    """
                )
            )
            conn.execute(
                text(
                    """
                    INSERT INTO metas (id, categoria, valor_limite, mes_inicio, mes_fim, tipo)
                    SELECT id, categoria, valor_limite, mes_inicio, mes_fim, tipo FROM metas_old_unique
                    """
                )
            )
            conn.execute(text("DROP TABLE metas_old_unique"))

# Semeia a tabela de categorias com a lista padrão na primeira execução.
with SessionLocal() as db:
    if db.query(Categoria).count() == 0:
        for nome in CATEGORIAS:
            db.add(Categoria(nome=nome))
        db.commit()

    # Garante que toda categoria (padrão ou criada pelo usuário) tenha uma
    # classificação 50-30-20 — sem isso ela ficaria de fora da barra.
    ja_classificadas = {g.categoria for g in db.query(CategoriaGrupo).all()}
    todas_categorias = {c.nome for c in db.query(Categoria).all()}
    for nome in todas_categorias - ja_classificadas:
        db.add(CategoriaGrupo(categoria=nome, grupo=grupo_padrao(nome)))
    db.commit()

app = FastAPI(title="Finanças App")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(faturas.router)
app.include_router(extratos.router)
app.include_router(processar.router)
app.include_router(categorias_router.router)
app.include_router(metas.router)
app.include_router(pagamentos.router)
app.include_router(sugestoes.router)
app.include_router(perguntas.router)
app.include_router(regras.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}
