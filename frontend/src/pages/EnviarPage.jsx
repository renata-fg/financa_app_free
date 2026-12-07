import { useEffect, useState } from "react";
import { ListFilter, Plus } from "lucide-react";
import DadosEnviadosView from "../components/extratos/DadosEnviadosView";
import EnviarArquivoView from "../components/extratos/EnviarArquivoView";
import RevisaoArquivoView from "../components/extratos/RevisaoArquivoView";
import EscolherTipoModal from "../components/modais/EscolherTipoModal";
import RegrasModal from "../components/modais/RegrasModal";
import Button from "../components/ui/Button";
import { enviarFatura, enviarExtrato, removerFatura, removerExtrato, listarCategorias, criarCategoria } from "../api";

export default function EnviarPage() {
  const [tela, setTela] = useState("lista"); // lista | escolher | upload | revisao
  const [tipoEscolhido, setTipoEscolhido] = useState(null);
  const [arquivoAtual, setArquivoAtual] = useState(null); // { tipo, id, nome }
  const [categorias, setCategorias] = useState([]);
  const [versaoLista, setVersaoLista] = useState(0);
  const [regrasAberto, setRegrasAberto] = useState(false);

  useEffect(() => {
    listarCategorias().then(setCategorias);
  }, []);

  async function handleCriarCategoria(nome) {
    const resultado = await criarCategoria(nome);
    setCategorias((atual) => (atual.includes(resultado.nome) ? atual : [...atual, resultado.nome]));
    return resultado.nome;
  }

  async function handleRemoverFatura(id) {
    await removerFatura(id);
    setVersaoLista((v) => v + 1);
  }

  async function handleRemoverExtrato(id) {
    await removerExtrato(id);
    setVersaoLista((v) => v + 1);
  }

  function abrirEscolherTipo() {
    setTela("escolher");
  }

  function escolherTipo(tipo) {
    setTipoEscolhido(tipo);
    setTela("upload");
  }

  function voltarParaLista() {
    setTela("lista");
    setTipoEscolhido(null);
    setArquivoAtual(null);
    setVersaoLista((v) => v + 1);
  }

  async function handleEnviarArquivo(file) {
    const enviar = tipoEscolhido === "fatura" ? enviarFatura : enviarExtrato;
    const registro = await enviar(file);
    setArquivoAtual({ tipo: tipoEscolhido, id: registro.id, nome: registro.nome_arquivo });
    setTela("revisao");
  }

  function abrirRevisaoExistente(tipo, id, nome) {
    setArquivoAtual({ tipo, id, nome });
    setTela("revisao");
  }

  if (tela === "upload") {
    return (
      <EnviarArquivoView tipo={tipoEscolhido} onEnviar={handleEnviarArquivo} onVoltar={voltarParaLista} />
    );
  }

  if (tela === "revisao" && arquivoAtual) {
    return (
      <RevisaoArquivoView
        tipo={arquivoAtual.tipo}
        arquivoId={arquivoAtual.id}
        nomeInicial={arquivoAtual.nome}
        categorias={categorias}
        onCriarCategoria={handleCriarCategoria}
        onSair={voltarParaLista}
      />
    );
  }

  return (
    <div className="enviar-page">
      <div className="enviar-page-topo">
        <div>
          <h1>Faturas e Extratos</h1>
          <p className="subtitulo">
            Envie os PDFs das suas faturas e extratos bancários para extrair as transações.
          </p>
        </div>
        <div className="enviar-page-acoes">
          <Button type="button" variant="secondary" onClick={() => setRegrasAberto(true)}>
            <ListFilter className="inline w-4 h-4 mr-1" /> Regras
          </Button>
          <Button type="button" variant="primary" onClick={abrirEscolherTipo}>
            <Plus className="inline w-4 h-4 mr-1" /> Enviar arquivo
          </Button>
        </div>
      </div>

      <DadosEnviadosView
        versaoLista={versaoLista}
        onRevisar={abrirRevisaoExistente}
        onRemoverFatura={handleRemoverFatura}
        onRemoverExtrato={handleRemoverExtrato}
      />

      <EscolherTipoModal aberto={tela === "escolher"} onEscolher={escolherTipo} onCancelar={() => setTela("lista")} />
      <RegrasModal
        aberto={regrasAberto}
        onFechar={() => setRegrasAberto(false)}
        categorias={categorias}
        onCriarCategoria={handleCriarCategoria}
      />
    </div>
  );
}
