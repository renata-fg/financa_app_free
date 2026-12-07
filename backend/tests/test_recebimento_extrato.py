"""Sugestão de "Valor recebido" a partir das entradas do extrato/fatura do mês."""

from .conftest import criar_transacao


def test_recebimento_sugere_soma_das_entradas_do_mes(client, db_session):
    criar_transacao(db_session, valor=5000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=200.0, data_iso="2026-01-10")
    criar_transacao(db_session, valor=-300.0, data_iso="2026-01-12")  # saída, não entra na soma

    resposta = client.get("/api/pagamentos-mensais/recebimento", params={"mes": "2026-01"})
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["valor_extrato"] == 5200.0
    assert dados["transacoes_extrato"] == 2


def test_recebimento_ignora_pagamento_fatura_na_sugestao(client, db_session):
    criar_transacao(db_session, valor=5000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=800.0, tipo="pagamento_fatura", data_iso="2026-01-12")

    resposta = client.get("/api/pagamentos-mensais/recebimento", params={"mes": "2026-01"})
    dados = resposta.json()
    assert dados["valor_extrato"] == 5000.0
    assert dados["transacoes_extrato"] == 1


def test_recebimento_sem_entradas_no_mes_nao_sugere_nada(client, db_session):
    resposta = client.get("/api/pagamentos-mensais/recebimento", params={"mes": "2026-01"})
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["valor_extrato"] is None
    assert dados["transacoes_extrato"] == 0


def test_recebimento_sugestao_e_independente_do_valor_salvo_manualmente(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-02-05")

    client.put("/api/pagamentos-mensais/recebimento", params={"mes": "2026-02"}, json={"valor": 1234.0})

    resposta = client.get("/api/pagamentos-mensais/recebimento", params={"mes": "2026-02"})
    dados = resposta.json()
    assert dados["valor"] == 1234.0
    assert dados["valor_extrato"] == 1000.0


def test_recebimento_so_considera_entradas_do_mes_pedido(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(db_session, valor=2000.0, data_iso="2026-02-05")

    resposta = client.get("/api/pagamentos-mensais/recebimento", params={"mes": "2026-01"})
    assert resposta.json()["valor_extrato"] == 1000.0
