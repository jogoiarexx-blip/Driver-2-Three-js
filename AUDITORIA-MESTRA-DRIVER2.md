# DRIVER 2 THREE.JS — AUDITORIA MESTRA E CHECKLIST VIVO

**Estado da auditoria:** 06/12/2026 (R88; histórico a partir de 31/10/2026) • **base analisada:** main, commit 82323c47189cd7f99bc8ae11e28ceea22f200f2d (R58).  
**Documento canônico e permanente:** AUDITORIA-MESTRA-DRIVER2.md, raiz do repositório.  
**Escopo:** Undercover, Passeio Livre, Chicago PS1 experimental, Havana, Las Vegas, Rio, campanha, IA, colisões, GLBs, animações, renderização, áudio, desempenho, mobile, saves, QA, arquitetura e publicação.

> **REGRA DE USO:** A partir de cada revisão, consultar os P0 abertos, escolher uma causa estrutural, reproduzir ANTES, aplicar correção, executar testes DEPOIS, registrar evidência e atualizar este arquivo no mesmo commit. Não trocar [ ] por [x] com base apenas em código presente ou teste simulado. Preservar tarefas concluídas como histórico, não simplesmente apagá-las.

### R92 — Controles e validação medida de Chicago (06/12/2026) — E2 Node + Chromium; E4/E5 pendentes

Gamepad testado só com controle simulado (E2). Portas GLB, fachadas e HUD verificados em Chromium. CP02: 54 setores medidos no jogo real, 0 certificados, 32 além da malha de rotas do A*. Ver `docs/EXPANSAO-R92-CONTROLES-CHICAGO.md`.

### R91 — Identidade das cidades regionais, desbloqueio pela campanha, civis desviam (06/12/2026) — E2 Node + Chromium; E4/E5 pendentes

- [x] CP03: Havana/Vegas/Rio com quarteirões típicos (23 por cidade, ≤ 2 malhas, colisão real).
- [x] CP11: desbloqueio gradual de atividades, imóveis e carros pela campanha (saves antigos preservados).
- [x] CP09: civis contornam acidentes/abandonados (bug da ultrapassagem bloqueada corrigido).
- [x] CP14: IA civil distante escalonada.
- [ ] Chicago CP02; interiores novos; CP10; CP11 jogada; hardware real.
Relatório: `docs/EXPANSAO-R91-CIDADES-CAMPANHA.md`.

### R90 — Polícia por nível, corrida contra IA, dirigibilidade (06/12/2026) — E2 Node + Chromium; E4/E5 pendentes

- [x] CP09: despacho por estrelas, rádio, perda de contato/redução gradual, sem teletransporte, civis encostam, ultrapassagem e recuperação de rota (rival).
- [x] CP07: 15/15 (corrida de rua contra IA).
- [x] CP08 parcial: perfis de freio/aderência por carroceria no carro do jogador.
- [x] Bug: meia-volta no `DriverPursuitNavigation.plan` corrigida (regressões de missão aprovadas).
- [ ] Ultrapassagem para civis comuns; reforços policiais externos; CP02, CP03, CP10, CP11; hardware real.
Relatório: `docs/EXPANSAO-R90-POLICIA-CORRIDA.md`.

### R89 — Atividades, mapa ampliável, rota A*, HUD e otimização (06/12/2026) — E2 Node + Chromium; E4/E5 pendentes

- [x] CP07: 13 atividades modulares + colecionáveis + contratos (14/15). [ ] Corrida contra IA.
- [x] CP12: mapa em tela cheia com filtros e destino por clique; rota pelo grafo dirigível no mapa/radar; estrelas de procurado.
- [x] CP14: MSAA por preset, powerPreference, radar 30 Hz, anisotropia, proxies melhores. Baixo: Chicago 1,92 → 13,57 FPS relativos.
- [ ] CP02 (54 setores PS1), CP03, CP08, CP09 (comportamento policial por nível), CP10, CP11; hardware real.
Relatório: `docs/EXPANSAO-R89-ATIVIDADES-MAPA.md`.

### R88 — Mundo aberto: economia, comércio, imóveis, trabalhos e otimizações (06/12/2026) — E2 Node + Chromium; E4/E5 pendentes

- [x] CP01 baseline: 1.105/1.105 Node 22; sonda `tools/perf-probe.cjs` (FPS, 1% low, frame time, draw calls, triângulos, carga, heap) nas 4 cidades.
- [x] P0 desempenho: LOD de veículos + presets + resolução dinâmica. Baixo: −72% a −82% triângulos, FPS relativo 2,9×–3,8× (SwiftShader).
- [x] CP04 economia centralizada com recompensas idempotentes, save próprio com cópia de segurança, saves antigos intactos.
- [x] CP05/CP06 comércio e imóveis funcionais nas 4 cidades (posições validadas por teste Chromium).
- [~] CP07: 3 de 15 atividades (Táxi, Pizza, Transportadora).
- [~] CP12: saldo/combustível/notificações no HUD, filtros do radar e menu de progresso; rota pelo grafo real pendente.
- [ ] CP02, CP03, CP08, CP09, CP10, CP11 não iniciados nesta revisão.
- [ ] Medição em GTX 1050 / Android real; Node 24 no CI; decimação dos GLBs de pedestres (~233 mil triângulos).
Relatório: `docs/EXPANSAO-CP01-CP14-R88.md`.

### R77 — Chicago jogável: substituir quarteirões genéricos por referências urbanas do PS1 (03/11/2026) — implementação real; QA de física/Chromium

**Mudança de prioridade solicitada:** deixar de apenas auditar a Chicago original em HTML técnico e melhorar **a cidade onde o carro realmente anda**. As R71–R76 comprovam apenas trechos de malha/UV, não redes rodoviárias completas certificadas. Como o mapa procedural ainda usa grade de 80 unidades e as missões dependem dessas coordenadas, a R77 começa por estruturas urbanas nos lotes existentes, sem realinhar arbitrariamente missão, rio ou garagens.

**Mudança visível em jogo:** o novo módulo `js/world/chicago-ps1-playable-landmarks-r77.js` é carregado pelo `index.html` antes da planta de bairros. `DriverChicagoCityPlan.addBlock` substitui **quatro lotes que antes seriam prédios genéricos** por marcos urbanos de época nos bairros correspondentes: **Sears Tower** (-40,-120, oeste do Loop), **Marina City** (40,120, River North), **Merchandise Mart** (-120,120, margem oeste ao norte do rio) e **Chicago Water Tower** (200,120, Gold Coast). Possuem silhuetas próprias (torre escalonada em nove seções; duas torres cilíndricas com sacadas circulares instanciadas; quarteirão comercial horizontal; torre de calcário com pináculos), volumes físicos **AABB** restritos ao lote e renderização agrupada. Não criar estrutura extra sobre uma construção genérica: o lote é substituído ANTES da criação das caixas dos prédios.

**Ruas e orientação:** placas com nomes de vias historicamente reconhecíveis (**Wacker Dr, State St, Michigan Ave, Lake Shore Dr, Division St, Randolph St**) surgem junto às ruas da malha jogável. Seis cruzamentos urbanos **já existentes** recebem marcações de pedestres discretas, com testes de água/obstáculo e sem criar asfalto, novas ruas, nós de IA ou colisões. Os quatro locais construídos aparecem como **marcadores passivos no minimapa**, sem teleporte e sem rotas inventadas. O carregamento da cidade reinicializa a camada ao mudar de cidade. Elementos de missão protegidos (Tanner, Wrigley, Soldier, garagem, interiores) permanecem nos locais atuais.

**Limitação factual importante:** essas posições são **adaptações topológicas ao jogo atual**, não coordenadas PS1 extraídas/homologadas da ROM. Uma versão realmente idêntica ao mapa do PS1 exigirá substituir sistematicamente a grade por rede de ruas original, alinhar níveis de piso, converter colisão e recalibrar spawns/missões/tráfego. A primeira melhoria visível de estruturas **não certifica** todas as ruas. Os GLBs originais permanecem disponíveis nos visualizadores separados.

**Verificação:** `tests/chicago-r77-playable-landmarks.test.cjs` confere lotes, não duplicação, colisores restritos a parcelas, não alteração de áreas de missão, carregamento do módulo e placares do minimapa. `tests/chicago-r77-playable-browser.cjs` inicia uma sessão real de Passeio Livre no Chromium, confere existência dos quatro prédios, seis placas e marcações, edifícios físicos e ruas vizinhas sem colisão, e grava screenshot/relatório. Workflow `.github/workflows/chicago-r77.yml` é a barreira para merge. A documentação não deve marcar a migração completa do mapa PS1 como concluída.

### R76 — Chicago: classificar a inclinação 3D real das superfícies PS1 da aresta 3445 (03/11/2026) — E1/E2 dirigidos

**Diagnóstico após a R75:** o atlas original comprovou mudança de material UV na faixa entre −0,12 e −0,10 OBJ, mas não revelou se a faixa é parede, calçada, pavimento ou outra superfície plana. R76 introduz `tools/chicago-r76-surface-orientation.cjs` com interseção baricêntrica exata em X/Z sobre os setores originais `01_02`/`01_03` com SHA256 fixado; identifica triângulo de origem, inclinação da normal absoluta em graus (independente de winding), área projetada XZ, altura e UV interpoladas. Classifica geometria em horizontal (≤15°), inclinada (15–35°), íngreme (>35°) e vertical/degenerada. A categoria UV de asfalto **R26 segue heurística**, não certificado de rua.

**Medição E2 no GLB real:** [CI de geometria R76 aprovado](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41615227273), 18 testes dirigidos. O retângulo em torno da aresta contém **8.098 triângulos originais** (4.052 quase horizontais, 468 inclinados, 996 íngremes e 2.582 verticais ou edge-on). Sobre **67 seções × 15 offsets = 1.005 pontos** há **1.097 hits 3D**, **20 pontos sem geometria XZ**, **110 com mais de um triângulo** e **3 com superfícies empilhadas de alturas diferentes (>0,045 OBJ)**. Dos hits: 1.051 quase horizontais, 45 inclinados, 1 íngreme; as UVs classificam 694 com pavimento R26 heurístico e 403 com outra região do atlas. **Nas posições -0,12, -0,10 e -0,08 OBJ, 71/71 hits por offset são quase horizontais, com Y=0**, incluindo 4 amostras de geometria duplicada por offset. Em -0,12 todos 71 hits usam UV R26; em -0,10/-0,08, todos 71 hits usam outra UV. Assim a transição do atlas não é consequência de parede vertical nesse ponto; **ainda não é prova de pista automobilística.**

**Visualização E3:** `chicago-geometry-r76.html` percorre os 67 cortes e mostra os IDs exatos dos triângulos e setores, declividade e categoria UV. `chicago/corridor-orientation-r76.json` é um arquivo pequeno de IDs e medidas das 67 seções centrais, com cada linha confrontada por teste de regressão contra o GLB original. A saída completa (incluindo os 15 offsets) e a captura Chromium estão nos artefatos de CI; o inspetor aparece também no `chicago-seam-r75.html` e no visualizador 3D original.

**Bloqueio de migração:** nenhuma geometria, mesmo horizontal e na cota zero, prova rua; pode ser passeio, área aberta, superfície decorativa ou outro espaço. A investigação R76 **não cria** colisores, rua, tráfego, interpolação de altura, missões nem saves. Há gaps e sobreposições a resolver no resto do corredor, e a posição calibrada no Undercover continua não homologada. **MAP-06/MAP-08, E4 e E5 pendentes.**

### R75 — Chicago: inspeção RGB do atlas PS1 no limite UV do corredor 3445 (02/11/2026) — E1; QA em validação

**Problema MAP-06/MAP-08:** a R74 demonstrou que a faixa original -0,10 OBJ contém triângulos, porém aponta para outra região UV que não corresponde às duas regiões de pavimento adotadas pela R26. **Isso não demonstra um buraco geométrico nem identifica automaticamente o material físico** (calçada/grama/outro). A R75 evita atribuir pavimento inventado: compara os **pixels da imagem real** `chicago/chicago_atlas.webp` do PS1, com SHA256 conferido contra `reference-street-survey.json`. As amostras em -0,12, -0,10, -0,08 OBJ usam os **67 cortes baricêntricos da R74**, com inversão vertical da coordenada UV glTF para a imagem WebP e relatório de cores amostradas.

