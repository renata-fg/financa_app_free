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
    "descricao": "Compra teste",
    "categoria": "Outros",
    "valor": -50.0,
    "parcela_atual": None,
    "parcela_total": None,
    "tipo": None,
    "categoria_banco": None,
    "cidade_fatura": None,
}


def test_salvar_rascunho_fatura_marca_em_revisao(client, db_session):
    fatura = criar_fatura(db_session)

    resposta = client.post(f"/api/faturas/{fatura.id}/rascunho", json=[LINHA])
    assert resposta.status_code == 200
    assert resposta.json()["status"] == "em_revisao"

    db_session.refresh(fatura)
    assert fatura.status == "em_revisao"
    assert fatura.rascunho_transacoes is not None


def test_revisar_fatura_em_revisao_retorna_rascunho_sem_reprocessar(client, db_session):
    fatura = criar_fatura(db_session)
    client.post(f"/api/faturas/{fatura.id}/rascunho", json=[LINHA])

    resposta = client.get(f"/api/faturas/{fatura.id}/transacoes")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["status"] == "em_revisao"
    assert len(dados["transacoes"]) == 1
    assert dados["transacoes"][0]["descricao"] == "Compra teste"


def test_salvar_definitivo_fatura_limpa_rascunho(client, db_session):
    fatura = criar_fatura(db_session, status="em_revisao", rascunho_transacoes="[]")

    resposta = client.post(f"/api/faturas/{fatura.id}/transacoes", json=[LINHA])
    assert resposta.status_code == 200
    assert resposta.json()["status"] == "processado"

    db_session.refresh(fatura)
    assert fatura.status == "processado"
    assert fatura.rascunho_transacoes is None


def test_salvar_rascunho_extrato_marca_em_revisao(client, db_session):
    extrato = criar_extrato(db_session)

    resposta = client.post(f"/api/extratos/{extrato.id}/rascunho", json=[LINHA])
    assert resposta.status_code == 200
    assert resposta.json()["status"] == "em_revisao"

    db_session.refresh(extrato)
    assert extrato.status == "em_revisao"
    assert extrato.rascunho_transacoes is not None


def test_rascunho_fatura_inexistente_retorna_404(client, db_session):
    resposta = client.post("/api/faturas/9999/rascunho", json=[LINHA])
    assert resposta.status_code == 404
