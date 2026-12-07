# Design System — Finanças

Documento de referência do design system do app. Reflete o que já está implementado em
`src/index.css`, `src/App.css` e nos componentes de `src/components/`, mais as decisões
e especificações para o que ainda falta construir (marcado como **Planejado**).

Serve como fonte única de verdade: ao mudar um token ou componente no código, atualize
este arquivo junto.

---

## 1. Princípios

- **Local-first, uma pessoa só.** Não há conceito de "outro usuário", conta ou permissão —
  isso simplifica sidebar, header e controles (sem avatar de usuário real, sem multi-tenant).
- **Números em destaque, contexto em segundo plano.** Valores monetários e percentuais
  sempre em `--text-h` / cor semântica; rótulos e descrições em `--text`.
- **Nunca mostrar sinal negativo cru.** Em vez de `-95,48`, mostramos o valor absoluto +
  uma tag explícita de Entrada/Saída (`<Chip tone="success|danger">`). Se o número
  começar com `-`, é bug de UI.
- **Tudo com estado vazio desenhado.** Nenhuma tela mostra só texto cinza "nada aqui" —
  usa o componente `EmptyState` com ilustração.
- **Cor sempre vem de token semântico**, nunca hex solto em CSS ou inline style novo
  (`var(--success)`, `var(--danger)`, nunca `#10b981`).
- **Componentes de UI usam as classes reais do daisyUI** (`btn`, `badge`, `input`,
  `select`, `tabs`), não CSS escrito do zero — ver §0. Layout de página (grids, tabelas,
  espaçamento) continua CSS nosso.

---

## 0. Base técnica: Tailwind CSS v4 + daisyUI

