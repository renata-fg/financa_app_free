from unittest.mock import patch

from app.pdf_parser import LinhaTransacao
from app.regras import aplicar_regras

from .conftest import criar_transacao


def criar_regra(client, **kwargs):
    payload = {"texto": "uber", "local": None, "apelido": None, "categoria": None}
    payload.update(kwargs)
    resposta = client.post("/api/regras", json=payload)
    assert resposta.status_code == 200
    return resposta.json()


def test_criar_e_listar_regra(client, db_session):
    criar_regra(client, texto="farmacia", categoria="Saúde", apelido="Remédio")

    resposta = client.get("/api/regras")
    assert resposta.status_code == 200
    itens = resposta.json()
    assert len(itens) == 1
    assert itens[0]["texto"] == "farmacia"
    assert itens[0]["categoria"] == "Saúde"
    assert itens[0]["apelido"] == "Remédio"
    assert itens[0]["local"] is None


def test_criar_regra_sem_nenhum_campo_preenchido_retorna_400(client, db_session):
    resposta = client.post("/api/regras", json={"texto": "uber"})
    assert resposta.status_code == 400


def test_criar_regra_sem_texto_retorna_400(client, db_session):
    resposta = client.post("/api/regras", json={"texto": "   ", "categoria": "Transporte"})
    assert resposta.status_code == 400


def test_atualizar_regra(client, db_session):
    regra = criar_regra(client, texto="uber", categoria="Transporte")

    resposta = client.patch(
        f"/api/regras/{regra['id']}",
        json={"texto": "uber", "categoria": "Transporte", "local": "Rua tal"},
    )
    assert resposta.status_code == 200
    assert resposta.json()["local"] == "Rua tal"


def test_atualizar_regra_inexistente_retorna_404(client, db_session):
    resposta = client.patch("/api/regras/9999", json={"texto": "uber", "categoria": "Transporte"})
    assert resposta.status_code == 404


def test_remover_regra(client, db_session):
    regra = criar_regra(client, texto="uber", categoria="Transporte")

    resposta = client.delete(f"/api/regras/{regra['id']}")
    assert resposta.status_code == 204
    assert client.get("/api/regras").json() == []


def test_remover_regra_inexistente_retorna_404(client, db_session):
    resposta = client.delete("/api/regras/9999")
    assert resposta.status_code == 404


def test_aplicar_regras_encontra_primeira_regra_que_bate(db_session):
    criar_transacao(db_session)  # só pra garantir que a sessão funciona
    from app.models import RegraClassificacao

    db_session.add(RegraClassificacao(texto="uber", categoria="Transporte", apelido="Corrida"))
    db_session.add(RegraClassificacao(texto="ifood", categoria="Restaurante"))
    db_session.commit()

    resultado = aplicar_regras("UBER *TRIP SAO PAULO", db_session)
    assert resultado == {"apelido": "Corrida", "categoria": "Transporte"}


def test_aplicar_regras_ignora_maiuscula_e_acento_na_busca(db_session):
    from app.models import RegraClassificacao

    db_session.add(RegraClassificacao(texto="Padaria", local="Esquina de casa"))
    db_session.commit()

    resultado = aplicar_regras("padaria do zé 05/08", db_session)
    assert resultado == {"local": "Esquina de casa"}


def test_aplicar_regras_sem_match_retorna_vazio(db_session):
    resultado = aplicar_regras("qualquer coisa", db_session)
    assert resultado == {}


def test_revisar_extrato_aplica_regra_na_descricao(client, db_session):
    from app.models import Extrato, RegraClassificacao

    db_session.add(RegraClassificacao(texto="uber", categoria="Transporte", apelido="Corrida", local="App"))
    db_session.commit()

    extrato = Extrato(nome_arquivo="Extrato.pdf", caminho_arquivo="/tmp/fake.pdf", status="recebido")
    db_session.add(extrato)
    db_session.commit()
    db_session.refresh(extrato)

    linha = LinhaTransacao(
        data="10/01/2026", data_iso="2026-01-10", descricao="UBER *TRIP", valor=-25.0
    )
    with patch("app.routers.extratos.abrir_pdf", return_value=b""), patch(
        "app.routers.extratos.extrair_texto", return_value="texto"
    ), patch("app.routers.extratos.extrair_transacoes_extrato", return_value=[linha]):
        resposta = client.get(f"/api/extratos/{extrato.id}/transacoes")

    assert resposta.status_code == 200
    transacao = resposta.json()["transacoes"][0]
    assert transacao["categoria"] == "Transporte"
    assert transacao["apelido"] == "Corrida"
    assert transacao["local"] == "App"
