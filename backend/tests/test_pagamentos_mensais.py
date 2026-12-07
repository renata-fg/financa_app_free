"""Regressão: remover um gasto recorrente não pode apagar o histórico de
pagamento de meses anteriores — cada mês precisa ficar independente."""

from app.models import GastoRecorrente, PagamentoMes


def criar_gasto(db_session, **kwargs):
    defaults = dict(nome="Internet", categoria="Moradia", ordem=1)
    defaults.update(kwargs)
    g = GastoRecorrente(**defaults)
    db_session.add(g)
    db_session.commit()
    db_session.refresh(g)
    return g


def test_remover_gasto_nao_apaga_pagamento_de_mes_anterior(client, db_session):
    gasto = criar_gasto(db_session)

    # Pagou em outubro...
    resposta = client.put(
        f"/api/pagamentos-mensais/{gasto.id}", params={"mes": "2026-10"}, json={"valor": 99.9, "pago": True}
    )
    assert resposta.status_code == 200

    # ...e em novembro decide que não usa mais e remove da lista.
    resposta = client.delete(f"/api/pagamentos-mensais/gastos/{gasto.id}")
    assert resposta.status_code == 200

    db_session.refresh(gasto)
    assert gasto.ativo is False
    # O registro de pagamento de outubro continua no banco, intacto.
    assert db_session.query(PagamentoMes).filter(
        PagamentoMes.gasto_id == gasto.id, PagamentoMes.mes == "2026-10"
    ).count() == 1


def test_mes_antigo_continua_mostrando_gasto_removido_com_valor_historico(client, db_session):
    gasto = criar_gasto(db_session)
    client.put(f"/api/pagamentos-mensais/{gasto.id}", params={"mes": "2026-10"}, json={"valor": 99.9, "pago": True})
    client.delete(f"/api/pagamentos-mensais/gastos/{gasto.id}")

    resposta = client.get("/api/pagamentos-mensais", params={"mes": "2026-10"})
    assert resposta.status_code == 200
    linhas = resposta.json()
    assert len(linhas) == 1
    assert linhas[0]["nome"] == "Internet"
    assert linhas[0]["valor"] == 99.9
    assert linhas[0]["pago"] is True


def test_mes_novo_nao_mostra_gasto_removido(client, db_session):
    gasto = criar_gasto(db_session)
    client.put(f"/api/pagamentos-mensais/{gasto.id}", params={"mes": "2026-10"}, json={"valor": 99.9, "pago": True})
    client.delete(f"/api/pagamentos-mensais/gastos/{gasto.id}")

    resposta = client.get("/api/pagamentos-mensais", params={"mes": "2026-11"})
    assert resposta.status_code == 200
    assert resposta.json() == []


def test_gasto_ativo_aparece_em_qualquer_mes_mesmo_sem_pagamento_lancado(client, db_session):
    criar_gasto(db_session, nome="Academia")

    resposta = client.get("/api/pagamentos-mensais", params={"mes": "2026-12"})
    assert resposta.status_code == 200
    linhas = resposta.json()
    assert len(linhas) == 1
    assert linhas[0]["nome"] == "Academia"
    assert linhas[0]["valor"] is None


def test_remover_gasto_inexistente_retorna_404(client, db_session):
    resposta = client.delete("/api/pagamentos-mensais/gastos/9999")
    assert resposta.status_code == 404


def test_remover_gasto_sem_nenhum_pagamento_some_de_todos_os_meses(client, db_session):
    gasto = criar_gasto(db_session, nome="Teste sem uso")
    client.delete(f"/api/pagamentos-mensais/gastos/{gasto.id}")

    resposta = client.get("/api/pagamentos-mensais", params={"mes": "2026-01"})
    assert resposta.json() == []
