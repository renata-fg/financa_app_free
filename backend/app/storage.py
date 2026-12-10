"""Armazenamento dos PDFs enviados (faturas/extratos).

Em produção (Vercel), o filesystem é efêmero — então os PDFs vão pro Vercel
Blob. Em dev local, sem BLOB_READ_WRITE_TOKEN configurado, cai de volta pra
disco local (backend/data/uploads/...), como sempre funcionou.
"""

import os
import uuid
from pathlib import Path

import requests

from .database import DATA_DIR

BLOB_TOKEN = os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip()
BLOB_API_URL = "https://blob.vercel-storage.com"

UPLOADS_FATURAS_DIR = DATA_DIR / "uploads" / "faturas"
UPLOADS_EXTRATOS_DIR = DATA_DIR / "uploads" / "extratos"

if not BLOB_TOKEN:
    UPLOADS_FATURAS_DIR.mkdir(parents=True, exist_ok=True)
    UPLOADS_EXTRATOS_DIR.mkdir(parents=True, exist_ok=True)


def _eh_url(referencia: str) -> bool:
    return referencia.startswith("http://") or referencia.startswith("https://")


def salvar_pdf(pasta: str, nome_arquivo: str, conteudo: bytes) -> str:
    """Salva o PDF e devolve uma referência (URL do Blob em produção, caminho
    local em dev) que `abrir_pdf` usa depois pra ler o conteúdo de volta."""
    nome_unico = f"{uuid.uuid4().hex}_{nome_arquivo}"

    if BLOB_TOKEN:
        resposta = requests.put(
            f"{BLOB_API_URL}/{pasta}/{nome_unico}",
            data=conteudo,
            headers={
                "authorization": f"Bearer {BLOB_TOKEN}",
                "x-api-version": "7",
                "content-type": "application/pdf",
            },
            timeout=30,
        )
        resposta.raise_for_status()
        return resposta.json()["url"]

    pasta_local = UPLOADS_FATURAS_DIR if pasta == "faturas" else UPLOADS_EXTRATOS_DIR
    destino = pasta_local / nome_unico
    destino.write_bytes(conteudo)
    return str(destino)


def abrir_pdf(referencia: str) -> bytes:
    if _eh_url(referencia):
        resposta = requests.get(referencia, timeout=30)
        resposta.raise_for_status()
        return resposta.content
    return Path(referencia).read_bytes()


def remover_pdf(referencia: str) -> None:
    if _eh_url(referencia):
        if not BLOB_TOKEN:
            return
        try:
            requests.delete(
                BLOB_API_URL,
                headers={"authorization": f"Bearer {BLOB_TOKEN}", "x-api-version": "7"},
                json={"urls": [referencia]},
                timeout=30,
            )
        except requests.RequestException:
            pass
        return

    try:
        os.remove(referencia)
    except OSError:
        pass
