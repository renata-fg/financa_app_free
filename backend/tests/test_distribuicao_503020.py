"""Transferência (PIX TRANSF pra outra pessoa, ainda sem apelido/categoria
reclassificada) não deve contar como poupança por padrão — na prática é
usada tanto pra transferências reais pra pessoas (gasto) quanto, raramente,
pra mover dinheiro pra investimento; contar como poupança por padrão infla a
poupança com dinheiro que foi gasto de verdade."""

from .conftest import criar_transacao


def test_transferencia_conta_como_gasto_nao_como_poupanca(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(
        db_session,
        descricao="PIX TRANSF IZABELL10/10",
        valor=-500.0,
        categoria="Transferência",
        data_iso="2026-01-10",
    )

    resposta = client.get("/api/resumo/50-30-20")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["estilo_vida_valor"] == 500.0
    assert dados["poupanca_valor"] == 500.0


def test_investimento_continua_contando_como_poupanca(client, db_session):
    criar_transacao(db_session, valor=1000.0, data_iso="2026-01-05")
    criar_transacao(
        db_session,
        descricao="APLICACAO CDB",
        valor=-300.0,
        categoria="Investimento",
        data_iso="2026-01-10",
    )

    resposta = client.get("/api/resumo/50-30-20")
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["estilo_vida_valor"] == 0.0
    assert dados["poupanca_valor"] == 1000.0
