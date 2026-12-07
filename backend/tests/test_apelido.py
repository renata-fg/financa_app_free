"""Apelido de transação: editável na revisão, nunca sobrescreve a descrição original."""
from app.models import Fatura, Extrato


def criar_fatura(db_session, **kwargs):
    defaults = dict(nome_arquivo="Fatura teste.pdf", caminho_arquivo="/tmp/fake.pdf", status="recebido")
    defaults.update(kwargs)
    f = Fatura(**defaults)
    db_session.add(f)
    db_session.commit()
    db_session.refresh(f)
    return f


def criar_extrato(db_session, **kwargs):
    defaults = dict(nome_arquivo="Extrato teste.pdf", caminho_arquivo="/tmp/fake.pdf", status="recebido")
    defaults.update(kwargs)
    e = Extrato(**defaults)
    db_session.add(e)
    db_session.commit()
    db_session.refresh(e)
    return e


LINHA = {
    "data": "10/01/2026",
    "data_iso": "2026-01-10",
    "descricao": "POSTO SHELL 1234 SAO PAULO",
    "apelido": "Posto do trabalho",
    "categoria": "Transporte",
    "valor": -200.0,
}


def test_salvar_fatura_grava_apelido_mantendo_descricao_original(client, db_session):
    fatura = criar_fatura(db_session)

    resposta = client.post(f"/api/faturas/{fatura.id}/transacoes", json=[LINHA])
    assert resposta.status_code == 200
    transacao = resposta.json()["transacoes"][0]
    assert transacao["descricao"] == "POSTO SHELL 1234 SAO PAULO"
    assert transacao["apelido"] == "Posto do trabalho"

    listagem = client.get("/api/transacoes").json()
    assert listagem[0]["descricao"] == "POSTO SHELL 1234 SAO PAULO"
    assert listagem[0]["apelido"] == "Posto do trabalho"


def test_salvar_extrato_grava_apelido(client, db_session):
    extrato = criar_extrato(db_session)

    resposta = client.post(f"/api/extratos/{extrato.id}/transacoes", json=[LINHA])
    assert resposta.status_code == 200
    assert resposta.json()["transacoes"][0]["apelido"] == "Posto do trabalho"


def test_salvar_fatura_sem_apelido_fica_none(client, db_session):
    fatura = criar_fatura(db_session)
    linha_sem_apelido = {**LINHA, "apelido": None}

    resposta = client.post(f"/api/faturas/{fatura.id}/transacoes", json=[linha_sem_apelido])
    assert resposta.json()["transacoes"][0]["apelido"] is None


def test_salvar_fatura_apelido_so_espacos_vira_none(client, db_session):
    fatura = criar_fatura(db_session)
    linha_espacos = {**LINHA, "apelido": "   "}

    client.post(f"/api/faturas/{fatura.id}/transacoes", json=[linha_espacos])

    listagem = client.get("/api/transacoes").json()
    assert listagem[0]["apelido"] is None


def test_revisar_fatura_processada_devolve_apelido_salvo(client, db_session):
    fatura = criar_fatura(db_session)
    client.post(f"/api/faturas/{fatura.id}/transacoes", json=[LINHA])

    resposta = client.get(f"/api/faturas/{fatura.id}/transacoes")
    assert resposta.json()["transacoes"][0]["apelido"] == "Posto do trabalho"
