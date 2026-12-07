"""Em quais dias da semana os gastos variáveis se concentram (US-24)."""
from .conftest import criar_transacao


def test_sem_transacoes_retorna_tudo_zerado(client, db_session):
    resposta = client.get("/api/resumo/gastos-por-dia-semana")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["total_variavel"] == 0.0
    assert len(dados["dias"]) == 7
    assert all(d["total"] == 0.0 for d in dados["dias"])
    assert dados["dia_destaque"] is None
    assert dados["insight"] is None


def test_agrupa_gastos_variaveis_por_dia_da_semana(client, db_session):
    # 2026-01-05 é segunda, 2026-01-10 é sábado.
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=-50.0)
    criar_transacao(db_session, data_iso="2026-01-10", categoria="Restaurante", valor=-100.0)
    criar_transacao(db_session, data_iso="2026-01-10", categoria="Restaurante", valor=-50.0)

    resposta = client.get("/api/resumo/gastos-por-dia-semana")
    dados = resposta.json()
    assert dados["total_variavel"] == 200.0

    por_label = {d["dia_label"]: d for d in dados["dias"]}
    assert por_label["Segunda"]["total"] == 50.0
    assert por_label["Sábado"]["total"] == 150.0
    assert por_label["Sábado"]["percentual"] == 75.0
    assert por_label["Domingo"]["total"] == 0.0


def test_destaca_o_dia_e_a_categoria_de_maior_gasto(client, db_session):
    criar_transacao(db_session, data_iso="2026-01-10", categoria="Restaurante", valor=-100.0)
    criar_transacao(db_session, data_iso="2026-01-10", categoria="Lazer", valor=-20.0)
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=-10.0)

    resposta = client.get("/api/resumo/gastos-por-dia-semana")
    dados = resposta.json()
    assert dados["dia_destaque"] == "Sábado"
    assert dados["categoria_destaque"] == "Restaurante"
    assert "Sábado" in dados["insight"]
    assert "Restaurante" in dados["insight"]


def test_exclui_gastos_essenciais_fixos(client, db_session):
    # "Moradia" é essencial por padrão — não deve entrar na conta.
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Moradia", valor=-2000.0)
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=-30.0)

    resposta = client.get("/api/resumo/gastos-por-dia-semana")
    dados = resposta.json()
    assert dados["total_variavel"] == 30.0


def test_exclui_entradas_e_pagamento_de_fatura(client, db_session):
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=500.0)  # entrada
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=-80.0, tipo="pagamento_fatura")

    resposta = client.get("/api/resumo/gastos-por-dia-semana")
    dados = resposta.json()
    assert dados["total_variavel"] == 0.0


def test_respeita_filtro_de_periodo(client, db_session):
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Lazer", valor=-10.0)
    criar_transacao(db_session, data_iso="2026-02-05", categoria="Lazer", valor=-20.0)

    resposta = client.get(
        "/api/resumo/gastos-por-dia-semana", params={"data_inicio": "2026-01-01", "data_fim": "2026-01-31"}
    )
    dados = resposta.json()
    assert dados["total_variavel"] == 10.0
