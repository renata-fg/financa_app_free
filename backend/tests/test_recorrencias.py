"""US-26: Possíveis recorrências — cada critério de aceite do ticket coberto."""
from .conftest import criar_transacao


def test_sem_transacoes_nao_detecta_nada(client, db_session):
    resposta = client.get("/api/transacoes/recorrencias")
    assert resposta.status_code == 200
    assert resposta.json() == []


def test_detecta_padrao_com_valor_e_intervalo_regulares(client, db_session):
    for data_iso in ["2026-01-05", "2026-02-04", "2026-03-06", "2026-04-05"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="NETFLIX.COM", valor=-39.90)

    resposta = client.get("/api/transacoes/recorrencias")
    padroes = resposta.json()
    assert len(padroes) == 1
    padrao = padroes[0]
    assert padrao["confianca"] in ("alta", "media")
    assert padrao["quantidade_ocorrencias"] == 4
    assert len(padrao["transacao_ids"]) == 4
    # critério 4: frequência estimada presente quando há dados suficientes.
    assert padrao["frequencia_estimada"] is not None
    assert "30" in padrao["frequencia_estimada"]


def test_nao_detecta_com_menos_de_tres_ocorrencias(client, db_session):
    criar_transacao(db_session, data_iso="2026-01-05", descricao="NETFLIX.COM", valor=-39.90)
    criar_transacao(db_session, data_iso="2026-02-04", descricao="NETFLIX.COM", valor=-39.90)

    resposta = client.get("/api/transacoes/recorrencias")
    assert resposta.json() == []


def test_nao_agrupa_estabelecimentos_diferentes(client, db_session):
    for data_iso in ["2026-01-05", "2026-02-04", "2026-03-06"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="NETFLIX.COM", valor=-39.90)
    for data_iso in ["2026-01-10", "2026-02-10", "2026-03-10"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="SPOTIFY", valor=-21.90)

    resposta = client.get("/api/transacoes/recorrencias")
    nomes = {p["nome"] for p in resposta.json()}
    assert nomes == {"Netflix", "Spotify"}
    for padrao in resposta.json():
        assert padrao["quantidade_ocorrencias"] == 3


def test_baixa_confianca_fica_oculta(client, db_session):
    # Mesmas compras, mas valores e datas totalmente erráticos — não é um padrão.
    criar_transacao(db_session, data_iso="2026-01-05", descricao="LOJA XPTO", valor=-10.0)
    criar_transacao(db_session, data_iso="2026-01-20", descricao="LOJA XPTO", valor=-310.0)
    criar_transacao(db_session, data_iso="2026-05-02", descricao="LOJA XPTO", valor=-57.0)

    resposta = client.get("/api/transacoes/recorrencias")
    assert resposta.json() == []


def test_nao_altera_a_transacao_original(client, db_session):
    for data_iso in ["2026-01-05", "2026-02-04", "2026-03-06"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="NETFLIX.COM", categoria="Outros", valor=-39.90)

    client.get("/api/transacoes/recorrencias")

    transacoes = client.get("/api/transacoes").json()
    assert all(t["categoria"] == "Outros" for t in transacoes)


def test_ignora_entradas_e_pagamento_de_fatura(client, db_session):
    for data_iso in ["2026-01-05", "2026-02-04", "2026-03-06"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="NETFLIX.COM", valor=39.90)  # entrada
    for data_iso in ["2026-01-06", "2026-02-07", "2026-03-08"]:
        criar_transacao(db_session, data_iso=data_iso, descricao="FATURA ITAU", valor=-39.90, tipo="pagamento_fatura")

    resposta = client.get("/api/transacoes/recorrencias")
    assert resposta.json() == []
