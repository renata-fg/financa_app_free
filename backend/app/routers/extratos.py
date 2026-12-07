import json
import os
import shutil
import uuid

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session

from ..categorias import sugerir_categoria
from ..database import get_db, UPLOADS_EXTRATOS_DIR
from ..models import Extrato, Transacao
from ..pdf_parser import extrair_texto, extrair_transacoes_extrato
from ..regras import aplicar_regras
from ..schemas import ArquivoOut, ArquivoDetalheOut, ArquivoRenomear, RevisaoOut, TransacaoEdicao

router = APIRouter(prefix="/api/extratos", tags=["extratos"])


@router.post("/upload", response_model=ArquivoOut)
def enviar_extrato(arquivo: UploadFile = File(...), db: Session = Depends(get_db)):
    if not arquivo.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Apenas arquivos PDF são aceitos para extratos.")

    nome_unico = f"{uuid.uuid4().hex}_{arquivo.filename}"
    destino = UPLOADS_EXTRATOS_DIR / nome_unico

    with destino.open("wb") as buffer:
        shutil.copyfileobj(arquivo.file, buffer)

    extrato = Extrato(
        nome_arquivo=arquivo.filename,
        nome_original=arquivo.filename,
        caminho_arquivo=str(destino),
        status="recebido",
    )
    db.add(extrato)
    db.commit()
    db.refresh(extrato)
    return extrato


@router.get("", response_model=list[ArquivoOut])
def listar_extratos(db: Session = Depends(get_db)):
    return db.query(Extrato).order_by(Extrato.enviado_em.desc()).all()


@router.get("/detalhadas", response_model=list[ArquivoDetalheOut])
def listar_extratos_detalhados(db: Session = Depends(get_db)):
    extratos = db.query(Extrato).order_by(Extrato.enviado_em.desc()).all()
    return [
        ArquivoDetalheOut(
            id=e.id,
            nome_arquivo=e.nome_arquivo,
            nome_original=e.nome_original,
            enviado_em=e.enviado_em,
            status=e.status,
            erro=e.erro,
            origem="extrato",
            quantidade_transacoes=len(e.transacoes),
        )
        for e in extratos
    ]


@router.patch("/{extrato_id}", response_model=ArquivoOut)
def renomear_extrato(extrato_id: int, payload: ArquivoRenomear, db: Session = Depends(get_db)):
    extrato = db.get(Extrato, extrato_id)
    if not extrato:
        raise HTTPException(404, "Extrato não encontrado.")

    nome = payload.nome_arquivo.strip()
    if not nome:
        raise HTTPException(400, "O nome não pode ser vazio.")

    extrato.nome_arquivo = nome
    db.commit()
    db.refresh(extrato)
    return extrato


@router.get("/{extrato_id}/transacoes", response_model=RevisaoOut)
def revisar_extrato(extrato_id: int, db: Session = Depends(get_db)):
    extrato = db.get(Extrato, extrato_id)
    if not extrato:
        raise HTTPException(404, "Extrato não encontrado.")

    if extrato.status == "em_revisao" and extrato.rascunho_transacoes:
        transacoes = [TransacaoEdicao(**linha) for linha in json.loads(extrato.rascunho_transacoes)]
        return RevisaoOut(nome_arquivo=extrato.nome_arquivo, status=extrato.status, transacoes=transacoes)

    if extrato.status == "processado" and extrato.transacoes:
        transacoes = [
            TransacaoEdicao(
                data=t.data,
                data_iso=t.data_iso,
                descricao=t.descricao,
                apelido=t.apelido,
                local=t.local,
                categoria=t.categoria or sugerir_categoria(t.descricao),
                valor=t.valor,
                tipo=t.tipo,
            )
            for t in extrato.transacoes
        ]
        return RevisaoOut(nome_arquivo=extrato.nome_arquivo, status=extrato.status, transacoes=transacoes)

    try:
        texto = extrair_texto(extrato.caminho_arquivo)
        linhas = extrair_transacoes_extrato(texto)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(500, f"Não foi possível processar o PDF: {exc}") from exc

    transacoes = []
    for linha in linhas:
        regra = aplicar_regras(linha.descricao, db)
        transacoes.append(
            TransacaoEdicao(
                data=linha.data,
                data_iso=linha.data_iso,
                descricao=linha.descricao,
                apelido=regra.get("apelido"),
                local=regra.get("local"),
                categoria=regra.get("categoria") or sugerir_categoria(linha.descricao),
                valor=linha.valor,
                tipo=linha.tipo,
            )
        )
    return RevisaoOut(nome_arquivo=extrato.nome_arquivo, status=extrato.status, transacoes=transacoes)


@router.post("/{extrato_id}/transacoes", response_model=RevisaoOut)
def salvar_transacoes_extrato(
    extrato_id: int, transacoes: list[TransacaoEdicao], db: Session = Depends(get_db)
):
    extrato = db.get(Extrato, extrato_id)
    if not extrato:
        raise HTTPException(404, "Extrato não encontrado.")

    if extrato.texto_extraido is None:
        try:
            extrato.texto_extraido = extrair_texto(extrato.caminho_arquivo)
        except Exception:  # noqa: BLE001
            pass

    db.query(Transacao).filter(Transacao.extrato_id == extrato_id).delete()
    for linha in transacoes:
        db.add(
            Transacao(
                origem="extrato",
                data=linha.data,
                data_iso=linha.data_iso,
                descricao=linha.descricao,
                apelido=(linha.apelido or "").strip() or None,
                local=(linha.local or "").strip() or None,
                categoria=linha.categoria,
                valor=linha.valor,
                tipo=linha.tipo,
                extrato_id=extrato_id,
            )
        )

    extrato.status = "processado"
    extrato.erro = None
    extrato.rascunho_transacoes = None
    db.commit()

    return RevisaoOut(nome_arquivo=extrato.nome_arquivo, status=extrato.status, transacoes=transacoes)


@router.post("/{extrato_id}/rascunho", response_model=RevisaoOut)
def salvar_rascunho_extrato(
    extrato_id: int, transacoes: list[TransacaoEdicao], db: Session = Depends(get_db)
):
    """Guarda a edição em andamento sem lançar nada em `transacoes` — usado
    pelo botão "Ver depois" da tela de revisão."""
    extrato = db.get(Extrato, extrato_id)
    if not extrato:
        raise HTTPException(404, "Extrato não encontrado.")

    extrato.rascunho_transacoes = json.dumps([t.model_dump() for t in transacoes])
    extrato.status = "em_revisao"
    db.commit()

    return RevisaoOut(nome_arquivo=extrato.nome_arquivo, status=extrato.status, transacoes=transacoes)


@router.delete("/{extrato_id}")
def remover_extrato(extrato_id: int, db: Session = Depends(get_db)):
    extrato = db.get(Extrato, extrato_id)
    if not extrato:
        raise HTTPException(404, "Extrato não encontrado.")

    db.query(Transacao).filter(Transacao.extrato_id == extrato_id).delete()

    try:
        os.remove(extrato.caminho_arquivo)
    except OSError:
        pass

    db.delete(extrato)
    db.commit()
    return {"ok": True}