**Instrumentação e visualização:** `tools/chicago-r75-atlas-material.py` gera relatório RGB e imagem de 5 recortes representativos do atlas original, sem mudar os pixels. `chicago/corridor-seam-r75.json` conserva UVs originais para os 67 cortes, conferidos por `tests/chicago-r75-atlas-inspector.test.cjs` contra o mesmo GLB R74. `chicago-seam-r75.html` é um visualizador **independente** com seletor de corte, zoom e coordenadas, acessível pelo `chicago-original-preview.html` sem dependência do carregamento do jogo principal. `tests/chicago-r75-atlas-material.test.py` cobre origem vertical UV e limites; workflow `.github/workflows/chicago-r75.yml` testa e publica a imagem de evidência.

**Resultado E2 observado:** [workflow R75 aprovado](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41551929135), com **8 testes Node R74/R75 e 4 testes Python verdes**, além de leitura do atlas WebP original com SHA256 `ad27316a7bd7e1726bead129f572fc12379f1b201cfad457a281499693eba969`. São 67 cortes da fonte; **4 cortes possuem dois triângulos/UV sobrepostos**, portanto existem **71 pixels amostrados para cada offset**. No atlas original a faixa mostra formas que lembram painéis/vidros de veículos ou fachadas, **não uma imagem uniforme de asfalto**. Os grupos de cores variam amplamente: por exemplo em −0,12 OBJ há 10 valores RGB distintos e em −0,08 OBJ há 12. O material UV de −0,10/−0,08 é diferente do grupo previamente chamado “pavimento” pelo R26, mas nem mesmo o primeiro grupo é suficiente para identificar uma pista real. **Não homologar o corredor 3445** com base nas máscaras UV/atlas; exigir inspeção visual das superfícies 3D, material e colisores correspondentes antes de qualquer mudança física. O contato ampliado e os dados completos estão no artefato do workflow.

**Barreiras:** nenhuma cor, região UV ou superfície visual identifica direção da rua, escala real dos veículos, colisores, margem dirigível ou alinhamento geográfico. A implantação R15 fora da grade oeste continua pendente. Não carregar atlas R75 no jogo, não criar ruela procedural, nem alterar tráfego/IA/física/missões/saves. **Pendente:** verificar os testes CI, interpretar os pixels originais e a inspeção visual, só então considerar levantamento de largura física e conectividade (E4/E5).

### R74 — Chicago: investigar a lacuna de triângulos da fonte PS1 e eliminar timeout do QA R22 (02/11/2026) — E1; validação CI

**Problema reproduzido ANTES:** a R73 retornou 67 cortes com largura simétrica zero no corredor 3445; a amostra -0,1 OBJ parecia pavimentada na máscara R24, porém não tinha triângulo elegível pelo filtro UV+inclinação R26. A causa não podia ser inferida como buraco no asfalto, pois a R73 excluía materiais e alturas antes do teste de interseção. Paralelamente, o [smoke das 4 cidades na R73](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41527351437) falhou em `tests/chicago-r22-source-street-browser.cjs:138`: **condução física e radar aprovados**, mas `locator.screenshot()` esperou estabilizar um canvas animado até timeout.

**Correção diagnóstica:** `tools/chicago-r74-source-seam.cjs` lê os mesmos GLBs SHA256 fixados da R73, produz quatro índices separados de triângulos da fonte (todos, filtro geométrico/altura, UV de pavimento e interseção altura+UV), consulta máscara R24 e classifica cada offset em: geometria ausente, rejeição de altura, rejeição por UV, pavimentação R24 ausente, água/grama, alturas empilhadas ou match não certificado. Inspeciona pontos em torno de -0,1 OBJ com deslocamentos ±0,01/0,02 **apenas para diagnóstico**, sem preencher buraco por interpolação ou alterar rua. Cada uma das 67 seções e seu motivo ficam no artefato `qa-artifacts/chicago-r74/seam-diagnostic.json`. **Não habilitar pista, colisores, IA, missões ou saves.**

**Correção QA isolada:** `tests/chicago-r22-source-street-browser.cjs` passa a capturar pixels PNG diretamente de `HTMLCanvasElement.toDataURL` e validar a assinatura PNG, sem o `locator.screenshot` dependente de estabilidade/scroll. Não muda a renderização do jogo nem a lógica dos testes físicos.

**E2 medido nos GLBs reais:** [R74 CI aprovado](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41540397757) e [suíte lógica Node 22/24 na revisão anterior](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41540351690). A fonte contém 25.443 + 29.306 triângulos nos tiles selecionados; a investigação usa 67 cortes longitudinais. Em **67/67** cortes, o ponto **-0,1 OBJ possui triângulo físico e passou no filtro de altura**, mas não passou pelo filtro de UV de pavimento R26. Amostras **-0,12/-0,11** passam; **-0,1/-0,09/-0,08** falham. A checagem baricêntrica da **UV exata no ponto** (não apenas nos três vértices) classificou **67/67 como outro material do atlas em -0,1 e -0,08**, contra **67/67 como UV pavimentada em -0,12**. Portanto **não é erro do filtro por triângulo inteiro** nem ausência de triângulo: é **fronteira real de material UV na malha original**, que a máscara R24 mais grosseira pode confundir com asfalto no ponto. Isso ainda NÃO prova que o material vizinho seja calçada ou rua nem autoriza dirigir: é necessária inspeção do atlas e das colisões. Sem completar a suposta lacuna, sem mudar o original PS1, física, trânsito ou saves.

**Gates E2/E3:** `node --test tests/chicago-r74-source-seam.test.cjs tests/chicago-r73-triangle-width.test.cjs`, workflow `.github/workflows/chicago-r74.yml` sobre os GLBs reais e smoke das quatro cidades com captura R22. **Pendente:** resultado observado de cada categoria e aprovação do smoke; E4/E5 de direção humana/posição original continuam em aberto.

### R73 — Chicago: levantamento por triângulos de largura do corredor PS1 3445 (02/11/2026) — E1; QA no CI

**Escopo MAP-06/MAP-08:** a auditoria R72 encontrou asfalto no centro da aresta 3445, mas margem externa sem pavimento e grama significativa. R73 introduz `tools/chicago-r73-triangle-width.cjs` para ler **somente** os GLBs originais `01_02` e `01_03`, preservar contagens e SHA256, procurar os **triângulos de pavimento compatíveis com a geometria R26**, e amostrar cortes da faixa de ±0,8 OBJ a cada 0,1 OBJ ao longo do corredor (passo longitudinal ≤0,25 OBJ). O teste em triângulos usa baricêntricas X/Z, compara máscara R24 e bloqueia descontinuidade de superfície, empilhamento de alturas (>0,045 OBJ), salto transversal (>0,06 OBJ), grama, água e ausência de textura de pavimento.

**Prova negativa:** uma faixa visualmente contínua não é pista certificada; o atlas R24 tem grade de amostragem própria e os GLBs são apenas malhas visuais. Nem direção de pista, largura de carros, superfície de colisão, ponte, posição urbana nem integração com Undercover são certificadas nesta etapa. Saída detalhada apenas em `qa-artifacts/chicago-r73/triangle-width.json` (artefato do workflow). Não carregar auditor no jogo nem alterar IA, tráfego, missões ou saves.

**Resultado da execução real (E2):** [workflow R73 aprovado](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41526741116) com **12/12 testes dirigidos** (R72+R73), leitura de 25.443 + 29.306 triângulos nos dois GLBs (3.106 triângulos de pavimento próximos à faixa) e **67 cortes**. A largura simétrica contínua detectada foi **0 OBJ em todos os 67 cortes** segundo os filtros rígidos: em **todos os 67 cortes**, o ponto a **−0,1 OBJ** não possui triângulo elegível de pavimento, apesar de R24 marcar textura pavimentada; há suporte nos pontos 0, −0,2, −0,3 e −0,4 OBJ. Isso pode ser uma costura, classificação de material/UV ou descontinuidade verdadeira; **não confundir o zero da métrica com prova de ausência de rua física**. Sem recalibrar essa costura/inspecionar a textura e a malha em detalhe, não migrar o trecho. [Suíte completa de lógica aprovada](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41526740934); teste visual das quatro cidades deve ser verificado em separado.

**Validação:** testes sintéticos `tests/chicago-r73-triangle-width.test.cjs` cobrem superfície exata, ausência de triângulos, sobreposição de alturas, textura/grama e isolamento. O workflow `.github/workflows/chicago-r73.yml` executa testes e análise dos GLBs originais no checkout, publicando medidas reais antes de qualquer migração. **Pendente:** registrar resultado do CI, interpretar seção por seção e calibrar geografia física do Undercover; E4/E5 não aprovados.

### R72 — Chicago: corredor original PS1 3445 com auditoria de largura, alturas e implantação (02/11/2026) — E1/E2/E3 dirigidos aprovados

**Objetivo MAP-06/MAP-08:** sair do inventário genérico dos 54 setores e examinar um corredor PS1 original identificável antes de substituir qualquer rua adaptada no Undercover. **Seleção reproduzível:** a aresta original **3445**, com nós 2560→2805, cruza os GLBs **01_02 e 01_03** e tem **16,375 unidades OBJ** de polilinha; pertence diretamente ao grafo de candidatos R28 (pavimento e altura observados nos GLBs), **sem recuperação de altura do R29**. O corredor mais longo da R29 (3949/4036/4037, 22,082 OBJ) depende de alturas recuperadas e não foi ativado. O comprimento bruto da aresta de origem (16,582107 OBJ) não deve ser confundido com a distância geométrica simplificada (16,375 OBJ).

**Evidência de material R24 observada no CI:** aresta 3445 com classe **intermediária**, pavimento centro **100%**, mínimo nas bordas de faixa (±0,45 OBJ) **93,9%**, mínimo nas margens externas (±0,7 OBJ) **0%** e máximo de grama em uma faixa amostrada **90,9%**. Essas medidas são evidência de largura estreita e de que **não** é seguro declarar faixa de carros sem levantamento de largura/piso mais detalhado. **Falha de implantação identificada antes da migração:** a transformação geral R15 leva o corredor 3445 para x≈-330,865 até -327,607, z≈147,920 até 281,242 do Undercover; o início está além da grade legada x=-320. Essa transformação não homologa a correspondência geográfica real e ainda não foi auditada contra água, largura para dois carros, prédios, rampas e continuidade da IA nessa região. **Portanto a R72 NÃO cria tráfego, piso, colisores ou rua falsa no jogo principal.** Uma categoria R28 de pavimento/altura não substitui a homologação completa da estrada.

**Implementação auditável:** `chicago/corridor-review-r72.json` registra pontos originais, IDs de nós, dois GLBs reais, transformação R15 e flags de certificação. `tools/chicago-r72-source-corridor.cjs` cruza o SHA256 do `reference-street-survey.json` com o grafo, reamostra a textura R24 em 7 offsets, relata frações de pavimento e largura e mantém razões explícitas para barrar implantação. `chicago-original-preview.html` oferece botão **Inspecionar corredor R72**: traçado dourado, bordas dos tiles em azul, status do pavimento e foco automático sobre os GLBs carregados sob demanda; há um link no menu principal para abrir o visualizador. O overlay cria **zero** colisores e não modifica IA/missões/saves.

**Próxima barreira para habilitar no Undercover:** validar manualmente a faixa e sua largura em texturas/triângulos originais, calibrar um posicionamento que não atravesse água ou quarteirões, medir piso físico na largura da pista e aprovar continuidade do grafo e missão com direção humana. Não marcar MAP-05/06/08 concluídos nem atribuir aos setores GLB certificação de gameplay.

