"""US-25: Sugestões de economia — cada critério de aceite do ticket coberto."""
from .conftest import criar_transacao


def _lazer(db_session, mes, valor):
    return criar_transacao(db_session, data_iso=f"{mes}-10", categoria="Lazer", valor=valor)


def test_nao_sugere_quando_nao_ha_dados(client, db_session):
    resposta = client.get("/api/sugestoes")
    assert resposta.status_code == 200
    assert resposta.json()["itens"] == []


def test_categoria_acima_da_media_gera_sugestao_com_evidencias(client, db_session):
    for mes in ["2026-01", "2026-02", "2026-03", "2026-04"]:
        _lazer(db_session, mes, -50.0)
    _lazer(db_session, "2026-05", -150.0)

    resposta = client.get("/api/sugestoes")
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    sugestao = itens[0]
    assert sugestao["regra"] == "categoria_acima_media"
    assert "Lazer" in sugestao["titulo"]
    assert sugestao["economia_estimada"] == 100.0
    assert len(sugestao["evidencias"]) >= 1
    # critério 3: a sugestão não pode soar como garantia.
    assert "estimativa" in sugestao["explicacao"].lower() or "não significa" in sugestao["explicacao"].lower()


def test_nao_sugere_com_poucos_meses_de_historico(client, db_session):
    _lazer(db_session, "2026-01", -50.0)
    _lazer(db_session, "2026-02", -150.0)

    resposta = client.get("/api/sugestoes")
    assert resposta.json()["itens"] == []


def test_nao_sugere_sobre_categoria_essencial(client, db_session):
    # Moradia é essencial por padrão — nunca deve virar sugestão de corte.
    for mes in ["2026-01", "2026-02", "2026-03", "2026-04"]:
        criar_transacao(db_session, data_iso=f"{mes}-05", categoria="Moradia", valor=-1000.0)
    criar_transacao(db_session, data_iso="2026-05-05", categoria="Moradia", valor=-3000.0)

    resposta = client.get("/api/sugestoes")
    assert resposta.json()["itens"] == []


def test_assinatura_com_valor_subindo_gera_sugestao(client, db_session):
    criar_transacao(db_session, data_iso="2026-01-05", categoria="Assinaturas", descricao="NETFLIX.COM", valor=-30.0)
    criar_transacao(db_session, data_iso="2026-02-05", categoria="Assinaturas", descricao="NETFLIX.COM", valor=-30.0)
    criar_transacao(db_session, data_iso="2026-03-05", categoria="Assinaturas", descricao="NETFLIX.COM", valor=-45.0)

    resposta = client.get("/api/sugestoes")
    itens = [i for i in resposta.json()["itens"] if i["regra"] == "assinatura_valor_subiu"]
    assert len(itens) == 1
    assert itens[0]["economia_estimada"] == 15.0
    assert len(itens[0]["evidencias"]) == 3


def test_nao_sugere_assinatura_com_valor_estavel(client, db_session):
    for mes in ["2026-01", "2026-02", "2026-03"]:
        criar_transacao(
            db_session, data_iso=f"{mes}-05", categoria="Assinaturas", descricao="SPOTIFY", valor=-20.0
        )

    resposta = client.get("/api/sugestoes")
    assert [i for i in resposta.json()["itens"] if i["regra"] == "assinatura_valor_subiu"] == []


def test_dispensar_sugestao_remove_da_listagem(client, db_session):
    for mes in ["2026-01", "2026-02", "2026-03", "2026-04"]:
        _lazer(db_session, mes, -50.0)
    _lazer(db_session, "2026-05", -150.0)

    chave = client.get("/api/sugestoes").json()["itens"][0]["chave"]

    resposta = client.post("/api/sugestoes/dispensar", json={"chave": chave})
    assert resposta.status_code == 200

    assert client.get("/api/sugestoes").json()["itens"] == []


def test_dispensar_a_mesma_chave_duas_vezes_nao_da_erro(client, db_session):
    resposta1 = client.post("/api/sugestoes/dispensar", json={"chave": "teste:qualquer:2026-01"})
    resposta2 = client.post("/api/sugestoes/dispensar", json={"chave": "teste:qualquer:2026-01"})
    assert resposta1.status_code == 200
    assert resposta2.status_code == 200
