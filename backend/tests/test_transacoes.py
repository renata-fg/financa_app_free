from .conftest import criar_transacao


def test_listar_transacoes(client, db_session):
    criar_transacao(db_session, descricao="A")
    criar_transacao(db_session, descricao="B")

    resposta = client.get("/api/transacoes")
    assert resposta.status_code == 200
    assert len(resposta.json()) == 2


def test_atualizar_transacao(client, db_session):
    t = criar_transacao(db_session, descricao="Original", categoria="Outros", valor=-10.0)

    resposta = client.patch(
        f"/api/transacoes/{t.id}",
        json={
            "descricao": "Atualizada",
            "categoria": "Lazer",
            "valor": -25.5,
            "tipo": None,
            "parcela_atual": None,
            "parcela_total": None,
        },
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["descricao"] == "Atualizada"
    assert dados["categoria"] == "Lazer"
    assert dados["valor"] == -25.5


def test_atualizar_transacao_define_local_manualmente(client, db_session):
    t = criar_transacao(db_session, descricao="Original")

    resposta = client.patch(
        f"/api/transacoes/{t.id}",
        json={"local": "Shopping XPTO", "tipo": None, "parcela_atual": None, "parcela_total": None},
    )
    assert resposta.status_code == 200
    assert resposta.json()["local"] == "Shopping XPTO"

    resposta = client.patch(
        f"/api/transacoes/{t.id}",
        json={"tipo": None, "parcela_atual": None, "parcela_total": None},
    )
    assert resposta.json()["local"] is None


def test_atualizar_transacao_inexistente_retorna_404(client, db_session):
    resposta = client.patch(
        "/api/transacoes/9999",
        json={"tipo": None, "parcela_atual": None, "parcela_total": None},
    )
    assert resposta.status_code == 404


def test_remover_transacao(client, db_session):
    t = criar_transacao(db_session)

    resposta = client.delete(f"/api/transacoes/{t.id}")
    assert resposta.status_code == 204

    resposta = client.get("/api/transacoes")
    assert resposta.json() == []


def test_remover_transacao_inexistente_retorna_404(client, db_session):
    resposta = client.delete("/api/transacoes/9999")
    assert resposta.status_code == 404


def test_adicionar_nota_direto_na_transacao(client, db_session):
    t = criar_transacao(db_session)

    resposta = client.post(f"/api/transacoes/{t.id}/notas", json={"texto": "Primeira nota"})
    assert resposta.status_code == 200
    assert [n["texto"] for n in resposta.json()["notas"]] == ["Primeira nota"]

    resposta = client.post(f"/api/transacoes/{t.id}/notas", json={"texto": "Segunda nota"})
    assert resposta.status_code == 200
    assert [n["texto"] for n in resposta.json()["notas"]] == ["Primeira nota", "Segunda nota"]


def test_adicionar_nota_vazia_e_rejeitada(client, db_session):
    t = criar_transacao(db_session)

    resposta = client.post(f"/api/transacoes/{t.id}/notas", json={"texto": "   "})
    assert resposta.status_code == 400


def test_adicionar_nota_em_transacao_inexistente_retorna_404(client, db_session):
    resposta = client.post("/api/transacoes/9999/notas", json={"texto": "oi"})
    assert resposta.status_code == 404


def test_remover_nota(client, db_session):
    t = criar_transacao(db_session)
    resposta = client.post(f"/api/transacoes/{t.id}/notas", json={"texto": "Nota a remover"})
    nota_id = resposta.json()["notas"][0]["id"]

    resposta = client.delete(f"/api/transacoes/{t.id}/notas/{nota_id}")
    assert resposta.status_code == 200
    assert resposta.json()["notas"] == []


def test_remover_nota_inexistente_retorna_404(client, db_session):
    t = criar_transacao(db_session)
    resposta = client.delete(f"/api/transacoes/{t.id}/notas/9999")
    assert resposta.status_code == 404
