"""Garante que toda agregação usada pelos gráficos exclui transações
"pagamento_fatura" (neutras) — elas são abatimento/transferência, não devem
contar como entrada, saída, gasto por categoria nem como compra repetida."""

from .conftest import criar_transacao


def test_50_30_20_exclui_neutro_do_gasto_e_da_poupanca(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=-200.0, categoria="Lazer", data_iso="2026-01-10")
    # Pagamento de fatura "gigante" que, se contado, derrubaria a poupança.
    criar_transacao(
        db_session,
        valor=-500.0,
        categoria="Lazer",
        tipo="pagamento_fatura",
        data_iso="2026-01-12",
    )

    resposta = client.get("/api/resumo/50-30-20")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["total_entradas"] == 1000.0
    assert dados["estilo_vida_valor"] == 200.0
    assert dados["poupanca_valor"] == 800.0


def test_gastos_repetidos_nao_conta_pagamento_fatura(client, db_session):
    criar_transacao(db_session, descricao="Padaria Do Bairro", valor=-20.0, data_iso="2026-01-05")
    criar_transacao(db_session, descricao="Padaria Do Bairro", valor=-25.0, data_iso="2026-01-10")
    # Mesmo nome, mas é um pagamento de fatura — não pode somar nem contar no agrupamento.
    criar_transacao(
        db_session,
        descricao="Padaria Do Bairro",
        valor=-1000.0,
        tipo="pagamento_fatura",
        data_iso="2026-01-15",
    )

    resposta = client.get("/api/resumo/gastos-repetidos")
    assert resposta.status_code == 200
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    item = itens[0]
    assert item["quantidade"] == 2
    assert item["valor_total"] == 45.0


def test_assinaturas_recorrentes_ignora_pagamento_fatura(client, db_session):
    criar_transacao(
        db_session,
        descricao="Netflix.com",
        categoria="Assinaturas",
        valor=-39.9,
        data_iso="2026-01-05",
    )
    criar_transacao(
        db_session,
        descricao="Netflix.com",
        categoria="Assinaturas",
        valor=-39.9,
        data_iso="2026-02-05",
    )
    # Pagamento de fatura classificado (por engano ou não) como "Assinaturas" —
    # não pode inflar o valor mensal médio nem o total anual projetado.
    criar_transacao(
        db_session,
        descricao="Netflix.com",
        categoria="Assinaturas",
        valor=-2000.0,
        tipo="pagamento_fatura",
        data_iso="2026-02-10",
    )

    resposta = client.get("/api/resumo/assinaturas-recorrentes")
    assert resposta.status_code == 200
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    assert itens[0]["valor_mensal"] == 39.9


def test_metas_progresso_exclui_pagamento_fatura(client, db_session):
    from app.models import MetaCategoria

    meta = MetaCategoria(
        categoria="Lazer", valor_limite=100.0, mes_inicio="2026-01", mes_fim="2026-01"
    )
    db_session.add(meta)
    db_session.commit()

    criar_transacao(db_session, categoria="Lazer", valor=-30.0, data_iso="2026-01-05")
    criar_transacao(
        db_session,
        categoria="Lazer",
        valor=-900.0,
        tipo="pagamento_fatura",
        data_iso="2026-01-10",
    )

    resposta = client.get("/api/metas/progresso", params={"mes": "2026-01"})
    assert resposta.status_code == 200
    progresso = resposta.json()[0]
    assert progresso["gasto"] == 30.0


def test_categorias_sem_meta_exclui_pagamento_fatura(client, db_session):
    criar_transacao(db_session, categoria="Educação", valor=-50.0, data_iso="2026-01-05")
    criar_transacao(
        db_session,
        categoria="Educação",
        valor=-700.0,
        tipo="pagamento_fatura",
        data_iso="2026-01-10",
    )

    resposta = client.get("/api/metas/sem-meta", params={"mes": "2026-01"})
    assert resposta.status_code == 200
    itens = {i["categoria"]: i["gasto"] for i in resposta.json()}
    assert itens["Educação"] == 50.0
