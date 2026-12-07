"""nome_original: o nome do arquivo como foi enviado, nunca sobrescrito quando
o usuário renomeia o arquivo na tela de Enviar (nome_arquivo, esse sim, muda)."""


def test_upload_fatura_grava_nome_original(client, db_session):
    resposta = client.post(
        "/api/faturas/upload",
        files={"arquivo": ("Fatura Itaú Outubro.pdf", b"%PDF-1.4 fake", "application/pdf")},
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["nome_arquivo"] == "Fatura Itaú Outubro.pdf"
    assert dados["nome_original"] == "Fatura Itaú Outubro.pdf"


def test_renomear_fatura_nao_altera_nome_original(client, db_session):
    resposta = client.post(
        "/api/faturas/upload",
        files={"arquivo": ("Original.pdf", b"%PDF-1.4 fake", "application/pdf")},
    )
    fatura_id = resposta.json()["id"]

    resposta = client.patch(f"/api/faturas/{fatura_id}", json={"nome_arquivo": "Apelido que eu dei"})
    assert resposta.status_code == 200
    assert resposta.json()["nome_arquivo"] == "Apelido que eu dei"
    assert resposta.json()["nome_original"] == "Original.pdf"


def test_upload_extrato_grava_nome_original(client, db_session):
    resposta = client.post(
        "/api/extratos/upload",
        files={"arquivo": ("Extrato Nubank.pdf", b"%PDF-1.4 fake", "application/pdf")},
    )
    assert resposta.status_code == 200
    dados = resposta.json()
    assert dados["nome_arquivo"] == "Extrato Nubank.pdf"
    assert dados["nome_original"] == "Extrato Nubank.pdf"


def test_listar_detalhadas_inclui_nome_original(client, db_session):
    client.post(
        "/api/extratos/upload",
        files={"arquivo": ("Extrato Nubank.pdf", b"%PDF-1.4 fake", "application/pdf")},
    )
    resposta = client.get("/api/extratos/detalhadas")
    assert resposta.status_code == 200
    assert resposta.json()[0]["nome_original"] == "Extrato Nubank.pdf"
