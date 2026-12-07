import { useRef, useState } from "react";
import { ArrowLeft, UploadCloud } from "lucide-react";
import Button from "../ui/Button";

const ROTULO_TIPO = { fatura: "fatura", extrato: "extrato" };
const ARTIGO_TIPO = { fatura: "a", extrato: "o" };
const ARTIGO_TIPO_NOVO = { fatura: "Nova", extrato: "Novo" };

export default function EnviarArquivoView({ tipo, onEnviar, onVoltar }) {
  const inputRef = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState(null);

  async function handleFiles(files) {
    const file = files[0];
    if (!file) return;
    setErro(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setErro(`"${file.name}" não é um PDF.`);
      return;
    }
    setEnviando(true);
    try {
      await onEnviar(file);
    } catch (e) {
      setErro(e.message);
      setEnviando(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    handleFiles(Array.from(e.dataTransfer.files));
  }

  return (
    <div className="enviar-arquivo-view">
      <div className="revisao-topo">
        <div className="revisao-breadcrumb-area">
          <Button type="button" variant="ghost" size="sm" iconOnly onClick={onVoltar} title="Voltar">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <nav className="breadcrumb">
            <button type="button" className="breadcrumb-link" onClick={onVoltar}>
              Faturas e Extratos
            </button>
            <span className="breadcrumb-separador">/</span>
            <span className="breadcrumb-atual">{ARTIGO_TIPO_NOVO[tipo]} {ROTULO_TIPO[tipo]}</span>
          </nav>
        </div>
      </div>

      <div
        className={`dropzone dropzone-grande ${enviando ? "dropzone-desabilitada" : ""}`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={enviando ? undefined : handleDrop}
        onClick={() => !enviando && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          hidden
          disabled={enviando}
          onChange={(e) => handleFiles(Array.from(e.target.files))}
        />
        <UploadCloud className="w-10 h-10 dropzone-icone" />
        <span>
          {enviando
            ? "Enviando..."
            : `Arraste o PDF d${ARTIGO_TIPO[tipo]} ${ROTULO_TIPO[tipo]} aqui ou clique para selecionar`}
        </span>
      </div>

      {erro && <div className="erro-msg">{erro}</div>}
    </div>
  );
}
