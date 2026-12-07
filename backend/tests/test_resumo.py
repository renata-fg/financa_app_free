from .conftest import criar_transacao


def test_resumo_soma_entradas_e_saidas(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=-300.0, data_iso="2026-01-10")

    resposta = client.get("/api/resumo")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["total_entradas"] == 1000.0
    assert dados["total_saidas"] == 300.0
    assert dados["saldo"] == 700.0


def test_resumo_agrupa_por_dia(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=-300.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=-50.0, data_iso="2026-01-06")

    resposta = client.get("/api/resumo")
    por_dia = {d["dia"]: d for d in resposta.json()["por_dia"]}
    assert por_dia["2026-01-05"]["entradas"] == 1000.0
    assert por_dia["2026-01-05"]["saidas"] == 300.0
    assert por_dia["2026-01-06"]["saidas"] == 50.0


def test_resumo_exclui_pagamento_fatura_dos_totais(client, db_session):
    # Essa é a regressão que já causou double-counting real (R$14.294,46) —
    # pagamento da própria fatura não pode contar como entrada nem saída.
    criar_transacao(db_session, valor=2000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=-500.0, data_iso="2026-01-10")
    criar_transacao(
        db_session,
        valor=-500.0,
        data_iso="2026-01-12",
        tipo="pagamento_fatura",
        descricao="Pagamento de fatura",
    )

    resposta = client.get("/api/resumo")
    dados = resposta.json()
    assert dados["total_entradas"] == 2000.0
    assert dados["total_saidas"] == 500.0
    assert dados["quantidade_transacoes"] == 2


def test_resumo_filtra_por_periodo(client, db_session):
    criar_transacao(db_session, valor=100.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=200.0, data_iso="2026-03-05")

    resposta = client.get("/api/resumo", params={"data_inicio": "2026-02-01", "data_fim": "2026-03-31"})
    dados = resposta.json()
    assert dados["total_entradas"] == 200.0


def test_resumo_filtra_por_origem_e_categoria(client, db_session):
    criar_transacao(db_session, valor=-50.0, origem="fatura", categoria="Lazer")
    criar_transacao(db_session, valor=-80.0, origem="extrato", categoria="Transporte")

    resposta = client.get("/api/resumo", params={"origem": "fatura"})
    assert resposta.json()["quantidade_transacoes"] == 1

    resposta = client.get("/api/resumo", params={"categoria": "Transporte"})
    assert resposta.json()["quantidade_transacoes"] == 1
