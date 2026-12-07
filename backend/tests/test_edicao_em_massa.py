from .conftest import criar_transacao


def test_bulk_atualiza_categoria_em_varias_transacoes(client, db_session):
    t1 = criar_transacao(db_session, categoria="Outros", descricao="Loja A")
    t2 = criar_transacao(db_session, categoria="Outros", descricao="Loja B")
    t3 = criar_transacao(db_session, categoria="Outros", descricao="Não tocar")

    resposta = client.patch(
        "/api/transacoes/bulk",
        json={"ids": [t1.id, t2.id], "categoria": "Compras online"},
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert len(dados) == 2
    assert all(d["categoria"] == "Compras online" for d in dados)

    db_session.refresh(t3)
    assert t3.categoria == "Outros"


def test_bulk_atualiza_descricao_em_varias_transacoes(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX QRS Fulano 24/10")
    t2 = criar_transacao(db_session, descricao="PIX QRS Fulano 25/10")

    resposta = client.patch(
        "/api/transacoes/bulk",
        json={"ids": [t1.id, t2.id], "descricao": "Transferência Fulano"},
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert all(d["descricao"] == "Transferência Fulano" for d in dados)


def test_bulk_atualiza_categoria_e_descricao_juntas(client, db_session):
    t1 = criar_transacao(db_session, categoria="Outros", descricao="X")

    resposta = client.patch(
        "/api/transacoes/bulk",
        json={"ids": [t1.id], "categoria": "Lazer", "descricao": "Cinema"},
    )
    assert resposta.status_code == 200
    dados = resposta.json()[0]
    assert dados["categoria"] == "Lazer"
    assert dados["descricao"] == "Cinema"


def test_bulk_sem_ids_retorna_400(client, db_session):
    resposta = client.patch("/api/transacoes/bulk", json={"ids": [], "categoria": "Lazer"})
    assert resposta.status_code == 400


def test_bulk_sem_nenhum_campo_retorna_400(client, db_session):
    t1 = criar_transacao(db_session)
    resposta = client.patch("/api/transacoes/bulk", json={"ids": [t1.id]})
    assert resposta.status_code == 400


def test_bulk_descricao_vazia_retorna_400(client, db_session):
    t1 = criar_transacao(db_session)
    resposta = client.patch("/api/transacoes/bulk", json={"ids": [t1.id], "descricao": "   "})
    assert resposta.status_code == 400


def test_bulk_ids_inexistentes_retorna_404(client, db_session):
    resposta = client.patch("/api/transacoes/bulk", json={"ids": [9999], "categoria": "Lazer"})
    assert resposta.status_code == 404


def test_bulk_nao_afeta_transacao_individual(client, db_session):
    """Garante que a rota /bulk não colide com a rota PATCH /{transacao_id}."""
    t1 = criar_transacao(db_session, categoria="Outros")

    resposta = client.patch(f"/api/transacoes/{t1.id}", json={
        "tipo": None, "parcela_atual": None, "parcela_total": None, "categoria": "Saúde",
    })
    assert resposta.status_code == 200
    assert resposta.json()["categoria"] == "Saúde"


def test_bulk_atualiza_apelido_data_e_local_juntos(client, db_session):
    t1 = criar_transacao(db_session, data_iso="2026-01-01")
    t2 = criar_transacao(db_session, data_iso="2026-01-02")

    resposta = client.patch(
        "/api/transacoes/bulk",
        json={
            "ids": [t1.id, t2.id],
            "apelido": "Viagem praia",
            "data_iso": "2026-02-15",
            "local": "Praia do Sol",
        },
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    for item in dados:
        assert item["apelido"] == "Viagem praia"
        assert item["data_iso"] == "2026-02-15"
        assert item["local"] == "Praia do Sol"
        assert item["data"] == "15/02/2026"


def test_bulk_data_vazia_retorna_400(client, db_session):
    t1 = criar_transacao(db_session)
    resposta = client.patch("/api/transacoes/bulk", json={"ids": [t1.id], "data_iso": "   "})
    assert resposta.status_code == 400
