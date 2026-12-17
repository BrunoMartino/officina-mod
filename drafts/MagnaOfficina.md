# Magna Officina — plano e estado

Documento de retomada. Se a janela cair, leia isto primeiro: diz o que foi pedido, o que foi decidido, o que já existe em disco e qual é o próximo passo.

Última atualização: 2026-12-17 (decorações de parede: fase 1 pronta, mock aguardando aprovação; lareira já aprovada). Branch atual: `feat/magna-officina`.

## O pedido

Trocar toda a pixel art do mod Officina (branch `magna-officina`) por arte gerada com a skill `affresco` neste computador:

- mais detalhada e mais viva, no nível da referência de cenário (interior de castelo de jogo 16-bit do fim dos anos 90: arcos, colunas, lustre, camadas de profundidade);
- **sem** o tom sombrio da referência: cores vivas e luz de entardecer florentino;
- os personagens de cada agente mantêm a essência atual (boina vermelha e colete azul do pittore, avental do scultore, etc.), com proporções mais realistas, como a referência de personagem;
- o Pittore monta os briefs e conduz caso a caso até existir uma versão Magna Officina com a arte trocada.

## Decisões tomadas

| Tema | Decisão |
|---|---|
| Grade de pixels | Grade fina: 2 pixels reais por pixel de arte (antes 4). Tudo (personagens e cenário) na mesma grade. |
| Tamanho em disco | Cada folha mantém o tamanho real de hoje (ex.: quadro do mestre 192x176 px). Por isso `mods/officina/main.js` não muda; só o conteúdo das folhas e as tabelas de `sprites.js`. |
| Escopo do cenário | Tudo gerado: 4 painéis de parede, lareira, 5 bancadas, e também piso, viga e reboco (vêm dentro de cada painel). |
| Emenda dos painéis | Bordas fundidas por código: as 10 colunas externas de cada painel se fundem numa coluna comum (média de todas as bordas). Como o gerador pôs um canto de parede em cada borda, a emenda aparece como uma pilastra entre os vãos. |
| Cor das paredes | O gerador pintou o reboco de ocre vivo e o usuário pediu de volta os tons castanhos originais (`wall3`..`wall5` de `palette.mjs`). Feito por código, sem gerar de novo: `plaster()` em `magna.mjs` acha o reboco espalhando a partir de pontos de parede nua e o repinta; céu da janela, molduras douradas e latão ficam como estão. Piso e viga não mudam. |
| Linha do piso | O gerador põe o piso onde quer (81% a 90% da altura). Cada painel é reamostrado para o piso cair na linha lógica 56 (antes 52); a faixa do piso é esticada à parte. A lareira usa o piso e a viga dos painéis. |
| Fica em código | Os 12 balões e o giglio (ícones e marca são vetor/código, regra `raster-boundaries`). |
| Pittore | Fica a folha **a** (`master-pittore`, semente 4242). As variantes b e c foram descartadas. Falta a oitava pose (molhar o pincel na paleta): folha extra `master-pittore-dip`. |
| Cores | Cada folha é reduzida a uma paleta própria por corte mediano (28 cores nos personagens; cerca de 48 no cenário). |
| Animações sem pose | **Segunda folha por mestre** (`master-<ofício>-extra`, decisão do usuário): parado, passo de pés juntos, ampulheta erguida, ampulheta baixa batendo o pé, corneta, mão no queixo e duas poses a mais do ofício (no pittore, molhar o pincel na paleta). Mesmo prompt e semente da folha original, só a lista de poses muda, para o personagem sair o mais parecido possível. Enquanto não entram, `masterAnims` em `tools/art/magna.mjs` reaproveita a pose mais próxima com um respiro de 1 pixel. |
| Florete | Trocado por uma espada larga medieval (decisão do usuário): `garzone-broadsword` substitui `garzone-sword`. O adereço continua se chamando `sword` no mod. |

## Gerador

