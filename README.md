# L'Officina — uma oficina renascentista para o Herdr

Uma layout para o [Herdr](https://herdr.dev) (o app desktop) em que cada agente é um mestre de uma oficina florentina. O mestre entra pela porta quando o agente começa a trabalhar, pega a ferramenta que o agente está usando, e vai embora quando o trabalho acaba. Os sub-agentes são *garzoni*: aprendizes com a cor do mestre, que entram e saem conforme as tarefas que recebem.

![L'Officina](preview.png)

Feita para os agentes do Michelangelo Dev Toolkit — **Pittore**, **Scultore**, **Ingegnere** e **Inventore** — mas funciona com qualquer agente que o Herdr reconheça.

## O que aparece na tela

| Quem | Como é | Bancada | O que acontece nela |
|---|---|---|---|
| **Pittore** | boina vermelha, colete azul | cavalete | o retrato vai do esboço a carvão até o quadro emoldurado |
| **Scultore** | avental de couro, malho | bloco de mármore | o bloco vira busto, com coroa de louros no fim |
| **Ingegnere** | gibão verde, barrete preto, compasso | prancheta | o desenho das engrenagens ganha um selo de lacre |
| **Inventore** | barba branca, túnica vinho, pena | bancada | a máquina voadora ganha asas e é pendurada no teto |
| qualquer outro (Claude genérico, Codex…) | um artesão de capuz, em três cores de casaco | escrivaninha | a página se enche e vira livro encadernado |

| Estado do agente | Na oficina |
|---|---|
| `working` | o mestre está na bancada, com a ferramenta do momento; a peça avança a cada 90 s de trabalho |
| `blocked` | vira para você e acena, com um balão vermelho `!`; a placa fica com a borda laranja |
| `done` | mãos na cintura ao lado da peça pronta, balão verde ✓ |
| `idle` | espera 12 s, acena, e sai pela porta; a bancada fica na sombra até ele voltar |
| terminal fechado | o mestre sai e a bancada some |

Com a ponte de hooks ligada (veja abaixo), o mestre mostra **a ferramenta em uso**. A tabela usa os nomes do Claude Code; os do Codex e do Cursor são traduzidos para os mesmos gestos:

| Ferramenta | Animação | Balão |
|---|---|---|
| `Edit`, `Write`, `NotebookEdit` | o ofício dele (pintar, esculpir, desenhar, escrever) | pena |
| `Read`, `Skill` | lê um pergaminho | livro |
| `Grep`, `Glob` | lê um pergaminho | lupa |
| `WebFetch`, `WebSearch` | lê um pergaminho | globo |
| `Bash` (quando o comando não é leitura, busca nem web) | olha a ampulheta e bate o pé | `>_` |
| `Agent` (sub-agente) | vira para a sala e toca a corneta | corneta |
| `TodoWrite`, tarefas, plano | mão no queixo | lista |
| ferramentas MCP | ampulheta | chave |
| entre uma ferramenta e outra | mão no queixo | `…` |

E os **sub-agentes** entram como garzoni, cada um com o adereço do que foi fazer:

| O nome ou a descrição do sub-agente contém | Adereço |
|---|---|
| `brush`, `paint`, `style`, `css` | balde de tinta e pincel |
| `canva`, `perf`, `compat`, `browser` | uma tela |
| `scribe`, `doc`, `plan`, `graph` | pergaminho |
| `cinzel`, `chisel`, `lane`, `implement` | malho e cinzel |
| `squadra`, `audit`, `review`, `security`, `test` | esquadro |
| `astrolabio`, `research`, `web` | astrolábio |
| `avversario`, `adversar`, `critic`, `red team` | florete |
| `explore`, `find`, `grep` | lanterna |
| `general`, `task` | caixote |
| nada disso | o adereço do ofício do mestre |

Clicar em um mestre, na bancada ou na placa leva o foco para aquele agente. Clicar em um garzone que é um terminal do Herdr (`hc run`) abre uma espiada nele.

### Uma oficina mais comprida que a janela

Toda bancada tem lugar. Enquanto couberem na janela, a sala tem a largura dela (a lareira some antes de alguém ficar apertado). Quando não cabem mais, a sala cresce para a direita, com a lareira lá no fim, e a janela passa a **rolar** ao longo da parede:

- a **roda do mouse** sobre a oficina (para cima e para baixo, ou de lado no trackpad) anda pela sala;
- em cada borda aparece um **contador** de quem está fora de vista daquele lado (`‹ 2 ●●`), com um ponto na cor do estado de cada um; a borda fica laranja se algum deles está chamando por você. Clicar no contador anda uma janela para aquele lado;
- quando o foco passa para um agente que está fora de vista, a sala vira para ele sozinha;
- `herdr-app do officina.destra` e `officina.sinistra` fazem o mesmo que os contadores. Para ter isso no teclado, em `keys.json`: `"alt-right": "officina:destra"`, `"alt-left": "officina:sinistra"`.

Quem está fora de vista não anima nem mantém o relógio da cena rodando.

## Instalação

Precisa do **app Herdr** 0.1.20 ou mais novo (`herdr-app --version`). Node só é necessário para a ponte de hooks e para redesenhar a arte. Funciona com qualquer agente que o Herdr reconheça; a ponte existe para Claude Code, Codex e Cursor.

```sh
git clone https://github.com/<seu-usuario>/herdr-mod-oficina.git
cd herdr-mod-oficina
sh scripts/install.sh
herdr-app check ~/.config/herdr-app/mods/officina
herdr-app do layout.switch --name officina
```

`install.sh` copia três coisas para `~/.config/herdr-app` (ou `$HERDR_APP_HOME`) e não toca em mais nada. No **WSL**, onde o app é um programa do Windows, os dois scripts de instalação acham sozinhos a pasta dele no perfil do Windows (`/mnt/c/Users/<você>/.config/herdr-app`):

- `layouts/officina.json` (e sua miniatura `officina.png`)
- `mods/officina/` (o mod, as folhas de sprites, a fonte Cinzel, o hook)
- `themes/officina.json`

A sua layout anterior continua lá: `ctrl-shift-l` alterna entre elas. Para remover, apague esses três itens.

Outra forma, de dentro do próprio Herdr, é pedir a um agente:

> Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/<seu-usuario>/herdr-mod-oficina

### Ligar a ponte (ferramentas e sub-agentes)

O Herdr sabe o estado de cada agente, mas não sabe qual ferramenta ele está usando nem quais sub-agentes estão vivos. Para isso existe um hook pequeno, o mesmo arquivo para **Claude Code, Codex e Cursor**:

```sh
node scripts/install-hooks.mjs                 # conecta todo agente cuja pasta de configuração existe
node scripts/install-hooks.mjs claude codex    # só os que você nomear (claude, codex, cursor)
node scripts/install-hooks.mjs --remove        # desconecta (todos, ou os nomeados)
node scripts/install-hooks.mjs --print         # só mostra o JSON que seria adicionado
```

Ele edita **um arquivo por agente**, guarda uma cópia datada ao lado antes de mexer, e só toca nas próprias entradas:

| Agente | Arquivo | Depois de conectar |
|---|---|---|
| Claude Code | `~/.claude/settings.json` | nada: vale para as sessões novas |
| Codex | `~/.codex/hooks.json` | abra o Codex, digite `/hooks` e aprove as entradas; o Codex não roda hook novo sem essa revisão |
| Cursor | `~/.cursor/hooks.json` | nada: vale para as sessões novas (CLI e editor) |

O que o hook faz, e o que não faz:

- Roda nos eventos de sessão, de ferramenta e de sub-agente de cada um. No Claude Code e no Codex com `async: true`, sem fazer o agente esperar. O Cursor espera pelos hooks dele: lá o hook responde `{}`, que não decide nada (não aprova nem bloqueia ferramenta alguma).
- Fora de um terminal do Herdr (sem `HC_TERMINAL_ID`) não escreve nada.
- Escreve arquivos pequenos em `~/.config/herdr-app/data/officina/sessions/<terminal>/`, com permissão `0600`.
- De cada chamada guarda o **nome da ferramenta e uma palavra do alvo**: o nome do arquivo (sem a pasta), a primeira linha do comando (até 40 caracteres), o padrão de busca ou o domínio da URL. Do sub-agente, o tipo e a descrição curta.
- Olha os nomes dos processos acima dele (`/proc` no Linux, um `ps` no macOS), só para saber se a sessão roda dentro de outra, que é como ele reconhece um agente orquestrado.
- Não abre conexão, não lê a conversa nem credenciais.

Sem a ponte a oficina funciona do mesmo jeito, só que o mestre faz sempre o ofício dele enquanto trabalha, e só aparecem como garzoni os sub-agentes que são terminais do Herdr.

### Claude Code, Codex e Cursor

| | Claude Code | Codex | Cursor |
|---|---|---|---|
| Estado do agente | pelo Herdr | pelo Herdr | pelo Herdr |
| Ferramenta na mão | pela ponte | pela ponte, depois do `/hooks` | pela ponte |
| Sub-agentes como garzoni | sim | sim | sim |
| Ofício da sessão principal | `claude --agent pittore` | rótulo, `roles.json` ou nome da aba | rótulo, `roles.json` ou nome da aba |
| Placa da sessão sem ofício | `CLAUDE CODE` | `CODEX` | `CURSOR` |
| Mestre orquestrado | sub-agente do tipo `pittore`… ou `claude --agent … -p` aninhado | sub-agente cujo tipo é `pittore`… ou `codex exec` aninhado | sub-agente de `.cursor/agents/pittore.md` |
| Testado | com sessões reais | só com eventos simulados | só com eventos simulados |

Cada um chama as coisas de um jeito, e o hook e o mod traduzem: `apply_patch` do Codex e `Write`/`Delete` do Cursor são o ofício do mestre, `Shell` é o `Bash`, `spawn_agent` e `Task` tocam a corneta. O Codex faz quase tudo pelo shell, então é o comando que decide o gesto, e isso vale para os três: `cat`, `sed`, `head` leem; `rg`, `grep`, `ls`, `find`, `git status` procuram; `curl` e `wget` são a web; o resto é a ampulheta.

Se alguma coisa não aparecer com o Codex ou o Cursor, abra o agente com `OFFICINA_TAP=/tmp/eventos.jsonl` no ambiente: o hook copia para esse arquivo cada evento cru que recebeu, e dá para ver o que o agente realmente manda.

## Como um agente vira um mestre

O mod decide o ofício de cada terminal nesta ordem, e o primeiro que acertar vale:

1. o rótulo `officina.role` do terminal: `hc label t3 officina.role=scultore`
2. o que a ponte viu: a sessão foi aberta com `claude --agent pittore`
3. a linha de comando do terminal ou do programa rodando nele (`--agent ingegnere`)
4. `mods/officina/roles.json`, pelo nome da aba ou do espaço: `{ "frontend": "pittore", "api": "scultore" }`
5. o nome da aba, do painel ou do espaço, se contiver `pittore`, `scultore`, `ingegnere` ou `inventore`
6. ninguém acertou: é um artesão, e a placa mostra o nome do programa (`CLAUDE CODE`, `CODEX`, `CURSOR`)

Ou seja, abrir `claude --agent pittore` em uma aba já basta.

## Quando um mestre põe outros para trabalhar

Se o Ingegnere orquestra o Pittore e o Scultore em segundo plano, cada um deles entra na oficina como mestre completo: bancada própria, ferramentas próprias e os próprios garzoni. A placa diz quem mandou (`PITTORE · via Ingegnere`). Quando o trabalho dele termina, ele fica sete segundos ao lado da peça pronta, acena e sai, e a bancada some.

Vale para as três formas de orquestrar. As duas primeiras precisam da ponte de hooks:

- um **sub-agente** cujo tipo é `pittore`, `scultore`, `ingegnere` ou `inventore`: a ferramenta `Agent` do Claude Code, um agente de `.cursor/agents/` no Cursor, um papel com esse nome no Codex;
- um **sub-agente de qualquer tipo cujo nome começa com um dos quatro ofícios**: `Agent` com `subagent_type: general-purpose` e a descrição `Scultore: wave 4`. Serve para quando o tipo não diz nada, por exemplo um agente genérico a quem se pediu para trabalhar como o Scultore;
- uma **segunda sessão aberta de dentro da primeira**, no mesmo terminal: `claude --agent scultore -p "..."` ou `codex exec "..."` rodando em um comando de shell;
- um **terminal filho do Herdr**: `hc run -- claude --agent pittore`.

No Claude Code um sub-agente não pode ter sub-agentes: quem chama o Scultore e o Pittore é sempre a sessão principal (o Ingegnere, ou um Claude sem ofício, cuja placa então diz `via Claude Code`), e cada um que ela chama ganha a própria bancada, quantos forem.

Sub-agentes de qualquer outro tipo continuam sendo garzoni, e os garzoni de um mestre orquestrado ficam ao lado dele, não do Ingegnere. O mestre que orquestra permanece na oficina enquanto alguém que ele mandou ainda estiver trabalhando, mesmo depois de o turno dele acabar.

## Ensaio geral

Para ver tudo sem ter quatro agentes rodando, clique na placa **OFFICINA** no canto inferior esquerdo da cena, ou rode:

```sh
herdr-app do officina.prova
```

Entra um elenco completo em um ciclo de 66 segundos: o Ingegnere chega e põe o Scultore e o Pittore para trabalhar, o Inventore chega por conta própria, todos trocam de ferramenta e recebem aprendizes, um deles pede atenção, e cada um termina e vai embora. O mesmo comando encerra o ensaio.

## O que tem no repositório

```
layouts/officina.json       a janela: a layout "main" do Herdr com a oficina acima das abas e dos terminais
layouts/officina.png        miniatura que aparece nas configurações
themes/officina.json        as cores: nogueira, pergaminho, ouro, lápis-lazúli, vermelhão
mods/officina/
  main.js                  o mod: quem está na sala, onde está, o que desenhar
  lib.js                   funções puras (ofício, adereço, ferramenta, quadro da animação, ensaio)
  sprites.js               GERADO: onde está cada quadro e quanto tempo dura
  art/*.png                GERADO: 25 folhas de sprites, a 4 pixels por pixel de arte
  hook/officina-hook.mjs   o hook, um só para Claude Code, Codex e Cursor
  fonts/                   Cinzel (SIL Open Font License)
  roles.json               seu mapa nome -> ofício (opcional)
scripts/
  install.sh               copia tudo para a pasta do Herdr
  install-hooks.mjs        conecta e desconecta a ponte no Claude Code, no Codex e no Cursor
tools/art/                 o motor gráfico (veja abaixo)
preview/                   folhas de conferência da arte
RECIPE.md                  a receita, no formato da galeria do Herdr
```

## O motor gráfico

Toda a arte é desenhada por código, em Node puro, sem dependências. Nada foi pintado à mão nem gerado por IA de imagem: mudar uma cor ou uma pose é mudar um número e reconstruir.

```sh
node tools/art/build.mjs           # redesenha tudo em mods/officina/art e reescreve sprites.js
node tools/art/build.mjs --mock    # e ainda monta preview/mock-scene.png
node tools/art/preview.mjs         # preview/design-sheet.png: elenco, bancadas e balões
sh scripts/install.sh              # leva para o Herdr; a janela recarrega sozinha
```

| Arquivo | O que faz |
|---|---|
| `px.mjs` | uma tela de pixels (`Img`): ponto, retângulo, linha, elipse, colagem, contorno, espelho, escala; e um gravador de PNG com o `zlib` do Node |
| `palette.mjs` | a paleta única, em rampas do escuro ao claro |
| `rig.mjs` | o esqueleto: pernas, tronco, cabeça, dois braços com ombro e cotovelo, e o que as mãos seguram. Uma pose é um punhado de ângulos |
| `anim.mjs` | cada animação como lista de `[pose, milissegundos]` |
| `props.mjs` | as cinco bancadas em cinco estágios, e os balões |
| `bg.mjs` | a sala: reboco, viga, piso de terracota, porta com o Duomo, janela, estantes, nicho, lareira |
| `build.mjs` | junta tudo em folhas e escreve o manifesto |

Receitas rápidas:

- **Mudar o visual de um mestre:** edite a entrada dele em `ROLES` (`rig.mjs`): cores da túnica, mangas, calças, cabelo, chapéu.
- **Mudar ou criar um movimento:** em `anim.mjs`, os ângulos são `[ombro, antebraço]` em graus: `0` para baixo, `90` para a frente, `180` para cima. `ftool` é o que a mão da frente segura, `btool` a de trás, `both` o que as duas seguram.
- **Uma ferramenta nova na mão:** uma função em `TOOLS` (`rig.mjs`) que recebe a posição da mão e o ângulo.
- **Um adereço novo de garzone:** uma entrada em `G` e em `PROPS` (`anim.mjs`), e uma regra em `propFor` (`mods/officina/lib.js`).
- **Maior ou menor:** a arte sai a 4 pixels por pixel (`EXPORT` em `build.mjs`), e o mod desenha nessa mesma escala em pixels inteiros, em qualquer zoom. Para outra escala, mude `EXPORT` e passe `"scale"` nos `props` do bloco em `layouts/officina.json`.

## Limites e cuidados

- Cabem cerca de cinco bancadas em 1600 px de largura. A partir daí a sala rola (veja acima); a lareira some antes de a sala começar a rolar, e volta no fim dela.
- No máximo seis garzoni por mestre.
- Agentes em **outra máquina** (`wsl/t7`, `vps/t7`) têm ferramentas, garzoni e mestres orquestrados como os locais, desde que a ponte esteja ligada **naquela máquina**: o hook escreve lá, em `~/.config/herdr-app/data/officina/sessions/`, e o mod pergunta por esses arquivos com um único `sh` por máquina, uma vez por segundo enquanto alguém de lá está trabalhando e a janela está visível (a cada 15 s no resto do tempo). Por isso a ferramenta aparece com até um segundo de atraso, em vez de na hora como na máquina local. O WSL é o caso comum: o app roda no Windows, os agentes no WSL, e o hook instalado em `/mnt/c/...` já basta. Em um servidor, copie `mods/officina/hook/` para `~/.config/herdr-app/mods/officina/hook/` de lá e rode `install-hooks.mjs` lá (testado só com o WSL).
- O relógio da outra máquina não é o desta (o do WSL chega a andar um minuto fora). O mod mede a diferença a cada pergunta e a desconta dos horários que o hook escreveu.
- Um sub-agente de quem não se ouve nada há uma hora é dado por terminado, mesmo que o arquivo dele tenha ficado para trás (uma sessão interrompida não se despede).
- A cena só se mexe quando alguém está trabalhando ou esperando por você **e** a janela do Herdr está em primeiro plano. Com todos os agentes parados, ou com a janela em segundo plano, ela não redesenha nada. Isso importa onde o Herdr desenha por software (WSL sem GPU, por exemplo), porque cada redesenho da janela é caro lá.
- O bloco da oficina tem altura fixa (288 px reais): o mod o reajusta sozinho quando o zoom muda. Para liberar essa altura, `herdr-app do layout.toggle --id officina`.
- Os clones de `main` são da versão 0.1.20 do Herdr. Depois de uma atualização do app, rode `herdr-app check` de novo.

## Publicar na galeria do Herdr

Com o repositório público no GitHub, adicione o tópico `herdr-layout`. Ele aparece em herdr.dev/layouts em até uma hora. A galeria usa `RECIPE.md` e `preview.png`, que já estão aqui.

## Créditos

- Arte e código: este repositório.
- Fonte das placas: [Cinzel](https://github.com/NDISCOVER/Cinzel), de Natanael Gama, sob a SIL Open Font License (`mods/officina/fonts/LICENSE-Cinzel.txt`).
- Herdr: https://herdr.dev
