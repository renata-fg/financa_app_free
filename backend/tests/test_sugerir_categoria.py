from app.categorias import sugerir_categoria


def test_pix_transf_sugere_transferencia():
    assert sugerir_categoria("PIX TRANSF RAFAEL 24/10") == "Transferência"
    assert sugerir_categoria("PIX TRANSF IZABELL10/10") == "Transferência"


def test_pix_qrs_nao_sugere_transferencia_por_padrao():
    # PIX QRS é pagamento via QR Code (geralmente estabelecimento/serviço),
    # não deve cair automaticamente em "Transferência" só por ter "pix" no nome.
    assert sugerir_categoria("PIX QRS LOJAO CENTR27/10") != "Transferência"
    assert sugerir_categoria("PIX QRS FARMACIA CENTRAL10/10") == "Saúde"


def test_ted_doc_deposito_continuam_sugerindo_transferencia():
    assert sugerir_categoria("TED JOAO SILVA") == "Transferência"
    assert sugerir_categoria("DEPOSITO EM CONTA") == "Transferência"
