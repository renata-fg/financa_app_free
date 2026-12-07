import json
import os
import shutil
import uuid

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from sqlalchemy.orm import Session

from ..categorias import sugerir_categoria
from ..database import get_db, UPLOADS_FATURAS_DIR
from ..models import Fatura, Transacao
from ..pdf_parser import extrair_texto, extrair_transacoes_fatura
from ..regras import aplicar_regras
from ..schemas import ArquivoOut, ArquivoDetalheOut, ArquivoRenomear, RevisaoOut, TransacaoEdicao

router = APIRouter(prefix="/api/faturas", tags=["faturas"])


@router.post("/upload", response_model=ArquivoOut)
def enviar_fatura(arquivo: UploadFile = File(...), db: Session = Depends(get_db)):
    if not arquivo.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Apenas arquivos PDF são aceitos para faturas.")

    nome_unico = f"{uuid.uuid4().hex}_{arquivo.filename}"
    destino = UPLOADS_FATURAS_DIR / nome_unico

    with destino.open("wb") as buffer:
        shutil.copyfileobj(arquivo.file, buffer)

    fatura = Fatura(
        nome_arquivo=arquivo.filename,
        nome_original=arquivo.filename,
        caminho_arquivo=str(destino),
        status="recebido",
    )
    db.add(fatura)
    db.commit()
    db.refresh(fatura)
    return fatura


@router.get("", response_model=list[ArquivoOut])
def listar_faturas(db: Session = Depends(get_db)):
    return db.query(Fatura).order_by(Fatura.enviado_em.desc()).all()


@router.get("/detalhadas", response_model=list[ArquivoDetalheOut])
def listar_faturas_detalhadas(db: Session = Depends(get_db)):
    faturas = db.query(Fatura).order_by(Fatura.enviado_em.desc()).all()
    return [
        ArquivoDetalheOut(
            id=f.id,
            nome_arquivo=f.nome_arquivo,
            nome_original=f.nome_original,
            enviado_em=f.enviado_em,
            status=f.status,
            erro=f.erro,
            origem="fatura",
            quantidade_transacoes=len(f.transacoes),
        )
        for f in faturas
    ]


@router.patch("/{fatura_id}", response_model=ArquivoOut)
def renomear_fatura(fatura_id: int, payload: ArquivoRenomear, db: Session = Depends(get_db)):
    fatura = db.get(Fatura, fatura_id)
    if not fatura:
        raise HTTPException(404, "Fatura não encontrada.")

    nome = payload.nome_arquivo.strip()
    if not nome:
        raise HTTPException(400, "O nome não pode ser vazio.")

    fatura.nome_arquivo = nome
    db.commit()
    db.refresh(fatura)
    return fatura


@router.get("/{fatura_id}/transacoes", response_model=RevisaoOut)
def revisar_fatura(fatura_id: int, db: Session = Depends(get_db)):
    fatura = db.get(Fatura, fatura_id)
    if not fatura:
        raise HTTPException(404, "Fatura não encontrada.")

    if fatura.status == "em_revisao" and fatura.rascunho_transacoes:
        transacoes = [TransacaoEdicao(**linha) for linha in json.loads(fatura.rascunho_transacoes)]
        return RevisaoOut(nome_arquivo=fatura.nome_arquivo, status=fatura.status, transacoes=transacoes)

    if fatura.status == "processado" and fatura.transacoes:
        transacoes = [
            TransacaoEdicao(
                data=t.data,
                data_iso=t.data_iso,
                descricao=t.descricao,
                apelido=t.apelido,
                local=t.local,
                categoria=t.categoria or sugerir_categoria(t.descricao),
                valor=t.valor,
                parcela_atual=t.parcela_atual,
                parcela_total=t.parcela_total,
                tipo=t.tipo,
                categoria_banco=t.categoria_banco,
                cidade_fatura=t.cidade_fatura,
            )
            for t in fatura.transacoes
        ]
        return RevisaoOut(nome_arquivo=fatura.nome_arquivo, status=fatura.status, transacoes=transacoes)

    try:
        linhas = extrair_transacoes_fatura(fatura.caminho_arquivo)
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
                parcela_atual=linha.parcela_atual,
                parcela_total=linha.parcela_total,
                tipo=linha.tipo,
                categoria_banco=linha.categoria_banco,
                cidade_fatura=linha.cidade_fatura,
            )
        )
    return RevisaoOut(nome_arquivo=fatura.nome_arquivo, status=fatura.status, transacoes=transacoes)


@router.post("/{fatura_id}/transacoes", response_model=RevisaoOut)
def salvar_transacoes_fatura(
    fatura_id: int, transacoes: list[TransacaoEdicao], db: Session = Depends(get_db)
):
    fatura = db.get(Fatura, fatura_id)
    if not fatura:
        raise HTTPException(404, "Fatura não encontrada.")

    if fatura.texto_extraido is None:
        try:
            fatura.texto_extraido = extrair_texto(fatura.caminho_arquivo)
        except Exception:  # noqa: BLE001
            pass

    db.query(Transacao).filter(Transacao.fatura_id == fatura_id).delete()
    for linha in transacoes:
        db.add(
            Transacao(
                origem="fatura",
                data=linha.data,
                data_iso=linha.data_iso,
                descricao=linha.descricao,
                apelido=(linha.apelido or "").strip() or None,
                local=(linha.local or "").strip() or None,
                categoria=linha.categoria,
                valor=linha.valor,
                parcela_atual=linha.parcela_atual,
                parcela_total=linha.parcela_total,
                tipo=linha.tipo,
                categoria_banco=linha.categoria_banco,
                cidade_fatura=linha.cidade_fatura,
                fatura_id=fatura_id,
            )
        )

    fatura.status = "processado"
    fatura.erro = None
    fatura.rascunho_transacoes = None
    db.commit()

    return RevisaoOut(nome_arquivo=fatura.nome_arquivo, status=fatura.status, transacoes=transacoes)


@router.post("/{fatura_id}/rascunho", response_model=RevisaoOut)
def salvar_rascunho_fatura(
    fatura_id: int, transacoes: list[TransacaoEdicao], db: Session = Depends(get_db)
):
    """Guarda a edição em andamento sem lançar nada em `transacoes` — usado
    pelo botão "Ver depois" da tela de revisão."""
    fatura = db.get(Fatura, fatura_id)
    if not fatura:
        raise HTTPException(404, "Fatura não encontrada.")

    fatura.rascunho_transacoes = json.dumps([t.model_dump() for t in transacoes])
    fatura.status = "em_revisao"
    db.commit()

    return RevisaoOut(nome_arquivo=fatura.nome_arquivo, status=fatura.status, transacoes=transacoes)


@router.delete("/{fatura_id}")
def remover_fatura(fatura_id: int, db: Session = Depends(get_db)):
    fatura = db.get(Fatura, fatura_id)
    if not fatura:
        raise HTTPException(404, "Fatura não encontrada.")

    db.query(Transacao).filter(Transacao.fatura_id == fatura_id).delete()

    try:
        os.remove(fatura.caminho_arquivo)
    except OSError:
        pass

    db.delete(fatura)
    db.commit()
    return {"ok": True}
