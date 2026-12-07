from app.models import Categoria

from .conftest import criar_transacao


def criar_categoria(db_session, nome):
    c = Categoria(nome=nome)
    db_session.add(c)
    db_session.commit()
    return c


def test_pergunta_dia_movimentado_aparece_com_pix_qrs_suficientes(client, db_session):
    for i in range(3):
        criar_transacao(
            db_session,
            descricao=f"PIX QRS LOJA{i}10/10",
            data_iso="2026-10-10",
            valor=-10.0 - i,
        )

    resposta = client.get("/api/perguntas")
    assert resposta.status_code == 200
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    assert itens[0]["tipo"] == "dia_movimentado"
    assert len(itens[0]["transacoes"]) == 3


def test_pergunta_dia_movimentado_funciona_com_transacoes_nao_pix(client, db_session):
    for i in range(3):
        criar_transacao(
            db_session,
            descricao=f"COMERCIO DIVERSO{i} SAO PAULO",
            data_iso="2026-10-10",
            valor=-10.0 - i,
            categoria="Outros",
        )

    resposta = client.get("/api/perguntas")
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    assert itens[0]["tipo"] == "dia_movimentado"
    assert "PIX" not in itens[0]["pergunta"]


def test_pergunta_dia_movimentado_ignora_transacao_ja_categorizada(client, db_session):
    for i in range(3):
        criar_transacao(
            db_session,
            descricao=f"UBER TRIP{i}",
            data_iso="2026-10-10",
            valor=-10.0 - i,
            categoria="Transporte",
        )

    resposta = client.get("/api/perguntas")
    assert resposta.json()["itens"] == []


def test_pergunta_nome_desconhecido_para_estabelecimento_recorrente_nao_pix(client, db_session):
    criar_transacao(db_session, descricao="FABIO ROCHA SERVICOS19/10", data_iso="2026-10-19", valor=-72.90, categoria="Outros")
    criar_transacao(db_session, descricao="FABIO ROCHA SERVICOS20/10", data_iso="2026-10-20", valor=-4.05, categoria="Outros")

    resposta = client.get("/api/perguntas")
    itens = resposta.json()["itens"]
    nomes = [i for i in itens if i["tipo"] == "nome_desconhecido"]
    assert len(nomes) == 1
    assert "Fabio Rocha" in nomes[0]["pergunta"]
    assert len(nomes[0]["transacoes"]) == 2


def test_pergunta_dia_movimentado_nao_aparece_abaixo_do_minimo(client, db_session):
    criar_transacao(db_session, descricao="PIX QRS LOJA10/10", data_iso="2026-10-10", valor=-10.0)
    criar_transacao(db_session, descricao="PIX QRS LOJA210/10", data_iso="2026-10-10", valor=-20.0)

    resposta = client.get("/api/perguntas")
    assert resposta.json()["itens"] == []


def test_pergunta_pix_desconhecido_agrupa_mesmo_nome_com_data_colada(client, db_session):
    criar_transacao(db_session, descricao="PIX TRANSF IZABELL10/10", data_iso="2026-10-10", valor=-500.0)
    criar_transacao(db_session, descricao="PIX TRANSF IZABELL13/10", data_iso="2026-10-13", valor=-200.0)

    resposta = client.get("/api/perguntas")
    itens = resposta.json()["itens"]
    assert len(itens) == 1
    assert itens[0]["tipo"] == "pix_desconhecido"
    assert "Izabell" in itens[0]["pergunta"]
    assert len(itens[0]["transacoes"]) == 2


