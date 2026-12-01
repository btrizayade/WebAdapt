

# WebAdapt 🌐

**Acessibilidade adaptativa para a web.**

WebAdapt é uma extensão de navegador desenvolvida com Chrome Extensions Manifest V3.
O objetivo é identificar de barreiras de acessibilidade e permitir adaptações personalizadas em páginas web.
A proposta é combinar auditoria automatizada, preferências individuais e um mecanismo de adaptação reversível.
Ao não tratar toda violação como algo que pode ser corrigido automaticamente, o WebAdapt classifica as intervenções e fornece possibilidade de autorização ou revisão do usuário quando o contexto da página exige uma decisão mais cuidadosa.

> **Status:** projeto em desenvolvimento. As funcionalidades estão sendo implementadas e validadas progressivamente. A extensão é uma ferramenta de apoio e não substitui avaliações especializadas nem garante, por si só, conformidade com WCAG.

## Objetivos

- Identificar possíveis problemas de acessibilidade em páginas web.
- Oferecer perfis e configurações personalizadas de acordos com a necessidade de navegação.
- Planejar adaptações de acordo com as preferências e os resultados da auditoria.
- Preservar a autonomia do usuário por meio de confirmação, reversão e revisão humana para as adaptações.

## Funcionalidades

### Auditoria de acessibilidade

A extensão utiliza [axe-core](https://github.com/dequelabs/axe-core) para analisar a página ativa. Os resultados incluem violações, verificações que precisam de revisão e verificações aprovadas.

As violações são normalizadas para um formato interno, para facilitar sua classificação e apresentação na interface.

### Classificação das intervenções

O motor de adaptações associa regras de auditoria a recomendações e classifica as intervenções em três tipos:

- **Automática:** pode ser aplicada pelo sistema quando as condições previstas são atendidas.
- **Assistida:** depende de informação ou decisão do usuário.
- **Manual:** requer análise e intervenção humana, pois uma alteração automática poderia prejudicar a semântica da página ou o entendimento do conteúdo.

### Perfis de acessibilidade

A interface oferece perfis predefinidos como ponto de partida para iniciar a personalização:

- **Leitura ampliada:** ajusta tamanho do texto, altura de linha, espaçamento e destaque de elementos.
- **Alto contraste:** prioriza a diferenciação visual entre texto, fundo, links e elementos interativos.
- **Movimento reduzido:** reduz animações e transições.
- **Alvos ampliados:** aumenta áreas de interação (clicáveis) de controles selecionados.

As configurações também podem ser ajustadas individualmente, incluindo tamanho do texto, altura de linha, espaçamento entre letras e palavras, contraste, sublinhado de links, destaque de foco, espaçamento entre parágrafos, redução de movimento e ampliação de alvos.

### Planejamento e aplicação de adaptações

As preferências selecionadas e os resultados da auditoria se transformam em um plano de adaptações. O plano identifica quais ações estão prontas para aplicação, quais precisam de confirmação e quais exigem revisão humana.
Adaptações que exigem autorização não são aplicadas sem a confirmação correspondente. O mecanismo de execução também contempla validações, registro do resultado e reversão das alterações aplicadas.

## Tecnologias

- **JavaScript** — lógica da extensão e módulos de adaptação.
- **HTML e CSS** — interface do popup e adaptações visuais.
- **Chrome Extensions Manifest V3** — estrutura da extensão.
- **axe-core** — auditoria automatizada de acessibilidade.
- **Chrome Storage API** — armazenamento das preferências da extensão.

### Responsabilidade dos módulos

| Diretório / arquivo | Responsabilidade |
|---|---|
| `adapters/` | Implementação das alterações visuais na página. |
| `core/adaptation-catalog.js` | Catálogo de adaptações disponíveis e seus gatilhos. |
| `core/adaptation-engine.js` | Avaliação das violações e criação do plano de adaptações. |
| `core/adaptation-executor.js` | Validação, autorização, execução e reversão das adaptações. |
| `core/findings-normalizer.js` | Normalização dos resultados fornecidos pelo axe-core. |
| `core/presentation.js` | Preparação dos dados para apresentação na interface. |
| `core/profile-catalog.js` | Definição dos perfis predefinidos. |
| `core/profile-manager.js` | Gerenciamento e validação das preferências. |
| `scanner/` | Execução da auditoria de acessibilidade. |
| `popup/` | Interface e interação com a pessoa usuária. |
| `lib/` | Biblioteca axe-core utilizada pela extensão. |

## Como executar localmente

O WebAdapt é uma extensão para navegadores baseados em Chromium.

1. Clone o repositório:

   ```bash
   git clone https://github.com/btrizayade/WebAdapt.git
   ```

2. Acesse a pasta do projeto:

   ```bash
   cd WebAdapt
   ```

3. Abra o navegador Chrome e acesse:

   ```text
   chrome://extensions
   ```

4. Ative o **Modo do desenvolvedor**.
5. Selecione **Carregar sem compactação**.
6. Escolha a pasta local do projeto `WebAdapt`.

Depois da instalação, abra uma página web e selecione a extensão na barra do navegador para acessar a interface.

> O projeto não possui, neste momento, um processo de build obrigatório documentado. A extensão é carregada diretamente a partir dos arquivos do repositório.

## Validação e testes

A validação funcional inclui testes manuais no navegador para observar o comportamento das adaptações, sua reversão e a preservação da página.

A suíte de testes automatizados ainda está em preparação. O script `test` presente atualmente no `package.json` é apenas provisório e não executa testes do projeto.

## Acessibilidade e limitações

O WebAdapt busca apoiar a personalização da navegação, mas algumas decisões de acessibilidade dependem de contexto e não podem ser resolvidas com segurança apenas por automação.

- Recomendações que dependem de significado ou contexto podem exigir revisão humana;
- Correções assistidas dependem de informações fornecidas pela pessoa usuária;
- Adaptações podem não funcionar da mesma forma em todos os sites;
- Alterações visuais devem ser verificadas na página em que são aplicadas;
- Resultados de ferramentas automatizadas não representam uma avaliação completa de acessibilidade.

## Próximos passos

O desenvolvimento segue em evolução.

Futuras melhorias para considerar:

- estruturar e ampliar os testes automatizados;
- ampliar a validação dos módulos centrais;
- avaliar o comportamento das adaptações em diferentes páginas e estruturas;
- documentar os resultados e limitações de cada adaptação.

## Contribuição ⭐

Sugestões, relatos de problemas e propostas de melhoria são bem-vindos.