O app usa [daisyUI](https://daisyui.com) (plugin de componentes do Tailwind CSS v4) como
motor visual de todo componente reutilizável — botão, badge/chip, aba, input, select,
card. **Layout específico de cada página** (grids, largura de coluna de tabela, espaçamento
entre seções) continua em CSS próprio no `App.css`; daisyUI não tem opinião sobre isso, só
sobre como cada componente individual se parece.

### Como está configurado

- `vite.config.js`: plugin `@tailwindcss/vite`.
- `index.css`: `@import "tailwindcss";` + `@plugin "daisyui" { themes: light --default, dark; }`
  + dois blocos `@plugin "daisyui/theme" { name: "light" / "dark"; ... }` com as cores da
  marca (mesmos valores de antes da migração — nenhuma cor mudou pro usuário).
- Os tokens do app (`--accent`, `--bg`, `--success` etc., em `:root` de `index.css`) **não
  definem mais cor própria** — só apontam pra variável daisyUI equivalente
  (`--accent: var(--color-primary)`, `--bg: var(--color-base-100)`...). Uma única fonte de
  cor: muda o valor no bloco `@plugin "daisyui/theme"` e tudo (CSS nosso + classes daisyUI)
  atualiza junto.
- `useTheme.js` seta `data-theme="light"` ou `data-theme="dark"` no `<html>` — é exatamente
  a convenção que o daisyUI espera pra trocar de tema, então o toggle de tema continua
  funcionando sem lógica extra.

### ⚠️ Gotcha: `@apply` com classes do daisyUI só funciona dentro de `index.css`

`index.css` importa o Tailwind direto (`@import "tailwindcss"`) e registra o plugin
daisyUI nele, então `@apply input`, `@apply select` etc. funcionam ali sem problema (usado
na base global de formulário, §5.2).

`App.css` é um arquivo CSS separado (importado via `import "./App.css"` no `App.jsx`, não
via `@import` do Tailwind). Para usar `@apply` nele é preciso `@reference "./index.css";`
no topo do arquivo — mas na prática isso só resolve utilities simples; `@apply card
card-border` resolvia sem erro porém **perdia a borda/raio** (os estilos internos do
componente `card` do daisyUI não sobrevivem ao `@reference` entre arquivos). A solução
usada: em vez de `@apply card card-border`, os 5 tipos de card em `App.css` usam as
variáveis CSS que o daisyUI já gera (`var(--color-base-300)`, `var(--radius-box)`,
`var(--color-base-100)`) direto nas propriedades — visualmente idêntico ao que as classes
dariam, sem depender de `@apply` cross-file. Mesma lógica no modal de revisão
(`.modal-conteudo` usa `var(--radius-box)`).

**Se for adicionar um novo componente daisyUI:** se o componente mora em `index.css` (ou
num arquivo `.jsx` cujo `className` é lido por um arquivo que importa o Tailwind
diretamente — ou seja, direto na prop `className` do componente React, não via `@apply`
num `.css` separado), as classes funcionam normal. Só evite `@apply <classe-daisyui>` em
`App.css`.

### ⚠️ Gotcha: nunca nomeie um token nosso igual a uma variável interna do daisyUI

O daisyUI usa `--border` como variável de **espessura** (`1px`, usada em
`border: var(--border) solid ...` e em cálculos como
`padding-inline: calc(var(--size) / 2 - var(--border))`). Nosso token de **cor** de borda
também se chamava `--border` — e como ele era redefinido depois, no `:root` global,
sobrescrevia o `--border` do daisyUI com uma cor em vez de `1px`. Resultado: todo `calc()`
que dependia de `--border` virava inválido e caía pra `0` — os badges, por exemplo,
ficaram com `padding-inline: 0` (texto quase saindo do pill) sem nenhum erro no console,
porque CSS inválido simplesmente é ignorado silenciosamente.

**Correção:** nosso token de cor foi renomeado para `--border-color`
(`var(--border-color)` em vez de `var(--border)` em todo `App.css`/`index.css`). O
`--border` "puro" (`1px`) ficou só pro daisyUI mexer.

**Regra geral:** antes de nomear um token novo, checar se o nome já existe como variável
interna de algum componente daisyUI (`--border`, `--size`, `--radius-*`, `--depth`,
`--noise` são os mais prováveis de colidir) — se sim, usar um nome mais específico
(`--border-color`, `--card-radius` etc.), nunca o nome genérico.

---

## 2. Tipografia

Fonte: **Plus Jakarta Sans** (Google Fonts, pesos 400/500/600/700/800), carregada em
`index.html`. Fallback: `system-ui, 'Segoe UI', Roboto, sans-serif`.

Tamanho base do documento: `15px` / `150%` line-height (`14px` abaixo de 1024px).

### Escala (tokens em `index.css`)

| Token | Valor | Uso típico |
|---|---|---|
| `--text-xs` | 11px | badges pequenos, legendas de rodapé |
| `--text-sm` | 12px | chips, status, rótulos de insight |
| `--text-base` | 13px | botões pequenos, tabelas densas |
| `--text-md` | 14px | corpo padrão, inputs, botões |
| `--text-lg` | 15px | título de empty state |
| `--text-xl` | 17px | título da sidebar |
| `--text-2xl` | 20px | `h2` |
| `--text-3xl` | 26px | `h1` de página (`.conteudo h1`) |

### Pesos e hierarquia

| Elemento | Peso | Tamanho | Observação |
|---|---|---|---|
| `h1` (global, fora de `.conteudo`) | 600 | 44px / 32px mobile | não usado hoje nas páginas — reservado para landing futura |
| `.conteudo h1` (título de cada página) | **700** | `--text-3xl` (26px) | `letter-spacing: -0.4px` |
| `h2` (título de modal) | 600 | `--text-2xl` (20px) | `.modal-cabecalho h2` sobrescreve para 18px |
| `.subtitulo` | 400 | `--text-md` | cor `--text`, `max-width: 640px` |
| Valor de KPI (`.kpi-valor`) | 600 | 24px | cor `--text-h` ou semântica |
| Corpo / tabela | 400 | `--text-md` (14px) | |

**Regra:** nunca usar `font-weight` arbitrário fora de 400/500/600/700 — a fonte só tem esses
pesos carregados.

---

## 3. Cores

Todas as cores são tokens CSS custom properties em `:root` (`index.css`), com um bloco
`:root[data-theme="dark"]` que redefine os mesmos nomes. **Nunca** usar hex direto fora
desses dois blocos.

### 3.0 Troca de tema — `src/useTheme.js` + `ThemeToggle.jsx`

**O app sempre abre no tema claro, independente do sistema operacional.** O escuro só
é aplicado se o usuário clicar no botão ☀️/🌙 no topo da sidebar (`ThemeToggle`), e a
escolha fica salva em `localStorage("tema")` — persiste entre sessões até o usuário
trocar de novo. Não há `prefers-color-scheme` em lugar nenhum do CSS.

Mecânica: `useTheme()` lê o `localStorage`, aplica `document.documentElement.dataset.theme
= "dark"` (ou remove o atributo, pro claro) e persiste a escolha. Um script inline no
`<head>` de `index.html` aplica o atributo antes do primeiro paint, pra não piscar
claro→escuro ao recarregar com o tema escuro salvo.

### 3.1 Base (neutra + marca)

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--bg` | `#ffffff` | `#16171d` | fundo da página, cards internos |
| `--code-bg` | `#f4f3ec` | `#1f2028` | fundo de superfície elevada (sidebar, cards de destaque, inputs em tabela) |
| `--border` | `#e5e4e7` | `#2e303a` | bordas padrão |
| `--text` | `#6b6375` | `#9ca3af` | texto secundário / rótulos |
| `--text-h` | `#08060d` | `#f3f4f6` | texto de alta ênfase (títulos, valores) |
| `--accent` | `#aa3bff` | `#c084fc` | cor de marca — ações primárias, links, destaque |
| `--accent-bg` | `rgba(170,59,255,.1)` | `rgba(192,132,252,.15)` | fundo suave de accent (hover, chip, foco) |
| `--accent-border` | `rgba(170,59,255,.5)` | `rgba(192,132,252,.5)` | borda suave de accent |
| `--shadow` | `0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -2px rgba(0,0,0,.05)` | equivalente com opacidade maior | modais, popovers |

### 3.2 Semânticas (status, valores, alertas)

Cada cor semântica tem 3 variantes: a cor sólida, um fundo suave (`-bg`, ~12-16% opacidade)
e uma borda suave (`-border`, ~40% opacidade) — mesmo padrão em todas as quatro.

| Token | Claro | Escuro | Significado |
|---|---|---|---|
| `--success` / `-bg` / `-border` | `#10b981` | `#34d399` | entrada, pago, dentro da meta, positivo |
| `--danger` | `#ef4444` | `#f87171` | saída, erro, meta estourada, remover |
| `--warning` | `#f59e0b` | `#fbbf24` | atenção, quase no limite, insight de alerta |
| `--info` | `#0ea5e9` | `#38bdf8` | extrato (origem), informativo neutro |

**Regra de uso:** a cor sólida vai em texto/ícone; `-bg` vai em fundo de badge/chip/card;
`-border` vai na borda desse badge/chip. Nunca misturar (ex: não usar `--success` como
fundo sólido de um badge de texto).

### 3.3 Onde cada semântica aparece hoje

- `--success`: `.kpi-positivo`, `.valor-positivo`, `Chip tone="success"` (tipo Entrada,
  status Processado), checkbox "pago" (`accent-color`), barra de meta `< 80%`.
- `--danger`: `.kpi-negativo`, `.valor-negativo`, `Chip tone="danger"` (tipo Saída,
  status Erro), botão `variant="danger"`, barra de meta `≥ 100%`.
- `--warning`: `Chip tone="warning"` (status Recebido), borda esquerda de
  `.insight-card`, barra de meta `80-99%`.
- `--info`: `Chip tone="info"` (origem Extrato).

### 3.4 Paleta categórica de gráficos — `src/theme.js`

Os tokens semânticos (3.2) cobrem status, não dão conta de um gráfico com N séries
arbitrárias (uma linha por gasto recorrente, uma barra por ano). Para isso existe
`src/theme.js`, com duas paletas de hex fixos (não variam com claro/escuro — são vivas o
suficiente nos dois temas):

- `PALETA_CATEGORICA` (12 cores, começa em `--accent`) + `corCategorica(i)` — séries sem
  ordem de significado. Usada em "Evolução de cada gasto" e "Comparação ano a ano"
  (`PagamentosEvolucaoView.jsx`) — **antes eram dois arrays de cores diferentes e
  não-sobrepostos no mesmo arquivo; agora é uma fonte única**.
- `PALETA_RANKING_GASTO` (10 cores, vermelho→verde) + `corRankingGasto(i)` — só para
  séries já ordenadas por ranking (ex: categorias ordenadas por total gasto, onde
  vermelho = maior gasto = mais atenção). Usada no stacked bar "Quanto entrou x para onde
  foi o dinheiro" (`GraficosPage.jsx`). **Não reusar para séries sem ordem** — o
  vermelho perderia o significado de "maior gasto".

Cores sólidas de status dentro de um gráfico (ex: barra "Pago"/"Não pago") continuam
usando os tokens semânticos direto via `fill="var(--success)"` — `theme.js` é só para o
caso de N séries que os 4-5 tokens semânticos não cobrem.

---

## 4. Espaçamento e raio

### Espaçamento (escala 4pt, tokens `--space-1` a `--space-7`)

| Token | Valor |
|---|---|
| `--space-1` | 4px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 24px |
| `--space-6` | 32px |
| `--space-7` | 40px |

Regra prática: espaçamento interno pequeno (ícone↔texto, chip) = `--space-1`/`--space-2`;
padding de card = `--space-4`/`--space-5`; respiro entre seções de página = `--space-6`;
padding de empty state = `--space-7`.

### Raio (`--radius-*`)

| Token | Valor | Uso |
|---|---|---|
| `--radius-sm` | 6px | elementos pequenos (badge pequeno) |
| `--radius-md` | 8px | botões, inputs, selects |
| `--radius-lg` | 12px | cards |
| `--radius-xl` | 16px | empty state |
| `--radius-full` | 999px | chips, pills, barras de progresso |

---

## 5. Componentes

### 5.1 Button — `src/components/Button.jsx`

```jsx
<Button variant="primary" size="md" iconOnly={false} dashed={false}>Texto</Button>
```

Por baixo usa as classes do daisyUI — a API do componente (prop `variant`/`size`/...) não
mudou, só a implementação interna, então nenhuma tela precisou ser tocada quando migrou:
`primary`→`btn btn-primary`, `secondary`→`btn btn-outline`, `ghost`→`btn btn-ghost`,
`danger`→`btn btn-ghost text-error hover:bg-error/10`, `size="sm"`→`btn-sm`,
`iconOnly`→`btn-square`, `dashed`→`btn-dash`.

| Prop | Valores | Padrão |
|---|---|---|
| `variant` | `primary` \| `secondary` \| `ghost` \| `danger` | `primary` |
| `size` | `md` \| `sm` | `md` |
| `iconOnly` | boolean — vira quadrado, sem largura mínima | `false` |
| `dashed` | boolean — borda tracejada (ações "adicionar") | `false` |

**Quando usar cada variante:**

| Variante | Quando | Exemplos no app |
|---|---|---|
| `primary` | uma ação principal por tela/formulário, cor sólida accent | Salvar, Definir meta, + Adicionar gasto |
| `secondary` | ação neutra, com borda, sem concorrer com a primária | Cancelar, Revisar/Editar, Definir meta (na lista de "sem meta") |
| `ghost` | ação discreta, baixo peso visual, geralmente ícone | Fechar modal (✕) |
| `danger` | ação destrutiva, só aparece colorida no hover | Remover linha, remover gasto, remover meta |
| `dashed` (combinado com `secondary`) | convite para adicionar algo novo | + Adicionar transação |

**Estados** (todos já implementados via CSS, não só hover):

| Estado | `primary` | `secondary` | `ghost` | `danger` |
|---|---|---|---|---|
| Default | fundo `--accent`, texto branco | transparente, borda `--border` | transparente, sem borda | transparente, texto `--text` |
| Hover | `filter: brightness(1.08)` | borda `--text`, texto `--text-h` | fundo `--accent-bg`, texto `--accent` | fundo `--danger-bg`, texto `--danger` |
| Active/Pressed | `filter: brightness(0.9)` | fundo `--code-bg` | — | — |
| Disabled | opacidade `.55`, `cursor: not-allowed` (todas as variantes) |
| Processing | hoje é só texto trocado (`"Salvando..."`) + `disabled` — **sem spinner ainda** |

**Planejado:** ícone de spinner girando no estado de carregamento (hoje só muda o texto).

### 5.2 Campos de formulário

Base global em `index.css` aplica as classes do daisyUI direto nos elementos nativos, via
`@apply` (funciona porque está no mesmo arquivo que importa o Tailwind — ver §0):
`input[type=text|number|date|month|search]` → `@apply input`, `select` → `@apply select`,
`textarea` → `@apply textarea`. Hover/foco/disabled vêm de graça do daisyUI (anel de foco
na cor `--color-primary`). `.campo-com-erro` → `@apply input-error select-error`.

Mensagem de erro inline continua manual: `<span class="campo-erro-msg">` (cor `--danger`,
`--text-sm`). Hoje usado apenas no formulário de nova categoria dentro do modal de revisão
(`ReviewModal.jsx`).

Campos dentro de tabela (`.tabela-pagamentos`, `.tabela-revisao`) têm padding/tamanho
reduzido por contexto, mas herdam o mesmo hover/focus da base global.

**Planejado:** aplicar `.campo-com-erro` / `.campo-erro-msg` de forma mais ampla (ex:
valor inválido em Pagamentos Mensais) — hoje só existe no fluxo de categoria nova.

### 5.3 Chip — `src/components/Chip.jsx`

```jsx
<Chip tone="accent" size="md" onRemove={fn}>Texto</Chip>
```

Por baixo usa `badge badge-soft` do daisyUI (`badge-soft` = fundo suave + texto colorido,
o visual que já tínhamos). `tone` mapeia pra `badge-primary`/`badge-neutral`/
`badge-success`/`badge-error`/`badge-warning`/`badge-info`; `size="sm"` → `badge-sm`.

| Prop | Valores | Padrão |
|---|---|---|
| `tone` | `accent` \| `neutral` \| `success` \| `danger` \| `warning` \| `info` | `accent` |
| `size` | `md` \| `sm` (compacta, para dentro de tabela densa) | `md` |

| Tone | Cor | Uso |
|---|---|---|
| `accent` | `--accent-border` / `--accent-bg` / `--accent` | filtros ativos removíveis (período, origem, categoria, busca), tag de origem "fatura" |
| `neutral` | `--border` / `--code-bg` / `--text-h` | tag genérica sem significado de status |
| `success` | `--success-*` | tipo "Entrada", status "Processado" |
| `danger` | `--danger-*` | tipo "Saída", status "Erro" |
| `warning` | `--warning-*` | status "Recebido" (upload ainda não processado) |
| `info` | `--info-*` | tag de origem "extrato" |

Formato: pill (`--radius-full`), `size="md"` = `--text-sm`/padding `5px 10px`, `size="sm"`
= `--text-xs`/padding `2px 8px` (mesmo tamanho da antiga `.tag-origem`/`.status`, agora
unificado num único componente). Botão `✕` embutido (16×16px em `md`, 12×12px em `sm`)
quando `onRemove` é passado. Ao lado da última chip ativa, se houver 2+ filtros, aparece o
link "Limpar tudo" (`.chip-limpar-tudo`).

**É o único componente de pill do app** — tags de origem/tipo em tabelas
(`HistoricoPage`, `DadosEnviadosView`) e status de upload (`UploadCard`,
`DadosEnviadosView`) usam `<Chip size="sm" tone="...">`, não classes CSS próprias.

### 5.4 Empty State — `src/components/EmptyState.jsx`

```jsx
<EmptyState variant="chart" title="..." description="..." action={<Button/>} />
```

| Variant | Ilustração (SVG inline, traço `--border` + destaque `--accent`) | Usado em |
|---|---|---|
| `upload` | bandeja + documento com seta pra cima | Histórico (sem dado nenhum), Dados enviados |
| `chart` | barras tracejadas + barra em destaque | Gráficos (sem dado), Pagamentos → Gráficos (sem dado) |
| `search` | lista + lupa | qualquer "filtro não encontrou nada" (Gráficos, Pagamentos → Gráficos) |
| `goal` | alvo + seta | Metas (nenhuma meta definida) |

Container: borda tracejada `--border`, fundo `--code-bg`, raio `--radius-xl`, padding
`--space-7`/`--space-5`, conteúdo centralizado.

**Regra:** toda tela com estado "zero dados" usa `EmptyState`; nunca `<p className="estado-info">`
sozinho para esse caso. `.estado-info` continua válido só para "Carregando...".

### 5.5 Cards

Cinco variações de card no app, todas usando as variáveis que o daisyUI gera pro
componente `card` (`var(--color-base-300)` na borda, `var(--radius-box)` no raio,
`var(--color-base-100)` no fundo — ver gotcha do `@apply` cross-file em §0, por isso são
variáveis direto e não a classe `card` literal), mas cada uma com seu próprio padding —
**ainda não unificadas numa única classe base**:

| Classe | Padding | Uso |
|---|---|---|
| `.kpi-card` | `16px 20px` | números grandes no topo (Entradas/Saídas/Saldo...) |
| `.insight-card` | `16px 18px` | tem `border-left: 3px solid var(--warning)` — card de alerta/destaque |
| `.grafico-card` | `20px` | envelope de cada gráfico |
| `.meta-item` | `16px 18px` | uma meta de categoria, com barra de progresso |
| `.upload-card` | `20px` | os dois cards de upload (Faturas/Extratos) |

**Planejado:** unificar numa única classe `.card-financas` com modificadores, em vez de 5
classes paralelas repetindo o mesmo padrão.

### 5.6 Tags de status (uploads)

Status de um arquivo enviado (`UploadCard`, `DadosEnviadosView`) usa
`<Chip size="sm" tone={STATUS_TONE[status]}>` com `STATUS_TONE = { recebido: "warning",
processado: "success", erro: "danger" }`. Ver **5.3**.

### 5.7 Tabelas

Padrão comum a `.tabela-transacoes`, `.tabela-pagamentos`, `.tabela-revisao`:

- `<thead>` com `position: sticky; top: 0` e fundo `--code-bg`.
- Borda só no topo de cada `<td>` (`border-top: 1px solid var(--border)`), sem linhas
  verticais.
- Linha vazia: célula única `colSpan` com texto centralizado, opacidade `.6`.

**Gap conhecido (visto nas referências, não implementado):** nenhuma tabela tem
`tr:hover`. **Planejado:**

```css
.tabela-transacoes tbody tr:hover,
.tabela-pagamentos tbody tr:hover {
  background: var(--code-bg);
}
```

### 5.8 Sidebar

- Largura fixa `240px`, altura `100svh` (fixa — não rola junto com o conteúdo;
  `.conteudo` é a única área com `overflow-y: auto`).
- Item de navegação (`.sidebar-item`): ativo = fundo `--accent-bg` + texto `--accent` +
  `font-weight: 600`; hover (não ativo) = fundo `--accent-bg` só.
- Rodapé fixo (`.sidebar-rodape`): card pequeno com ícone + título + descrição,
  `background: var(--bg)` (contraste com o `--code-bg` da sidebar). Hoje fixo como aviso
  "Dados locais" — não é um perfil de usuário (app é local/single-user).

**Planejado (visto nas referências, não implementado):** variante colapsada
(só ícones) para telas menores — hoje a sidebar não é responsiva.

### 5.9 Modal

`.modal-overlay` (fundo `rgba(0,0,0,.6)`) + `.modal-conteudo` (`--bg`, raio
`var(--radius-box)`, `box-shadow: var(--shadow)`, `max-height: 85vh`). Cabeçalho com
título + botão `Button variant="ghost" iconOnly`. Rodapé (`.modal-rodape`) com total à
esquerda e ações à direita (`Cancelar` secondary + ação primária). Overlay/estrutura
continuam JS nosso (clique fora fecha) — não usa o `<dialog>`/`modal-box` do daisyUI, só
os tokens de cor/raio dele.

### 5.10 Filtros

- `.filtros`: linha flex com `flex-wrap`, `align-items: flex-end` — mistura
  `DateRangePicker`, `<select>`, `<input>` e `.filtro-campo` (label + input empilhados).
- `DateRangePicker` (`src/components/DateRangePicker.jsx`): o gatilho e o "Limpar
  período" são `<Button variant="secondary">` (o segundo em `size="sm"`) — abre popover
  com `react-day-picker`, estilizado via tokens (`--rdp-accent-color` = `--accent`).
- Filtros ativos: ver **5.3 Chip** — linha `.filtros-ativos` logo abaixo de `.filtros`.

### 5.11 Tabs — `src/components/Tabs.jsx`

```jsx
<Tabs items={[{ id: "lista", label: "Lista" }, { id: "graficos", label: "Gráficos" }]}
      ativa={abaInterna} onSelecionar={setAbaInterna} />
```

Sub-abas dentro de uma página — usa `tabs tabs-border` + `tab`/`tab-active` do daisyUI.
Usado em Enviar↔Dados enviados e Pagamentos Mensais: Lista↔Gráficos. Não confundir com a
navegação principal (`Sidebar`) — é sempre uma escolha dentro da mesma página.

---

## 6. Ícones

**Não há biblioteca de ícones** — o app usa emojis nativos diretamente no JSX
(ex: `📊` Gráficos, `🎯` Metas, `📅` Pagamentos, `🔍` Histórico, `📤` Enviar, `⚠️`/`💸` nos
insights, `🔒` no rodapé da sidebar). É uma escolha deliberada de simplicidade (zero
dependência, zero build step extra) — diferente das referências que usam um set de ícones
line SVG (Vuesax). Manter emoji é o padrão atual; só considerar uma lib (ex: Lucide) se o
app crescer a ponto de precisar de pesos/tamanhos consistentes que emoji não garante entre
sistemas operacionais.

---

## 7. Gaps identificados vs. referências (não implementados)

Lista do que apareceu nas imagens de referência (dashboards tipo Owo/Tracknest/Finora e a
doc de design system genérica) e ainda **não** existe no app — para priorizar depois.
Itens riscados foram resolvidos na revisão de cobertura mais recente (Chip unificado,
paleta de gráficos unificada, Button/Tabs cobrindo todo botão/aba do app):

1. **Hover em linha de tabela** (5.7) — nenhuma tabela tem `tr:hover` ainda. Agora é
   trivial de fazer com `hover:bg-base-200` do Tailwind direto no `<tr>`.
2. **Spinner de loading em botão** `processing` (5.1) — hoje só texto muda
   ("Salvando...", "Processando..."). O daisyUI já tem `loading loading-spinner` pronto
   pra isso, só não foi aplicado ainda.
3. **Checkbox customizado** — hoje é o checkbox nativo só com `accent-color` em
   `.celula-pago`. O daisyUI tem a classe `checkbox` (com `checkbox-success` etc.)
   pronta — é só trocar a classe, não precisa desenhar nada do zero.
4. **Switch/toggle** — não existe nenhum no app hoje. O daisyUI tem `toggle` pronto.
5. **Sidebar colapsável** (5.8) — só modo expandido, sem breakpoint responsivo. O
   daisyUI tem padrão de `drawer` pra isso.
6. **Card unificado** (5.5) — ainda são 5 classes paralelas repetindo o mesmo padrão
   de borda/raio (já vindo das variáveis do daisyUI, mas cada uma declara de novo).
7. ~~Chip unificado com tags de tabela~~ — **resolvido**: `tag-origem`/`tag-tipo`/`status`
   foram removidos; tudo usa `<Chip size="sm" tone="...">` (5.3), que por baixo é
   `badge badge-soft` do daisyUI.
8. ~~Paleta de gráficos duplicada/divergente~~ — **resolvido**: `GraficosPage` e
   `PagamentosEvolucaoView` tinham arrays de hex diferentes para o mesmo conceito
   (série categórica); unificado em `src/theme.js` (3.4).
9. ~~DateRangePicker e sub-abas fora do sistema de botões~~ — **resolvido**:
   `DateRangePicker` usa `Button`; `.subabas` virou o componente `Tabs` (5.11).
10. ~~Componentes sem base de UI library~~ — **resolvido**: Tailwind CSS v4 + daisyUI
    instalados e configurados como motor de todo componente reutilizável (Button, Chip,
    Tabs, inputs/selects); ver §0.
11. **Grid system formal** — o app não usa uma grade de 12 colunas; layout é
    flex/grid ad hoc por página. Não é prioridade para um app de uma coluna de conteúdo.

---

## 8. Arquivos-fonte

| O quê | Onde |
|---|---|
| Config do Tailwind/daisyUI no build | `vite.config.js` |
| Tokens (cor, tipografia, espaçamento, raio) + temas daisyUI | `src/index.css` |
| Classes de layout específico de página | `src/App.css` |
| Paleta de gráficos categórica/ranking | `src/theme.js` |
| Hook de tema claro/escuro | `src/useTheme.js` |
| `ThemeToggle` | `src/components/ThemeToggle.jsx` |
| `Button` | `src/components/Button.jsx` |
| `Chip` | `src/components/Chip.jsx` |
| `Tabs` | `src/components/Tabs.jsx` |
| `EmptyState` | `src/components/EmptyState.jsx` |
| `DateRangePicker` | `src/components/DateRangePicker.jsx` |
| `Sidebar` | `src/components/Sidebar.jsx` |