def test_responder_pergunta_aceitando_aplica_apelido_e_nota(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX TRANSF OSCAR10/10", data_iso="2026-10-10", valor=-100.0)
    t2 = criar_transacao(db_session, descricao="PIX TRANSF OSCAR15/10", data_iso="2026-10-15", valor=-50.0)

    resposta = client.post(
        "/api/perguntas/responder",
        json={
            "chave": "pergunta_pix:OSCAR",
            "resposta": "Meu irmão",
            "decisoes": [
                {"id": t1.id, "aceitar": True},
                {"id": t2.id, "aceitar": False},
            ],
        },
    )
    assert resposta.status_code == 200

    db_session.refresh(t1)
    db_session.refresh(t2)
    assert t1.apelido == "Meu irmão"
    assert [n.texto for n in t1.notas] == ["Meu irmão"]
    assert t2.apelido is None
    assert [n.texto for n in t2.notas] == ["Meu irmão"]

    # Pergunta some depois de respondida (fica marcada como dispensada).
    assert client.get("/api/perguntas").json()["itens"] == []


def test_responder_pergunta_usa_apelido_editado_em_vez_da_resposta_literal(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX QRS LOJA10/10", data_iso="2026-10-10", valor=-30.0)

    resposta = client.post(
        "/api/perguntas/responder",
        json={
            "chave": "pergunta_dia:2026-10-10",
            "resposta": "fiz compras no centro",
            "apelido": "Compras centro",
            "decisoes": [{"id": t1.id, "aceitar": True}],
        },
    )
    assert resposta.status_code == 200

    db_session.refresh(t1)
    assert t1.apelido == "Compras centro"
    assert [n.texto for n in t1.notas] == ["fiz compras no centro"]


def test_responder_pergunta_aceita_apelido_diferente_por_linha(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX TRANSF BRUNO C05/10", data_iso="2026-10-05", valor=-800.0)
    t2 = criar_transacao(db_session, descricao="PIX TRANSF BRUNO C04/09", data_iso="2026-09-04", valor=-800.0)

    resposta = client.post(
        "/api/perguntas/responder",
        json={
            "chave": "pergunta_pix:BRUNOC",
            "resposta": "Personal",
            "decisoes": [
                {"id": t1.id, "aceitar": True, "apelido": "Personal trainer"},
                {"id": t2.id, "aceitar": True, "apelido": "Aluguel personal"},
            ],
        },
    )
    assert resposta.status_code == 200

    db_session.refresh(t1)
    db_session.refresh(t2)
    assert t1.apelido == "Personal trainer"
    assert t2.apelido == "Aluguel personal"
    assert [n.texto for n in t1.notas] == ["Personal"]
    assert [n.texto for n in t2.notas] == ["Personal"]


def test_responder_pergunta_acumula_mais_de_uma_nota(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX QRS LOJA10/10", data_iso="2026-10-10", valor=-30.0)

    client.post(
        "/api/perguntas/responder",
        json={"chave": "k1", "resposta": "primeira nota", "decisoes": [{"id": t1.id, "aceitar": False}]},
    )
    client.post(
        "/api/perguntas/responder",
        json={"chave": "k2", "resposta": "segunda nota", "decisoes": [{"id": t1.id, "aceitar": False}]},
    )

    db_session.refresh(t1)
    assert [n.texto for n in t1.notas] == ["primeira nota", "segunda nota"]


def test_responder_pergunta_sugere_categoria_existente_citada_na_resposta(client, db_session):
    criar_categoria(db_session, "Artesanato")
    t1 = criar_transacao(db_session, descricao="PIX QRS LOJA10/10", data_iso="2026-10-10", valor=-30.0, categoria="Outros")

    client.post(
        "/api/perguntas/responder",
        json={
            "chave": "k1",
            "resposta": "comprei linha pro meu artesanato",
            "decisoes": [{"id": t1.id, "aceitar": True}],
        },
    )

    db_session.refresh(t1)
    assert t1.categoria == "Artesanato"


def test_responder_pergunta_sugere_categoria_por_palavra_chave(client, db_session):
    t1 = criar_transacao(db_session, descricao="PIX TRANSF ANA10/10", data_iso="2026-10-10", valor=-150.0, categoria="Outros")

    client.post(
        "/api/perguntas/responder",
        json={
            "chave": "k1",
            "resposta": "consulta com a psicologa",
            "decisoes": [{"id": t1.id, "aceitar": True}],
        },
    )

    db_session.refresh(t1)
    assert t1.categoria == "Saúde"


def test_dispensar_pergunta_some_da_listagem(client, db_session):
    for i in range(3):
        criar_transacao(db_session, descricao=f"PIX QRS LOJA{i}10/10", data_iso="2026-10-10", valor=-10.0)

    chave = client.get("/api/perguntas").json()["itens"][0]["chave"]
    resposta = client.post("/api/perguntas/dispensar", json={"chave": chave})
    assert resposta.status_code == 200
    assert client.get("/api/perguntas").json()["itens"] == []