`.affresco/profile.toon`: modo `cli`, Qwen-Image 2.1 Turbo local (`/home/bruno/qwen-image/affresco-qwen.sh`), sem custo, sem edição nem imagem de entrada, sem prompt negativo, transparência por cor-chave (magenta), cerca de 1 min 20 s por imagem, uma por vez (GPU de 6 GB).

## Onde está cada coisa

| Caminho | O que é |
|---|---|
| `drafts/prompts/*.txt` | cópia de todos os prompts enviados ao gerador (este diretório é o registro) |
| `tools/art/generated/prompts/*.txt` | os prompts que a fila lê |
| `tools/art/generated/batch*.txt` | listas da fila: `NOME LARGURA ALTURA SEMENTE` por linha |
| `tools/art/generated/queue.sh` | roda uma lista; pula o que já existe em `raw/` |
| `tools/art/generated/raw/*.png` | as imagens geradas (cópia em `Downloads\magna-officina\` no Windows) |
| `tools/art/cut.mjs` | recorte: tira a cor-chave e as sombras, acha cada figura, reduz para a grade, trava a paleta |
| `tools/art/magna.mjs` | elenco Magna: poses de cada folha, tabela de animações, tingimento de roupas |
| `tools/art/build.mjs` | o build: elenco por `magna.mjs`; sala, bancadas e balões ainda por código (`bg.mjs`, `props.mjs`) |

Retomar a fila depois de uma queda (pula o que já está pronto; apague antes qualquer PNG de 0 byte em `raw/`):

```sh
cd tools/art/generated && ./queue.sh batch8.txt
```

## Estado das imagens

| Lote | Imagens | Formato | Estado |
|---|---|---|---|
| Mestres | `master-pittore`, `-scultore`, `-ingegnere`, `-inventore`, `-artigiano` | 1344x768, 7 ou 8 poses em fila | geradas e conferidas |
| Pose extra | `master-pittore-dip` (4 poses: parado, molhando o pincel, misturando, pincel erguido) | 1344x768 | na fila (`batch3`, primeira) |
| Garzoni | `garzone-bucket`, `-canvas`, `-scroll`, `-chisel`, `-square`, `-astrolabe`, `-sword`, `-lantern`, `-crate` | 1152x864, 4 poses | geradas e conferidas |
| Pose extra, 2ª rodada | `master-pittore-dip2` (prompt original com a pose de molhar o pincel no lugar da 4ª) | 1344x768 | gerada; mais próxima, mas com bigode e colete curto: não usada |
| Folhas extras | `master-scultore-extra`, `master-artigiano-extra` | 1344x768 | geradas, batem com a folha original, **no build** (ampulheta em `run`, corneta em `call`, mão no queixo em `think`; no scultore também o golpe de malho em `craft`) |
| Folhas extras, 2ª rodada | `master-pittore-extra2` (colete até o meio da coxa: **bateu, está no build**, com a pose de molhar o pincel em `craft`), `master-ingegnere-extra2` (meia justa, sem calção), `master-inventore-extra2` (túnica lisa de manga estreita) | 1344x768 | as três geradas, conferidas e **no build**. A 1ª rodada de cada um saiu com roupa diferente da folha original e não foi usada. Na pose da ampulheta o inventore segura uma segunda ampulheta na cintura. |
| Cavalete novo | `station-pittore2`: o retrato vira uma jovem de cabelo rosa com sorriso convencido e olhos semicerrados (pedido do usuário) | 1344x768, 5 estágios | reprovado pelo usuário (realista, mostrando os dentes). A 3ª rodada, `station-pittore3` (traço de anime, sorriso de boca fechada), foi gerada, mas o usuário trouxe a sua própria folha: **`station-pittore-finita.png`** (retrato de mulher de cabelo castanho sobre paisagem, 1660x948, feita fora do affresco; copiada de `Downloads\\magna-officina\\` para `tools/art/generated/raw/`). É ela que está no build (`STATION_FILES` em `magna.mjs`) |
| Espada larga | `garzone-broadsword` | 1152x864, 4 poses | gerada, conferida e no build |
| Painéis | `scene-windowed`, `-door`, `-shelves`, `-niche` | 1344x768 → 240x144 na grade fina | gerados, conferidos e no build; o nicho foi refeito (`scene-niche2`: quadro com paisagem e um busto só, a pedido do usuário) |
| Lareira | `scene-hearth2` (1344x768, semente 4242, 1ª rodada aceita; mesmo esqueleto de prompt dos painéis: viga no topo, reboco, piso no quarto de baixo) | recorte de 895 px de largura → 152x144 | gerada, conferida e no build. A antiga `scene-hearth` (1024x1024) saiu do build; o PNG continua em `raw/` até o usuário aprovar o mock |
| Chamas | `fire-flames` (1344x768, semente 4242, 1ª rodada aceita): 6 fogueiras sobre a mesma lenha, fundo magenta | cortada por `cutSheet` | no build: a 1ª (baixa) no quadro `hearth-0`, a 4ª (larga, alta) no `hearth-1` |
| Bancadas | `station-pittore`, `-scultore`, `-ingegnere`, `-inventore`, `-artigiano` | 1344x768, 5 estágios em fila | geradas, conferidas e no build |

Poses por folha de mestre, da esquerda para a direita:

- pittore, scultore, artigiano (7): parado, passo A, passo B, ofício, lendo, acenando, mãos na cintura
- ingegnere (8): parado, passo A, passo B, compasso, esquadro, lendo, acenando, mãos na cintura
- inventore (8): parado, passo A, passo B, escrevendo, mão na barba, lendo, acenando, mãos na cintura

## Medidas (grade fina = 2x a grade lógica do mod)

| Peça | Lógico (`sprites.js`) | Grade fina | Real em disco |
|---|---|---|---|
| Quadro do mestre | 48x44, pé na linha 41 | 96x88, pé 82, altura parado 68 | 192x176 |
| Quadro do garzone | 40x30, pé 27 | 80x60, pé 54 | 160x120 |
| Painel de parede | 120x72, piso a partir de 52 | 240x144 | 480x288 |
| Lareira | 76x72 | 152x144 | 304x288 |
| Bancada | 46x57 | 92x114 | 184x228 |

## Passos

1. [x] Folhas dos mestres geradas.
2. [x] `cut.mjs`: linha de chão por trecho contínuo (não corta mais o tronco); sombras sob os pés removidas.
3. [x] `cut.mjs`: figuras encostadas são separadas na coluna mais fina (a folha do inventore dava 6 caixas em vez de 8).
4. [x] `magna.mjs`: mestres (poses, animações, casacos 2 e 3 do artigiano por tingimento). Conferido.
5. [x] (os cinco mestres feitos; para ligar uma folha extra, acrescente `extra: { file, poses }` na entrada do mestre em `MASTERS`) Conferir as folhas extras (o personagem tem de bater com a folha original; até 3 rodadas por folha) e encaixar as poses novas em `magna.mjs`, travadas na paleta da folha original: ampulheta em `run`, corneta em `call`, mão no queixo em `think`, passo de pés juntos na caminhada, segunda pose de ofício em `craft` (pittore: molhar o pincel).
5b. [x] Trocar `garzone-sword` por `garzone-broadsword` em `PROP_SHEETS` (`magna.mjs`).
6. [x] 9 folhas de garzone conferidas; `magna.mjs`: garzoni (2 passos + 2 de trabalho por adereço, túnica verde tingida na cor de cada ofício). A folha da lanterna veio com 6 figuras: usam-se a 1, 2, 3 e 5. Pendente: a lâmina do florete some na redução (fina demais).
7. [x] Conferir painéis, lareira e bancadas; refazer com um ajuste por rodada o que errar (até 3 rodadas).
8. [x] `magna.mjs`: painéis (recorte para 240x144, fusão das bordas), lareira (segundo quadro do fogo por código), bancadas (5 estágios + linha na sombra).
9. [x] `build.mjs` usa `magna.mjs` para elenco, bancadas e sala e grava `mods/officina/art/*.png` e `sprites.js` (`node tools/art/build.mjs --mock`). Só os balões e o giglio seguem por código. Nada foi instalado no Herdr ainda.
10. [~] `preview/mock-scene.png` refeito com o piso novo (`FLOOR` 65, garzoni nas linhas 62 e 67) e `preview/design-sheet.png` refeito: `preview.mjs` foi reescrito sobre `magna.mjs`. Falta conferir no Herdr (`sh scripts/install.sh`, autorizado pelo usuário para o fim, depois dos testes).
11. [x] README (árvore de arquivos, "O motor gráfico", créditos, florete) e `RECIPE.md` (linhas da oficina, medidas, espada larga, arte) atualizados: arte gerada com Qwen-Image 2.1 Turbo pela skill `affresco` e pelo Pittore do harness Basilica Ex Machina. O usuário revisa o diff.
12. [ ] Canva (desempenho no Herdr), auditoria e relatório final.

## Pendências para o usuário

- Ver `Downloads\\magna-officina\\mock-magna-completo.png` e dizer o que refazer.
- Autorizar a instalação no Herdr para conferir ao vivo.
- O piso muda de tom de um vão para o outro (cada painel tem a sua luz); se incomodar, uniformizar por código.

## Passagem para Scultore e Ingegnere (parte de código)

O Pittore cuidou da arte e do caminho que a leva até o mod. O que segue é código que ficou por fazer ou por conferir, separado por quem responde por ele. Este repositório é um mod do Herdr em JavaScript puro (Node, sem dependências, sem `package.json`): não há banco nem backend, nem `docs/harness`, `especs` ou `graphify-out`. Não há testes nem Lefthook configurados.

### O que mudou no código (para os dois lerem antes de mexer)

| Arquivo | Estado | O que é |
|---|---|---|
| `tools/art/cut.mjs` | novo, 224 linhas | Lê PNG, tira a cor-chave e as sombras (`key`), acha as figuras (`figures`), reduz para a grade (`shrink`), paleta por corte mediano (`palette`), trava cores (`lock`), limpa ciscos (`despeckle`), escurece a borda (`edge`); `cutSheet` faz o caminho todo. |
| `tools/art/magna.mjs` | novo, 286 linhas | Configuração e montagem: `MASTERS` (folha e poses de cada mestre, com a folha `extra`), `masterAnims`, `masterSet`, `garzoneSet` e `garzoneTable`, `stationSet`, `room` (painéis, lareira, fusão das emendas, `plaster` para a cor das paredes), `dye` (tingimento). |
| `tools/art/build.mjs` | alterado | Passou a montar tudo por `magna.mjs`. De `rig.mjs`, `props.mjs` e `bg.mjs` usa só medidas (`FW`, `FH`, `GW`, `GH`, `ROLES`, `SW`, `SH2`, `TW`, `TH`, `HEARTH_W`), os balões e o giglio. |
| `mods/officina/sprites.js` | gerado | Tabelas novas de animação; `ROOM.floorTop` passou de 52 para 56. Não editar à mão. |
| `mods/officina/art/*.png` | gerado | As 25 folhas, mesmos nomes e mesmo tamanho em disco de antes. |
| `mods/officina/main.js`, `lib.js`, `hook/` | **não alterados** | O mod lê as mesmas chaves de `sprites.js`. |

Contrato entre o build e o mod, que não pode quebrar: nomes das 25 folhas; `MASTER.anims[ofício]` com as 11 animações (`idle`, `walk`, `walkL`, `craft`, `study`, `run`, `call`, `think`, `blocked`, `done`, `wave`), cada uma lista de `[quadro, ms]`; `GARZONE.props[adereço]` com `row`, `walk`, `walkL`, `work`; os 9 adereços com os nomes de sempre (`sword` continua `sword`, embora a folha seja `garzone-broadsword`); tamanhos lógicos (`fw` 48, `fh` 44, `gw` 40, `gh` 30, `sw` 46, `sh` 57, `tw` 120, `th` 72, `hearthW` 76).

Reconstruir e conferir: `node tools/art/build.mjs --mock` (uns 10 segundos; precisa de `tools/art/generated/raw/`).

### Para o Scultore (comportamento e testes)

Não há backend aqui; o que cabe ao Scultore é a lógica do mod e a rede de testes que hoje não existe.

1. **Testes do recorte** (`cut.mjs`), com imagens pequenas feitas em memória por `Img`, sem depender das folhas geradas:
   - `key`: tira a cor-chave; tira uma linha de chão contínua; **não** tira uma linha de pixels opacos interrompida (foi o defeito que cortava o tronco das figuras); tira sombra mais escura da própria cor-chave só na faixa de baixo.
   - `figures`: N figuras separadas dão N caixas; duas figuras encostadas são separadas na coluna mais fina; erro claro quando não acha a contagem pedida.
   - `shrink`, `lock`, `despeckle`: tamanho do quadro, pé na linha pedida, toda cor de saída pertence à paleta, grupo menor que o mínimo some.
2. **Testes do contrato** (`magna.mjs` → `sprites.js`): cada um dos 7 looks tem as 11 animações; todo índice de quadro existe na folha (menor que 40 nos mestres, menor que 12 por linha nos garzoni); toda duração é positiva; os 9 adereços têm linha própria; `LOOKS` e `TILE_NAMES` batem com o que `main.js` e `lib.js` pedem.
3. **Conferir no mod, sem alterar a arte:**
   - `main.js` linha 22 e 23: `FLOOR = 61` e `ROWS = [58, 63]` foram pensados para o piso começando na linha 52. Agora começa na 56: a fila de trás dos garzoni (58) fica a 2 linhas da parede. Decidir se mantém ou desce as linhas; é mudança de comportamento do mod, não de arte.
   - `walk` dos garzoni tem agora 2 quadros de 170 ms (antes 4 de 120 ms) e `idle` dos mestres 2 quadros (antes 4, com piscada). `step()` em `lib.js` é genérico, mas vale um teste com as tabelas novas.
   - `scripts/install.sh` copia `mods/officina/art`; conferir que nada nele depende de arquivos que não existem mais.
4. **Ainda não rodou no Herdr.** Tudo foi visto em mock e quadro a quadro. A primeira execução ao vivo (`sh scripts/install.sh`) depende do aval do usuário.

Fora do alcance do Scultore: prompts, imagens geradas, paleta, poses e tabela de animação (`MASTERS`, `masterAnims`, `PROP_SHEETS`, `WALLS`, `plaster`). Defeito de arte volta para o Pittore.

### Para o Ingegnere (qualidade, código morto, repositório)

1. **Código morto depois da troca.** O build não chama mais:
   - `rig.mjs`: `master`, `garzone`, `GARZONI` e todo o esqueleto (só as medidas e `ROLES` continuam em uso);
   - `anim.mjs`: o arquivo inteiro (`masterAnims`, `garzoneAnims`, `PROPS` antigos);
   - `props.mjs`: `STATIONS` e as cinco bancadas desenhadas (ficam `SW`, `SH`, `SH2`, `signs`, `SIGNS`, `BW`, `BH`, `giglio`);
   - `bg.mjs`: `TILES`, `hearthFrames` e os desenhos da sala (ficam `TW`, `TH`, `HEARTH_W`).
   `tools/art/preview.mjs` ainda importa `master`, `garzone` e `STATIONS`: ou ele é reescrito sobre `magna.mjs`, ou sai junto. **Não remover antes de o usuário confirmar** que não quer manter a arte por código como alternativa; o README a descreve como o motor gráfico do projeto.
2. **Complexidade e legibilidade.** `cut.mjs` e `magna.mjs` seguem o estilo denso do resto de `tools/art` (laços de pixel em uma linha). Candidatos a medir: `readPng`, `key`, `figures`, `shrink`, `room`, `plaster`, `masterSet`. Qualquer refatoração tem de dar as mesmas 25 folhas byte a byte: guardar um hash de `mods/officina/art/*.png` antes e comparar depois.
3. **Duplicação.** `hsl`/`rgb` em `magna.mjs` e o `mix` de `props.mjs`; `resample` em `magna.mjs` e `shrink` em `cut.mjs` fazem média de área de formas parecidas; `raised` e `Img.flipped` são transformações de quadro que caberiam em `px.mjs`.
4. **O que entra no git.** Hoje tudo isto está sem rastrear:
   - `tools/art/generated/raw/`: 29 PNGs, todos usados pelo build (19 folhas de personagem, 5 de bancada, 5 de sala), mais os `.log` do gerador. As 10 rodadas rejeitadas foram apagadas a pedido do usuário (os prompts delas continuam em `drafts/prompts/` e as cópias em `Downloads\\magna-officina\\`). Decidir com o usuário: versionar, usar Git LFS, ou ignorar a pasta e documentar como regenerar. Os `.log` devem ser ignorados.
   - `tools/art/generated/queue.sh`: tem o caminho do gerador desta máquina (`/home/bruno/qwen-image/...`) e copia cada imagem para `/mnt/c/Users/bruno/Downloads/magna-officina/`. Se for versionado, esses caminhos têm de virar parâmetro.
   - `.affresco/profile.toon`: mesmo caminho de máquina; é configuração local.
   - `.claude/` e `drafts/`: decidir se entram.
5. **Segurança e robustez.** `readPng` só aceita PNG de 8 bits RGB ou RGBA sem entrelaçamento e não confere o CRC nem o tamanho declarado contra o arquivo: serve para o que o gerador escreve, mas `station-pittore-finita.png` veio de fora. `queue.sh` passa nomes de uma lista para o shell sem validação.
6. **Documentação desatualizada pelo código** (texto é do usuário; apontar, não reescrever sem pedir): README linha 187 ("25 folhas de sprites, a 4 pixels por pixel de arte"), a seção "O motor gráfico" ("Nada foi pintado à mão nem gerado por IA de imagem") e a linha 226 sobre `EXPORT`; `RECIPE.md` linhas 10 e 52 descrevem a arte como desenhada por `tools/art/*.mjs`.

Ordem sugerida: Scultore primeiro (testes do recorte e do contrato, decisão sobre `FLOOR`/`ROWS`), Ingegnere depois (com os testes de pé, o código morto e a refatoração ficam seguros).

## Estado da parte de código (2026-12-17)

Feito por Scultore, Pittore e Ingegnere; detalhes em `especs/ingegnere/quality-report.md` e `especs/ingegnere/removed.md`.

- Testes: `node --test` (86 testes em `tests/`).
- Arte por código removida (`anim.mjs` apagado; `rig.mjs`, `bg.mjs`, `props.mjs` só com medidas, balões e giglio).
- `FLOOR = 65`, `ROWS = [62, 67]`, plaquetas em `PLAQUE = 67` com `PLAQUE_H = 5`.
- `queue.sh` lê o gerador de `AFFRESCO_GEN` e a pasta de cópia de `AFFRESCO_COPY`: `AFFRESCO_GEN=/home/bruno/qwen-image/affresco-qwen.sh AFFRESCO_COPY=/mnt/c/Users/bruno/Downloads/magna-officina ./queue.sh batch8.txt`.
- Instalado no Herdr; falta o usuário conferir ao vivo. Nada foi commitado.

## Lareira refeita (2026-12-17)

Queixa do usuário ao ver o mod no Herdr: o painel da lareira não parecia parte da oficina e o fogo não se mexia mais.

Causas: (1) a lareira é posta por cima dos painéis em qualquer deslocamento, mas era tratada como um painel (borda esquerda fundida na coluna comum, piso copiado do nicho), então emenda, piso e viga nunca batiam com o painel de baixo; `matchRoom` ainda copiava 36 linhas de parede do nicho por cima da coifa; (2) o segundo quadro (`flare`) só clareava os pixels alaranjados da metade de baixo, piso incluído: o fogo ficava igual e o piso piscava mais claro e chapado.

Como ficou (`tools/art/magna.mjs`, seção "the hearth"):

- Imagem nova `scene-hearth2`, no esqueleto dos painéis; recorte encostado no fim da sala (parede e atiçador à esquerda, lareira até a borda direita; a pilha de lenha e a sombra da coifa ficaram fora).
- `openToRoom`: as 8 linhas da viga e o piso ficam transparentes; aparecem a viga e o piso do painel que estiver atrás. `SKIRT` = 4 linhas de piso próprio ao pé da parede, para cobrir os pés dos móveis do painel.
- `post`: um pilar de madeira (a viga do nicho posta em pé) na borda esquerda; o que o painel tiver ali termina atrás dele.
- Fogo: `emptied` e `hanging` separam o caldeirão do fundo, `hoisted` o pendura 13 linhas mais alto; `hearthFrames` põe embaixo dele uma chama da folha `fire-flames` (baixa no quadro 0, alta no 1), com fagulhas (`SPARKS`), `glow` na fornalha e `floorLight` (véu laranja semitransparente no piso). O mod continua alternando os dois quadros por opacidade (0,1 a 1, período 620 ms; `main.js` não mudou).
- Paletas: a lareira tem a sua (64 cores sobre os dois quadros). Os painéis travam em `TILE_PALETTE`, a paleta antiga escrita por extenso, para continuarem idênticos byte a byte. Alternativa mais simples, se o usuário aceitar os painéis mudarem um pouco: `palette(painéis)` e apagar a constante.
- `fuseSeams` só funde os painéis; `matchRoom` e `flare` foram removidos.

Mocks para aprovação (nada instalado): `Downloads\\magna-officina\\mock-hearth-0.png`, `mock-hearth-1.png` e `mock-hearth.png` (APNG com a transição). Fila usada: `batch9.txt`.

Pendente: aprovação do usuário; conferir ao vivo o véu semitransparente no piso (primeira folha do mod com alfa parcial); apagar `raw/scene-hearth.png` e `.log` depois da aprovação.

## Decorações de parede (2026-12-17) — estado: mock aguardando aprovação

Pedido do usuário: "um pouco mais de decorações nas paredes", como sprites separados postos no cenário, sem sobrepor mestres e garzoni. Regra dele: mock da sala inteira antes de entrar no mod. **Fase 1 (feita): arte + mock. Fase 2 (depois da aprovação, Scultore e Ingegnere): folha em `mods/officina/art/`, tabela em `sprites.js`, desenho em `main.js`, testes.** Nada em `mods/officina/**` nem em `tests/**` mudou (25 folhas + `sprites.js` idênticas byte a byte; 86 testes passando).

### Folhas geradas (1344x768, semente 4242, 5 objetos em fila sobre magenta, 1ª rodada de cada uma)

| Folha (`raw/`) | Lista | Peças usadas (nome, tamanho lógico com sombra) | Rejeitadas |
|---|---|---|---|
| `decor-cloth` | `batch10.txt` | `banner` 13x20, `shield` 11x13, `tapestry` 8x20, `pennant` 11x20, `wreath` 12x13 | nenhuma |
| `decor-studies` | `batch10.txt` | `machine` 14x14, `study` 10x13, `tondo` 14x14, `mirror` 9x9 | relógio de sol (4ª figura): na grade vira um disco oliva sem leitura |
| `decor-craft` | `batch10.txt` | `garlic` 6x17, `lute` 8x20, `pans` 14x13, `basil` 13x13 | maço de lavanda (1ª): mancha escura na grade |
| `decor-extra` | `batch11.txt` | `plate` 13x13, `hat` 13x17, `posy` 9x18 | chaves (4ª): escuras, sem leitura; lamparina (5ª): veio sem suporte de parede, flutua |

16 peças. Prompts em `tools/art/generated/prompts/decor-*.txt`, cópia em `drafts/prompts/`.

### Código (`tools/art/magna.mjs`, seção "what hangs on the walls")

- `DECOR_SHEETS`: figuras de cada folha como `[nome, linhas]`; `null` = não usada.
- `decorSet()` → `[{ name, w, h, frame }]`: recorta (`key` com sombra-chave na folha inteira, `figures`, `shrink` por peça), `cropped`, `atDusk` (luz da sala: `DUSK`), paleta única de 48 cores, `edge`, `onWall` (sombra de contato semitransparente, 1 e 2 px finos para baixo e à direita).
- `DECOR_SLOTS`: retângulos livres por painel, `[x, y, largura, altura]` lógicos. `HANGS`: o que pende em cada vão, por volta.
- `tileAt(index)`: o painel no índice (porta uma vez, depois os outros em rodízio, como `main.js`).
- `decorPlans(pieces)` → `{ painel: [volta, ...] }`, volta = `[[peça, x, y], ...]` (centrada no vão; erro se não couber). `decorPlan(plans, name, index)` → a volta daquele índice.
- `tools/art/build.mjs`: bloco de mock reescrito em funções (`decor`, `emptyRoom`, `atWork`, `saveMock`), na ordem de camadas do mod; `--mock` grava `preview/mock-scene.png`; `--mock-long` grava `preview/mock-long.png` e `preview/mock-wall.png` (sala de 7 painéis, com e sem elenco).

### Faixa e vãos

Faixa: linhas 5 a 28 (peças entre 7 e 27; o vão acima da prateleira da janela começa na 5). Topo mais alto das bancadas: linha 26; cabeça dos mestres: linha 31. As peças entram logo depois dos painéis e antes da lareira; o que cair sob a lareira não é desenhado.

| Painel | Vãos `[x, y, w, h]` | Voltas (`HANGS`) |
|---|---|---|
| `door` | a `[9,7,14,21]`, b `[24,7,15,21]`, c `[96,7,16,21]` | banner(a) + shield(c) |
| `windowed` | a `[9,7,15,21]`, b `[27,7,16,21]`, c `[77,5,36,14]`, d `[104,7,8,21]` | machine(b) + lute(d); pennant(a) + mirror(c); plate(b) + tapestry(d) |
| `shelves` | a `[9,7,14,21]`, b `[24,7,15,21]`, c `[97,7,15,21]` | garlic(a) + pans(c); basil(b) + posy(c); hat(a) + machine(c) |
| `niche` | a `[9,7,15,21]`, b `[22,7,16,21]`, c `[93,7,15,21]` | tondo(b) + tapestry(c); wreath(a) + study(b); pennant(b) + shield(c) |

Volta de um painel = quantas vezes ele já apareceu: `index === 0 ? 0 : floor((index - 1) / 3)`, módulo o número de voltas. A sala só se repete na 4ª passagem.

### Mocks (em `Downloads\\magna-officina\\`)

`mock-decor.png` (padrão), `mock-decor-long.png`, `mock-decor-wall.png`, `decor-pieces.png`.

### Fase 2 (proposta)

`sprites.js`: `DECOR = { cols, rows, cw, ch, pieces: { nome: { frame, w, h } }, plans: { painel: [[[peça, x, y], ...], ...] } }`, folha `decor.png` (célula `cw` x `ch` = a maior peça, 14x20; cada peça no canto superior esquerdo da sua célula). `main.js`: depois de cada painel `i`, `plan = DECOR.plans[name][turn % length]`, e para cada `[peça, x, y]` com `i * tw + x + w <= hx` (início da lareira), `cut(...)` em `(i * tw + x, y)`, na lista `room`, antes da lareira. O teste das 25 folhas passa a 26.

### Pendente

- Aprovação do mock pelo usuário.
- Os balões flutuam nas linhas 16 a 33 no mod (13 a 30 no mock, diferença que já existia), dentro da faixa: cobrem a peça que estiver atrás do mestre (são interface e se movem com ele).
- `preview/mock-long.png` e `mock-wall.png` são novos e não rastreados: decidir se entram no git.
