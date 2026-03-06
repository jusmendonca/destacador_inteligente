# TextGlow — Destacador Inteligente

Extensão Chrome (Manifest V3) para destacar automaticamente trechos de texto em qualquer página da web, com cores personalizáveis, suporte a expressões regulares e cobertura de todos os frames/iframes.

---

## Funcionalidades

- **Destaques configuráveis** — crie listas de palavras ou padrões que serão destacados automaticamente em todas as páginas
- **Expressões regulares** — marque qualquer destaque como regex para encontrar padrões complexos (ex: `erro\s+\d+`, `\b(urgente|crítico)\b`)
- **Todos os frames** — funciona dentro de iframes e frames embarcados na página, não só no conteúdo principal
- **Paleta de cores curada** — 10 estilos pré-definidos + cor personalizada via color picker
- **Categorias** — organize os destaques em grupos com nome, cor e estado colapsável
- **Tema claro / escuro** — interface de configurações com alternância de tema
- **Import / Export** — salve e carregue destaques em CSV ou JSON
- **Toggle rápido** — ative ou desative todos os destaques pelo popup sem perder as configurações
- **Configurações globais** — case-sensitive, palavras inteiras, animações

---

## Instalação (modo desenvolvedor)

1. Clone ou baixe este repositório
2. Abra o Chrome e acesse `chrome://extensions`
3. Ative o **Modo do desenvolvedor** (canto superior direito)
4. Clique em **Carregar sem compactação** e selecione a pasta do projeto
5. O ícone do TextGlow aparecerá na barra de ferramentas

---

## Estrutura do Projeto

```
destacador_inteligente/
├── manifest.json       # MV3: permissões, content scripts, service worker
├── background.js       # Service worker: CRUD, broadcast para todos os frames
├── content.js          # Injetado em todas as páginas/frames: aplica os destaques no DOM
├── popup.html/js       # Popup do ícone: toggle on/off e lista resumida
├── options.html/js     # Página de configurações completa
└── images/             # Ícones da extensão (16, 48, 128px)
```

---

## Schema de um Destaque

```js
{
  id:              String,   // gerado automaticamente
  text:            String,   // texto literal ou padrão regex
  isRegex:         Boolean,  // true = interpreta `text` como RegExp
  color:           String,   // cor do texto  (ex: "#dc2626")
  backgroundColor: String,   // cor de fundo  (ex: "#fef2f2")
  borderColor:     String,   // cor da borda  (ex: "#fca5a5")
}
```

---

## Como usar Regex

No formulário de adição (ou modal de edição), ative o toggle **"Expressão regular"**. O texto é compilado como `RegExp` com as flags `g` (global) e, se case-insensitive estiver ativo nas configurações, `i`.

Exemplos:

| Padrão | Encontra |
|---|---|
| `erro\|falha` | "erro" ou "falha" |
| `\b(urgente\|crítico)\b` | palavras exatas "urgente" ou "crítico" |
| `#\d{4,6}` | tickets como #1234 ou #98765 |
| `\d{2}/\d{2}/\d{4}` | datas no formato 01/01/2025 |

Regex inválida é rejeitada com aviso antes de salvar e ignorada silenciosamente no content script (não quebra outros destaques).

---

## Permissões Utilizadas

| Permissão | Motivo |
|---|---|
| `storage` | Salvar destaques e configurações no `chrome.storage.sync` |
| `activeTab` | Acessar a aba atual |
| `scripting` | Injetar o content script programaticamente |
| `tabs` | Enviar mensagens para as abas abertas |
| `webNavigation` | Listar todos os frames de cada aba para broadcast |
| `host_permissions: <all_urls>` | Injetar em qualquer domínio |

---

## Versões

| Versão | Descrição |
|---|---|
| **2.2** | Suporte a regex + broadcast para todos os frames via `webNavigation.getAllFrames` |
| 2.1 | Paleta de cores curada, rename inline de categorias, import/export CSV/JSON |
| 2.0 | Reescrita em MV3, tema dark/light, categorias colapsáveis |

---

## Licença

MIT
