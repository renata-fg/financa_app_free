from app.models import Categoria, CategoriaGrupo, GastoRecorrente, MetaCategoria, Transacao

from .conftest import criar_transacao


def criar_categoria(db_session, **kwargs):
    defaults = dict(nome="Lazer")
    defaults.update(kwargs)
    c = Categoria(**defaults)
    db_session.add(c)
    db_session.commit()
    db_session.refresh(c)
    return c


def test_listar_categorias_detalhadas_inclui_descricao_cor_e_contagem(client, db_session):
    criar_categoria(db_session, nome="Lazer", descricao="Cinema, shows etc.", cor="#7c3aed")
    criar_transacao(db_session, categoria="Lazer")
    criar_transacao(db_session, categoria="Lazer")

    resposta = client.get("/api/categorias/detalhadas")
    assert resposta.status_code == 200
    item = resposta.json()[0]
    assert item["nome"] == "Lazer"
    assert item["descricao"] == "Cinema, shows etc."
    assert item["cor"] == "#7c3aed"
    assert item["quantidade_transacoes"] == 2


def test_atualizar_categoria_descricao_e_cor(client, db_session):
    cat = criar_categoria(db_session, nome="Mercado")

    resposta = client.patch(
        f"/api/categorias/{cat.id}",
        json={"descricao": "Supermercado e hortifruti", "cor": "#22c55e"},
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["descricao"] == "Supermercado e hortifruti"
    assert dados["cor"] == "#22c55e"
    assert dados["nome"] == "Mercado"


def test_renomear_categoria_propaga_para_transacoes_gastos_e_metas(client, db_session):
    cat = criar_categoria(db_session, nome="Transporte")
    criar_transacao(db_session, categoria="Transporte")
    db_session.add(GastoRecorrente(nome="Uber mensal", categoria="Transporte"))
    db_session.add(MetaCategoria(categoria="Transporte", valor_limite=100.0))
    db_session.add(CategoriaGrupo(categoria="Transporte", grupo="estilo_vida"))
    db_session.commit()

    resposta = client.patch(f"/api/categorias/{cat.id}", json={"nome": "Mobilidade"})
    assert resposta.status_code == 200
    assert resposta.json()["nome"] == "Mobilidade"

    assert db_session.query(Transacao).filter(Transacao.categoria == "Mobilidade").count() == 1
    assert db_session.query(Transacao).filter(Transacao.categoria == "Transporte").count() == 0
    assert db_session.query(GastoRecorrente).filter(GastoRecorrente.categoria == "Mobilidade").count() == 1
    assert db_session.query(MetaCategoria).filter(MetaCategoria.categoria == "Mobilidade").count() == 1
    assert db_session.query(CategoriaGrupo).filter(CategoriaGrupo.categoria == "Mobilidade").count() == 1


def test_renomear_categoria_para_nome_ja_existente_retorna_400(client, db_session):
    criar_categoria(db_session, nome="Saúde")
    outra = criar_categoria(db_session, nome="Educação")

    resposta = client.patch(f"/api/categorias/{outra.id}", json={"nome": "Saúde"})
    assert resposta.status_code == 400


def test_atualizar_categoria_inexistente_retorna_404(client, db_session):
    resposta = client.patch("/api/categorias/9999", json={"descricao": "x"})
    assert resposta.status_code == 404


def test_remover_categoria(client, db_session):
    cat = criar_categoria(db_session, nome="Vestuário")
    db_session.add(CategoriaGrupo(categoria="Vestuário", grupo="estilo_vida"))
    db_session.commit()

    resposta = client.delete(f"/api/categorias/{cat.id}")
    assert resposta.status_code == 200

    assert db_session.query(Categoria).filter(Categoria.id == cat.id).first() is None
    assert db_session.query(CategoriaGrupo).filter(CategoriaGrupo.categoria == "Vestuário").count() == 0


def test_remover_categoria_inexistente_retorna_404(client, db_session):
    resposta = client.delete("/api/categorias/9999")
    assert resposta.status_code == 404