**E2 aprovado:** [1.015/1.015 testes Node 22 e Node 24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614370), [regressão física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614301), [R24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614397), [R26](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614265), [R27](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614178), [R28](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614191) e [R29](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614258) aprovados. **E3 Chromium real:** [41519614185 — auditoria material/JSON e screenshot original](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614185) (6/6 testes direcionados), aresta 3445, 2 tiles, cobertura R24 intermediária, overlay original visível, Chicago Undercover sem novo piso/IA/colisores: 369 colisores, 42 veículos e um secreto. O relatório CLI bloqueou a migração por grama nas margens, largura desconhecida e projeção fora da grade. **Integrado ao main:** [PR #48](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/48), commit `3f62611`. E4/E5 e a conversão real do corredor permanecem ABERTOS.

### R71 — Chicago: inventário dos 54 setores PS1 e piso real do acesso R22 (02/11/2026) — E1/E2/E3 dirigidos aprovados

**Problema físico MAP-05/MAP-08:** o acesso inferido `north-branch-to-wrigley-grid` da R22 era examinado apenas em água/colisores e desenhado em um retângulo inteiramente plano `Y=.039`. Se a altura verdadeira dos pneus mudasse no trecho, a superfície poderia flutuar ou ficar abaixo do carro; a R70 protegia o grafo de IA, mas não corrigia o pavimento R22 que era construído antes.

**Correção:** `DriverChicagoPS1StreetNetwork.checkConnector()` amostra a faixa central e as duas bordas com passo de até 1,5 m, confirmando água, colisão, altura finita e ausência de degraus que não poderiam ser rampas. `makeMesh()` agora subdivide o asfalto em triângulos com altura `getGroundHeightAt(x,z,null,true)+.039`; o chão físico dos pneus é a única referência. Um conector reprovado continua rejeitado e não aparece no mapa como estrada fictícia. Não modifica ponte móvel, mission flags, saves, tráfego GLB nem outras cidades.

**Inventário MAP-06:** a pasta original `chicago/manifest.json` identifica **54 GLBs visuais PS1** e 1.544.872 triângulos; `tools/chicago-r71-sector-inventory.cjs` gera o inventário publicável `chicago/sector-inventory-r71.json`, com uma linha por setor, limites 3D, malha de origem e campos explícitos de piso dirigível, colisão, água, sinais, NPCs, trânsito, missões, E4 e E5. O estado **não certificado** é intencional: não existe transformação homologada de todos os setores originais para a malha jogável Undercover. **0/54 setores homologados integralmente para gameplay**, diferente de 54/54 modelos disponíveis para visualizar. R24–R29 forneceram apenas evidência parcial de superfície/nível, não homologação de ruas por setor.

**E2 aprovado:** [Node22 e Node24 1.009/1.009 testes cada](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167163); [regressão física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167196); 5/5 testes direcionados R71 e geração determinística do inventário dos 54 GLBs. **E3 real Chromium:** [run 41514167504 — JSON e PNG](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167504), 1 acesso R22 planejado/aceito e navegável em 3 nós, 108 vértices ajustados à altura física (erro máximo 8,05×10⁻¹⁰), 561 arestas de navegação, 369 colisores, um veículo secreto, catálogo dos 54 setores servido pelo navegador. Neste mapa concreto o piso R22 continua nivelado (0,039), mas o teste unitário também cobre rampas e saltos de altura artificiais para evitar futuras regressões. **Integrado ao main:** [PR #47](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/47), commit `57dd305`. MAP-05/MAP-06/MAP-08 **continuam abertos** para a homologação de setores originais, inspeção das ruas/colisões e E4/E5 real em hardware.

### R70 — Chicago: duas pontes móveis e checagem de altura das rotas (02/11/2026) — E1/E2/E3 dirigidos aprovados

**Causa reproduzível (MAP-05/MAP-08):** `DriverChicagoMixedNavigationR49.bridgeClosed` removia o tabuleiro móvel central (x≈0) quando a ponte levantava, mas esquecia a segunda ponte basculante leste (x≈240), embora ambas usem o mesmo `bridgeAngle`. Rotas do trânsito continuavam atravessando uma folha elevada, sobretudo se a aresta tivesse sido subdividida junto ao vão. `clear` também verificava água e AABB somente no plano (x,z), aceitando arestas entre níveis de piso abruptamente diferentes mesmo se não existisse uma rampa física.

**Correção:** teste geométrico da interseção entre qualquer segmento e o volume horizontal das duas folhas (`x=0/240`, `z=34..66`) cancela tanto ligações completas quanto parcialmente sobrepostas quando `bridgeRaised=true`. Quando o jogador pede para baixar, a passagem permanece bloqueada enquanto `bridgeAngle` for maior que **8°**; a transição do ângulo altera o `stamp` da navegação para reabrir exatamente depois que o tabuleiro estiver seguro. A travessia fixa do canal oeste R2 (`x≈-240,z≈-80`) permanece independente. Uma varredura em passos de até 2 m consulta `getGroundHeightAt(x,z,null,true)` na faixa central e nas faixas laterais usadas pela IA. Saltos de altura incompatíveis com a rampa contínua são barrados antes de entrar no grafo. A estação ferroviária continua calculando piso **para veículos** embaixo da plataforma pedonal, evitando falso teleporte para 11,3 m. Sem novos meshes, carros, colisores, metas ou alterações da ROM.

**E2 aprovado:** [Node 22 e Node 24: 1.004/1.004 cada, sem falhas](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489616), [regressão física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489585); testes direcionados R70/R49/R69 [18/18](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489658). **E3 real Chromium:** [41511489658 — JSON/PNG](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489658): tabuleiros central e leste abertos em ângulo baixo, bloqueados quando elevados e enquanto ainda descem, restabelecidos após a descida; ponte fixa oeste transitável mesmo quando as duas basculantes estão levantadas, 561 arestas do grafo compilado, 369 colisores, 1 carro secreto. **R69 regressão também aprovada no head final:** [41511489647](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489647), 19/19 testes e Chromium com 10 becos/400 m, 3 alimentadores sul, rotas de ida/volta e acesso às avenidas, 369 colisores, 43 carros e um secreto. Assim a verificação de altura R70 não quebrou a rede residencial R69. **Integrado ao main:** [PR #46](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/46), commit `d64a2b9`. **MAP-05/MAP-08 permanecem abertos** para os demais cruzamentos/setores PS1; E4 missão humana e E5 FPS/memória/Android real não certificados.

### R69 — Chicago: ruas residenciais efetivamente navegáveis (02/11/2026) — E1/E2/E3 dirigidos aprovados

**Problema antes:** `DriverChicagoCityPlan.buildCourtyardLinks()` já desenhava os becos entre casas residenciais com pequenas malhas triangulares, porém `DriverChicagoMixedNavigationR49.compile()` consumia somente ligações R48/R50/R52/R53/R57 e corredores da fonte PS1. O carro da IA via um beco desenhado mas nunca conseguia escolhê-lo para circular. A validação antiga verificava apenas a linha central, portanto podia estender o asfalto pela borda de canal/prédio.

**Mudança:** R69 torna `courtyardLinks` a única fonte de verdade para pavimento e conectividade viária. Cada um dos becos é testado na linha central e nas duas bordas internas de sua largura real de 5,6 m, com espaçamento de no máximo 1,25 m, colisão, água e altura do piso real (sem degrau artificial). `buildCourtyardLinks` desenha apenas as faixas aprovadas, seguindo `getGroundHeightAt(...,forVehicle=true)`, e registra comprimento/quantidade no plano. O grafo R49 publica somente essas mesmas faixas e subdivide as avenidas de 80 m quando um beco encosta nelas, permitindo rotas bidirecionais a partir do quarteirão. O cache do grafo agora inclui o número de becos construídos, invalidando a topologia quando a malha muda. **Correção adicional de conectividade:** quatro becos da borda sul terminam fora da grade de navegação antiga (z≈-358), mas junto às avenidas físicas x=80/160/240 que continuam até z=-392. R69 cria, somente após verificação de largura, água, AABB e declividade, as ligações N/S desses pontos ao último cruzamento do grafo em z=-320. Não inventa rua transversal fora do tabuleiro nem mascara bloqueios reais.

**Limites:** sistema aplicado apenas à Chicago Undercover adaptada; as ruas não são alegadas 1:1 do PS1 nem os becos aprovados certificam o mapa inteiro. Preserva objetivos de missão, saves, GLBs dos carros e a navegação das outras três cidades. Não cria colisores adicionais, água fictícia, transições elevadas ou atalhos novos somente no radar.

**E2 aprovado na versão final:** [Node22 e Node24, 997/997 cada, sem falhas](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952206), [física/landmarks Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952185), [retrocompatibilidade R68](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952278). **E3 Chromium:** [run 41507952180 com JSON e PNG](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952180), 10 becos certificados na Chicago ativa = **400 m** de rua, 10 pares de ida/volta, 3 alimentadores da borda sul, os 4 becos ao sul alcançam o grafo principal, geometria única de 1.200 vértices, 369 colisores, frota 43/um secreto. Testes direcionados 19/19 também aprovados. **Integrado ao main:** [PR #45](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/45), commit `538311a`. MAP-05/MAP-07 seguem ABERTOS para os setores restantes, oito missões E4 e validação FPS/memória de Android E5.

### R68 — Chicago: largura real dos acessos + telhados por lote (02/11/2026) — E1/E2/E3 dirigidos aprovados

**Objetivo:** avançar MAP-05 (piso e vias não fictícias), MAP-09 (ocupação e silhuetas de bairros) e VIS-09 sem alterar missões, tráfego de outras cidades ou índice de carros no save.

**Problema observado no código anterior:** R57 verificava somente o eixo da rua antes de publicar vias secundárias para Navy Pier, Wrigley e Soldier Field. Uma pista com o centro seco podia ter uma borda sobre água ou dentro de paredes; também faltava detectar saltos bruscos de cota. R68 testa eixo e duas bordas dentro da largura declarada com amostras de 1,25 m e rejeita água, AABB ou variação de altura incompatível com rampa. Esses segmentos deixam de ser desenhados/registrados no grafo quando não forem seguros, sem "tampar" água com asfalto.

**Fachadas e prédios:** o plano de lotes de Chicago já tinha cornijas e janelas proporcionais, mas a cobertura de casas e armazéns permanecia uma caixa plana. R68 acrescenta, apenas no LOD próximo, telhados de duas águas às casas residenciais e duas faixas de telhado aos armazéns de Goose Island. O perfil triangular é uma única malha `InstancedMesh` por chunk, com posições, cores e dimensões determinísticas dentro do lote; não há novos volumes físicos nem telhado de 38 m sobre casa de 11 m. Torres e comércios preservam suas coberturas planas, sem mudar colisões ou save.

**E2 aprovado:** [Node 22 e Node 24: 992/992 cada, zero falhas](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609192); [regressão física de Chicago aprovada](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609268). **E3 dirigido aprovado:** [Chromium com Three.js real, JSON e PNG](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609654): Navy Pier/Wrigley/Soldier com 3 abordagens seguras, 14 segmentos ligados ao grafo, 24 vagas, 11 telhados instanciados no chunk residencial observado (18 vértices por geometria), 369 colisores antes/depois. **Integrado ao main:** [PR #44](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/44), commit `8a13ccd`. **Ainda não comprovado:** percorrer cada estrada do mapa com humano, cobertura PS1 original por setor, oito missões completas Chicago e estabilidade/FPS Android E5. MAP-05/MAP-09 seguem abertos; essa sprint apenas confirma os três acessos e a camada visual dos telhados.

### R67 — Auditoria geral de estabilidade, cache e integração (02/11/2026) — merge realizado; certificação final pendente

**Escopo:** P0/PERF-06, GAME-07, CAR-05, ARCH-06, ARCH-11, carregamento de GLBs, shader/boot, qualidade e estrutura do repositório. Inventário e diagnóstico em [docs/AUDITORIA-REPOSITORIO-R67.md](docs/AUDITORIA-REPOSITORIO-R67.md).

**Defeito E1 comprovado:** `resetCityForPreset` coletava texturas com `cityGroup.traverse`; `return` no nó marcado `cc0SharedAsset` não impedia o percurso dos filhos e podia destruir o atlas de um barco GLB compartilhado na troca de cidade. Agora usa `GPUResourceUtils.disposeSubtree` com herança da flag, e tem teste dirigido. `loadCityPresetProgressive` não considerava geração obsoleta após `requestAnimationFrame`; agora rejeita o trabalho antigo sem voltar a marcar `ready`.

**Outras melhorias de código:** importar GLB libera URL temporária em todas as saídas e não marca falha como sucesso; DPR aplicado antes de `setSize` inicial; simulação/renderização pausadas automaticamente ao ocultar a aba, sem acumular delta; a opção de GLB significa **pré-carregar ou carregar em segundo plano**, sem desligar os carros do repositório nem disparar `toggle()` a cada ajuste; HTML versiona os JS alterados. Gate de integridade dos scripts locais e 4 arquivos novos de regressão.

**Evidências E2/E3 intermediárias da PR #43:** [985/985 Node 22 e Node 24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086257), [Chicago física](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086221), [geografia Chicago PS1](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086200), [R66 tráfego GLB nas quatro cidades](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086196), [R64 troca/saves](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086380) e [R60 Game Forge](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499086304) aprovados no commit anterior. O smoke visual geral anterior falhou em SwiftShader por animação de porta a 1,232/1,35 s após o antigo limite de 6 s; o teste posterior exige conclusão real em até 15 s, sem forçar estado. **Validação do head final ainda na fila** no GitHub Actions ao registrar a auditoria: [Node](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499782968), [smoke](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41499783134). **Integrado ao main:** [PR #43](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/43), merge `1649e73`. E4/E5 permanecem não certificados. **Abertos:** Chicago MAP-05 até MAP-20, campanha GAME-06/E4, GPU/Android E5, PERF-06 3+ trocas, QA prolongado dos veículos, NPCs e fachadas. Não declarar melhoria percentual de FPS nem ausência de vazamento sem medição.

### R66 — Veículos enviados circulam; único segredo real (02/11/2026)

**Pedido:** mover os GLBs adicionados pelo usuário para o trânsito normal e deixar apenas um carro secreto no mapa ativo.

**Antes (E1):** `DriverUploadedVehicles.spawn()` estacionava três carros com `missionParked=true`, portanto `updateAIAndCollisions()` não os dirigia; a van de 23 MB nem entrava nessa frota. `story_tipoff` também marcava Jones como `isSecret` e a van do bloqueio de `story_intruder` recebia esse rótulo por conveniência, criando falsos carros secretos nas missões. A garagem não aceitava `cargo-van`.

**Depois (implementação a validar):** quatro GLBs, `pickup-new`, `pickup-old`, `cargo-van` e `motorcycle`, são criados como tráfego civil nos quatro mapas, sem `missionParked` e sem `isSecret`. O spawn adiciona somente três veículos à frota antiga porque a van reutiliza a vaga do `CAMINHÃO CARGA` civil; assim preserva contagem e índices da frota dos saves R65. As três vagas novas testam faixas de sentido coerente, 18 metros de superfície trafegável, obstáculos, água, distância entre veículos, alternativas determinísticas e duplicação. O ônibus segue na frota original. Somente `secretCar` usa `isSecret`. Jones e o bloqueio de Caine aguardam a missão imóveis por `missionParked=true`. O carro bônus do estádio Wrigley preserva a vaga, o acesso e a restauração adiada do save, mas usa `missionParked` em vez de `isSecret`. Garagem serializa o identificador da van.

**E2 confirmado:** [workflow 41456559489](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559489), **971/971 testes Node 22 e 971/971 Node 24**, zero falhas. **E3 confirmado:** [Chromium R66 41456559613](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559613), quatro cidades, quatro GLBs realmente carregados por cidade, somente um `isSecret`, sem água/obstáculos e todos acelerando e deslocando fisicamente; Chicago 42 veículos na captura anterior ao spawn adiado do bônus, demais cidades 17. **Regressão física Chicago:** [41456559413](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559413), sucesso. **Troca de cidade e saves adiado R64:** [41456559548](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559548), sucesso. Integração em `main`: [PR #41](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/41), commit `c04da2b`. **E4 e E5 permanecem pendentes** (campanha humana integral, Android real/FPS e memória). Não fechar P0-10/MAP-05 somente com esta sprint.

### R65 — GLBs locais em toda a frota (02/11/2026) — E1/E2 confirmados; E3/E4/E5 pendentes

**Pedido:** eliminar os carros procedurais visíveis e substituir os modelos automáticos pelos GLBs já presentes no repositório em todas as quatro cidades.

**Antes (E1):** `FreeVehicleAssets.getModelName` dependia do CDN Kenney para vários carros comuns e para os alvos e carros secretos; ônibus/limusines tinham retorno nulo; `toggle()` reconstruía as carrocerias procedurais; a entidade `DriverVehicle` exibia a malha de caixas enquanto aguardava o GLB.

**Depois (código preparado):** sete arquivos GLB locais são a única fonte automática de veículos; caminhonetes divididas de forma determinística, furgões de entrega usam o GLB de 23 MB recém-adicionado, ônibus e motos mantêm suas identidades, viaturas usam suas portas reais e o carro de Tanner é usado nos sedãs, alvos, secretos e limusines. Malhas procedurais iniciais ficam escondidas; o botão M reexecuta carregamentos, não muda para PS1. Em indisponibilidade TOTAL de GLBs locais permanece fallback visual de emergência, notificado no status, para evitar colisores invisíveis. `DriverVehicle.applyCC0Model` preserva chassis e física e adequa o comprimento da limusine.

**E2 confirmado em PR #40:** Node 22 **965/965** e Node 24 **965/965**, workflow [41452339317](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41452339317); Chicago landmarks physics regression aprovado no [41452339325](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41452339325). PR integrado ao main no commit `ddd33c5`. **E3/E4/E5 não certificados:** playtest Game Forge em Chromium [41452339309](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41452339309) ainda em execução durante esta anotação; faltam visualização da frota completa, troca entre quatro cidades, entrada/saída, portas, save/reload e Android real FPS/memória.

**Pendências:** limusine e caminhão de carga não têm GLB exclusivo no repositório, então reutilizam modelos locais de tamanho adaptado. Falha total de download gera emergência procedural como exceção explicitamente reportada; remover até essa exceção exigiria modo de bloqueio de partida quando todos os modelos estão indisponíveis.

### R64 — Sprint P1 GAME-07 / PERF-06 — troca de cidade e estado adiado (01/11/2026)

**Base:** R63 `6a1b41a`. Implementação no [PR #39](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/39).

**Antes, bug confirmado pela leitura do fluxo:** `DriverHomeSave.restore()` conserva `_pendingVehicleRestore` e `_pendingPlayerVehicleIndex` enquanto o carro do estádio de Chicago ainda não existe. `spawnAllVehicles()` desmontava a frota e criava outra ao reiniciar uma missão/trocar de cidade, sem descartar as pendências. Um carro adicionado mais tarde à frota nova poderia receber localização, dano e seleção de jogador **de uma geração de save anterior**. O problema não é exclusivo do Rio/Havana; ocorre sempre que uma reconstrução da frota sucede um save adiado.

**Depois, correção real:** `DriverHomeSave.clearDeferredVehicleRestore(game)` limpa idempotentemente as duas referências no começo de `Driver2GameEngine.spawnAllVehicles()`. `restore()` continua criando **novas** pendências depois de `startMission()`, portanto o Wrigley Car legítimo permanece recuperável quando surgir na mesma geração. Nenhum GLB, física ou mapa foi alterado.

**E2 certificado:** Node 22/24 **960/960** na R64 (R63 957/957, três testes adicionais); verificações de limpeza, substituição por save novo e preservação da restauração adiada válida. R60 P0 e regressões de missões regionais são gates separados.

**E3 confirmado:** [Chromium R64, Actions #41304782739](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41304782739) **SUCCESS**, seis etapas documentadas com JSON/screenshot: Chicago save com **9 snapshots pendentes** (42 carros ativos), troca para Havana limpa **9→0** e índice pendente, veículo jogador continua na frota; Vegas C4 inicia e planta primeiro gerador, troca para Rio elimina `caine-depot-target-0`, objetivo e `regionalState`; Rio ativa barcaça, volta a Chicago e elimina `rio-barge-mission`. A frota final Chicago tem 42 carros com todas as raízes na cena; conquista regional preservada em todo o circuito. O primeiro teste havia falhado apenas na fixture antes das trocas por spawn imediato de veículo; corrigido com oito extras. **Observação honesta de memória:** primeira Chicago `renderer.info.memory`: 353 geometrias / 42 texturas, retorno Chicago 607 geometrias / 92 texturas. Essa diferença pode conter warmup/cache e materiais ainda ativos, não prova nem exclui leak; PERF-06 E5 e repetição prolongada abertos.

**Ainda não certificado:** FPS, aumento de memória ao longo de 30–60min em Android real E5, ciclos completos de missão por humano E4, bem como todos os casos de perda de rede/falha de carregamento. GAME-07 e PERF-06 continuam abertos até esses critérios.

### R63 — Sprint P1 GAME-09 — checkpoints regionais intermediários (01/11/2026)

**Base:** R62 `e91160b`; PR [#38](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/38).

**Falha identificada:** a R62 admitia as seis missões regionais no schema V2 e restaurava a cidade/missionType, mas **não serializava `regionalState`**; entrar em Vegas C4 com um gerador já plantado voltava ao primeiro; após a primeira entrega do assalto, o segundo veículo não era reconstruído e os índices de frota poderiam divergir; a rota do helicóptero do Rio voltava ao começo; armamento da barcaça perdia countdown.

**Implementação real:** `DriverRegionalMissions.checkpoint(g)` exporta somente tipo, fase/quantidade C4, contagem regressiva, carro entregue, e segmento/posição/relógio/perda do helicóptero. `restoreCheckpoint(g,data)` recupera estados validados, reconstrói marcador certo, gera a **limusine antes de aplicar `data.vehicles`** e ajusta malha animada do helicóptero. Compatível com saves V1/V2 anteriores sem `regional`, sem alterar `DriverHomeSave.VERSION` ou a chave localStorage. Não serializa objetos Three.js.

**E2 confirmado:** Node 22 e 24, **957/957**, zero falhas [run 41302385567](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41302385567); R62 tinha 952. Cinco cenários diretos: Vegas C4 em fase 2 e countdown até vitória, heist no segundo veículo com vitória, helicóptero do Rio retoma segmento e segue movimento, barcaça com bomba armada, rejeição de fragmentos incompatíveis.

**E3 confirmado:** [Chromium R63 Actions #41302361086](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41302361086) SUCCESS, **8 etapas** e JSON/PNG do jogo real. C4 fase 1 → reload fase 1/segundo marcador, depois plantou gerador 2; heist primeira entrega → reload limusine correta e vitória no segundo carro com **19/19 veículos**; Rio helicóptero `index=2`, `seconds=32.5`, `lost=3` e ponto `(152,-247)` → reload no mesmo trecho e movimento `afterSeconds=32.75`; Rio barcaça armada → reload com countdown **8s** e sem marcador incorreto. [R62 P1 no branch](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41302385665) SUCCESS. O playtest P0 e Android E5 permanecem gates independentes; E3 são cenários controlados, não direção humana E4.

**Pendentes:** confirmação Android real E5, certificação E4 das missões do começo ao fim, qualquer regressão detectada nos jobs e persistência completa de missões não regionais fora deste escopo.

### R62 — Sprint P1 GAME-09 / ARCH-04 (migração e saves regionais)

**Base:** `544c0e2` R61. **Código:** [PR #37](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/37).

**Falha real identificada:** `DriverHomeSave.TYPES` reconhecia Chicago/Havana mas recusava seis missões implementadas e selecionáveis em Vegas/Rio. `write()` devolvia falso, impedindo gravar o progresso regional enquanto uma dessas missões estava ativa. `restore()` substituía `completedMissions` com a lista do save, descartando conquistas que existissem só no checkpoint regional separado. Não havia migração de schema do save geral.

**Mudanças:** contrato `DriverHomeSave.VERSION = 2` com `LEGACY_VERSION = 1`, mantendo `KEY=driver2-three-save-v1` para não perder localStorage existente; leitura converte V1 válido para V2 e tenta persistir a migração. Mesmo em storage read-only, devolve os dados migrados em memória. Versões futuras e arquivos inválidos não são sobrescritos. A whitelist incorpora as seis missões regionais; concluídas do save manual e do capítulo são combinadas sem inventar conquistas. `write()` agora recusa saves com bytes/caracteres além do limite de `read()`, impedindo falso sucesso.

**E2 inicial comprovado:** R61 `946/946` → R62 `952/952` em Node 22 e Node 24, após atualização dos testes que dependiam da versão antiga. Novos cenários: V1→V2 sem perda, recusa de versões futuras/inválidas, storage bloqueado, seis missões regionais, união de conquistas e limite de tamanho. Testes que continham `version:1` agora verificam explicitamente V2 **e** migração legada.

**E3 Playwright confirmado:** [Actions #41264434195](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41264434195) SUCCESS, 4 etapas e PNG/JSON. Migração v1→v2 na mesma origem (storedVersion 2), dados de versão futura recusados/intactos, Vegas C4 gravada com 17 carros, reload restaurou `city=vegas`, `mission=story_vegas_c4`, `regionalState.type`, missão ativa e conquista `story_vegas_ambulance` preservada. O teste P0 original e os limites E4/E5 continuam gates independentes.

**Pendências e limite de certificação:** esta revisão **não** certifica retomada a meio de todos os objetivos regionais (C4 parcial, heist segundo carro, helicóptero) nem E4 humano ou Android E5. Não declarar GAME-09/ARCH-04 completamente encerrados antes desses cenários e do Playwright.

### R61 — Sprint P0 NPC-03 — 31/10/2026 (E2/E3 em validação)

**Base:** main `f49e297` R60. Implementação no [PR #36](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/36).

**Resultado reproduzido:** R60 **944/944** testes Node → R61 **946/946** em Node 22 e 24 ([CI 41263350494](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41263350494)). [CI de navegador dedicado 41263564943](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41263564943) SUCCESS, testes de fato com GLBs: 16 skeletons únicos de clones liberados uma vez, 0 skeletons de fontes, repopulação de **28/28** vagas; carregamento Undercover e missão sem regressão, testes de tamanho de cachorros/crianças aprovados. Workflow visual integral permanece como gate separado, não substituído por esse teste focado.

- **Causa identificada 1 — ciclo de vida GLB:** `DriverUploadedPedestrianCrowd.detach()` só removia o contêiner e limpava `AnimationMixer`. Depois o gerenciador chamava `GPUResourceUtils.disposeSubtree` no grupo já sem os clones; os `Skeleton` individuais com possíveis `boneTexture` não recebiam `dispose()`. R61 agora descarta exatamente uma vez os esqueletos **clonados**, conservando geometria, material, textura e rigs das fontes compartilhadas.
- **Causa identificada 2 — policial com rig errado:** em `attachOfficer()`, fallback era `available()[0]`. Como o loader prioriza crianças e cães, antes do adulto GLB carregar um oficial de bloqueio podia virar criança/cão. R61 filtra `species==='adult'` e só vincula quando houver modelo adulto. O rig masculino continua prioritário quando presente.
- **E2 confirmado:** testes de 28 vagas × quatro gerações (trocas de mapa), descarte de skeletons sem duplicação, fonte preservada, policiais sem crianças/cães na fila, adulto alternativo e masculino; 946/946 em Node 22/24.
- **E3 focado aprovado:** executado `undercover-pedestrian-visual.cjs` com GLBs reais; captura JSON e log no Actions. `visual-qa.yml` integral em andamento na data desta anotação; não declarar ausência de vazamento após horas no Android sem medição E5.
- **Não alterar:** as alturas específicas dos três cães, dos dois modelos infantis, a representação das 28 vagas, as missões ou colisores de Chicago.
- **Pendências independentes:** MAP-05, CAR-04, P0-10 (E4 humano e E5 hardware) permanecem abertos; NPC-03 aprovado nos critérios E2/E3 direcionados, mas não em soak test E5.

### R60 — Evidência visual integral confirmada

- **E3 workflow completo APROVADO:** [GitHub Actions #41261882349](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261882349), **55 etapas SUCCESS**; sequência de Chicago, Undercover, R45, rios, pontes, dez modos e smoke das quatro cidades.
- **E3 smoke separado:** [#41261882213](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261882213) SUCCESS.
- **E3 Game Forge teclado/save/rampa:** [#41262121040](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41262121040) SUCCESS, oito etapas, cinco capturas/JSON após correção da câmera física.
- **P0-07 e P0-09 certificados na cobertura automatizada disponível; P0-10 NÃO certificado em E4/E5.** Não afirmar 15/15 missões humanas, 43 carros em tráfego real simultâneo ou desempenho mobile comprovado.

### R60 — P0 Playtest E3 (01/11/2026, revisão em PR #35)

**Base anterior:** main R59 `58e664a`. **Comparativo real:** R59 942/942 testes Node e dois P0 não certificados em browser; R60 944/944 em **Node 22 e Node 24** ([Actions #41261823994](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261823994)). Novo [playtest Game Forge #41261823989](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261823989) **SUCCESS** em Chromium real, com passos/screenshot/JSON.

- **P0-07 [TREM] E2 + E3 direcionado APROVADO:** 23 passos físicos no mesmo motor do player, carro em `(-14,-218)` avançou até `z=-251,27`, altura máxima `0`, nenhum colisor bloqueante, água ou dano na estação. Travessia não prova todas as bordas, cruzamentos ou missões completas.
- **GAME-09 [SAVE] BUG P0 REAL CORRIGIDO:** `DriverHomeSave.valid()` restringia a 32 veículos, rejeitando saves legítimos com 43 carros. R60 limita a 128 e testa 43/129. Segundo defeito: `loadHomeGame()` começava com 42 carros e Wrigley era criado posteriormente; salvamento do 43º carro não era aplicado. Agora a restauração aguarda esse spawn e reaplica dano/estado, com teste Node de posição/dano/índice do jogador e prova no navegador de dano **33** no carro tardio após reload. Sem modificar os controles nem acelerar a física.
- **Playtest baseado em Game Forge, evidências estilo Claude Code Game Studios:** `tests/playtest-gameforge-p0.cjs` inicia menu de verdade, dirige com W, vira com D, sai com E, caminha com W, grava e recarrega `localStorage`, repete a rampa via física e gera screenshots + JSON de etapas, duração, estado, erros e falhas. [Protocolo detalhado](docs/QA-PLAYTEST-P0-R60.md).
- **P0-09 [VISUAL] em certificação integral:** R59 CI vermelho devido à heurística de FPS de SwiftShader que equiparava 6 frames lentos a renderização travada; R60 amplia orçamento de amostra para 14 s, tolera FPS baixo registrando insuficiência e só classifica ausência prolongada de frames como erro. Aprovou o playtest direcionado; workflow visual completo deve concluir antes de marcar P0-09 como finalizado.
- **P0-10 [RELEASE] AINDA ABERTO:** evidência E3 com teclas é automatizada, **não jogabilidade humana E4**, nem desempenho E5 de GPU/Android ou campanha 15/15. Não rotular jogo de `100% COMPLETO` ou `ESTÁVEL CERTIFICADO` apenas com Node/Pages.
- **Escopo não coberto nesta revisão:** 43 veículos simultâneos em tráfego real, 15 missões humanas completas, Android, FPS em GPU real, Gamepads, cobertura de todos os níveis do PS1.

### R59 — 31/10/2026 — Sprint A P0 (Node e smoke das quatro cidades aprovados)

**Base:** main a7d501a7; revisão preparada em branch `fix/driver2-r59-p0-qa`. Branch de integração `fix/driver2-r59-p0-qa`, [PR #34](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/34). Evidência E2 confirmada para Node 22 e 24; E3/E4/E5 continuam condicionadas a teste específico.

- **ANTES (E2 remoto):** execução 41253703197 — 920/940 testes passaram, 20 falharam. Execução visual 41253690079 interrompida em crosswalk (7 instâncias de batch versus 5 esperadas).
- **P0-02:** mock R52 atualizado com `CylinderGeometry`, que o mapa já usa de verdade.
- **P0-03:** `DriverArcadePhysics` exporta a mesma classe estática para Node CommonJS, mantendo o contrato global no browser. Replays R56/R57 deixam de falhar antes de rodar por falta da API.
- **P0-04:** fechar a porta fixa o ângulo em `+0`, eliminando `-0` sem mexer na curva de abertura nem em ângulos válidos.
- **P0-05:** os testes passam a inspecionar *sete batches efetivos*: uma zebra, quatro componentes instanciados dos postes e duas placas regionais; verificam 162 registros destrutíveis e ausência de sombras dinâmicas.
- **P0-06:** fixture de 28 vagas separa os 26 adultos das duas vagas infantis reservadas; novo teste cobre GLBs infantis indisponíveis e chegada posterior, sem criar crianças falsas a partir de adultos.
- **P0-07:** teste da estação passa a verificar a política atual: rampa elevada pedonal, carro continua no asfalto inferior sem impulso vertical e com deslocamento; teste independente preserva progressão de altura pedonal.
- **P0-08:** teste de ordem/cache usa a chave válida R58 do Tanner, sem reverter o cache-busting em produção.
- **P0-01 CONCLUÍDO E2:** 942/942 testes Node 22 e 942/942 Node 24, ambos **SUCCESS** no [workflow 41260600150](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41260600150). Comparativo: 920/940 e 20 falhas (R58) → 942/942 e 0 falhas (R59), incluindo regressão de saída do carro a 4 FPS.
- **P0-09 AINDA ABERTO:** primeira sequência Chromium R59 [41258524559](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41258524559) avançou além da pavimentação e verificou GLBs/cães, mas identificou teste R22 com contagem antiga de 21 ruas para radar que agora contém 36 (a direção física pelo acesso teve 0 água, 0 colisões, 0 danos). Corrigido **validando IDs PS1, acessos, integridade e ausência de duplicação**, sem subtrair ruas; reexecução [41258717291](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41258717291) avançou até R45 e encontrou falso congestionamento provocado por 35 NPCs congelados fora do replay; correção e evidência na seção seguinte.
- **P0-09 / R45 E3 PARCIAL APROVADO:** [workflow focado 41259174215](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41259174215): 8/8 NPCs R43/R44/R48 percorreram entre 462 e 818 unidades em 4200 frames cada; cada um fez 1 a 2 voltas, sem água, bloqueios, danos ou parada prolongada. O teste anterior de 2 NPCs passava 8 veículos mas mantinha os outros 35 congelados como falsos obstáculos; o novo replay passa à IA apenas os 8 veículos efetivamente integrados fisicamente, sem esconder colisões entre eles. A frota de 43 carros simultâneos **não** foi reproduzida; execução [41259195099](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41259195099) avançou até o último smoke, revelando transição lenta; o smoke isolado subsequente passou, mas a nova [execução integral 41260596484](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41260596484) permanece pendente de resultado.
- **P0-10 AINDA ABERTO:** E4 gameplay por controles, ciclo save→reload e E5 FPS/memória/Android não foram homologados; publicação ≠ estabilidade.
- **P0 extra — saída do carro em baixa taxa de quadros (motor):** antes, o temporizador das dobradiças/entrada de Tanner consumia o mesmo delta físico de 50 ms por frame, alongando uma animação de 1,2 s quando o WebGL rodava lentamente. Depois, `driver2-game-engine.js` fornece `transitionDt` de relógio real limitado a 250 ms para `DriverVehicleMount` e `DriverPoliceDoorRig`, sem alterar o passo de física. Teste novo simula 4 FPS e confirma transição para `on_foot`.
- **E3 smoke isolado APROVADO:** [execução 41260600145](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41260600145) confirmou entrar/sair, caminhada, interiores e cenas em Chicago/Havana/Las Vegas/Rio. Corrigidos dois falsos bloqueios de harness: caminhada não deveria ser exigida em apenas 400 ms sem um frame, e amostragem de FPS em SwiftShader não deve aguardar incondicionalmente 90 frames; agora mede movimento efetivo e até 10 segundos de frames, registra amostras reais e falha se o renderizador parar.
- **E5 NÃO CERTIFICADO:** amostras headless software Chromium: Chicago 1,6 FPS (1208 draw calls), Havana 1,7, Vegas 1,3, Rio 1,6. Esses números indicam uma limitação do renderizador por software e **não** medem o jogo em GPU/Android reais. Há 1,4–1,9 milhão de triângulos amostrados nesse ambiente; medir hardware real e otimizar LOD/draw calls continua aberto.
- **Impacto esperado:** expor falhas físicas que estavam mascaradas pelos erros de import; preservar as quatro cidades, IA, 28 vagas, carros e campanha. FPS, memória, partidas completas e Android: **não medidos** nesta revisão.

## 0. Legenda e critérios de evidência

- **[x] IMPLEMENTADO** = há evidência concreta no código/arquivo, mas isso **não** significa funcionalidade plenamente validada.
- **[ ] PENDENTE** = requisito incompleto, falha identificada ou validação não feita.
- **[ ] CERTIFICAR** = a implementação existe, porém ainda necessita prova exigida.
- **P0 bloqueante**, **P1 prioridade alta**, **P2 evolução planejada**, **P3 acabamento**.
- **E0 inventário:** arquivo existe; **E1 estático:** código/dados inspecionados; **E2 teste lógico:** Node concluído com sucesso; **E3 teste visual:** Chromium e screenshots/trace; **E4 jogabilidade:** percurso real por controles; **E5 performance:** FPS, memória, rede e dispositivo.
- A cada release registrar SHA, data, modo, cidade, hardware/viewport, FPS p50/p95, travamentos, save reaberto, rotas e eventos realmente jogados. Sem esses dados: **NÃO CERTIFICADO**.
- Dados de tamanho são **bytes no Git**, não tamanho inicial transferido por navegador nem memória GPU. Cenários sintéticos não representam automaticamente a cidade montada inteira.

## 1. Resumo executivo — onde estamos

**Veredito:** protótipo open-world robusto em recursos e regressões, mas **não jogo completo nem mapa Chicago 1:1 certificado**. Conservar o que funciona; QA lógico R59 passou 942/942 no Node 22 e 24, enquanto o QA visual e a integração do Chicago original continuam eixos prioritários. Refatorar os arquivos de motor gigantes **gradualmente**, sem reescrever o jogo inteiro.

### Indicadores apurados no repositório

| Indicador | Evidência | Interpretação |
| --- | ---: | --- |
| Entradas na árvore Git (incluindo diretórios) | 567 | organização cresceu |
| Arquivos versionados | 535 | base grande para projeto estático |
| Tamanho bruto dos arquivos | 385,93 MiB | não é tamanho de download inicial |
| JS próprios (js/) | 139 arquivos / 1,31 MiB | boa separação parcial |
| Arquivos na pasta tests/ | 184 | 128 terminam em .test.cjs |
| Workflows GitHub | 27 | automação extensa, manutenção complexa |
| Assets (assets/) | 279,26 MiB | maior oportunidade de compressão/streaming |
| Chicago (chicago/) | 103,67 MiB | 54 GLBs visuais somam 100,97 MiB |
| Motor principal | js/engine/driver2-game-engine.js ~199 KiB | **acoplamento excessivo** |
| Construção das cidades | js/world/city-builder.js ~120 KiB | outro gargalo estrutural |
| Scripts HTML | 152, dos quais 149 locais | todos os 149 caminhos locais consultados existem; custo de parse/ordem |
| Campanha declarada | 8 Chicago + 1 Havana + 3 Vegas + 3 Rio | **15 etapas descritas no fluxo**, não 15 partidas certificadas |
| Original PS1 visual | 54 GLBs, 1.544.872 triângulos | visual presente, sem colisores/ruas de produção homologados |
| QA lógica R58 → R59 | **920/940 → 942/942** | **Node 22/24 verde** — run 41260600150, R59 |
| QA visual R58 → R59 | R58: pavimentação; primeira R59: radar R22 antigo | Reexecução Chromium 41258717291 **a verificar** |
| Deploy Pages para R58 | **sucesso** no SHA 82323c47189c | publicação ≠ QA ou jogabilidade |

Fontes diretas: GitHub Git tree main, README.md, chicago/manifest.json, chicago/drive-mask.json, chicago/ground-survey.json, js/gameplay/campaign-flow.js, .github/workflows/*.yml.  
Links de referência dos workflows:  
- QA geral (920/940): https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41253703197  
- QA de GLBs/veículos: https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41253703198  
- QA visual: https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41253690079  
- Deploy Pages concluído (R58): https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41253743232

### Matriz honesta de maturidade

| Subsistema | O que está bom | O que não está certificado / problema real | Avaliação |
| --- | --- | --- | --- |
| Motor de direção | física arcade, ré, drift, danos por zona, replay de IA | missões reais, choques em rampas, gameplay prolongado | **Parcial** |
| Chicago Undercover | pontes, bairros físicos, ruas R15–R57, circuitos e tráfego misto | grande parte inferida/adaptada, conexões/nivelamentos e bairros restantes | **Incompleto** |
| Chicago original PS1 | pacote visual, atlas, máscara experimental e viewer dirigível | sem rede 3D completa, colisões, missões, certificação de ruas | **Pesquisa/experimental** |
| Campanha | fluxo por capítulos, 15 entradas declaradas, checkpoints | concluir todas as missões jogando, falha/retry e saves reais | **Parcial** |
| Polícia e tráfego | sinais, busca, linha de visão, bloqueios, rotas civis | batidas policiais longas e QA da estação ainda não homologados | **Parcial** |
| Carros/moto | GLBs, física, portas R58, animações Tanner/IK | portas e rodas de GLBs monolíticos, moto visual e regressão Node | **Parcial** |
| Pedestres/animais | variedade GLB, cães/crianças, calçadas, ações | escalas/rigs reais, navegação e 28 vagas sem QA verde | **Parcial** |
| Gráficos | ciclo dia/noite, sol/lua, chuva, materiais e luzes | z-fighting, iluminação uniforme, serrilhado GLB, custo GPU medido | **Parcial** |
| LOD/desempenho | LOD por distrito, instancing, caches e pré-load | budgets de GLB, FPS p95, picos de GPU/memória, mobile fraco | **Parcial** |
| HUD/mapa/controles | radar, zoom, objetivos, controles mobile, F8 | testes em telas reais, contraste e poluição visual | **Parcial** |
| Áudio | motor sintético, efeitos e feedback | velocidade/volume/loop, aceleração, áudio mobile e repetição | **Pendente de homologação** |
| Save/progresso | localStorage e versão/validação | rodada completa save→reload→retomar em cada missão/cidade | **Parcial** |
| Arquitetura | muitos módulos já separados | motor ~199 KiB, CityBuilder 120 KiB, dependências globais, 149 JS | **Dívida alta** |
| QA/CI | 941/941 de lógica em Node 22/24 | QA visual E3, direção real E4 e dispositivos E5 ainda sem certificação completa | **Parcial — P0** |

---

## 2. P0 — CONDIÇÕES BLOQUEANTES ANTES DE NOVA EXPANSÃO

**Regra:** correção de regressão comprovada tem preferência sobre novos edifícios, texturas, veículos e missões.

- [x] **P0-01 [QA] RESTABELECER A SUÍTE VERDE [E2 — Node 22/24 942/942, run 41260600150]:** executar node --test tests/*.test.cjs em Node 22/24, classificar separadamente falha do produto x falha de teste/mock x expectativa obsoleta; corrigir sem simplesmente apagar as asserções. Evidência obrigatória: workflow Actions SUCCESS e total recontado.
- [x] **P0-02 [R52/Three.js] [E2]** mocks usados nos testes do distrito não possuem THREE.CylinderGeometry (5 cenários da R52 falham). Corrigir ambiente de testes e conferir novamente as ruas/colliders.
- [x] **P0-03 [R56/R57/física] [E2]** testes importam um Physics.update que não existe na forma exportada em CommonJS (5 casos). Tornar harness compatível com API real e repetir os replays em Node. A aprovação anterior em contexto V8 concatenado não é certificação Node.
- [x] **P0-04 [R58] [E2]** asserção da porta compara 0 com -0 via assert.strictEqual: classificar se é só representação numérica, corrigir no teste ou na saída sem mascarar ângulos não nulos.
- [x] **P0-05 [PAVIMENTO E MOBILIÁRIO] [E2]** corrigir/investigar testes de quantidade/instâncias de faixas e postes, travessias na água e preservação de elementos destrutíveis. Não “atualizar números esperados” sem medir a cena montada.
- [x] **P0-06 [PEDESTRES GLB] [E2]** três falhas de simulação das 28 vagas, contingência de carregamento GLB e limpeza de clones/GPU: diferenciar teste desatualizado de vazamento real.
- [x] **P0-07 [TREM] [E2+E3, run 41261823989]** rampa pedonal e passagem rodoviária inferior verificadas no motor real: deslocamento até z=-251,27, sem salto, bloqueio, água nem dano. Limites e restantes trechos permanecem sob CAR-04/MAP-05.
- [x] **P0-08 [CACHE] [E2]** teste antigo procura versão swim-retarget-r1 do Tanner; conferir se só o cache-busting R58 mudou ou se há regressão de ordem/retargeting.
- [x] **P0-09 [VISUAL] [E3 — 55 passos SUCCESS, run 41261882349]** workflow visual integral concluiu incluindo Chicago R22–R45, Goose Island, rios/pontes, dez modos e quatro cidades. O crosswalk foi corrigido na R59; a R60 deixou de tratar seis frames lentos no SwiftShader como crash. Baixo FPS permanece problema de medição E5, não certificação de GPU/Android.
- [ ] **P0-10 [RELEASE]** R60: lógica 944/944, playtest E3 com teclado/save/reload e workflow visual integral (55 etapas) aprovados. **Ainda faltam** missões/campanha por jogador humano E4, desempenho/memória E5 em GPU real/Android, mapa/setores P0 remanescentes e critérios de release antes do selo ESTÁVEL.

### Causas observadas nos logs (não confundir hipóteses com fatos)
- O job de lógica mais recente deste levantamento registrou 20 falhas, incluindo CylinderGeometry ausente, Physics.update indisponível, comparação -0/0, expectativas de contagem de faixas/postes, clima/rig e pedestrian GLB.
- O QA visual parou em crosswalks/pavimentação; **não há comprovação de que o restante dos passos posteriores daquele workflow passou**.
- O job de veículos enviados também falhou porque executa toda a suíte Node; isso **não significa necessariamente** que o GLB da moto ou do caminhão não carrega no jogo.
- Os runs acima são anteriores ou contemporâneos ao commit R58; a documentação posterior não disparou automaticamente a suíte principal. É obrigatório reexecutar após correções.

**Critério P0 concluído:** 0 falhas no QA Node, visual smoke com trace/screenshot em Chrome, bugs reais reproduzidos/corrigidos, sem regressão de campanha ou saves.

---

## 3. Chicago — o quanto falta de verdade?

**NÃO há percentual numérico defensável.** O mapa de referência visual e a cidade Undercover atual são representações distintas; misturar “54 chunks presentes”, “trechos procedurais” e “ruas PS1 certificadas” em uma só porcentagem seria enganoso.

### Evidência de escala
- O pacote fornecido tem **54 GLBs visuais / 1.544.872 triângulos / atlas 2048**; manifesto informa visualOnly=true, collisionReady=false, roadTopologyReady=false. Duas páginas de material **128/158** faltam e há 79 grupos de faces afetados.
- Bounds originais OBJ: X **-111,975 a -9,7521**, Z **32,0196 a 223,507**. Calibração R3, escala 5,1: projeção **521,337 × 976,586** unidades. Grade Undercover legada: **640 × 640**; proporção/dimensões diferentes. Esse comparativo NÃO representa porcentagem concluída.
- A análise ground-survey identifica **20 componentes de superfícies**, 79.395 pixels rastrados como piso e preenchimento 25,153%; também inclui calçadas, pátios e telhados baixos. laneNetworkCertified=false; vehicleCollisionCertified=false; playableCoveragePercent=null.
- A drive-mask do Passeio Livre PS1 tem 49.387 pixels seguros e componente maior com 37.513, mas groundCertified=false, roadCertified=false, missionLocationsMigrated=false.
- A referência de ruas tem **4.279 arestas candidatas**, não 4.279 vias aprovadas. Auditoria R29 obteve **263 arestas candidatas à revisão**, não certificação do sistema de trânsito.
- Undercover possui circuitos adaptados com ensaios e regiões físicas R15–R57; ainda há trechos de bairro, margens e missões que usam coordenadas adaptadas, não originais. O viewer PS1 e a cidade dirigível experimental não substituem automaticamente o mundo Undercover.

### Checklist da conclusão de Chicago

- [x] **MAP-01 [E1]** 54 chunks GLB do pacote de referência + atlas carregáveis como recursos do repositório.
- [x] **MAP-02 [E1]** arquivos de máscara, altura, classificação e grafo de fonte preservados.
- [x] **MAP-03 [E1/E2 histórico]** ruas adaptadas e dois circuitos R43/R44 documentados com testes direcionados.
- [x] **MAP-04 [E1]** bairros adicionais, estádio/Wrigley, píer/Navy Pier, lago, canais, ponte e trem possuem implementação.
- [ ] **MAP-05 P0** certificar níveis e colisões das ruas que já estão no Undercover; eliminar água invisível, cruzamentos sem piso e rampas falsas.
- [ ] **MAP-06 P1** montar um **inventário por setor PS1**: presente no original, desenhado, piso dirigível, colisão, água, semáforos, pedestres, trânsito, missão e teste E4. Registrar contagem real de setores homologados.
- [ ] **MAP-07 P1** construir ruas **contínuas** faltantes, com calçadas, acessos e lotes, em vez de apenas prolongar o radar ou o envelope do mundo.
- [ ] **MAP-08 P1** validar topologia do rio, canais e todas as travessias por altura; cruzamento elevado só conecta no mesmo nível.
- [ ] **MAP-09 P1** completar a ocupação dos bairros e sua distribuição correta: quarteirões, densidade, edifícios, garagens, parques, postos e depósitos.
- [ ] **MAP-10 P1** reconstruir píer e áreas portuárias/estádio com acessos reais, barreiras e colisores verificados.
- [ ] **MAP-11 P1** mapear coordenadas/escala com transformação documentada, sem esticar carros, pedestres, pontes ou esconder trechos improvisados.
- [ ] **MAP-12 P1** migrar objetivos e rotas das **oito missões Chicago** de uma vez por vez, somente após a rua de destino ser certificada.
- [ ] **MAP-13 P1** completar grafo dirigível, mão de direção, faixas e trânsito civil/policial nas ruas já construídas.
- [ ] **MAP-14 P1** minmapa/radar igual ao terreno realmente dirigível; nunca usar rua visual não aberta como trajeto.
- [ ] **MAP-15 P1** percorrer cada conexão em ambos os sentidos por física real, com roda e carroceria no pavimento, zero bloqueio/água/dano falso.
- [ ] **MAP-16 P1** criar roteiro de estrada de 30–60 minutos ligando principais bairros e pontos turísticos; salvar trace e distância.
- [ ] **MAP-17 P2** comparar texturas, fachadas, silhueta urbana e largura de ruas com referência da geometria original.
- [ ] **MAP-18 CERTIFICAR** publicar cobertura territorial jogável com numerador/denominador auditados por setor, antes de declarar “Chicago 100%”.
- [ ] **MAP-19 CERTIFICAR** 8/8 missões Chicago completas no mapa revisado, sem teleportes, com fail/retry e save.
- [ ] **MAP-20 CERTIFICAR** nenhuma dependência de ruas decorativas, escalas inferidas sem nota, níveis falsamente conectados ou colisores invisíveis.

**Sequência recomendada:** P0 dos testes → rede de ruas seguras → acesso aos bairros/monumentos → paisagem/lotes → posição das missões → QA de campanha → fidelidade visual. **Não** há base para prometer um prazo ou porcentagem exata neste momento.

---

## 4. Gameplay e campanha

### O que já existe
- [x] **GAME-01** quatro presets: Chicago, Havana, Las Vegas e Rio.
- [x] **GAME-02** modos Passeio Livre, Undercover e atividades arcade conforme menus/código.
- [x] **GAME-03** fluxo de capítulos: **8 Chicago, 1 Havana, 3 Vegas, 3 Rio**; checkpoints de capítulo e derrota vs. vitória.
- [x] **GAME-04** sistema de missão com objetivos, marcadores, perseguições, perseguição de trem, fuga, roubo, C4, garagem e interiores.
- [x] **GAME-05** salvar estado do veículo, localização, missões e progresso em localStorage com validação básica.

### Pendências obrigatórias
- [ ] **GAME-06 P1** jogar **cada missão completa** do início à vitória, por controles reais; gravar evidência de sucesso e falha.
- [ ] **GAME-07 P1 [R64 E2+E3 dirigido aprovados]** [ciclo das quatro cidades](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41304782739) no Chromium: snapshot adiado 9→0, C4/barcaça removidos após a troca, frota válida e progresso regional intacto. **Pendentes:** E4 campanha humana, E5 Android e falhas/retries do loader.
- [ ] **GAME-08 P1** repetir missão após derrota, checkpoint intermediário, troca de veículo e mudança de cidade.
- [ ] **GAME-09 P1 [R63 E2+E3 direcionados aprovados]** V1→V2, seis missões regionais e retomada de C4/assalto/helicóptero/barcaça; 957/957 Node22/24 e [8 etapas Chromium](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41302361086) SUCCESS. Ainda faltam Android real, testes humanos E4 e resistência/corrupção após longas sessões.
- [ ] **GAME-10 P1** comparar ritmo do jogo: física, objetivos, dificuldade, perseguições e variedade, sem inventar fidelidade às 40+ missões do PS1.
- [ ] **GAME-11 P2** feedback de objetivo curto e específico (mapa, minimapa, distância, texto e som) em vez de textos excessivos.
- [ ] **GAME-12 P2** mapear as atividades secundárias, recompensa, repetição e qualidade de replays; confirmar que não quebram progresso principal.
- [ ] **GAME-13 CERTIFICAR** continuar save de cada fase antes, durante e após missão; só marcar completo com vídeo/trace.

---

## 5. Veículos, controles, colisões e animações

- [x] **CAR-01** carros civis, polícia, veículos especiais e moto com física arcade, danos e efeitos.
- [x] **CAR-02** modelo procedural como fallback, GLBs locais/CC0, pintura, luzes, rodas básicas e sistema de pivôs quando presentes.
- [x] **CAR-03** R58 adicionou portas articuladas em carros procedurais, montagem de moto e ajustes de IK.
- [ ] **CAR-04 P0** resolver rampa do trem, colisão corpo/rodas e falsos impactos em cruzamentos.
- [ ] **CAR-05 P1** auditar todos os GLBs de carro: escala, orientação, 4 rodas reais, eixo de direção, portas, materiais, luzes, malha duplicada.
- [ ] **CAR-06 P1** animar **as portas dos GLBs reais** com pivôs de geometria válidos; não recortar triângulos cegamente (bordas serrilhadas).
- [ ] **CAR-07 P1** revisar moto GLB monolítica: separar e nomear rodas, guidão, suspensão/garfo, mãos/pedaleiras, banco e rider; física não deve depender do visual.
- [ ] **CAR-08 P1** validar Tanner entrando/saindo dos dois lados em carro e moto, em vaga apertada e junto a parede.
- [ ] **CAR-09 P1** testar 30 ciclos entrar→dirigir→sair, trocar PS1↔GLB e mudar de cidade sem duplicar malha ou perder controles.
- [ ] **CAR-10 P1** polícia: ensaio de 10 minutos com várias viaturas, bloqueios, semáforos, carros civis e visão perdida; evitar U-turns e colisões repetidas.
- [ ] **CAR-11 P2** pneus/suspensão/roll por inclinação, freios, faróis e dano coerentes com visual e colisões.
- [ ] **CAR-12 P2** validar gamepads PC/PlayStation/Xbox e teclas A/D, câmera, E, J, pausar e controles touch.
- [ ] **CAR-13 CERTIFICAR** trajetória em piso/plataforma, rampas, água, becos e tráfego denso sem jitter, teleporte ou colisão fantasmas.

---

## 6. Pedestres, cães, crianças e animações

- [x] **NPC-01** há modelos GLB variados, incl. idosos, crianças, mulheres, homens e cães, além de sistema de distribuição.
- [x] **NPC-02** existe infraestrutura de calçadas, travessias, reações e limpeza de recursos.
- [x] **NPC-03 P0 [R61 E2+E3 direcionado]** clones GLB são liberados corretamente; policiais aguardam GLB adulto em vez de adotar criança/cão. Node 22/24 **946/946**, [CI focado 41263564943](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41263564943) SUCCESS: no Chromium **16 skeletons de clones reais descartados, 0 de fontes descartados, 28 vagas restauradas**, com crianças/cães e missão intactos. Não certifica memória GPU Android a longo prazo.
- [ ] **NPC-04 P1** validar tamanho real de cada criança e cão; pastor-alemão maior, demais cães menores, sem gigantes.
- [ ] **NPC-05 P1** revisar foot IK/solo, animações com rigs diferentes, pés atravessando a calçada e deslizamento.
- [ ] **NPC-06 P1** garantir pedestres e cães **em Undercover e Passeio Livre**, com spawn verificável e distribuição proporcional.
- [ ] **NPC-07 P1** comportamento no tráfego, sem andar na água, atravessar parede, aparecer dentro de carro ou impedir missão.
- [ ] **NPC-08 P2** variedade de idle, andar, correr, susto e desvio do jogador/carro (sem movimento robótico sincronizado).
- [ ] **NPC-09 CERTIFICAR** dois minutos observando cada tipo de NPC em Chrome/Android, com contagem de carregados, escala e animações.

---

## 7. Texturas, iluminação, clima, mapa visual e áudio

- [x] **VIS-01** texturas de calçada/asfalto, materiais urbanos, fachada comercial e paletas por cidade.
- [x] **VIS-02** ciclo sol/lua ~15 min, luzes noturnas, chuva/pavimento molhado, sombras falsas e LOD em bairros.
- [x] **VIS-03** anti-aliasing solicitado no WebGL; R58 ajustou o teto de DPR (1,85 desktop; 1,5 touch).
- [x] **VIS-04** áudio de motor e efeitos sintéticos já integrados; há feedback de impactos e efeitos visuais.
- [ ] **VIS-05 P1** fotografar e comparar pontos fixos Chicago de manhã/tarde/noite/chuva; auditar material, textura repetida, z-fighting e sombras.
- [ ] **VIS-06 P1** corrigir itens “serrilhados” identificando se o defeito é pixelização, falta de MSAA, normal de malha, triangulação do GLB ou textura baixa. Não aumentar DPR cegamente.
- [ ] **VIS-07 P1** inventariar texturas por resolução, bytes e material; padronizar mipmaps, filtro anisotrópico, compressão e atlas por categoria.
- [ ] **VIS-08 P1** medir GPU/CPU do ciclo dia/noite, chuva, faróis, água e reflexos em desktop e telefone básico.
- [ ] **VIS-09 P2** melhorar fachada, interior, terreno, vegetação e placas sem exagerar brilho ou iluminação dinâmica.
- [ ] **VIS-10 P2** definir padrão de mixagem do áudio: volume geral, motor, colisão, sirene, cidade, chuva e mute; testar interrupção e retomada.
- [ ] **VIS-11 CERTIFICAR** vídeo comparativo dos quatro horários em cada cidade, sem flicker, popping, objetos invisíveis ou queda brusca de FPS.

---

## 8. Performance, memória, carregamento e mobile

### Diagnóstico
Existem carregamento progressivo por tarefas, shader precompile, LOD por bairro, objetos instanciados, redução de texturas GLB >1024 e limpeza de recursos GPU. Isso é **bom desenho inicial**. Mas os limites de custo e resultados p95 não foram certificados em dispositivos reais.

Assets particularmente grandes: caminhonete velha 24,74 MiB; barco 20,50; caminhonete nova 19,81; moto GLB 18,50; vários pedestres entre 11 e 16 MiB. Somente os 54 setores Chicago já somam ~101 MiB em bytes de arquivo. **Não presumir download dos 386 MiB ao iniciar**: o jogo tem carregamento diferido; medir waterfall antes de afirmar isso.

- [ ] **PERF-01 P1** perfis Chrome Performance/Memory/Network: menu, loading, 5 min parado, 10 min dirigindo e após três trocas de cidade.
- [ ] **PERF-02 P1** medição em celular real fraco, médio e desktop: FPS p50/p95, travamentos acima de 50/100 ms, MB JS heap, texturas e draw calls.
- [ ] **PERF-03 P1** metas iniciais sugeridas (AJUSTAR após baseline): desktop p95 frametime até 25 ms; Android intermediário p95 até 50 ms; nenhum leak cumulativo após trocar cidades 3×.
- [ ] **PERF-04 P1** GLBs: inventário de triângulos por veículo/NPC, compactação Draco/Meshopt **após validar suporte e cadeia de carregamento**, texturas WebP/KTX2 quando compatível, LOD de modelo e limitações por plataforma.
- [ ] **PERF-05 P1** tornar o pacote visual Chicago original streaming por chunk com limite de memória e descarte visível; nunca instanciar 1,54M triângulos sem budget e medição.
- [ ] **PERF-06 P1 [R64 observação de possível crescimento de memória]** cena sem objetos C4/barcaça residuais na troca, mas contagem `renderer.info.memory` da primeira Chicago **353 geometrias / 42 texturas** e no retorno **607 / 92**; quantificar warmup/cache versus leak por 3+ ciclos e Android GPU real antes de marcar completo.
- [ ] **PERF-07 P1** investigar tempo de parsing/ordem dos **149 scripts locais**; juntar módulos por build simples e testável somente quando eliminar risco de dependências globais.
- [ ] **PERF-08 P2** política de LOD: faixas, histerese, instancing, distância das árvores, iluminação, pedestres e veículos, sem popping perceptível.
- [ ] **PERF-09 P2** progressão do loading mede trabalho real; testar no 3G/lento, perda de internet e cancelamento.
- [ ] **PERF-10 CERTIFICAR** planilha de medições por release, não “60 FPS” ou “otimizado” sem resultados instrumentados.

---

## 9. Refatoração e limpeza — SIM, precisamos mexer nos arquivos

**Não reescrever tudo nem misturar com outros projetos.** A estrutura já tem módulos corretos; o problema são os arquivos centrais superdimensionados, o HTML e a duplicidade de versões/planos/testes. Fazer mudanças pequenas com regressões.

- [ ] **ARCH-01 P1** dividir js/engine/driver2-game-engine.js (~199 KiB): ciclo principal, estado/missão, entrada do jogador, HUD, carregamento, cidade e tráfego. Extrair por interface, uma responsabilidade por PR.
- [ ] **ARCH-02 P1** dividir js/world/city-builder.js (~120 KiB): construção por distrito, água/pontes, colisores, props, lifecycle e estatísticas.
- [ ] **ARCH-03 P1** separar completamente cena visual, física, IA e estado de campanha; minimizar variáveis globais e acoplamento à ordem de scripts.
- [x] **ARCH-04 P1 [R62 contrato V2 + migração V1]** manter a mesma chave localStorage, validação explícita, atualização segura V1→V2, rejeição de formato futuro e testes em 952/952 Node; não sobreescrever dados inválidos.
- [ ] **ARCH-05 P1** centralizar catálogo de veículos/GLBs, pesos, texturas, escalas e licenças. Validar links e limites de memória.
- [ ] **ARCH-06 P1** centralizar configuração de qualidade (low/medium/high/auto), DPR, sombras, pedestres, draw distance e orçamento de LOD.
- [ ] **ARCH-07 P1** revisar compatibilidade de testes Node: export real, mocks Three.js completos, sem testes que só passam por concatenação no mesmo contexto.
- [ ] **ARCH-08 P1** colocar QA de lógica/visual/GLB em status único de release; reduzir sobreposição dos 27 workflows sem perder cobertura.
- [ ] **ARCH-09 P2** remover HTML legado/duplicações **somente após** provar referências e preservar URLs de compatibilidade e histórico.
- [ ] **ARCH-10 P2** atualizar README de 106 KB e relatórios de revisões para um índice curto + docs separados, mantendo o histórico recuperável.
- [ ] **ARCH-11 P2** configurar padrão de formatação/lint, versionamento de assets, validação de sintaxe e pipeline reproduzível.
- [ ] **ARCH-12 CERTIFICAR** comparar entrada/salida, save, quatro cidades, missão, carregamento e FPS ANTES/DEPOIS de cada extração.

---

## 10. Critérios de aceite permanente (Definition of Done)

Para declarar uma funcionalidade como **PRONTA**, cumprir todos os pontos aplicáveis:

- [ ] **DONE-01** problema descrito com passos reproduzíveis, versão SHA e comportamento esperado.
- [ ] **DONE-02** teste vermelho ANTES da correção, ou limitação documentada se não reproduzível.
- [ ] **DONE-03** correção implementada no subsistema dono, sem “gambiarra” ou remoção de colisões legítimas.
- [ ] **DONE-04** suíte Node relevante + QA Node completo **verde**.
- [ ] **DONE-05** smoke Chromium/Playwright com screenshot ou vídeo, sem erro JS fatal.
- [ ] **DONE-06** sessão jogável com controles, sem travamento, teleporte ou estado incorreto.
- [ ] **DONE-07** reabrir save e trocar cidade; regressão de missão e GLB testada quando aplicável.
- [ ] **DONE-08** medir FPS, stutter, memória e downloads quando modifica renderização/assets.
- [ ] **DONE-09** commit em main e deploy Pages **confirmado por run concluído**, não por suposição.
- [ ] **DONE-10** atualizar esta auditoria: item encerrado, evidência, impacto, regressões e próximos problemas.

### Matrizes mínimas de teste

| Cenário | Desktop Chrome | Android Chrome | Save/reload | Gravação/trace |
| --- | --- | --- | --- | --- |
| Chicago Undercover | [ ] | [ ] | [ ] | [ ] |
| Chicago Free Ride | [ ] | [ ] | [ ] | [ ] |
| Chicago PS1 experimental | [ ] | [ ] | n/a | [ ] |
| Havana | [ ] | [ ] | [ ] | [ ] |
| Las Vegas | [ ] | [ ] | [ ] | [ ] |
| Rio | [ ] | [ ] | [ ] | [ ] |
| Carro GLB, carro procedural e moto | [ ] | [ ] | [ ] | [ ] |
| Missões principais, vitória/derrota | [ ] | [ ] | [ ] | [ ] |
| Polícia + pedestres/cães + trânsito denso | [ ] | [ ] | [ ] | [ ] |
| Dia/noite + chuva + troca de cidade 3× | [ ] | [ ] | [ ] | [ ] |

---

## 11. Ordem de execução recomendada, sem desviar

**Sprint A — Confiabilidade (P0)**: QA 20 falhas e visual vermelho; confirmar colisão da estação e GLBs. Nada de adicionar bairro novo enquanto os gates estiverem vermelhos.  
**Sprint B — Usabilidade/veículos (P1)**: completar portas e moto GLB, 30 ciclos de entrada e saída, policiais sem colisão, controles e save.  
**Sprint C — Chicago transitável (P1)**: catálogo de setores da fonte + grafo físico com altura real + travessias + testes bidirecionais.  
**Sprint D — Migração de campanha (P1)**: realocar uma missão por vez ao mapa homologado, completar 8/8 Chicago e capítulos restantes.  
**Sprint E — Performance (P1)**: GLBs, GPU lifecycle, carregamento, LOD, FPS medido em celular. Executar perfis em paralelo aos sprints.  
**Sprint F — Fidelidade visual (P2/P3)**: fachadas, sinais, texturas, estética e áudio, com capturas antes/depois.

**Próxima ação recomendada e objetiva:** concluir a execução visual 41258717291, registrar evidências de percurso e save em navegador e só depois avaliar o gate de estabilidade; a recuperação da suíte Node R52/R56/R57 já tem evidência E2.

---

## 12. Registro obrigatório de cada revisão — COPIAR para o topo após executar

### Revisão: R__ — AAAA-MM-DD — SHA: ______
- Responsável/objetivo:
- Cidade/modo/área:
- Itens deste checklist: 
- Problema reproduzido ANTES:
- Mudanças reais (arquivos e efeito):
- Testes Node: ___/___ (workflow e SHA):
- Testes Chromium E3: ____ (run, evidência):
- Partidas humanas E4: ____ (missões, minutos, checkpoints):
- FPS/memória/tempo de carga ANTES→DEPOIS (dispositivos):
- Deploy Pages: concluído? URL/run:
- Funcionalidades preservadas/regressões:
- Bugs abertos e severidade:
- Itens marcados [x] com evidências:
- Próxima prioridade estrutural:

### Histórico base
- **31/10/2026 — R58 / 82323c47:** portas e moto com testes isolados próprios; QA geral remoto mais recente **920/940 com 20 falhas**, visual **falhou**, GitHub Pages **implantado**. Nenhuma certificação de mapa 100%, campanha zerada ou desempenho de celular.
- Manter relatórios anteriores em docs/ e docs/chicago-evolucao/. **Este arquivo é o índice canônico de status**; relatórios de revisão são evidência complementar.

## 13. Referências e auditoria reproduzível

- Jogo: https://jogoiarexx-blip.github.io/Driver-2-Three-js/
- Código: https://github.com/jogoiarexx-blip/Driver-2-Three-js
- Chicago antiga e evidência: chicago/README.md; chicago/manifest.json; chicago/ground-survey.json; chicago/drive-mask.json; chicago/ps1-footprint-calibration-r3.json.
- Plano de expansão original: docs/chicago-evolucao/PLANO-CHICAGO.md.
- Revisões R48–R58: docs/ e testes correspondentes.
- Principais sistemas: js/engine/driver2-game-engine.js; js/world/city-builder.js; js/physics/; js/traffic/; js/entities/; js/gameplay/; js/render/; js/assets/; js/ui/.
- Workflow QA: .github/workflows/qa.yml; QA visual: .github/workflows/visual-qa.yml; recursos GPU: .github/workflows/gpu-regression.yml.
- Diagnóstico inicial: inspeção da árvore Git completa, manifests e arquivos de código, conferência de 149 scripts locais contra a árvore (nenhum ausente), leitura de logs dos jobs falhados. **Não houve execução manual completa do jogo em WebGL nesta auditoria.**

## R94 — Locais, interiores e trabalhos (06/12/2026)
- Antes: placas aéreas e painel "Central" com todos os trabalhos. Depois: fachadas na parede, interiores sob demanda, trabalho por veículo (X) e por local.
- Testes: 1172 Node verdes; Chromium (SwiftShader): places-r94, economia, atividades, controle, HUD, portas, Tanner, identidade — verdes; corrida policial é instável conhecida (passa na repetição).
- Pendências: placas de bairro (GREEKTOWN…), galpão simples em outras cidades, iluminação noturna das janelas, hardware real.

## R96 (06/12/2026)
- Campanha: 15 missões em Chromium real (integração). Salto do Tanner. Malha A* de Chicago ampliada: 47/54 setores alcançáveis (antes 21). Nenhum certificado (E4/E5 pendentes).
- Pendências: roubo de carro animado, armas extras, escalada, hardware real, Node 24/Pages, save unificado, compressão/instanciamento.

## R99 — Robustez e roubo de carro (08/12/2026)

- Tecla B aciona a ponte apenas dirigindo; a pé, saca/guarda a arma. Guia de controles atualizado.
- Registro circular de erros (`window.DriverErrors`), aviso de erros repetidos e tratamento da perda de contexto WebGL.
- Ao entrar em veículo de tráfego civil nunca dirigido pelo jogador, o motorista é expulso, grita e foge por 4,5 s; procurado +10. Veículos de missão, polícia, táxi, empresa e secretos ficam de fora.
- Testes adicionados: `robustness-r99.test.cjs`, `carjack-r99.test.cjs`, `carjack-r99-browser.cjs` e `tools/stress-r99.cjs`.
- O patch de origem relata 1193 testes Node aprovados e stress das quatro cidades sem erros. A integração com a main posterior precisa de nova validação; estes resultados não são uma nova execução nesta revisão.
- Pendências: escalada, mais interiores e pedestres, novos GLBs, InstancedMesh e compressão, medição em hardware real, Node 24/Pages e gamepad físico.

## R98 — Save unificado e armas extras (06/12/2026)

- CP13: exportar/importar campanha e economia pelo Resumo (K), com versão, checksum, validação e backup do estado anterior.
- Pistola, submetralhadora e espingarda: G troca quando a arma está sacada; Z recarrega. Munição só da sessão.
- Testes adicionados: `save-bundle-r98.test.cjs`, `weapons-r98.test.cjs`, `weapons-save-r98-browser.cjs`. O patch relata 1187 testes Node aprovados; revalidação desta integração pendente.

