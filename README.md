# Driver 2 — Three.js (GitHub Pages)

Recriação experimental de Driver 2 para navegador, baseada em Three.js. O projeto foi organizado em arquivos estáticos para funcionar diretamente no **GitHub Pages**, sem Node.js, npm ou compilação.

> **Checklist permanente do desenvolvimento:** [AUDITORIA-MESTRA-DRIVER2.md](AUDITORIA-MESTRA-DRIVER2.md). Contém avaliação de Chicago, gameplay, física, GLBs, performance, arquitetura, QA e prioridades P0–P3. **Consultar e atualizar em toda revisão**, com testes antes/depois, evidências, pendências e deploy. A auditoria inicial registrou 920/940 (20 falhas) na R58. A R59 recuperou a suíte de lógica: **942/942 testes verdes em Node 22 e 24** ([Actions](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41260600150)), com smoke Chromium das quatro cidades **aprovado** ([Actions](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41260600145)). A homologação Chromium, saves, partida integral e mobile segue separada; Pages publicado não equivale a jogo certificado.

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

## Campanha de Chicago

Abra **Undercover** para iniciar ou retomar o arco de oito missões. Siga o marcador verde no radar e use **J** ou o botão da missão no HUD. Cada vitória grava o avanço automático entre missões. A mesa da casa de Tanner continua disponível para salvar a posição da partida. Ao concluir Chicago, o botão **Seguir para Havana** aparece no HUD e abre a primeira missão do próximo capítulo.

## Expansão das ruas de Chicago

O Passeio Livre e a campanha compartilham a nova malha adaptada ao norte de Chicago. A extensão acrescenta asfalto, marcações e quarteirões baixos no Setor Oeste, em Chicago Norte e na Orla Norte. O mapa e a navegação consultam a malha construída nessa extensão.

Em Chromium, a expansão gerou 125 trechos de 80 m ligados à malha antiga. Foram confirmadas rotas do centro a pontos nos setores `00_05`, `03_10`, `04_09`, `04_10` e `06_07`, além de 430 m percorridos com a física do carro, na avenida leste. São vias adaptadas ao jogo atual. A homologação integral da geometria PS1 continua pendente.

## R97 — Otimizações CP14 (06/12/2026)

Medição com `tools/perf-probe.cjs` (Chromium + SwiftShader, Chicago, 6 s). **Valores só servem de comparação relativa antes/depois; não são medidas de GPU real** (nenhum 60 FPS GTX 1050 / 30 FPS Android é afirmado).

| Métrica (preset Baixo) | Antes (R96) | Depois (R97) |
|---|---|---|
| Draw calls | 600 | 492 |
| Triângulos | 262 388 | 263 153 |
| Heap JS (MB) | 214 | 163 |
| FPS médio (SwiftShader) | 12,2 | 12,3 |

Muito Baixo: 379 draw calls, 202 k triângulos, 15,8 FPS (SwiftShader).

Mudanças: lojas/postos/oficinas mesclados por material; fachadas com grupos reordenados (2 materiais em vez de 6 chamadas); coroas mescladas; proxy LOD de veículo em 2 malhas (cor por vértice); LOD mais agressivo sob resolução dinâmica no piso; IA distante a partir de 120 m sob pressão; traçantes/faíscas da arma em pool fixo (sem alocar por tiro). Não feito: InstancedMesh, compressão de texturas, medição em hardware real.

## R96 — Campanha validada, salto e malha de Chicago ampliada (06/12/2026)

15 missões iniciam/concluem/pagam uma vez em Chromium real; Tanner salta; rotas de Chicago passam de 21 para 47 setores com via ligada (medido, nenhum certificado). Detalhes: `docs/EXPANSAO-R92-CONTROLES-CHICAGO.md`.

## R95 — Arma, vozes, bairros na tela e locais reais (06/12/2026)

Posto/oficina/loja como edifícios de verdade; nome do bairro na tela (sem placas); pistola do Tanner (sacar `B`, atirar, recarregar `Z`, guardar); sons de passos, tiros e ambiente; vozes e conversa (`Y`) com pedestres; interiores com cadeia na delegacia e hospital completo. Detalhes: `docs/EXPANSAO-R92-CONTROLES-CHICAGO.md`.

## R94 — Locais reais com porta e interior, trabalhos físicos (06/12/2026)

Placas flutuantes removidas; cada negócio/imóvel tem fachada própria colada na parede, porta e interior diferente (carregado só ao entrar). Sem "central": trabalhos de veículo começam dentro do veículo certo com a tecla `X` (táxi em qualquer táxi; moto de entrega; van; limusine) e os demais em locais próprios (hospital, delegacia, clube de corridas, oficina…). 1172 testes Node + teste Chromium `tests/places-r94-browser.cjs`. Sem medição em hardware real.
Detalhes: `docs/EXPANSAO-R92-CONTROLES-CHICAGO.md`.

## R92 — Controles, portas de todos os veículos, fachadas, HUD e validação de Chicago (06/12/2026)

Controles Xbox/PlayStation/genéricos (stick analógico, gatilhos, botões, vibração); portas articuladas, balanço e som ao entrar/sair de qualquer veículo; fachadas com janelas no lugar de prédios-caixa (incl. Sears Tower); HUD com bússola de objetivo, dicas e alertas; e um relatório
medido, setor por setor, de Chicago: **0 de 54 certificados**, só 21 dentro da malha de rotas atual.
Detalhes: `docs/EXPANSAO-R92-CONTROLES-CHICAGO.md`.

## R91 — Havana, Las Vegas e Rio com identidade própria + desbloqueio pela campanha (06/12/2026)

Praças em xadrez viraram quarteirões típicos: **casario colonial pastel com arcadas e carros antigos em Havana**, **cassinos, torres e neon em Las Vegas**, **torres de apartamentos e calçadão no Rio**, mais fortaleza e morro de pedra como cenário. Tudo em até 2 malhas por cidade, com colisão real e sem tocar ruas ou missões. Atividades, imóveis e carros liberam conforme a campanha avança, sem tirar nada de quem já tinha. Civis contornam acidentes e carros abandonados; IA distante mais leve. Havana e Vegas ficaram mais rápidas mesmo mais densas. QA: 1.154/1.154 Node 22 + Chromium. Detalhes: [docs/EXPANSAO-R91-CIDADES-CAMPANHA.md](docs/EXPANSAO-R91-CIDADES-CAMPANHA.md).

## R90 — Polícia por nível de procurado, corrida contra IA e dirigibilidade (06/12/2026)

Estrelas definem quantas viaturas respondem (1★ 110 m … 4★ todas), rádio entre viaturas, HUD **AVISTADO/BUSCA**, civis encostam para a viatura passar, sem teletransporte. **Corrida de rua contra a IA** (15/15 atividades) com rival que ultrapassa, contorna engarrafamentos e replaneja por A*. Freio e aderência próprios por carroceria no carro do jogador. Corrigida a meia-volta no planejador de rotas compartilhado. QA: 1.147/1.147 Node 22 + Chromium. Detalhes: [docs/EXPANSAO-R90-POLICIA-CORRIDA.md](docs/EXPANSAO-R90-POLICIA-CORRIDA.md).

## R89 — 13 atividades, mapa em tela cheia, rota pelas ruas, HUD e otimização (06/12/2026)

Atividades novas: contrarrelógio, recuperação, guincho, ambulância, motorista particular, perseguição, fuga, turismo, drift e estacionamento (13 no total), além de 6 colecionáveis por cidade. **Mapa ampliável (Tab / 🗺)** desenhado da geometria física real, com filtros, clique para marcar destino e **rota A\* pelas ruas dirigíveis** no mapa e no radar. Estrelas de procurado, HUD retrô animado, carros distantes com silhueta melhor e filtragem anisotrópica. Otimização: MSAA desligado nos presets baixos, GPU dedicada, radar a 30 Hz — **preset Baixo de 1,9 para 13,6 FPS relativos em Chicago** (SwiftShader; hardware real não medido). QA: 1.135/1.135 Node 22 + Chromium. Detalhes: [docs/EXPANSAO-R89-ATIVIDADES-MAPA.md](docs/EXPANSAO-R89-ATIVIDADES-MAPA.md).

## R88 — Mundo aberto: economia, comércio, imóveis, trabalhos e otimizações (06/12/2026)

Primeiro checkpoint da expansão de mundo aberto. **Dinheiro virtual** (saldo inicial $500, HUD, histórico, recompensas pagas uma única vez por id), **5 estabelecimentos por cidade** (oficina, posto, restaurante, concessionária, loja) e **10 imóveis** ($2.500 a $75.000) em calçadas validadas em execução, com placa, radar e painel real (tecla **K** / botão 🏪). Oficina repara, troca calotas, pinta e melhora motor/freios/suspensão com efeito na física; concessionária vende 8 modelos para a garagem (agora expansível até 20 vagas); posto abastece e permite **desligar o combustível**; imóveis dão renda, vagas, save e contratos. Trabalhos de **Táxi, Pizza e Transportadora** (ampliados no R89), cancelados sem efeito na campanha ao iniciar missão principal.

**Otimizações:** presets **Muito Baixo/Baixo/Médio/Alto**, **LOD de veículos** (GLB ~39 mil triângulos → volume de 24 a distância), resolução dinâmica, sombras/névoa/plano distante e raio de pedestres por preset. Medição relativa (SwiftShader): no preset Baixo, **−72% a −82% de triângulos** e **FPS 2,9× a 3,8×** nas quatro cidades. Metas de 60 FPS (GTX 1050) e 30 FPS (Android) **ainda não medidas em hardware real**.

**QA:** 1.122/1.122 testes Node 22; novo teste Chromium `tests/open-world-economy-browser.cjs` e 9 regressões de navegador aprovadas. Detalhes, notas de auditoria CP01 e pendências: [docs/EXPANSAO-CP01-CP14-R88.md](docs/EXPANSAO-CP01-CP14-R88.md) • GDD: [docs/GDD-DRIVER2-EXPANSAO.md](docs/GDD-DRIVER2-EXPANSAO.md).

## R72 — Chicago: primeiro corredor original PS1 inspecionável (02/11/2026)

Agora há um botão **Inspecionar Chicago original PS1 (R72)** no menu principal. Ele abre o [visualizador técnico](chicago-original-preview.html), que permite focar o corredor original **3445** (nós 2560–2805) sobre os GLBs **01_02 e 01_03**, ver seus limites e a avaliação do pavimento original. O traçado é real da fonte PS1, com **16,375 unidades OBJ de polilinha**. No levantamento de pavimento original, o centro está marcado em 100%, as bordas internas em pelo menos 93,9%, mas uma margem externa cai para 0% e uma linha lateral registra muita grama. A classe é **intermediária** e o trecho ainda não está certificado como rua apta a dirigir.

O relatório [corridor-review-r72.json](chicago/corridor-review-r72.json) demonstra por que a inserção direta seria incorreta: a transformação atual R15 coloca o trecho próximo, porém parcialmente **fora da grade oeste de Chicago**; ainda falta aferir largura efetiva, colisão, altura, tráfego e posição original. A revisão mantém a cidade jogável e suas missões intactas, sem inventar ruas nem adicionar arquivos pesados aos recursos carregados do jogo. O relatório de materiais pode ser reproduzido com `node tools/chicago-r72-source-corridor.cjs`. Trata-se de um passo concreto para substituir trechos procedurais **depois** de homologar a fonte, não de uma migração concluída. **QA aprovado:** [1.015/1.015 testes Node 22/24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614370), [física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614301) e [Chromium com imagem e material da fonte](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41519614185). **Integrado ao main no [PR #48](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/48), commit `3f62611`**.

## R71 — Chicago: altura real do pavimento PS1 adaptado e catálogo de 54 setores (02/11/2026)

O acesso da bifurcação norte (R22) recebeu checagem de água, prédios e **desnível real do asfalto**: uma rua de acesso só existe quando o corredor inteiro tem piso contínuo. O modelo visual da pista agora acompanha a altura física dos pneus usando pequenos segmentos, em vez de uma placa rígida plana que poderia flutuar.

Para a próxima migração de ruas PS1, há um [inventário JSON dos 54 setores originais](chicago/sector-inventory-r71.json), gerado pelo comando `node tools/chicago-r71-sector-inventory.cjs`. Ele separa a existência dos 54 arquivos de geometria da sua **certificação para direção, sinais, trânsito, NPCs, missões e colisões**. O número de setores PS1 plenamente homologados ainda é **zero**, porque o mapeamento completo entre geometria original e Undercover não foi certificado. Isso não significa que a Chicago atual não tenha ruas dirigíveis — são conjuntos de evidências diferentes. **QA aprovado:** [Node 22/24 com 1.009/1.009 testes](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167163), [regressão física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167196) e [Chromium real com inventário e piso adaptado](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41514167504). O acesso norte R22 foi confirmado navegável, sem acrescentar colisores. **Integrado ao main pelo [PR #47](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/47), commit `57dd305`.** Consulte a [auditoria mestra](AUDITORIA-MESTRA-DRIVER2.md).

## R70 — Chicago: pontes levadiças e alturas das estradas (02/11/2026)

Corrigi a navegação da segunda ponte levadiça, na parte leste de Chicago. Agora **as pontes central e leste fecham suas rotas de IA quando são levantadas**, inclusive em trechos curtos, e voltam a conectar **somente quando a animação do tabuleiro chegar a menos de 8°**. A ponte fixa do canal oeste não é afetada. Também acrescentei uma verificação do nível físico das faixas e rampas, impedindo ligações do trânsito entre pisos separados por degraus ou viadutos sem acesso. O teste usa a altura física dos veículos, não a plataforma pedonal elevada do trem. Mantém missões, saves, trânsito GLB, policiamento e as outras cidades.

**QA R70 aprovado:** [1.004/1.004 testes Node 22 e 24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489616), [física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489585) e [Chromium real com captura/JSON](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41511489658). As duas basculantes bloquearam a IA ao levantar e reabriram com inclinação segura; a ponte fixa oeste continuou livre, sem novos colisores. **Integrado no [PR #46](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/46), commit `d64a2b9`.** Chicago ainda é uma reconstrução adaptada: MAP-05/MAP-08, oito missões humanas e FPS/memória em Android permanecem abertos.

## R69 — Chicago: becos entre quarteirões conectados ao trânsito (02/11/2026)

Os becos residenciais já desenhados na Chicago passaram a ter **registro real no grafo de IA**, com conexão nas avenidas existentes para veículos circularem em ambos os sentidos. Na borda sul, onde as avenidas continuam além de z=-320, a rede agora alcança o asfalto existente com ligações verticais verificadas, sem estender cruzamentos sobre terrenos vazios. A validação verifica centro, bordas, água, colisores e desníveis antes de criar o asfalto e a aresta de navegação. O piso visual passa a usar a mesma altura que a suspensão do carro; nenhum prédio é atravessado por atalhos. Os veículos GLB, garagem, missões e cidades Havana/Las Vegas/Rio permanecem inalterados. Essa atualização é parte de **MAP-07**, não certificação 1:1 do mapa PS1. **QA R69 aprovado:** [997/997 testes Node 22/24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952206), [física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952185), [teste Chromium R69 com captura/JSON](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952180) e [regressão visual R68](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41507952278). A cidade real apresentou **10 becos seguros (400 m)**, 3 alimentadores sul e rotas completas de ida e volta, sem alterar a contagem de 369 colisores. **Publicado na branch principal pelo [PR #45](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/45), commit `538311a`.** MAP-05/MAP-07 continuam pendentes no restante da Chicago e a validação E5 Android também.

## R68 — Melhorias da Chicago (02/11/2026)

**Ruas:** os acessos ao Navy Pier, Wrigley Field e Soldier Field agora são verificados na faixa central e nas duas bordas, incluindo água, paredes e saltos de altura. Uma pista insegura não é apresentada como ligação dirigível. **Prédios:** os lotes residenciais de Wrigleyville/Wicker Park ganham telhados inclinados; galpões industriais de Goose Island recebem silhueta de coberturas em faixas. Uma malha instanciada por chunk e LOD perto evita novos custos por prédio e preserva colisões/missões/saves. A estética é **adaptada ao mapa procedural**, não réplica 1:1 da ROM.

**QA aprovado:** [992/992 Node 22 e 24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609192), [física Chicago](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609268) e [Chromium real com screenshot/JSON](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41504609654): os três acessos permanecem conectados, 24 vagas estão livres, 11 telhados instanciados foram conferidos e a contagem de 369 colisores não mudou. **Integrado ao main no PR #44 (commit `8a13ccd`)**. Ainda faltam desempenho E5 de Android, oito missões humanas completas e validação integral dos setores PS1. Consulte a [auditoria mestra](AUDITORIA-MESTRA-DRIVER2.md).

## R67 — Auditoria geral: estabilidade, GPU, carregamento, GLBs e interface (02/11/2026)

Esta revisão investiga problemas transversais no **motor, cidades, gráficos/recursos GPU, veículos GLB, interface, carregamento e testes**. Correções concretas: impedir a destruição de texturas compartilhadas ao trocar de cidade; interromper carregamento progressivo ultrapassado; liberar URLs temporárias de GLBs importados mesmo em falha; só confirmar importação válida; eliminar alocação duplicada do framebuffer inicial; suspender renderização e física em abas ocultas para economizar recursos; consertar a opção de pré-carregamento para não forçar repetidas descargas nem carros procedurais. Códigos locais receberam versionamento de URL para a publicação no Pages.

**Não significa Driver 2 ou Chicago 100%:** seguem pendentes as missões humanas completas, fidelidade PS1 por setor e métricas reais Android/FPS/memória. Consulte [Auditoria R67](docs/AUDITORIA-REPOSITORIO-R67.md) e [Auditoria mestra](AUDITORIA-MESTRA-DRIVER2.md). **Integrado ao `main`** via [PR #43](https://github.com/jogoiarexx-blip/Driver-2-Three-js/pull/43), commit `1649e73`. A rodada intermediária aprovou **985/985 testes Node 22 e 24**, regressão física/geográfica de Chicago, quatro cidades com GLBs e os testes de saves/Game Forge. A última rodada de QA continua com jobs na fila; um smoke visual anterior em Chromium por software excedeu o limite de 6 s enquanto a porta terminava de abrir e a verificação nova exige conclusão real em até 15 s. **Sem certificação E4/E5**, sem prometer FPS de celular nem cobertura total de Chicago.

## R60 — Playtest real de navegador e correção de saves

O [playtest automatizado P0](docs/QA-PLAYTEST-P0-R60.md) dirige com W/D, sai do veículo com E, caminha com W e valida saves reais após recarregar. Inclui correção da antiga limitação de 32 carros e restauração de Wrigley após carregamento progressivo. Evidência: [8 etapas Chromium aprovadas](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261823989), [944/944 Node 22/24](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41261823994). A certificação humana de campanha e Android continua pendente.

## R66 — Caminhonetes, moto e van circulam no trânsito (02/11/2026)

- As **duas caminhonetes, a van rústica e a moto** do catálogo GLB aparecem como quatro veículos civis que **dirigem sozinhos** nas quatro cidades, em vez de estacionados junto à avenida inicial. O ônibus e os carros civis existentes continuam circulando; nenhum veículo adicional é marcado como secreto.
- As três vagas móveis adicionais usam faixas verificadas (água, prédios, 18 metros de passagem e distância dos outros veículos). A van reutiliza a vaga original do caminhão civil, sem aumentar o tamanho da frota nem deslocar os índices usados pelos saves antigos.
- **Um único carro secreto por cidade carregada:** permanece o veículo especial da garagem. Jones e a van de emboscada ficam parados por `missionParked`, mas **não são carros secretos**. O bônus do estádio Wrigley continua na vaga original, também sem `isSecret`. Assim a missão não perde seus personagens nem é confundida com o desbloqueável.
- Tanner pode roubar e guardar os veículos normais; a garagem agora reconhece a identidade `cargo-van` para restaurar seu modelo GLB. Colisões, física, polícia e saves continuam independentes dos visuais.
- **QA aprovado:** 971/971 testes de lógica Node 22/24 ([Actions 41456559489](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559489)); Chromium real nas quatro cidades com quatro GLBs carregados e movimento físico sem água ou bloqueios, apenas um carro secreto por cidade ([R66 41456559613](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559613)); regressão física Chicago ([41456559413](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559413)) e troca de cidades/saves ([41456559548](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41456559548)) aprovadas. E4 humano e E5 hardware Android ainda pendentes.

## R65 — Frota inteira usando GLBs do repositório (02/11/2026)

- Todos os veículos automáticos das quatro cidades utilizam **modelos .glb locais**, sem downloads automáticos de carros Kenney via CDN. Os carros comuns, secretos, de missão e limusines compartilham o modelo `carro_driver2_otimizado.glb` com pintura por instância; policiais usam `car police.glb`. Caminhões usam as duas caminhonetes locais; furgões de entrega de Chicago usam também o novo `Van_Rustica_Otimizada_23MB.glb` (23 MB, cache compartilhado), ônibus usa `onibus escolar.glb` e motos usam `moto-otimizada.glb`.
- As carrocerias procedurais não ficam visíveis durante o carregamento. A tecla **M** e o botão **GLB LOCAL** agora tentam novamente arquivos ausentes, em vez de reativar o modo de carros PS1. Em falha total dos GLBs, uma carroceria de emergência permanece possível para não deixar o veículo invisível e sem referência para direção.
- Física, colisões, IA, missões, garagens e saves mantêm seus contratos. A limusine adapta visualmente o GLB local ao comprimento do colisor existente; será necessário fornecer um GLB próprio para ter geometria exclusiva de limusine.
- Validação automática E2 **aprovada**: 965/965 testes em Node 22 e Node 24 no [workflow 41452339317](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41452339317), e regressão física de Chicago aprovada no [41452339325](https://github.com/jogoiarexx-blip/Driver-2-Three-js/actions/runs/41452339325). Inspeção de frota completa no navegador e Android/FPS/memória **ainda não certificados**.

## Executar

Abra a página publicada em **https://jogoiarexx-blip.github.io/Driver-2-Three-js/**.

Para publicar pelo GitHub Pages, em **Settings > Pages**, selecione **Deploy from a branch**, **main**, pasta **/(root)**. A página inicial é `index.html`. Caso a configuração de Pages use Actions, o mesmo conteúdo estático deve ser implantado como artefato.

Para desenvolvimento local, utilize um servidor HTTP (ex.: `python -m http.server 8000` na raiz do projeto) e abra `http://localhost:8000/`.

## Estrutura de arquivos

- `index.html` — interface, HUD e scripts carregados em sequência
- `css/styles.css` — estilos do jogo
- `js/data/vfs-manifest.js` — catálogo virtual apresentado na interface original
- `js/data/city-presets.js` — configurações de Chicago, Havana, Las Vegas e Rio
- `js/audio/retro-synth-audio.js` — áudio sintetizado
- `js/render/ps1-texture-factory.js` — texturas procedurais
- `js/render/effects-manager.js` — partículas e efeitos visuais
- `js/entities/tanner-controller.js` — controle do personagem
- `js/entities/pedestrians-roadblocks.js` — pedestres e bloqueios
- `js/vehicles/driver-vehicle.js` — veículos e física
- `js/world/city-builder.js` — construção das cidades
- `js/engine/driver2-game-engine.js` — lógica do jogo e inicialização
- `driver_2_three_js_open_world_clone.html` — redirecionamento de compatibilidade para links antigos

## Notas técnicas

Os scripts do jogo são **scripts JavaScript clássicos**, não módulos ES, carregados na ordem definida no final do HTML. Isso preserva as dependências e os identificadores compartilhados da versão de arquivo único sem mudar as regras do jogo.

Todos os arquivos internos usam caminhos relativos `./`, compatíveis com a subpasta `/Driver-2-Three-js/` do GitHub Pages. As bibliotecas externas (Tailwind, Three.js, GLTFLoader e fontes) ainda precisam de conexão à internet. O catálogo `VFS_MODULES` apresentado dentro do jogo é apenas um recurso da interface original e não representa automaticamente os arquivos reais do repositório.

O arquivo HTML antigo redireciona para `index.html`. A refatoração preserva a lógica JavaScript original; melhorias futuras podem ser implementadas por subsistema.

## Melhorias inspiradas no Driver 2

- Direção esquerda/direita corrigida para o referencial do mundo, volante com suavização e esterço reduzido em velocidades altas.
- Colisões entre carros usam velocidade de aproximação real, inclusive nas batidas frontais, com intervalo anti-dano repetitivo.
- Histórico: a frota usava Kenney Car Kit via CDN. A revisão R65 troca essa operação automática por GLBs locais; **M** tenta novamente modelos não carregados.
- Ônibus e limusine continuam com os modelos originais, já que o pack selecionado não possui substitutos equivalentes.
- A funcionalidade de importação manual de GLB é preservada e tem prioridade sobre o pack automático.

Veja [ASSETS-CREDITS.md](ASSETS-CREDITS.md) para fonte, versão e licença de cada família de recursos. Sem internet, o jogo continua funcionando com malhas procedurais se o navegador já tiver carregado Three.js/Tailwind. O próprio Three.js ainda depende de CDN.

## Atualização — trânsito, cenários e celular
- IA por cruzamentos em `js/traffic/traffic-ai.js`: faixas, conversões, limite de velocidade, freada por obstáculos e perseguição policial sem atravessar prédios.
- Semáforos animados com ciclos de 24 segundos, respeitados pelos carros civis.
- O carro secreto fica estacionado; as viaturas e o tráfego civil partem de vias válidas.
- Placas 3D CC0 opcionais da Kenney e fallback para renderização procedural.
- Controles móveis com Pointer Events, cancelamento e liberação após perda de foco.
- `js/engine/gpu-resources.js`: descarte dos recursos gráficos de veículos e pedestres recriados, preservando os GLBs compartilhados em cache.

## Revisão de bairros e bloqueios (outubro/2026)

- `js/world/urban-districts.js`: alturas estáveis por cidade, variação de placas/fachadas/terraços e três lotes instanciados para os edifícios.
- Quatro paletas arquitetônicas distintas para Chicago, Havana, Las Vegas e Rio; o mapa de ruas existente foi preservado.
- Reutilização de texturas por paleta ao reconstruir as cidades, evitando a geração de uma textura nova para cada prédio.
- `js/police/roadblock-director.js`: durante perseguições com delito alto, barreiras são posicionadas adiante na malha de vias, com cooldown, distância mínima e remoção quando o perigo acaba.
- `js/entities/pedestrians-roadblocks.js`: barricadas dinâmicas têm metadados próprios e são removidas sem afetar o modo Fura-Bloqueios.
- Testes locais: `node --test tests/evolution.test.cjs`. O workflow `qa.yml` executa os mesmos testes nas alterações do repositório.

Observação: os testes de lógica não substituem uma sessão real de navegador para confirmar a aparência de materiais, partículas e performance em aparelhos diferentes.

## Revisão de física, câmera e checkpoints

- `js/physics/arcade-dynamics.js`: direção e transferência de peso recalibradas, resistência progressiva, freio/ré e colisões com impulso proporcional à massa de sedãs, ônibus, caminhões e limusines.
- `js/vehicles/driver-vehicle.js`: deslizamento junto às paredes quando houver um eixo livre; dano de parede com cooldown para evitar contagem a cada frame.
- `js/render/driver-camera-rig.js`: câmera de perseguição amortecida, campo de visão ajustado à velocidade, vista pelo capô e checagem simples de obstáculos atrás do veículo.
- `js/gameplay/checkpoint-route.js`: missões **Rota de Fuga**, **Trailblazer** e **GP Secreto** exigem passar pelos portões em sequência; apenas o próximo aparece no cenário e radar.
- `tests/driving-camera.test.cjs`: 12 testes de regressão, executados junto à suíte anterior por GitHub Actions.

**Compatibilidade:** GitHub Pages estático, scripts clássicos e assets CC0 opcionais mantidos. A verificação automática testa lógica; a qualidade visual e a física final ainda requerem partidas manuais reais em desktop/celular.

## Revisão: Veículos e Missão 7 — 2026-10-26

- `js/render/vehicle-visuals.js`: faróis e lanternas de freio funcionais sem luzes dinâmicas pesadas; carroceria e rodas com microanimações de suspensão.
- `js/vehicles/driver-vehicle.js`: grupo de iluminação persistente ao substituir carro procedural por GLB Kenney ou GLB manual. A importação de um segundo GLB personalizado também funciona sem ser sobrescrita pelo carregamento automático.
- Controle **L / 💡 ON-OFF** para ligar e desligar os faróis (também utilizável no celular).
- Clima noturno/chuvoso acende automaticamente os faróis dos veículos recém-criados e presentes.
- `js/traffic/traffic-ai.js`: velocidade recalculada de acordo com a intensidade da curva, desaceleração na aproximação de cruzamentos e três veículos civis adicionais.
- **Missão 7 — Dossiês do Cartel**: reúna três provas na sequência, despiste a polícia até delito abaixo de 25 e entre **a pé** no esconderijo antes do tempo terminar.
- `tests/vehicle-and-mission.test.cjs`: 10 testes automatizados de iluminação, suspensão, curvas e sequência de missão, adicionados à suíte GitHub Actions.

Os arquivos JavaScript são scripts clássicos e continuam compatíveis com GitHub Pages sem bundler. Assets Kenney continuam opcionais, com fallback procedural.

## Atualização: danos visuais, perseguição em formação e ruas — REV atual

- `js/render/vehicle-damage-fx.js`: marcas de colisão em quatro níveis (20%, 38%, 64%, 85%) com arranhões, chapas amassadas, vidro trincado e capô desencaixado. O mesmo conjunto decorativo permanece sobre o GLB ao trocar de modelo.
- `js/police/pursuit-tactics.js`: quatro viaturas podem exercer os papéis de perseguidor, flanqueador direito, flanqueador esquerdo e interceptador mais à frente. Caso o ponto de interceptação atravesse edifícios, a IA continua usando ruas e alvos seguros.
- `js/world/street-furniture.js`: 500 faixas curtas de travessia, 50 postes e 50 luminárias em **3 lotes instanciados**, sem criar luzes WebGL adicionais.
- `tests/damage-police-streets.test.cjs`: 10 verificações reproduzíveis integradas ao GitHub Actions, além das 31 verificações anteriores. Os testes que isolam a IA e os veículos agora carregam suas dependências explicitamente.
- A simulação física, as missões já existentes, as opções PS1/GLB e o deploy estático foram preservados.

**Validação:** GitHub Actions certifica sintaxe/algoritmos, mas não comprova uma partida completa nem substitui testes visuais em navegador desktop e smartphone.

## Revisão — colisões inteligentes e Missão 8 (outubro/2026)

- `js/physics/vehicle-collisions.js`: separação entre carrocerias ponderada pela massa, com verificação das caixas de colisão dos prédios; dano por par com intervalo de 480 ms e prevenção de travamento quando os centros coincidem.
- `js/engine/driver2-game-engine.js`: polícia não aumenta automaticamente o delito do jogador ao bater nele; somente aproximação ativa do jogador contabiliza infração ao atingir uma viatura. A colisão preserva o sistema de lataria danificada.
- `js/gameplay/pursuit-chapter.js`: **Missão 8: Cerco à Meia-Noite**, com três atos (24 segundos de sobrevivência à perseguição, três portões de fuga ordenados e chegada a pé ao esconderijo com delito abaixo de 35%). Uma tomada aérea curta abre a sequência sem interromper os controles.
- `tests/pursuit-and-collisions.test.cjs`: 15 testes reprodutíveis para impactos, limites de edifícios, justiça nas multas, mudanças de fase, ordens de checkpoints e ligações do HTML.

Execute localmente: `node --test tests/*.test.cjs`. Os testes de lógica não substituem partidas completas no navegador nem validam fidelidade ao Driver 2 original.


## Revisão — bloqueios inteligentes, impactos e HUD compacto

- \`js/police/roadblock-director.js\`: valida vagas livres antes de instalar barricadas, não instala bloqueios atrás do carro e oferece distância/estado para o aviso do HUD; desativa barreiras quando Tanner abandona o veículo.
- \`js/entities/pedestrians-roadblocks.js\`: bloqueio dinâmico aguarda 1,25 segundo de montagem com balizas piscantes. Apenas o carro conduzido pelo jogador destrói as barreiras; os policiais não podem furar os próprios bloqueios nem concluir a missão por Tanner.
- Colidir com barricadas agora causa leve dano físico, desaceleração, faíscas e retorno visual.
- \`js/render/impact-feedback.js\`: tremor de câmera e flash temporário após colisões, com intensidade amortecida e respeito a "movimento reduzido".
- \`js/render/effects-manager.js\`: **pool fixo de 22 faíscas** reutilizáveis, sem alocar geometrias a cada batida.
- HUD móvel: objetivos resumidos em duas linhas com botão de expansão; cidades/clima recolhíveis, progresso dos atos e aviso de bloqueio à frente. Os controles para dirigir continuam visíveis.
- \`tests/roadblock-feedback-mobile.test.cjs\`: 15 testes reproduzíveis para bloqueios, simulação de armar/destruir, feedback, pool de faíscas e estrutura da interface.

Os testes Node exercitam lógica e não substituem testes de partida/colisões em um navegador real.

- Carros civis e viaturas agora freiam antes de barricadas intactas; quando as barreiras são destruídas, a perseguição pode continuar. Dois testes adicionais cobrem essa navegação.


## Revisão — agentes nos bloqueios, busca policial e danos fortes

- Duas figuras policiais low-poly passam a sinalizar no acostamento de cada bloqueio dinâmico. Animações de braço e recuo em aproximação, sem criar física ou luzes adicionais. Os atores são destruídos junto com o bloqueio e não aparecem no modo Fura-Bloqueios.
- A IA policial deixa de receber posição exata continuamente atrás dos edifícios. Guarda o último avistamento durante alguns segundos e recebe coordenadas aproximadas por rádio com intervalos. Viaturas retomam a busca pela malha de ruas, preservando a formação das quatro viaturas.
- Dano visual avançado: para-choque amassado a partir de 72%, motor superaquecido com brilho de material a partir de 85%. Fumaça do motor passa a usar probabilidade proporcional ao delta de tempo, preservando comportamento em 30/60 FPS.
- Testes adicionais verificam posicionamento/recuo dos policiais, limpeza de atores, memória policial, expiração de rádio e efeitos de danos críticos. Permanecem preservadas as missões e opções de carro PS1 ou GLB.

O GitHub Actions avalia testes lógicos de Node; a validação visual completa em navegador real continua sendo uma etapa separada.

## Revisão — batidas direcionais e manobras policiais em perseguições

- Danos em quatro zonas independentes (frontal, traseira, esquerda e direita) calculados pela direção do contato no referencial do veículo, acumulados até 100 por zona. Batidas em paredes também são classificadas.
- Nova geometria low-poly de porta e para-choque danificados é ligada apenas na área afetada; os efeitos funcionam igualmente no modelo procedural e no GLB porque permanecem no grupo visual do veículo.
- Manobras de flanqueamento e interceptação estão habilitadas somente para viaturas com visão direta, felony alto, velocidade suficiente e trajetória sem prédios. Não há teletransporte; a IA escolhe pontos adiante e freia antecipadamente durante um corte de caminho.
- Adicionados 18 testes de regressão para lados do contato, veículos rotacionados, ré, acúmulo de danos, visibilidade e táticas. A validação automatizada não é equivalente a uma partida completa no navegador.

## Expansão urbana, interiores, casa e salvamento (outubro/2026)

- Grade ampliada de **5×5 para 9×9 quarteirões** (81 posições-base); asfalto, sinalização, trânsito, limites do mapa e canal acompanham a expansão. Geometrias instanciadas continuam em poucos lotes. As dimensões representam uma expansão procedural inspirada nas cidades do Driver 2, **não um mapa idêntico/extraído da versão PS1**.
- Melhorias de ambientação para Chicago (estádio e píer), Havana (capitólio e praça), Las Vegas (hotéis de neon) e Rio (praça e mercado), usando geometria low-poly original.
- A **casa de Tanner** (sudoeste, entrada verde) e um **depósito** (x=200,z=-200, porta azul) permitem entrar a pé usando **E/Enter**, explorar salas 3D e sair pela porta. Na casa, aproxime-se da **mesa verde** e use **F/E** ou botão **SALVAR**.
- Save real em `localStorage`, com versão e validação: cidade, clima, missão, checkpoints, estado do carro/danos, Tanner, garagem secreta e histórico de missões concluídas. O botão **CARREGAR** fica no menu de missões. O save fica neste navegador/origem e pode se perder caso os dados do navegador sejam apagados.
- Modo história Chicago: **Surveillance Tip Off** (ir ao carro de Jones e entrar nele) e **Chase the Witness** (acompanhar sedã azul em vez de destruí-lo). Os objetivos seguem a estrutura das duas primeiras missões, mas percurso, tempo e posicionamento são adaptações. As restantes missões originais ainda não foram reconstruídas.
- Testes automatizados em `tests/city-home-save.test.cjs` verificam persistência, erro de armazenamento, cidades, zonas caminháveis, interfaces e progressão.

**Limitação:** ainda é necessário validar uma partida visual completa no browser, testar o save entre sessões reais e conferir desempenho em celulares com pouca memória. O navegador deve permitir armazenamento local.

### Navegação no mundo ampliado

- Use **MAPA GERAL** ou tecla **G** para reduzir o zoom do radar e encontrar pontos mais distantes. Dentro de um prédio, o minimapa mostra um esquema do cômodo, com mesa e saída.
- A polícia reconhece os limites da nova área urbana ao calcular interceptações.
- Estilos e nomes de locais clássicos servem de referência, mas o traçado das ruas e a sequência da história ainda não são reproduções 1:1 do PS1.

## Chicago 03 — Train Pursuit (trem elevado e estação)

- Nova missão de história, com 120 s de limite, baseada em **Train Pursuit**, a terceira missão de Driver 2. Siga o trem e não fique mais de 132 metros distante por mais de 6 segundos. Na estação, saia do carro e suba pela **rampa cinza à esquerda dos trilhos**; a chegada só conta quando Tanner alcança a plataforma elevada a pé.
- Trem low-poly original de três carros, janelas, rodas e faróis. Linha elevada atravessa Chicago, incluindo a região do canal; utiliza instancing para dormentes e pilares. A estação tem rampa caminhável a 11,3 metros de altitude, e recebe indicação no radar.
- O estado do trem (posição, chegada, tempo e perda de contato) faz parte do save doméstico em localStorage.
- O percurso é **uma adaptação retificada do traçado original do PS1**, ainda sem o circuito com bifurcações real. A missão ainda não é um port fiel 1:1 de Driver 2; os modelos são criações leves compatíveis com Three.js r128.
- Execute testes: `node --test tests/*.test.cjs`. Um teste automatizado da física do trem e da rampa não substitui uma partida manual e inspeção do WebGL no browser.

## Chicago 04 — Tailing the Drop (outubro/2026)

- A quarta missão clássica agora está no menu Chicago: seguir discretamente o sedã vermelho do brasileiro até o depósito, **sem bater no alvo**. Seu objetivo é manter a distância na **barra de proximidade** (zona verde), evitando aproximação excessiva e perda do alvo.
- Suspeita cresce quando Tanner fica a menos de 18 unidades e se reduz quando volta à faixa segura; distância superior a 100 unidades eleva o risco de perder o contato. Distâncias, tempo e percurso são ajustes de jogabilidade, não os valores exatos do PS1.
- O suspeito usa **sete trechos pré-definidos**, velocidade e curvas físicas e respeita os semáforos. Não recebe a posição do jogador como destino. A chegada ao depósito conclui a missão se a vigilância permaneceu discreta. O radar existente indica o alvo vermelho.
- A cidade de Chicago ganhou **lanchonete retrô** (-200,-200) e **oficina** (120,-280) com portas verdes acessíveis a pé, cômodos decorados, mobília low-poly e saída para a rua. A casa e seu salvamento permanecem independentes.
- Save doméstico guarda também checkpoint do sedã, suspeita, distância perdida e tempo de seguimento. Coordenadas de salas ampliadas são suportadas.
- `tests/tailing-drop.test.cjs` prova a lógica furtiva, persistência, semáforos e uma simulação completa do sedã pela malha da cidade sem colisões de edifícios.
- **Ainda não é uma reconstrução exata** da missão PS1: o trajeto e os valores de tolerância foram adaptados à malha procedural. Os testes são lógicos/headless, não uma sessão jogada visualmente no navegador.

## Chicago 05 — Escape to the Safe House (revisão outubro de 2026)

- Missão da campanha original: comece cercado pela polícia (delito 92%), perca contato visual e dirija até o marcador da casa segura no sudoeste. Uma volta à casa a pé também é aceita, mas não é obrigatório coletar checkpoints artificiais. A missão se conclui ao parar o carro dentro do alcance do marcador após despistar a polícia, ou entrar em casa depois da fuga.
- Lógica de fuga: um policial precisa estar dentro de 95 unidades **e ter linha de visão** para manter contato; o delito deve ficar abaixo de 32%, com 5,5 segundos sem observação. O retorno de uma viatura à linha de visão interrompe o progresso. Esses limiares foram adaptados para o mapa procedural, não extraídos do PS1.
- Frota reposicionada no começo para uma perseguição imediata em Chicago. O diretor de bloqueios existente continua ativo; o bairro da casa segura e sua entrada são reutilizados.
- HUD central indica fase, distância até a casa, delito e tempo sem contato. A garagem, interiores, salvamento na mesa verde, mapa geral e anteriores missões permanecem disponíveis.
- O progresso da fase de fuga é guardado no `localStorage` pelo sistema de save da casa. `tests/chicago-safehouse.test.cjs` testa perseguição, visibilidade, vitória/derrota, carregamento, integração e interfaces.

**Diferenças em relação ao Driver 2 do PS1:** geometria urbana, patrulha, perseguição e tempos são recriações próprias, ainda sem garantia de equivalência 1:1. Os testes Node validam regras e estruturas, mas não substituem jogar a missão inteira em navegador real.


## Chicago 06 — Chase the Intruder

A missão segue a sequência da história de Driver 2 (PS1), mas adapta ruas, tempos e
pátio ao nosso mapa 9×9. Tanner começa no beco próximo à casa, entra no esportivo
preto usando E e segue o carro cinza do invasor pelas avenidas. Se ficar a mais
de 150 unidades por seis segundos, perde a perseguição. Chegando ao depósito,
deve parar junto do carro fugitivo; uma van amarela fecha a saída, e a missão
termina após uma breve cena. A rota do carro foi simulada com a física do projeto
sem atravessar edifícios nem cruzar o canal fora da ponte. O pátio ganhou
asfalto próprio, contêineres, grades e iluminação leve.

O estado da perseguição e os seus checkpoints de rota entram no save da casa de
Tanner. Testes: `node --test tests/*.test.cjs`, incluindo
`tests/chicago-intruder.test.cjs`. A rota e a sequência são aproximações próprias;
não há ainda validação completa em navegador/WebGL ou fidelidade de mapa 1:1.

## Chicago 07 — Caine's Compound

- Depois de alcançar o invasor, Tanner começa dentro do depósito e sai pela
porta usando E. Um carro amarelo espera do lado de fora; entre nele para fugir.
- Duas vans inimigas surgem no complexo e tentam perseguir Tanner pelo tráfego
já existente. Evite a colisão e alcance a ponte ao centro do mapa.
- Ao se aproximar da ponte levadiça, uma contagem de **19 segundos** é ativada.
A travessia leva até o arco verde na margem norte. Se o prazo acabar,
a cancela aparece e a travessia passa a bloquear fisicamente o carro.
- O depósito recebeu muros de concreto, grades, contêineres e marcação verde
de saída, sem bloquear a porta de entrada ou o carro estacionado.
- Save doméstico inclui fase, vans, ponte e tempo restante. Alterar missões
reinicia os obstáculos exclusivos desta campanha.
- A geometria e a rota são adaptações originais de Chicago, **não uma extração
do mapa do PS1**. Testes em `tests/chicago-caine.test.cjs` verificam fases,
contagem, travessia e colisões. Uma partida manual completa no navegador ainda
deve ser validada.


## Chicago 08 — Leaving Chicago (encerramento do capítulo)

- Missão baseada no objetivo original **Get to the train**, duração de **3:30**,
com chuva noturna e carros da máfia brasileira atacando Tanner durante a viagem.
O jogador sai de Wicker Park (ponto -240,160) e segue até a estação Randolph
(próxima a x=0,z=-240), onde encontra Jones e encerra o capítulo.
- IA de máfia persegue sem sirene e não depende de nível de delito. São três
carros específicos, criados apenas nessa missão. Um ator low-poly representa
Tobias Jones na calçada e um marcador verde sinaliza o local do encontro.
- É preciso chegar dirigindo e **parar** no marcador da estação para concluir.
Ao vencer, o botão **SEGUIR PARA HAVANA** troca para a cidade de Havana em
passeio livre. A missão Havana 09 ainda será construída.
- Progressão, estado do encontro e capítulo concluído são reconhecidos pelo
save da casa. O save continua no mesmo navegador/origem e requer interação
com a mesa verde; não é feito automaticamente.
- Testes específicos em `tests/chicago-leaving.test.cjs` cobrem cronômetro,
reunião, derrota, progressão para Havana, trânsito da máfia e uma simulação
do trajeto com física e colisões até a estação.

**Limites:** mapa e percurso são originais/adaptados e não cópia do traçado
PS1. A IA e a física são testadas de forma automatizada, mas a partida completa
em WebGL e o desempenho em aparelhos móveis exigem validação no navegador.

## Checkpoint de capítulo e dirigibilidade com chuva (outubro/2026)

- A vitória real de **Leaving Chicago** grava um checkpoint de desbloqueio
  independente do save manual da casa. Ao recarregar a página, **CONTINUAR
  CAPÍTULO 2 • HAVANA** aparece no menu de missões. Não é preciso voltar à
  casa em Chicago depois de vencer a etapa 08.
- Saves manuais antigos que já possuíam `story_leaving` concluída podem
  recuperar automaticamente esse desbloqueio. O conteúdo do save da casa
  não é modificado pelo checkpoint separado.
- Havana abre com a introdução ao capítulo 2 em passeio livre. A missão
  **Follow Up the Lead (09)** permanece pendente de implementação, de modo
  que não se confunda a mudança de cenário com uma missão jogável.
- Na chuva, os veículos têm menor aderência lateral e demoram mais para
  estabilizar derrapagens. Física seca permanece inalterada.
- O novo arquivo `js/gameplay/chapter-progress.js` e os testes
  `tests/chicago-chapters.test.cjs` mantêm o sistema modular e compatível
  com GitHub Pages; sem dependências adicionais.


## Menu principal e carregamento real de cidades (REV menu/loading — outubro/2026)

- O jogo abre no **menu principal** sem iniciar a simulação WebGL. Modos:
  **Undercover**, **Take a Ride**, **Load Game**, **Driving Games** e **Options**.
  Take a Ride permite selecionar Chicago, Havana, Las Vegas ou Rio.
  Esc ou o botão **MENU** abre o menu durante a partida e pausa a simulação.
- O novo loader mostra **progresso das operações executadas**, não uma barra
  com tempo aleatório: inicialização da cena, construção em 12 fases da cidade
  (infraestrutura + canal + nove fileiras de quarteirões + interiores),
  preparação da frota, carregamento opcional real de GLB com `GLTFLoader` e
  `renderer.compile`/render para pré-aquecer os materiais/shaders.
- O mapa é criado em etapas com `requestAnimationFrame` entre fileiras.
  Isso permite atualizar a barra e reduz períodos longos de interface sem
  resposta. As telas de cidade continuam procedurais, sem baixar 4 mapas do
  PlayStation e sem criar cópias simultâneas das quatro cidades na memória.
- Os assets externos Kenney CC0 não são obrigatórios. Cada modelo recebe até
  **4,5 segundos** nesta etapa: caso não carregue, fica a malha low-poly
  procedural existente e a tela informa o fallback. O cache dos modelos
  continua podendo completar o download posteriormente.
- A transição Chicago → Havana e os botões de mudança de cidade no HUD usam
  o loader progressivo. O carregamento da partida também pode reconstruir a
  cidade salva sem bloquear a interface por uma operação única.
- Opções do menu: modelos 3D CC0, efeito visual PS1 e redução das animações
  da interface. Preferências ficam no armazenamento local, separadas do save.
- Novos módulos: `js/ui/driver-load-scheduler.js` e
  `js/ui/driver-boot-flow.js`. Testes: `tests/menu-loading.test.cjs`.
  Sem bundler; compatível com hospedagem estática GitHub Pages.

**Limitações:** o loader não mostra percentuais de bytes para downloads de GLB:
sua etapa conta arquivos realmente resolvidos pelo carregador (ou que
esgotaram o prazo e receberam fallback), e a geração procedural é medida por
lotes concluídos. Não prepara antecipadamente **as quatro cidades completas**,
pois isso repetiria consumo de CPU e GPU sem necessidade; constrói a cidade
selecionada e reutiliza o cache de modelos compartilháveis. Falta validar
visualmente o menu/tempo de carregamento nos diferentes navegadores.


## Streaming de detalhe por bairros e LOD (outubro/2026)

- Chicago, Havana, Las Vegas e Rio passam a dividir os edifícios residenciais
  em **células de 160 × 160 unidades**. A versão distante conserva a silhueta,
  em lotes `THREE.InstancedMesh` com cores sólidas por fachada.
- Ao se aproximar, o jogo cria *sob demanda* os prédios texturizados (agrupados
  por paleta) e as três camadas de detalhes de arquitetura. Os detalhes são
  mantidos em cache no bairro durante a partida e apenas alternam visibilidade
  depois disso, eliminando reconstruções repetidas.
- A mudança entre versões leve e detalhada tem **histerese**, com limites
  independentes para entrar/sair, e orçamento padrão de **2 bairros por ciclo
  de atualização** (aproximadamente a cada 140 ms). Isso reduz os estouros
  de trabalho por quadro e evita oscilações visuais nas transições.
- Calçadas agora são um único lote instanciado, em vez de várias malhas
  individuais. Os prédios próximos também são instanciados por material.
- **Colisão e missões não mudam**: caixas de bloqueio ficam no construtor da
  cidade, não nos componentes gráficos LOD. Estruturas especiais (ponte,
  estação de Chicago, interiores/casa, garagem, depósitos e monumentos)
  continuam visíveis e operantes.
- O carregamento inicial prepara os bairros próximos **antes** da compilação
  dos shaders e da primeira imagem jogável. Um indicador de bairros
  carregados aparece na aba de arquitetura/assets, sem acrescentar ruído ao HUD.
- Novo módulo isolado `js/world/district-lod.js`. Verificações de
  carregamento, orçamento por frame, histerese, falha de GPU e geometria
  instanciada em `tests/district-streaming.test.cjs`.

**Limites e próximos passos:** esta revisão faz streaming de *detalhe de
renderização*, não download incremental de quatro mapas nem descarte total dos
dados de um bairro visitado. As colisões e metadados são construídos uma vez
por cidade para assegurar jogabilidade consistente. Texturas reutilizadas
continuam em cache até trocar de cidade. O ganho efetivo de FPS/draw calls
precisa de medição em navegador/placa de vídeo real; as provas automatizadas
validam a lógica de LOD, não um benchmark WebGL completo.


## Havana 09 — Follow Up the Lead (campanha do capítulo 2)

- A opção **SEGUIR PARA HAVANA** após Chicago 08 abre o *loading real*
  de Havana e inicia a primeira missão jogável do capítulo 2.
  O botão **HAVANA 09 — FOLLOW UP THE LEAD** também aparece na Central de
  Modos após a liberação da campanha. O passeio livre nas quatro cidades
  continua independente da progressão narrativa.
- Um intermediário dirige um **sedã verde** pelas ruas de Havana
  num percurso próprio, ligando avenidas, canal/ponte e a região dos cais.
  O carro é controlado pela física/IA já existente, usando uma rota
  `scriptedDrive` de 12 pontos. Não é uma extração dos dados do jogo PS1.
- **Objetivo:** segui-lo discretamente entre 16 e 125 metros e confirmar
  o ponto de encontro. O jogador falha se perder contato por tempo
  prolongado, permanecer perto demais, destruir o veículo suspeito ou
  esgotar o cronômetro. Choques contra o alvo aumentam o alerta.
- O HUD mostra a distância, o alerta do suspeito, a margem para perda de
  contato e o avanço da rota. O radar destaca o alvo em amarelo e o
  destino em verde, sem interferir nas missões anteriores.
- A vitória em Havana 09 grava um checkpoint de capítulo separado
  (`driver2-three-chapter-v1`, compatível com registros anteriores).
  O save manual da casa também aceita `story_havana_lead`, incluindo
  índice do percurso e contadores do diretor. Saves anteriores continuam
  válidos e não são sobrescritos pela conquista.
- Arquivos principais: `js/gameplay/havana-lead.js`,
  `js/engine/driver2-game-engine.js`,
  `js/gameplay/chapter-progress.js`, `js/gameplay/home-save.js`,
  `index.html`. Testes de regressão: `tests/havana-lead.test.cjs`.

**Limites:** cenário e missão são uma adaptação do projeto e não
reproduzem o mapa/cinemáticas/dados do Driver 2 original. Testes lógicos
verificam timers, estados, persistência e progressão de rota; teste
visual e jogabilidade prolongada em navegador real permanecem pendentes.


## Direção, pintura GLB e colisões — atualização outubro/2026

- **A e D do jogador invertidos em relação ao comportamento anterior**
  conforme solicitado, sem trocar os sinais usados internamente pela IA de
  tráfego: os veículos automáticos continuam seguindo suas rotas normalmente.
- **Curvas rápidas:** um `fastCorner` na física ativa a derrapagem e o áudio
  de pneu mesmo sem acionar SHIFT. Fumaça com malha arredondada, marcas no
  asfalto e emissões reguladas para não depender de 30/60 FPS. As partículas
  liberam o material GPU ao desaparecer.
- **Mais destruição no cenário:** caixas de madeira nos cantos de alguns
  quarteirões, fragmentos lançados com impulso, tempo de vida limitado,
  redução moderada de velocidade e dano no carro. Também afeta cones e
  latas de lixo atingidos com força suficiente. Detecção contínua aproximada
  de colisão usando segmento entre posição anterior/atual para evitar que um
  veículo rápido atravesse o objeto em um único quadro.
- **Carro fornecido pelo usuário:** loader específico para
  `assets/vehicles/carro_driver2_otimizado.glb` com correção de orientação
  X→Z, escala proporcional ao chassi, carros com pintura variável, shader
  aplicado ao atlas verde-oliva com tentativa de preservar pneus, vidros e
  lanternas. Utiliza a mesma geometria/textura e clona somente materiais.
  O carro é usado prioritariamente nos veículos comuns estilo *muscle*
  (incluindo o jogador), sem substituir polícia, veículos pesados e alvos.
- O menu e HUD possuem botão **Importar meu carro GLB** e seletor de
  **cor da carroceria de Tanner**. Arquivos escolhidos são importados por
  `GLTFLoader.parse` e guardados em IndexedDB quando disponível; o
  armazenamento do navegador pode não persistir em navegação privada.
  Modelo inválido ou indisponível mantém a carroceria alternativa.
- O GLB binário original acompanha um pacote ZIP separado para colocação
  no caminho esperado do projeto. **O commit de código por si só não contém
  o arquivo GLB:** a API de escrita GitHub disponível no ambiente não recebe
  diretamente o arquivo binário do upload local. Para distribuição automática
  a qualquer visitante do GitHub Pages, faça commit de
  `assets/vehicles/carro_driver2_otimizado.glb` no repositório. Na ausência
  desse arquivo, o botão de importação local já permite usar o modelo na sua
  sessão e salva uma cópia no navegador (quando permitido).
- Testes: `tests/driver-custom-car-and-destruction.test.cjs`. A suíte Node
  testa sinais de direção, fumaça, colisões varridas e integração de arquivos.
  Não substitui validação visual no browser.


## Postes, cercas e deformação direcional (revisão subsequente)

- Postes de iluminação continuam agrupados em `InstancedMesh` para baixo
  custo gráfico, mas cada posição possui um registro de colisão independente.
  Em impacto suficientemente rápido o poste e a luminária daquela posição
  são ocultados por matriz da instância, sem esconder postes vizinhos.
  Uma geometria quebrada cai com fragmentos temporários.
- Cerca metálica curta junto a algumas calçadas, com rails/postes próprios.
  Pode quebrar ao bater; caixas e cones continuam destrutíveis.
- Detecção por segmento `(prevX, prevZ) -> (x, z)` aplicada também a
  postes/cercas, diminuindo atravessamentos em alta velocidade. O impacto
  reduz a velocidade, causa pequeno dano e registra o lado atingido.
  Objetos leves não se tornam paredes invisíveis permanentes.
- Partículas de fragmentos têm limite global por cidade (140) e tempo de
  vida. Ao trocar de cidade as instâncias, colisões e detritos são
  reinicializados pela rotina já existente. Não há peças caídas permanentes.
- A estrutura existente `VehicleDamageFX` reage agora **progressivamente**
  ao dano de frente, traseira, esquerda e direita: para-choques se deslocam/
  inclinam, painéis laterais se abrem e capô/porta-malas ficam desalinhados.
  As deformações gráficas não alteram o tamanho do collider, inclusive em
  modelos GLB. Danos salvos continuam usando `damageZones`.
- Efeitos de impacto (faíscas, áudio e tremor) são ligados ao carro
  controlado; colisões de NPCs ainda derrubam elementos do cenário, mas não
  penalizam o jogador por engano.
- Testes de regressão em `tests/street-destruction-damage.test.cjs`:
  instanciamento, ocultação individual, batidas rápidas/lentas, orçamento de
  detritos, danos por região e compatibilidade com a física existente.

**Não incluso:** destruição estrutural de prédios, deformação de vértices
internos do GLB ou persistência de cada poste quebrado ao sair da cidade.
A verificação de FPS/jogabilidade em navegador continua necessária.


## Colisões contínuas e peças soltas — próxima revisão

- **Carro × carro a alta velocidade:** o resolvedor agora calcula o
  primeiro contato entre os deslocamentos anteriores e atuais usando a
  posição relativa dos dois veículos (swept-circle). Isso impede alguns
  atravessamentos quando os centros se cruzam entre quadros. O sistema
  preserva a separação por massa, danos por região e cooldown anteriores.
- **Proteções:** sem colisões retroativas em teletransportes (mudanças de
  fase/cidade), trajetórias paralelas afastadas, carros em alturas diferentes
  ou recuo para dentro das paredes. Se faltam posições anteriores, continua
  usando o método discreto tradicional.
- **Peças soltas:** impactos suficientemente fortes fazem para-choques
  (dianteiro/traseiro) e painéis laterais desprenderem. Cada parte é ejetada
  uma única vez por região e carro; recebe velocidade, gravidade e quique.
  Até 40 fragmentos simultâneos, com material descartado ao expirar.
- **Carros procedurais:** o para-choque original é ocultado e sua peça
  destacada é criada no mundo. **GLB personalizado:** usa fragmentos
  simplificados com pintura semelhante; não remove malhas reais internas nem
  reescreve o atlas/texturas da carroceria importada. Marcadores de dano
  local continuam acompanhando o chassi sem alterar o collider.
- **Missões/salvamento:** saves antigos mantêm compatibilidade. Os novos
  campos `breakawayFlags` persistem quais regiões já perderam peças.
  Não há repetição infinita de detritos após carregar um save.
- **Integração:** paredes geram as peças no veículo; colisões entre carros
  propagam o impacto aos dois envolvidos, enquanto o som/HUD de Tanner
  continuam exclusivos do jogador.
- **Testes:** `tests/high-speed-breakaways.test.cjs` verifica
  atravessamentos, colisões legítimas, parede, teleporte, cooldown,
  peça única por região, limite de memória e salvamento.

Limitações: física simplificada por círculos, não há caixas orientadas
de colisão nem deformação de vértices de um GLB externo. Os testes de Node
não substituem validar carros atravessando cruzamentos no navegador.


## REV URBANA — auditoria de jogabilidade e persistência (27/10/2026)

### Correções implementadas
- **Curb alignment**: postes de iluminação, semáforos e sinalizações
  instalados a 16 unidades do eixo da rua (largura 12 + recuo 4).
  O canal tem tratamento próprio para não deixar postes na água. A
  especificação de eixos da cidade ficou isolada em
  `js/world/road-geometry.js`, incluindo validador de saídas de garagem.
- **Canal**: os muros visuais e seus colisores foram divididos em
  segmentos coincidentes. Aberturas reais nas coordenadas X
  `[-255,-225]` e `[225,255]` permitem queda no canal.
  Fora da ponte central, a água passa a ter profundidade lógica `-4`,
  sem barreiras invisíveis dentro do canal.
- **Rampa ferroviária de Chicago**: a função de altura suaviza a
  borda lateral e a física impede entrar por degraus impossíveis;
  transições subíveis seguem o contato com o solo sem gerar impulso
  `vy = diferença_de_altura × 18`. Gravidade, queda, aterrissagens e
  saltos em situações legítimas continuam previstos na física.
- **Água/recuperação**: veículos sem proteção na margem podem afundar,
  gerar respingos e retornar a uma posição seca anterior após a
  submersão. Não é um sistema completo de flutuação de carro/barco.
- **Casa e garagem**: estacionamento verde na casa de Tanner,
  armazenamento local independente e versionado de até 5 veículos,
  seletor de retirada, pintura e identidade mantidas. Saída ocupada
  bloqueia a retirada. Use `P` parado na vaga para guardar, `O` para
  abrir a lista, `T` para indicar a casa. A garagem completa está
  disponível em Chicago, e as outras cidades preservam passeio livre.
- **Navegação/missões**: ícones `⌂`, `P` e `!` no radar/mapa
  ampliado; marcadores 3D em calçadas para início de Chicago 01 e
  Havana 09, com `J` para ativar ao se aproximar. O status indica
  disponível/ativo/concluído conforme o progresso existente.
- **Persistência da campanha**: a garagem usa a chave separada
  `driver2-tanner-garage-v1`, sem regravar o save antigo da casa.

### Limitações e pendências
- O GLB **carro_driver2_otimizado.glb** foi analisado e validado como GLB
  2.0 (uma malha e uma textura JPEG). Seu caminho de carregamento é
  `assets/vehicles/carro_driver2_otimizado.glb`, com importação local
  e correção de rotação já existentes. O binário não faz parte do
  repositório GitHub: para que ele carregue automaticamente para
  *todos os visitantes*, é obrigatório colocar o arquivo nesta pasta
  e fazer commit pelo GitHub. Alternativamente, use o botão Importar
  GLB dentro do jogo, com armazenamento local IndexedDB quando disponível.
- A garagem registra preferência por GLB, mas se o arquivo não estiver
  disponível ela mantém o carro alternativo; não salva malhas de
  terceiros no `localStorage`.
- Nenhuma cidade é uma reprodução geométrica 1:1 do mapa PS1. A
  arquitetura e pontos de referência procedurais continuam em evolução.
- Marcadores completos e transições automáticas das missões além de
  Chicago 01 / Havana 09 ainda precisam de implementação adicional.
- Testes de Node usam réplicas matemáticas/objetos Three.js simulados;
  NÃO equivalem a dirigir 30 minutos em navegador real.

### Entrega ZIP
- O GitHub oferece o **Source code (ZIP)** diretamente do branch
  `main`. O workflow `deliverable-package.yml` também publica o
  pacote da fonte como artefato para cada revisão.
- Para ter o modelo GLB no ZIP final, inclua
  `assets/vehicles/carro_driver2_otimizado.glb` antes de empacotar.
  Sem esse binário, o importador local continua sendo a opção.


## Revisão GLB publicado — carregamento robusto (27/10/2026)

O arquivo `assets/vehicles/carro_driver2_otimizado.glb` **agora faz
parte do repositório**, adicionado pelo usuário no commit `1744a9f`
(1.592.952 bytes; SHA-256
`b692342cd53f519fe39c48c24e62f9f9ef6d9aa65e2be02884aaa50a9e80ae4f`).

### O que mudou

- O carregador prioriza **o GLB publicado no GitHub Pages** em vez de
  antigas versões do carro importadas para IndexedDB. Caso o site não
  consiga baixar o arquivo, tenta o modelo armazenado localmente.
- Uma nova importação manual ainda tem prioridade imediata na sessão,
  aplicando o novo arquivo aos veículos já personalizados sem criar
  sobreposição de dois modelos.
- Erros de download não deixam uma `Promise(null)` permanente: um
  carregamento posterior pode recuperar o GLB.
- O boot espera até 6,5 s pelo GLB principal, aplicando modelo e
  pintura **antes** de preparar shaders. Modelos CC0 auxiliares ainda
  possuem fallback sem impedir a partida.
- O substituidor retorna sucesso/falha de maneira explícita e somente
  marca o veículo como customizado quando o modelo foi aceito.
- Marcadores das missões Chicago 01 e Havana 09 deslocados para as
  calçadas em `(-64,-144)` e `(16,-224)`, fora das faixas de direção.
- Novos testes automáticos verificam o GLB **real do repositório**
  (bytes, glTF 2, textura, dimensões e SHA-256), prioridade de fonte,
  orientação do carro, reimportação, fallback offline e retry.

### Ainda não certificado

Os testes em Node e o deploy do Pages não equivalem a completar uma
missão dirigindo no navegador. A malha GLB precisa de inspeção visual
de alinhamento das rodas, textura e FPS em uma sessão longa.
A versão nova não altera a campanha, os saves de Tanner ou o
conjunto de colisores de prédios. O modelo em si é compartilhado;
sua pintura é individual por veículo.


## REV colisores orientados + diagnóstico das rodas GLB (27/10/2026)

Esta revisão preserva `FORWARD=+Z` da física (não inverte
acelerador, marcha à ré, volante, câmera nem faróis) e a rotação
visual do GLB de `+Math.PI/2` aprovada na revisão `fd99645`.

### Problemas concretos corrigidos
- O detector anterior representava cada veículo como **um círculo**.
  Ônibus, caminhões e limusines usavam o mesmo raio 4,5m, o que
  provocava colisões invisíveis entre veículos paralelos e não
  representava a extensão longitudinal.
- O novo `DriverVehicleCollisions.orientedContact()` compara quatro
  eixos de caixas OBB em 2D (SAT) e usa largura/comprimento por
  categoria: muscle 2,45×5,15m, caminhão 2,65×6,8m,
  ônibus 2,72×8m, limusine 2,48×7,47m. A separação considera
  massa e usa a normal de aproximação para atribuir dano por lado.
- A detecção de alta velocidade usa agora `sweptOrientedContact()`,
  SAT temporal contínuo no intervalo entre frames, preservando
  proteção contra teleporte, interseção entre andares e barreiras
  próximas. O método legado de raio continua presente para clientes
  antigos, sem governar o contato real.
- O GLB atual contém **um único nó/uma única malha**
  `Carro_Driver2_Carroceria_E_Detalhes`, portanto suas quatro rodas
  não podem ser esterçadas independentemente **sem separar a malha**.
  O novo `DriverVehicleWheelRig` reconhece rodas por nome em GLBs
  futuros que as exponham em quatro malhas e usa pivôs reais
  (giro e esterçamento). Para o GLB atual **não desenha rodas extras**:
  registra quatro pontos de contato como referência para diagnósticos.
- O rig aceita calibração de posições `wheelRig.anchors` em
  `new DriverVehicle(scene,{...,wheelRig:{anchors:[...]}})`.
- Tecla **I** durante o jogo alterna diagnóstico de colisão:
  contorno amarelo da caixa física, eixo de orientação, seta verde
  (+Z frente) e quatro pontos azulados de rodas. O HUD informa
  se as rodas são independentes ou integradas à malha.
- A garagem e as campanhas seguem com chaves de save e lógica
  anteriores. O modelo GLB e a pintura foram mantidos.

### Verificação e escopo
Novos testes cobrem OBB para sedan/ônibus/caminhão/limusine,
trajetórias cruzadas e paralelas, choque rápido por varredura,
altura das pistas, eixo frontal, validação dos dados do GLB,
ausência de roda duplicada e atualização de pivô em malhas separadas.
Testes Node são validações **lógicas**, não substituem testes
interativos em navegador com mouse/teclado/gamepad.

**Ainda pendente:** separar efetivamente a geometria da roda no GLB
atual; testes jogados nas quatro cidades, rampas, água e garagem;
avanços gerais de IA de pedestres, regiões inéditas e LOD. Não foram
produzidas medições confiáveis de FPS ou draw calls antes/depois.


## REV Rede viária / rampa / garagem de Tanner (27/10/2026)

### Implementado
- `DriverRoadGeometry.segmentDrivable()` amostra o corredor inteiro
  entre pontos a intervalos de até três unidades e rejeita cruzamentos
  por água, muros, edifícios e bloqueios físicos. A IA consulta o
  validador em `getRoute` e em `chooseNext`: **o destino livre já não
  é suficiente para autorizar uma rota através do canal**.
- `DriverRoadGeometry.auditNetwork()` verifica conexões nas avenidas
  principais em grade de 80 unidades. Executada uma vez após a cidade
  ser montada, guarda o resultado em `city.roadAudit`. Na geometria
  lógica atual com ponte central, existem 81 nós acessíveis. A
  auditoria não declara caminhos em ruas secundárias ainda não criadas.
- Carros e Tanner passam a fornecer sua **altura atual** ao consultar a
  plataforma ferroviária: um carro que circula no solo sob a plataforma
  elevada de Chicago deixa de ser lançado instantaneamente para o topo
  (11,3m). A geometria da rampa continua inclinada, com corrimãos
  físicos onde os corrimãos visuais realmente aparecem.
- Casa de Tanner ganha um **abrigo externo dirigível**: teto, paredes
  laterais, parede do fundo e frente aberta, respeitando a vaga já
  existente. Apenas as paredes visíveis têm colisores; saída conferida
  contra veículos e prédios. Guardar carros exige passeio livre e
  estacionamento, para não desativar a frota de uma missão ativa.
  O jogador não assume uma viatura por engano ao estacionar.
- O sistema de save versão 1 e o banco de garagem separado continuam
  compatíveis. O GLB e os controles não foram modificados.

### Escopo e verificação
Novos testes automatizados verificam: malha de 81 cruzamentos,
desconexão caso a ponte fique bloqueada, recusa de ruas inundadas,
IA evitando atravessar canal, colisões de corrimãos, acesso à vaga e
saída desocupada, não-teleporte para a plataforma e preservação dos
módulos de missão. **Ainda exigem teste jogado no navegador** as
transições visuais da rampa, direção por vários minutos e acesso
real ao estacionamento com GLB. O abrigo é uma estrutura externa
dirigível, não um interior completo com portas animadas.


## REV Cidades com fachadas regionais / calçadas vivas — 27/10/2026

Nesta revisão foram preservados os quatro cenários, save e campanha,
complementando `UrbanDistricts` **somente nos LODs próximos**. As
referências urbanas são interpretações low-poly do Driver 2 original,
não reprodução 1:1 de quarteirões reais.

- **Chicago**: pilastras metálicas altas e frisos horizontais de prédios
  downtown, sem alterar a geometria viária nem os marcos Wrigley/Píer.
- **Havana**: sacadas coloniais e guarda-corpos junto às fachadas,
  mantendo paleta quente e edifícios baixos.
- **Las Vegas**: letreiros verticais de neon e marquises baixas na
  arquitetura da Strip, sem adicionar fontes dinâmicas de luz.
- **Rio de Janeiro**: brises e sombreamentos nas fachadas urbanas,
  preservando marcos e vegetação tropical já existentes.

`UrbanDistricts.addRegionalFacades()` emprega **duas novas malhas
instanciadas por setor próximo** (além das três já existentes). LOD
distante continua exibindo as silhuetas anteriores e não instancia
fachadas até a aproximação. As cores variam por cidade.

### Pedestres e otimização

- Novo `js/entities/pedestrian-sidewalk-nav.js` com rotas fechadas
  ao redor de quarteirões, selecionando locais livres de vias, água e
  caixas dos prédios. Pedestres deixam de avançar em linha reta
  ignorando cruzamentos.
- Animações simples de braços e pernas na caminhada; quando carro
  rápido se aproxima, agacham/esquivam **na mesma calçada**, sem salto
  físico para o asfalto. Continuam compatíveis com vozes de esquiva.
- 28 personagens reutilizados, com materiais/geometrias compartilhados;
  pedestres além de 235m não são renderizados nem atualizados a cada
  quadro; até três atores distantes são reaproveitados por ciclo ao
  dirigir para outro bairro. Não geramos novos NPCs ao dirigir.
- Bloqueios e policiais existentes conservados. No futuro: faixas de
  travessia seguras com semáforos, entrada em comércios, pedestres
  com desvio completo e hierarquias de animação detalhadas.

### Testes e limites

`tests/city-facades-pedestrians.test.cjs` valida quatro estilos,
instancing por setor, segurança de caminhos, esquiva, curvas, pooling,
ordem de carregamento e preservação de LOD. Ainda é necessária uma
sessão em navegador para inspecionar cenários e pedestres em movimento;
não há medição real de FPS antes/depois ou confirmação de quatro mapas
fielmente reproduzidos. O conteúdo não modifica rotas de missões.


## REV Travessias semaforizadas / orlas regionais (27/10/2026)

### Pedestres (implementado)
- O módulo `DriverPedestrianSidewalks` continua usando o passeio em anéis
  no entorno dos quarteirões, mas agora pode atravessar para um
  **quarteirão vizinho** pelas quatro direções. Usa o mesmo ciclo de
  24 segundos dos semáforos existentes: trânsito Z verde 0–10s,
  trânsito X verde 12–22s. Só inicia a travessia quando os carros do
  eixo correspondente estão no vermelho e ainda há tempo para completar
  os 34 metros entre as duas calçadas.
- Antes de entrar na pista, valida o corredor inteiro contra muros,
  água e construções, exige quarteirão existente e verifica os veículos
  em posições atuais e previstas. Após iniciar, conclui a travessia sem
  parar no meio da rua devido à mudança de sinal.
- Pedestres continuam reutilizando **somente 28 personagens**. A
  animação de caminhada também é usada durante a travessia. A esquiva
  permanece na calçada, e o código não mexe nas rotas de missões.

### Vegetação / litoral (implementado)
- Adicionado `js/world/coastal-visuals.js`: o acabamento de água
  usa uma faixa de espuma estática instanciada com transparência
  animada lentamente, sem novas luzes, colisores ou shaders externos.
  A superfície de água original permanece a `y=0.06`.
- Três malhas instanciadas adicionais compõem a faixa costeira e
  vegetação/defensas, conforme a região: **Chicago**, cais industrial;
  **Havana**, areia e palmeiras; **Las Vegas**, margem desértica e cactos;
  **Rio**, areia clara e palmeiras tropicais. O conjunto usa **quatro
  lotes instanciados** e oito plantas/balizadores por cidade; a ponte e
  as ruas permanecem livres.
- Parques compartilham geometria/material entre seus elementos e
  **Las Vegas usa cactos**, não árvores tropicais. Geometrias são
  descartadas ao trocar de cidade, usando o sistema de limpeza WebGL.

### Limites importantes
- Este é um acabamento procedural leve, **não são praias navegáveis ou
  uma reconstrução geográfica** do litoral das cidades do Driver 2
  original. Pedestres ainda não possuem pathfinding completo ou
  semáforos próprios interativos; os ciclos existentes controlam suas
  travessias.
- Novos testes cobrem fases, veículos em cruzamentos, continuidade da
  passagem, obstáculos, estilos regionais, contagem de instâncias,
  zonas de segurança e carregamento. Testes automatizados não
  certificam a experiência visual ou FPS em navegador.


## REV: Pedestres animados, respeito à faixa e LOD costeiro (27/10/2026)

- **Pedestres:** movimento de pernas e braços com passada adaptativa (corrida ao atravessar, caminhada normal, postura de espera, inclinação de esquiva). A animação não altera a posição física do pedestre nem a lógica de segurança no passeio.
- **Tráfego civil:** compartilha somente os pedestres que **já estão atravessando** com a IA do trânsito; esta freia se um pedestre estiver à frente na faixa. O motorista jogador, os percursos roteirizados e as perseguições não recebem controles automáticos novos.
- **Travessias:** ao aguardar no semáforo, um canto conta uma vez só; a previsão de carros leva em conta posições nos próximos 2,4 segundos e continua recusando obstruções.
- **Vegetação costeira LOD:** duas malhas adicionais de baixa complexidade (caule e copa) para silhuetas distantes, com troca por instância, histerese de 145/220 unidades e atualização a cada ~0,38 segundos. O orçamento de vegetação não cria novas malhas a cada frame, permanecendo em seis lotes instanciados no máximo entre espuma, faixa costeira e vegetação próxima/distante. Para a cena atual há oito plantas/balizadores por cidade.
- **Compatibilidade:** controles, GLB de carro, colisões, saves e missões preservados. O foco de câmera/jogador é passado ao gerenciador costeiro sem mudar a física da água.
- **Testes:** incluídos cenários de freada pela IA, liberação da faixa, variação de passada, contador do semáforo, nível LOD próximo/distante, histerese e ausência de novas malhas durante a atualização. O GitHub Actions executa também os testes de regressão anteriores.

**Limitações:** o LOD não modifica texturas nem a qualidade gráfica dos carros; não há medição de FPS em navegador, nem gameplay completo certificado. A vegetação ainda é procedural e os pedestres não usam modelos com rig complexo.


## REV Viatura personalizada + portas articuladas (27/10/2026)

### Arquivo de veículo
- Coloque a versão preparada do GLB em **`assets/vehicles/police.glb`**.
  A partir desta revisão, o carregador prefere esse arquivo local à
  viatura genérica CC0. Caso o arquivo não esteja publicado, a viatura
  alternativa continua funcionando sem bloquear o jogo.
- O GLB fornecido possuía **1 malha, 47.630 triângulos, 0 animações**.
  O utilitário `rig_police_glb.py` separa **as duas portas dianteiras**
  em malhas próprias com dobradiças: esquerda `police_left_door_hinge`
  e direita `police_right_door_hinge`, preservando os materiais,
  UVs e as imagens originais.
- Alternativamente, `DriverPoliceDoorRig.splitOriginal()` executa uma
  separação por triângulos no navegador quando ainda é usado o GLB
  monolítico original, sem duplicar a carroceria, geometria de rodas
  ou pintura. Os recortes aproximados por triângulos podem ter bordas
  irregulares, especialmente dependendo do modelo de origem.
- O carro policial usa **a mesma adaptação de escala/orientação +90°**
  do carro de Tanner, o sistema de rodagem `DriverVehicleWheelRig`,
  volumes físicos, danos, faróis e sirene já existentes. A pintura
  policial original do atlas é preservada, sem recoloração forçada.

### Entrada e saída (E/Enter)
- Quando Tanner se aproxima de uma viatura equipada com porta
  articulada, a entrada e saída são transições de **1,35 segundos**:
  a porta esquerda abre por 0,38s, permanece aberta por 0,55s e fecha
  por 0,42s; Tanner passa a dirigir somente após o fechamento.
- Repetir E durante a transição é ignorado. Volante/IA da viatura e
  movimentação de Tanner são suspensos durante a animação.
  Reiniciar missão ou trocar cidade cancela a transição sem executar
  efeitos atrasados.
- Outros veículos preservam o comportamento atual e suas animações
  não são modificadas por esta revisão.

### Testes e limites
- `tests/police-glb-door-rig.test.cjs` valida abertura, pausa,
  fechamento e callback único, cancelamento, geometria monolítica,
  fallback seguro e integração dos módulos.
- Os testes automáticos validam código; a **orientação da frente do
  GLB e o acabamento das dobradiças precisam ser conferidos na
  execução visual**. Com material monolítico, o recorte das portas é
  aproximado e não cria interior 3D detalhado nem animação de Tanner
  sentado. Os bancos e interior podem ser evoluídos numa etapa futura.

**Atenção à entrega:** alterações de código podem ser publicadas
separadamente. Até `assets/vehicles/police.glb` existir no GitHub,
o Pages manterá a viatura genérica. Para publicar o modelo,
extraia `Police-GLB-Preparado.zip` na raiz e envie o arquivo
`assets/vehicles/police.glb` ao repositório.


### Atualização — viatura enviada como `car police.glb` (27/10/2026)

A viatura **já foi publicada pelo usuário** no GitHub em
`assets/vehicles/car police.glb` (6.680.428 bytes, blob
`c9bfac99169f2cc695d9efd90310f15801b8ec71`).
É o GLB preparado, com `police_left_door_hinge`,
`police_right_door_hinge` e três malhas separadas.

A partir desta revisão o carregador usa o caminho URL-encoded
`./assets/vehicles/car%20police.glb` em vez do antigo
`./assets/vehicles/police.glb`. O arquivo **não precisa ser reenviado
ou renomeado**. O suporte de entrada/saída com porta, faróis, sirene,
colisões e danos continua integrado. O botão M (PS1/3D) também
cancela e limpa o estado do rig policial antes de reconstruir o
modelo procedural, permitindo recarregá-lo após reativar 3D.

A suíte possui teste de regressão que lê o GLB real e verifica
o cabeçalho, os nós de ambas as dobradiças, as malhas independentes e
a presença de imagens e texturas incorporadas. Ainda é preciso testar
visualmente a abertura das portas dentro do navegador; isso não se
conclui a partir do teste de arquivos.


## REV — Entrar no carro GLB de Tanner + campanha fluida + HUD minimalista (27/10/2026)

### Diagnóstico e correções aplicadas
- **Antes:** `carro_driver2_otimizado.glb` recebia carroceria/pintura,
  mas não gerava dobradiças. A entrada/saída pela tecla E era
  instantânea. **Agora:** o mesmo `DriverPoliceDoorRig` serve ao
  GLB de Tanner e à viatura. A malha única do carro de Tanner é
  separada em dois painéis por índices de triângulos na faixa
  `X=-0,50..0,16`; a textura e vértices originais são
  reaproveitados. Os dois lados possuem pivôs; a porta do
  motorista abre, Tanner se aproxima, entra e a porta fecha.
  A saída repete a transição inversa. Nenhum carro duplicado é
  desenhado. Fallback para entrada instantânea caso não exista
  região de porta detectável. O comando E não interfere em freio,
  volante nem colisões.
- **Antes:** escolher UNDERCOVER no menu já inicializava
  `story_tipoff`. **Agora:** o modo entra no passeio livre de
  Chicago, mostrando o objetivo apenas como aviso transitório.
  As missões passam a ser iniciadas deliberadamente pelo
  marcador verde do mapa (tecla **J**). A ordem de oito missões
  de Chicago fica controlada por `DriverCampaignFlow.next`.
  A seleção por menu de missões ainda funciona.
- **Antes:** toda vitória ou derrota bloqueava a simulação com a
  tela central `JOGAR NOVAMENTE / PASSEIO LIVRE`. **Agora:**
  `triggerEndScreen` registra o resultado, recompensa avanços
  verdadeiros da campanha e retorna ao passeio livre **sem
  recriar a frota ou teleportar Tanner**. O resultado aparece
  como notificação discreta temporária. O marcador disponibiliza
  a próxima missão; derrotas não são registradas como concluídas.
  O desbloqueio persistente de Havana permanece igual.
- **HUD:** durante o jogo, só o botão **☰ MENU** permanece
  na barra superior. Damage/felony, controles de cidade/clima,
  barra de telemetria do topo e cabeçalho de missão deixam de
  ficar permanentemente sobre a cena. Radar/velocímetro e
  ações contextuais necessários à jogabilidade permanecem.
  Modos, Assets, Replay, áudio, câmera, faróis, zoom e rota
  foram movidos (mesmos IDs/listeners) para **MENU → OPTIONS**.
  O menu também oferece clima. Missões ativas exibem uma linha
  curta de contexto e cronômetro, não um painel grande.
- **Compatibilidade:** mantidos `DriverChapterProgress`,
  `DriverHomeSave`, áudio, gamepads, sirene e colisões.
  Ao alternar 3D/PS1, cancela pivôs GLB pendentes e remove
  referências às antigas dobradiças.

### Verificações e limitações
- Novo teste `tests/driver-natural-campaign-hud.test.cjs` cobre
  progressão em ordem, não conclusão após derrota, leitura da
  geometria GLB original, integração das dobradiças, carregamento
  de scripts, menu e ausência do bloqueio por tela de vitória.
- **Ainda necessário:** teste visual em navegador real para
  checar qualidade do recorte da porta na carroceria original.
  A extração automática por triângulos cria uma porta funcional,
  mas não substitui rig manual com batentes e interior detalhado.
  As missões preservam seus roteiros simplificados próprios;
  esta revisão não pretende certificá-las como réplicas fiéis
  da história completa do Driver 2 original nem medir FPS.


## REV HUD essencial + porta do motorista + velocímetro 1990 (27/10/2026)

### Correções solicitadas após a revisão minimalista
- O **HUD voltou a mostrar DANO, DELITO e CLIMA** durante a
  condução, no bloco esquerdo compacto. Os quatro botões
  DIA/TARDE/NOITE/CHUVA e o indicador `weather-badge` mantêm
  os eventos e funções anteriores. A troca de cidade e as
  ferramentas auxiliares continuam no MENU, deixando apenas
  o botão MENU na parte superior direita.
- A entrada de Tanner no `carro_driver2_otimizado.glb` foi
  invertida para o painel com dobradiça **direita na orientação
  local do GLB**. Essa é a porta de motorista observada pelo
  usuário: a anterior selecionava a de passageiro.
  A viatura `car police.glb` mantém sua dobradiça própria.
  `DriverPoliceDoorRig.standPoint()` concentra o cálculo da
  posição lateral de entrada, aproximação e saída, com respeito
  a `vehicle.heading`. Ambos os lados fecham ao terminar ou
  cancelar a animação, inclusive após alternar PS1/3D.
- **Velocímetro estilo anos 90** substitui o antigo painel
  retangular de dígitos: instrumento analógico de 0 a 220 km/h,
  com mostrador escuro, numerais creme, ponteiro cor de
  cobre, odômetro digital, indicador de marcha P/D/R,
  giro aproximado e estado da sirene/derrapagem.
  Mantém os IDs do HUD e a leitura física de velocidade
  `Math.abs(playerCar.speed)*3.4`. O ponteiro gira entre
  -130° e +130° e limita o extremo da escala a 220 km/h;
  velocímetro é instrumento visual, não altera a física.
  Compacta o painel em telefones.
- Novo `tests/retro-speedometer-driver-door.test.cjs`
  valida o lado do motorista em quatro orientações,
  rotação de ambas as dobradiças, callbacks, HUD restaurado,
  marcações, movimento do ponteiro e a posição lateral
  compartilhada com a animação.

**Limitações:** os testes são de lógica, carregamento e
integração DOM; ainda é necessário jogar no navegador para
avaliar visualmente o acabamento das portas no GLB e o layout
do painel em resoluções menores. Nenhum FPS foi medido.

## Chicago — bairros sinalizados (camada visual)

A revisão adiciona placas 3D, marcadores coloridos e a localização aproximada de **Wrigleyville, Lincoln Park, Gold Coast, Downtown / Loop, Grant Park, Navy Pier, Greektown, Chinatown, Prairie Ave e Meigs Field**, inspirados no mapa do Driver 2 original. Também reforça visualmente as margens do Rio Chicago, acrescenta acabamentos ao Wrigley Field **já existente** e monta um Navy Pier com roda-gigante low-poly.

**Como ativar:** basta abrir o jogo, selecionar **Chicago** e iniciar **Take a Ride** ou **Undercover**. A camada é construída automaticamente ao carregar a cidade; não precisa instalar mods nem acionar botão. As placas são objetos visuais no cenário, não ícones extras do minimapa. Em Chicago, a área do estádio pode ser encontrada ao norte, perto de Wrigleyville; o Navy Pier fica na borda leste do mapa.

Implementação: `js/world/chicago-neighborhoods.js`, integrado ao `CityBuilder` após o `DriverChicagoOverhaul`, sem alterar tráfego, geometria das vias, física, colisores, portões, tarefas ou salvamentos. Há **dez** sinais de bairro e o píer é visual (não dirigível): o mapa continua sendo uma adaptação procedural, não uma reprodução 1:1 da cidade do PS1. Geometrias, materiais e texturas são liberados com `cityGroup` nas trocas de cidade.

Regressão: `node --test tests/chicago-neighborhoods.test.cjs`; conjunto completo: `node --test tests/*.test.cjs`. Testes lógicos não substituem inspeção visual da renderização.


## Chicago original do PS1 — geometria recebida, conversão e streamer experimental

O pacote externo \`Chicago_Original_PS1_Setores_GLTF_Texturas_Visualizador.zip\` foi convertido dos arquivos OBJ/MTL/TGA fornecidos pelo proprietário do projeto, sem inventar ruas ou alterar a geometria da Chicago procedural já jogável.

- **Geometria de origem:** \`chicago_day_split.obj\`, com **840.281 faces**, **1.483.596 vértices** e UVs originais.
- **Saída:** 54 arquivos \`chicago/chunks/*.glb\`, totalizando 1.544.872 triângulos; 59 páginas TGA transformadas em atlas WebP único de 2048 × 2048, com cor provisória para \`page_128\` e \`page_158\` (79 faces).
- **Manifest:** \`chicago/manifest.json\`; os setores mantêm as coordenadas OBJ e são carregados progressivamente.
- **Carregador:** \`js/world/chicago-original-tile-stream.js\`, com geometria descartável, textura/material compartilhados, limite de solicitações concorrentes e isolamento de colisão.
- **Visualizador independente:** \`chicago-original-preview.html\`; disponibiliza controle orbital, vista superior e navegação de câmera.
- **Sem alterações na jogabilidade:** nenhuma alteração nas pistas, física, missões, IA, spawns, câmeras ou colisores do mapa atual.

**PUBLICAÇÃO:** o repositório já inclui os 54 setores GLB, `chicago/manifest.json` e `chicago/chicago_atlas.webp` diretamente na raiz, fora de `assets/`. Acesse `chicago-original-preview.html` para verificar o carregamento progressivo. A visualização depende das bibliotecas Three.js e GLTFLoader externas; o modo dirigível continua com o mapa procedural até que a malha de ruas e colisões seja integrada e validada.

Essa é uma **integração visual inicial**. O OBJ, sozinho, não garante vias trafegáveis, limites de água, colisão e sequências de missão. Antes da troca definitiva de cidade, precisamos calibrar escala/orientação do PS1, reconstruir malha navegável e testar trajetos reais. O fator de visualização 3,4 é **provisório**, não uma equivalência geográfica validada.

Testes lógicos sem WebGL: \`node --test tests/chicago-original-stream.test.cjs\`.

### Organização da Chicago original na raiz

A geometria PS1 é publicada em `chicago/` diretamente na **raiz**, separada da pasta `assets/`. O visualizador `chicago-original-preview.html` já aponta para `./chicago/manifest.json`, `./chicago/chicago_atlas.webp` e `./chicago/chunks/*.glb`. Para visualizar a cidade no site, confira que a pasta `chicago/` esteja publicada com o manifesto, atlas e os 54 GLBs. Não substitui as ruas e colisões do modo jogável.


## Chicago original PS1 — Passeio Livre dirigível (experimental)

O menu principal agora possui **CHICAGO ORIGINAL — Passeio Livre • mapa real**, com uma entrada independente em `chicago-original-drive.html`. Este modo utiliza os **54 GLBs originais de Chicago** que foram enviados pelo usuário e publicados em `chicago/chunks/`, atlas compartilhado e carregamento/descarte de setores por distância.

O carro é uma instância do **mesmo `DriverVehicle`** do jogo principal e chama `DriverVehicle.updatePhysics` e `DriverArcadePhysics` existentes: aceleração, marcha à ré, colisão de parede, freio de mão, burnout, suspensão e dano não foram reinventados. A câmera acompanha o veículo. Comandos: **WASD/setas** dirigir; **Espaço** freio de mão; **Shift** burnout; **R** recuperar o veículo; **C** alterar câmera; **P/Esc** pausar; **Q** qualidade/LOD. Há controles visíveis e link para voltar ao menu.

**Colisão provisória baseada no mapa PS1, não nos prédios procedurais:** `tools/chicago-drive-mask.py` extrai dos 54 GLBs a máscara 2D das superfícies planas próximas ao solo e plataformas baixas, expande microfrestas de rasterização e preserva uma margem de segurança de aproximadamente 2,2 pixels. A máscara é serializada em `chicago/drive-mask.json` (bitset MSB, compactado com gzip/base64). Fora da superfície conservadora o veículo não atravessa. O spawn é calculado em uma área de piso conectado, com direção inicialmente livre. A coordenada Y do original é alinhada a Y=0 para impedir que o carro fique sob a rua.

**Limitações declaradas:** a máscara 2D identifica piso, e não uma topologia PS1 de ruas certificada. Algumas passagens estreitas e pontes elevadas ainda podem não ser dirigíveis; a geometria 3D ainda não possui colisões verticais precisas para todas as paredes, rampas e viadutos. Tráfego, perseguições, pedestres, campanha, garagens e save state **continuam na Chicago procedural** até que as rotas e os pontos de missão sejam migrados e validados. Esta separação impede que a campanha existente perca acesso a suas ruas e objetivos.

O workflow `chicago-original-drive.yml` gera a máscara diretamente do repositório e a publica na pasta `chicago/`. O workflow `chicago-original-playable.yml` testa no Chromium: abre o modo, carrega GLBs, acelera, confere colisão e reposiciona. Testes estáticos: `node --test tests/chicago-original-free-ride.test.cjs`. Se o navegador não oferecer `DecompressionStream('gzip')`, o modo experimental mostrará uma mensagem e o jogo clássico continua acessível.


## Chicago PS1 — ajuste de proporção e aproximação geográfica procedural (R1)

**Correção do carro grande:** no modo de Passeio Livre com os 54 setores originais, a escala dos setores e da máscara de solo muda conjuntamente de 3,4 para **5,1 unidades de mundo por unidade OBJ** (ampliação de 50%). Assim o carro PS1 fica visualmente equivalente a ~66,7% da proporção anterior em relação às construções, mantendo o mesmo `DriverVehicle`, collider, massa, velocidade e `DriverArcadePhysics`. A posição do veículo é reprojetada junto à máscara; somente ampliar `car.root.scale` criaria colisões invisíveis e foi evitado.

**Primeira correção do Undercover procedural:** `js/world/chicago-ps1-coastline.js` introduz uma costa irregular e água de Lago Michigan ao **leste** da malha viária atual, com 15 pontos de controle baseados na distribuição geral do mapa do Driver 2 de PS1. A costa permanece x≥347, deixando a última avenida x=320, o canal em z=34–66, ambas as pontes, o Navy Pier em z≈−40 e todos os pontos de missão intactos. A água possui consulta física `isWaterAt`, enquanto os elementos adicionais de ornamentação **não criam colisores**.

**Fidelidade:** a nova margem é uma **aproximação procedural, não uma conversão exata da geometria da ROM**. As ruas do Undercover ainda são a grade antiga de 80 unidades; Wicker Park, Ukrainian Village, Goose Island, braços do rio, pontes adicionais e conexões PS1 ainda precisam ser reconstruídos e auditados contra o mapa original. Não considerar esta revisão como Chicago integralmente portada.

**Próximas etapas em ordem:** extrair e homologar topologia viária do OBJ, marcar zonas dirigíveis e pontes; adaptar o `CityBuilder` por corredores mantendo missões navegáveis; migrar rotas de IA, spawns, garagens, trem, polícia e pontos de campanha; só então eliminar a malha genérica. Os testes de regressão de `tests/chicago-ps1-scale-coastline.test.cjs` cobrem o tamanho coerente do veículo, lago fora das avenidas, passagem pelo Navy Pier e isolamento de Havana, Vegas e Rio.


## Chicago PS1 — R2: braços do Rio Chicago, Goose Island e novas pontes

O Undercover preserva as missões da versão anterior e acrescenta a **primeira estrutura hidrográfica dirigível em malha procedural**:

- **Ramo Norte:** canal principal sobre o corredor **x≈−240** entre o Rio Chicago, em z≈50, e a região norte até z≈306.
- **Ramo Sul:** o mesmo corredor segue da confluência para z≈−324.
- **Goose Island:** segundo canal em **x≈−160**, entre z≈94 e z≈306, conectado nas extremidades ao corredor oeste; a região de terra entre eles mantém acesso por pontes.
- **10 travessias fixas:** oito cruzamentos de x≈−240 com z=−320,−240,−160,−80,0,80,160,240; e duas travessias do canal leste em z=160 e 240. Não substituem as duas pontes levadiças existentes.
- **Física:** `CityBuilder.isWaterAt` distingue água e tabuleiros secos; o mesmo sistema de `getGroundHeightAt` cria a queda e recuperação na água; `DriverRoadGeometry.segmentDrivable` impede que a IA tente navegar pelo leito do canal e aceita as travessias.
- **Renderização:** canais com geometria compartilhada simples, decks e guarda-corpos; margens em batch quando `DriverSpecialStructures` está disponível. As construções, interiores, spawns, destinos da campanha, estádios, trem e garagens continuam nas posições anteriores.

**Limitação importante:** este é um traçado *inspirado* pela configuração de Chicago no Driver 2 original, NÃO coordenadas exatas certificadas contra o OBJ PS1. Para preservar missões, as faixas de água reaproveitam corredores da grade procedural; a IA deixa de usar os antigos eixos norte-sul transformados em canal, mas mantém ligações através das ruas transversais. A reconstrução de curvas reais, pontes elevadas, deslocamento de quarteirões e ajustes da campanha ainda é incremental.

Reproduzir: `node --test tests/chicago-ps1-river-branches.test.cjs`. O próximo trabalho estrutural é medir os trechos de rio e vias no `chicago/manifest.json`/GLBs e substituir a grade por segmentos homologados, já com remapeamento explícito de cada missão.

## Chicago PS1 R3 — ruas secas ao redor dos braços do rio e medição do mapa original

A R2 transformou corredores da grade procedural em braços do Rio Chicago e criou 10 pontes, mas deixou trechos de **asfalto, faixas e zebras desenhados sobre a água**. A R3 corrige o defeito com o mesmo `isWaterAt` utilizado pela física:

- `js/world/road-surface.js` deixa de instanciar pedaços de asfalto que passaram a ser água; também elimina linhas amarelas, bordas brancas e linhas de parada submersas.
- `js/world/street-furniture.js` filtra faixas de pedestres e postes em posições inundadas, sem modificar o posicionamento seco do mobiliário.
- Pontes que a R2 declarou trafegáveis continuam com decks e pistas; a IA continua usando `DriverRoadGeometry.segmentDrivable` para não entrar no leito. **Não foram alteradas missões, física, polícia, veículos, interiores, saves, LOD e as outras três cidades.**
- `roadSurfaceStats.removedWetTiles` quantifica o número real de partes de asfalto removidas na construção. `tests/chicago-r3-streets-water.test.cjs` e o teste de Chromium `tests/chicago-r3-streets-browser.cjs` verificam que não restam polígonos de pista nem zebras com centro na água.

### Medição do original para orientar as próximas ruas

`tools/chicago-r3-footprint.cjs` usa `chicago/manifest.json` (54 setores derivados do OBJ PS1 fornecido) para produzir `chicago/ps1-footprint-calibration-r3.json`. Os limites medidos do modelo têm aproximadamente **102,22 unidades OBJ no eixo X e 191,49 no Z**, proporção X/Z **0,534**. Na escala atual de visualização 5,1, isso corresponde a ~521 × 977 unidades de mundo, enquanto a grade do Undercover ainda mede 640 × 640. A comparação é de **caixas delimitadoras**, não de extensão transitável ou área completa do jogo.

Isso confirma que simplesmente esticar a grade de 80 unidades em dois eixos **não** reproduziria Chicago: distorceria ruas, edifícios e circulação. A etapa seguinte deve migrar a topologia viária real do PS1 por setores, com mapeamento dos nós de missão e validação da rede antes de substituir as ruas da campanha.

Reproduzir os números: `node tools/chicago-r3-footprint.cjs --check`. O CSV/JSON não certifica braços do rio, vias, pontes, nem percentual de fidelidade do Undercover. Esta é uma correção incremental de consistência e uma base de referência.


## Chicago R4 — primeira rua real fora da grade de 80 no Undercover

A R4 começa a alterar a **topologia** da Chicago procedural, não apenas a decoração:

- `js/world/chicago-goose-island-street.js` cria uma rua norte–sul de **80 unidades** em **x≈−200, z=160–240**, no interior de Goose Island, entre os dois canais da R2. Não é uma cópia georreferenciada certificada da ROM; é o primeiro setor local de reconstrução inspirado no mapa original, mantendo coordenadas compatíveis com a campanha.
- O quarteirão de parque em `(-200,200)` é removido com critério exclusivo de Chicago. A célula deixa de receber a placa de calçada elevada e obstáculos do parque. Em seu lugar entram duas faixas de asfalto, curbs e **dois galpões industriais com colisores AABB reais**, deixando um corredor desobstruído para carros.
- `DriverChicagoGooseIslandStreet.testCorridor` verifica colisões e água ao longo das duas faixas antes de posicionar um veículo.
- `DriverTrafficAI` reconhece automaticamente um carro no novo eixo local e, ao chegar a z=160/240, cria uma saída transversal para uma das pontes já presentes na R2. **Não altera rotas de missão** e não modifica a IA nas outras três cidades.
- Um **FURGÃO GOOSE ISLAND** começa na faixa leste do novo corredor para demonstrar navegação no trecho; só é criado quando a geometria e o corredor físico foram construídos e a checagem de saída está segura.
- Os testes `tests/chicago-r4-island-spine.test.cjs` validam geometria, carregamento, colisores, rota, preservação das missões e isolamento regional. `tests/chicago-r4-island-browser.cjs` abre o Undercover no Chromium, valida o furgão, a nova via, as dez pontes e captura a cena.

**Fidelidade:** a rua foi posicionada em coordenadas do clone, e não inferida como uma rua exata a partir dos GLBs. A origem 3D permanece evidência da distribuição irregular de quarteirões; para aproximar integralmente o mapa PS1, as próximas ruas deverão ser identificadas no solo original e remapeadas contra objetivos, garagens, margens e pontos de missão. A campanha antiga continua acessível.


## Chicago R5 — veículos agora entram na ilha pela ponte oeste

A R4 criou um eixo industrial interno em Goose Island, com dois galpões físicos e um furgão que nascia lá dentro. A R5 conecta esse eixo ao trânsito externo:

- **Quatro conexões físicas auditadas** em `DriverChicagoGooseIslandStreet.accessSegments()`, cada uma testada por `DriverRoadGeometry.segmentDrivable`: avenida oeste → ponte oeste em z≈156 → entrada do eixo local em x≈−200 → saída norte por z≈236 → ponte leste em x≈−160. O acesso é bloqueado se qualquer um dos segmentos passar por água ou colisão.
- **Novo veículo de entregas:** `ENTREGAS GOOSE ISLAND` aparece na margem continental oeste (x≈−284, z≈156) somente quando as quatro conexões estão seguras. Percorre a ponte, desacelera para a conversão e segue o eixo industrial.
- **IA em etapas:** primeiro segue a ponte oeste; ao alcançar o cruzamento de x≈−200 entra com um alvo curto em z≈185, depois atravessa a via até z≈240 e sai por uma ponte existente. Esta divisão evita a diagonal que cortava os galpões.
- **Isolamento:** a rota especial só vale para o furgão com `gooseIslandVisitor=true`; não redireciona caminhões de missão, perseguições da polícia, carros de outras cidades, nem salva posição de missão.
- **Testes:** `tests/chicago-r5-island-visitor.test.cjs` verifica o caminho inteiro, a rejeição de ligação alagada e a ausência de alterações nas missões; `tests/chicago-r5-visitor-browser.cjs` inspeciona a entrada e cada fase da rota no Chromium e gera captura.

**Observação:** esta é uma conexão operacional da geografia *procedural* da Chicago atual, ainda não uma cópia exata das ruas originais do PS1. A malha GLB original permanece na pasta `chicago/` como referência para reconstrução por setores. Os quatro pontos do corredor são coordenadas do clone, não coordenadas extraídas literalmente da ROM.

## Chicago R6 — extensão industrial norte e ponte adicional em Goose Island

Esta revisão amplia a **topologia dirigível** do Undercover, sem mudar a campanha e sem alegar correspondência geométrica exata com a ROM PS1.

- `js/world/chicago-goose-island-north-yard.js`: adiciona uma segunda via industrial no eixo **x≈−200, z=240–320** (80 unidades), conectada à rua da R4. O quarteirão antigo de **(-200,280)** é substituído por dois galpões com colisores AABB, mantendo livre a faixa para os veículos.
- **Ponte norte nova:** um deck sobre o canal transversal de **z≈306,3** (R2). O teste de água do `CityBuilder` deixa o **deck seco** antes de avaliar a água da R2; nas bordas fora da ponte, o canal continua sendo água com física.
- **Acesso auditado:** quatro segmentos da via norte são checados continuamente com `DriverRoadGeometry.segmentDrivable`, incluindo o deck e a saída na avenida de **z≈320**. Se a passagem ficar alagada ou bloqueada, a nova rota não recebe tráfego.
- `CARGA NORTE GOOSE ISLAND`: novo caminhão local que sai do pátio industrial, passa pela ponte e alcança a avenida superior. Recebe limite de velocidade específico próximo do deck; o sistema de direção, motor, colisão e danos continua sendo o mesmo do restante do jogo.
- **Sem regressão de campanha:** a IA usa o desvio somente quando o veículo possui `gooseIslandNorthYard`; o roteiro das missões não é reescrito, e as pontes fixas e levadiças anteriores, o furgão da R4, o entregador da R5 e Havana/Vegas/Rio permanecem disponíveis.
- Teste Node: `node --test tests/chicago-r6-north-yard.test.cjs`. Smoke em Chromium: `node tests/chicago-r6-north-yard-browser.cjs`. O navegador verifica a ponte seca, a água adjacente, os galpões, o caminhão e os caminhos até a avenida.

**Limitação de fidelidade:** a extensão é **procedural**. O `chicago/manifest.json` e os 54 GLBs originais seguem como referência para calibrar as próximas vias reais, os acessos às missões e a escala da rede. A R6 não transforma a grade inteira em mapa PS1.

## Chicago R7 — replays de física e curvas seguras em Goose Island

A revisão R7 prioriza provar a jogabilidade das ruas industriais **sem teleportar automóveis entre cruzamentos**.

- `tests/chicago-r7-real-driving-replay.cjs` inicializa a cidade real no Chromium e usa os métodos de produção `DriverTrafficAI.getInput` e `DriverVehicle.updatePhysics` (passos de 1/30 s), para reproduzir 35–80 segundos simulados por veículo. Examina três trajetos: o caminhão da R6 no deck norte, o entregador da R5 chegando pelo oeste e o furgão interno da R4. Registra extremos das coordenadas, velocidade, dano, água, obstruções, paradas e conclusão da rota em `qa-artifacts/chicago-r7-physical-traffic-replay.json`. Durante a auditoria, os semáforos permanecem verdes para separar bloqueio físico de esperas normais de tráfego, e não há interação com outros carros; isso **não** substitui um teste de trânsito congestionado em tempo real.
- `js/world/chicago-goose-island-junctions.js` cria três conexões visuais com cantos arredondados no **sul (x≈−200, z≈160)**, **centro industrial (z≈240)** e **norte (z≈320)**, usando uma geometria de triângulos com aproximadamente 20 vértices de perímetro para cada placa. As marcações só surgem sobre solo seco; nenhum colisor físico, eixo de missão ou rua de outra cidade é reescrito.
- `tests/chicago-r7-junctions.test.cjs` e `tests/chicago-r7-junctions-browser.cjs` conferem os três locais, suas bordas secas, a ausência de colliders adicionais e a integração no Undercover. Uma curva parcial não é publicada se o setor passar a estar inundado.
- As versões R2–R6 continuam preservadas, inclusive pontes móveis, dois canais de Goose Island, os veículos de carga, a campanha original, as outras cidades e o passeio livre com os GLBs originais.

**Limitações:** os entroncamentos R7 são uma melhoria visual de continuidade, **não** ruas PS1 homologadas. O mapa procedural ainda usa coordenadas adaptadas; a malha original continua em `chicago/`. A bateria de tráfego usa luz verde e ausência de outros carros para tornar reproduzíveis os resultados de dirigibilidade; ainda é necessário testar congestionamento e travessias com perseguição.


## Chicago R8 — tráfego em ambos os sentidos na ponte norte de Goose Island

A R7 já corrigia as curvas visuais e validava percursos físicos de caminhões. A R8 amplia o tráfego real da ilha no **sentido contrário**: `RETORNO SUL GOOSE ISLAND` surge ao norte em **x≈−204, z≈311**, cruza o canal transversal pelo lado oeste do deck da R6 e segue para a ponte oeste em z≈240. A nova rota é exclusiva desse veículo, sem mudar a física do jogo, os veículos de missão ou a polícia.

- A autorização depende de `DriverChicagoGooseIslandNorthYard.testSouthbound(city)`: verifica o caminho completo **(-204,311) → (-204,244)** e a conversão **(-204,249) → (-240,244)** com `DriverRoadGeometry.segmentDrivable`, água e colisores.
- `DriverTrafficAI` utiliza uma rota norte–sul própria e, no cruzamento, muda para a avenida leste–oeste através de uma curva física. O caminhão reduz velocidade no trecho e não se teleporta entre destinos.
- `tests/chicago-r8-southbound.test.cjs` certifica a faixa, o deck e a rejeição de trajetos bloqueados ou inundados.
- `tests/chicago-r8-southbound-browser.cjs` executa **60 segundos simulados**, usando `DriverTrafficAI.getInput` e `DriverVehicle.updatePhysics` reais, registrando amostras da trajetória, colisões e água em `qa-artifacts/chicago-r8-southbound-physical-replay.json`.
- O workflow `chicago-r7-physics.yml` agora compara os **três percursos da revisão anterior** com o novo trajeto de retorno e publica os relatórios e as capturas de tela como artefatos.

**Limite:** é uma segunda direção de tráfego verificada na **geografia procedural aproximada** de Goose Island; não equivale a um novo trecho de ruas homologado a partir dos GLBs originais do PS1. Os 54 setores originais continuam separados na pasta `chicago/`.


## Chicago R9 — quatro veículos simultâneos e auditoria de rotas industriais

As revisões R7 e R8 já reproduziam o trajeto físico dos caminhões isoladamente. A R9 adiciona um teste **conjunto** com os quatro veículos de Goose Island (furgão local, entregas vindo do oeste, carga norte e retorno sul), todos dirigidos pela **mesma IA e a mesma física de chassis/colisões** do jogo. A simulação determinista usa 60 segundos virtuais, registra posições, fases de rota, paradas, danos, contatos entre carros, água e interseções com prédios. Um relatório JSON e screenshot são preservados pelo GitHub Actions.

A R9 também introduz `js/world/chicago-local-road-network.js`: em vez de cada recurso auditar apenas suas próprias coordenadas, o módulo **consolida 10 segmentos físicos dirigidos em três fluxos**:
- continente oeste → ilha → saída leste (R5, quatro segmentos);
- ilha → pátio norte → ponte superior → saída leste (R6, quatro segmentos);
- avenida norte → ponte no sentido sul → saída oeste (R8, dois segmentos).

Cada segmento é conferido por `DriverRoadGeometry.segmentDrivable`. O relatório de `city.chicagoLocalRoadNetwork` diferencia segmentos livres de bloqueios e identifica quais dos três fluxos ainda podem ser usados. **Não altera automaticamente IA, missão, bloqueios ou a física**: é uma certificação diagnóstica e uma base para migrar a malha procedural com segurança, sem apontar um veículo para uma rua cujo trecho esteja bloqueado.

Teste de lógica: `node --test tests/chicago-r9-local-network.test.cjs`. Teste conjunto: `node tests/chicago-r9-concurrent-browser.cjs` em um servidor HTTP local com Playwright/Chromium. Workflow dedicado: `chicago-r9-traffic.yml`.

**Limites:** o primeiro cenário conjunto mantém sinais de trânsito verdes para comparar especificamente a interação entre veículos; não prova comportamento em todos os ciclos de semáforo, tráfego aleatório, pedestres ou 100% das missões. Todas as coordenadas ainda são da Chicago **procedural**, não da rede viária certificada dos 54 GLBs originais do PS1.

## Chicago R10 — semáforos reais no tráfego industrial

A R9 havia certificado **quatro caminhões simultâneos por 60 segundos**, mas o replay forçava todos os semáforos verdes. A R10 remove essa simplificação no novo teste e corrige uma parada indevida no cálculo de IA.

**Problema técnico:** a IA utiliza waypoints intermediários em Goose Island, como `(-196,185)` e `(-196,320)`, que **não são cruzamentos da grade**. Como o verificador de semáforos considerava qualquer waypoint a até 28 unidades uma interseção, alguns caminhões paravam no meio da rua quando o eixo estava vermelho.

**Correção:** `DriverTrafficAI.signalApplies` exige que o alvo dos quatro veículos especiais da ilha esteja próximo (até 6 unidades em cada eixo) de um cruzamento da malha de 80. Waypoints industriais internos deixam de provocar paradas artificiais; cruzamentos reais, por exemplo `(-160,156)`, continuam respeitando a alternância. Civis comuns, veículos de missão, polícia, as quatro cidades, dirigibilidade dos carros do jogador e perseguições não são modificados por essa filtragem.

**Validação:** `tests/chicago-r10-traffic-signals.test.cjs` verifica as distinções. `tests/chicago-r10-live-signals-browser.cjs` repete a simulação dos quatro veículos com a **fase real de 24 segundos** do `CityBuilder` por 60 segundos virtuais; não substitui `isTrafficGreen` por uma função que sempre retorna `true`. A telemetria em `qa-artifacts/chicago-r10-live-signals.json` mede tempo parado, área transitável, danos e ocorrências de vermelho/verde. A cidade original PS1 ainda não é a base da campanha; os GLBs continuam no diretório `chicago/` para a migração gradual.



## Chicago R11 — desaceleração antecipada nas curvas da ilha

A R10 validou 60 segundos com quatro caminhões e semáforos reais. A R11 corrige o comportamento de **frear tarde** em conversões de cerca de 90 graus: `js/traffic/chicago-local-turn-control.js` detecta as cinco aproximações estreitas da Goose Island procedural (entrada oeste, curva de entrada na indústria, saída da rua interna, saída do deck norte e retorno sul) e fornece um limite progressivo de aproximadamente **7–16 unidades de velocidade**, com piso um pouco maior nos decks.

O controlador atua **antes** da mudança de waypoint. Não muda `DriverArcadePhysics`, `DriverVehicle`, a posição dos carros, o volante do jogador ou a temporização dos semáforos. Só é aplicado aos quatro veículos locais de Goose Island, em Chicago, e nunca a veículos de missão com `scriptedDrive`. A IA registra `route.localTurnAssist` e `route.localTurnSpeed` para diagnóstico reproduzível.

Reproduzir `node --test tests/chicago-r11-turn-control.test.cjs`. O teste `tests/chicago-r11-turn-physics-browser.cjs` simula **60 segundos físicos com os quatro caminhões, sinalização real e sistema de colisões**, sem teletransportar, registra quantidade e pontos de atuação do controle de curva, verifica água/obstáculos/danos/paradas e salva JSON + screenshot. O workflow `chicago-r11-turn-control.yml` disponibiliza os artefatos.

A malha industrial permanece procedural, inspirada no PS1. Os GLBs originais e os pontos de missão do Undercover não foram alterados.

## Chicago R12 — continuidade dos setores originais e orientação pelo piso PS1

O passeio livre original agora troca setores distantes por setores mais próximos quando o cache está cheio, mesmo antes de atingirem o raio de descarregamento. Uma margem de 2 unidades OBJ reduz trocas repetidas nas bordas. O limite de memória e o descarte de geometria continuam ativos; o atlas compartilhado é preservado.

Um plano compacto acompanha a posição e direção do carro, gerado diretamente dos bits da máscara extraída dos 54 GLBs. Mantém a proporção geográfica, sem grade de 80 e sem rótulos de bairros inventados. Tecla M oculta/exibe. As áreas claras são pisos candidatos: não são ruas certificadas nem água classificada.

Validação local: 587 testes Node passaram, incluindo reprodução do cache cheio que falhava antes da correção. Nenhuma validação visual em navegador foi executada nesta rodada. A campanha Undercover permanece procedural; esta revisão não migra missões, não acrescenta relevo e não certifica fidelidade percentual.

## Chicago R13 — geografia procedural do Undercover na orla norte

A mudança é aplicada ao `CityBuilder` da campanha: avenida curva de 240 unidades, com duas faixas (12,6 de largura), acompanhando a margem do lago entre z=80 e z=320. Quatro acessos unem a avenida às ruas de z=80/160/240/320. Três células externas em x=360 são reservadas antes da geração de edifícios/calçadas, evitando quarteirões sobre o novo corredor. Lincoln Park passa a ocupar três células ao norte em x=280; a placa acompanha a nova área. O parque preexistente é preservado e duas células antes edificadas passam a ser parques.

O eixo fica 17 unidades a oeste da margem física, e as faixas foram verificadas secas em amostras de 2 unidades. Não foram deslocadas a casa de Tanner, a garagem secreta, a estação, o estádio, os pontos iniciais ou objetivos das missões. O tráfego em grade não passa automaticamente a usar a avenida nova. A R12 do passeio livre original está incluída.

São coordenadas procedurais adaptadas, não ruas extraídas/certificadas do PS1. A revisão não homologa a campanha completa nem elimina a grade antiga. Validação: suíte Node e verificação de sintaxe; inspeção visual em navegador ainda pendente.

## Chicago R14 — parcelamento global e referência de pavimentação original

O Undercover passa a usar `DriverChicagoCityPlan` nos quarteirões comuns. Os 13 setores têm uso do solo próprio: casas geminadas com pátios no oeste/norte, comércio em Greektown/Chinatown, galpões em Goose Island, apartamentos na Gold Coast, torres no Loop e parques concentrados na orla. Os lotes geram AABBs e instâncias visuais com as mesmas larguras e profundidades, nos dois níveis de LOD. As fachadas genéricas de 38 unidades deixam de ser aplicadas aos lotes menores. Casa, estação, garagens e estádio conservam as construções interativas.

Becos residenciais são adicionados somente quando o corredor de cada acesso é seco e livre de colisores, e seu asfalto acompanha a altura física das calçadas. Meigs recebe pista de 132 unidades e dois acessos à avenida leste, além de hangar com volume físico. Nenhuma missão ou percurso foi deslocado nesta revisão.

`tools/chicago-reference-streets.py` inspeciona todos os 54 GLBs e seus UVs, separando superfícies com marcas de pista, pavimento comum, grama e água em `chicago/reference-street-survey.json` e na imagem de referência. Os hashes ligam cada registro aos arquivos efetivamente lidos. A extração percorreu 1.544.872 triângulos. Reproduzir: `python3 tools/chicago-reference-streets.py --preview chicago/reference-street-survey.png` (NumPy e Pillow).

**Limite principal:** a extração ainda não é a rede viária do Undercover. O jogo conserva a grade de 80 e as ramificações anteriores; os bairros têm posições adaptadas. Classificar todo o parcelamento NÃO conclui a reconstrução de todas as curvas, margens, pontes e ligações PS1. O mapa inteiro ainda não está certificado, e os lugares das missões ficam para depois da validação da malha nova. Não usar esta revisão como alegação de mapa ou campanha 100% concluídos.

Validação local: 599 testes Node passaram. O teste de navegador `chicago-ps1-undercover-visual.cjs` também confere o parcelamento novo, dimensões físicas, becos, aeródromo e 13 placas, mas sua execução é registrada separadamente no GitHub Actions.

Revisão independente R14: corrigidas duas regressões antes da publicação. A área inteira das calçadas é confrontada com a costa, e pedestres/travessias usam os centros das calçadas em vez dos centros dos sublotes. As regressões foram reproduzidas falhando e passaram após as correções.

## Chicago R15 — primeira rua derivada da forma observada no PS1

`tools/chicago-reference-network.py` transforma a referência dos 54 GLBs em um grafo **candidato** de superfícies: 3.230 nós, 4.279 conexões e 119 componentes. O grafo inclui pavimento sem marcação, portanto também pode incluir pátios/calçadas; cruzamentos projetados podem ser passagens em níveis distintos. Não é usado automaticamente por tráfego ou missões e não certifica a conclusão do mapa.

O mesmo extrator rastreia uma curva em S sobre **100 pixels efetivamente observados no pavimento marcado**, preservando o hash da fonte. A forma é ajustada por rotação e escala uniforme entre as avenidas (-320,-80) e (-260,-160), substituindo o quarteirão residencial comum (-280,-120). A posição é adaptada ao clone; não se afirma que essa curva pertencia a Ukrainian Village no jogo original.

A rua nova tem 8 unidades de largura e atravessa o antigo lote fora da grade. A calçada quadrada anterior é retirada antes da construção, três casas são recolocadas fora da faixa e seus volumes visuais/físicos usam a mesma planta. As casas assentam em y=0, sem a elevação artificial dos passeios antigos. Casa de Tanner, estádio, garagens, estação e lugares das missões continuam preservados.

Reprodução da extração: `python3 tools/chicago-reference-network.py` (NumPy e SciPy). O teste Node comprova hashes, pixels da fonte, transformação uniforme, afastamento das casas e largura seca em todo o corredor. O teste gráfico existente do Undercover ganhou dois replays com `DriverVehicle.updatePhysics` real, em sentidos opostos, sem teleportar entre pontos e sem outros veículos no corredor; os resultados são publicados separadamente no GitHub Actions.

**Ainda pendente:** transformar o restante do grafo candidato em ruas verificadas, reconstruir as margens e certificar pontes/níveis; só então reposicionar integralmente as missões. A R15 não declara o mapa inteiro PS1 pronto.

Validação R15: **603 testes Node passaram**. Na revisão independente não foram encontrados bloqueios críticos/importantes. O runner gráfico passou pelos dois replays da curva nova e pelos testes R4–R7 de Goose Island. A suíte completa das quatro cidades é registrada no Actions; a conclusão de todo o mapa não é inferida desses testes. A planta comparativa está em `docs/chicago-r15-planta-comparativa.png` (diagrama, não screenshot do jogo).

### Chicago R16 — prolongamento contínuo da referência

A rua da R15 ganhou um prolongamento ao norte com o **mesmo alinhamento e escala**,
extraído de 119 pixels de pavimento observado do PS1. O novo traçado usa pavimento
marcado e liso para atravessar pequenas interrupções de textura na fonte. Outro
quarteirão comum foi liberado e reconstruído com três casas e colisores próprios.
O teste gráfico percorre a ligação R16 + R15 inteira nos dois sentidos usando a
física real do carro. A posição continua adaptada ao Undercover; o restante da
malha original ainda está em reconstrução, e as missões não foram deslocadas.

Validação R16: 605 testes Node passaram. O runner gráfico 40891102102 passou o
percurso conjunto nos dois sentidos, sem água, bloqueio ou submersão, com os
limites de dano e afastamento lateral verificados. Revisão independente sem
defeitos críticos/importantes. Isso valida esse corredor, não o mapa PS1 todo.

### Chicago R17 — circuito oeste baseado na referência

O braço oeste da mesma referência agora fecha um circuito com a R16, usando as
mesmas duas cabeceiras e a mesma transformação uniforme da R15. O pavimento foi
extraído dos pixels observados na janela oeste; o corredor fica a oeste da grade
antiga, sem remover casas ou deslocar missões. A posição no Undercover continua
adaptada: não representa certificação da localização original nem do mapa todo.
Os testes gráficos agora incluem uma volta completa nos dois sentidos e uma
captura do circuito, além dos percursos anteriores.

Validação R17: **607 testes Node passaram**; o runner 40901020242 passou a volta
completa nos dois sentidos e manteve as validações R15/R16. Foram 123 pixels
observados na fonte, cerca de 129 unidades de rua nova e 253 por volta. A extração
dos sete arquivos de rede/curvas foi reproduzida byte a byte. Revisão independente
sem bloqueios críticos/importantes. O mapa completo e a mudança das missões seguem
pendentes, nessa ordem.

### Chicago R18 — ligação norte e travessia física do canal

A referência continua da cabeceira norte do circuito R16/R17 por mais 187 unidades,
a partir de 180 pixels de pavimento observado do PS1 e com o mesmo alinhamento.
A travessia do canal procedural recebeu tabuleiro elevado, rampas, corrimãos com
colisão e aberturas correspondentes nos muros visuais e físicos das duas margens.
A água permanece ao lado do tabuleiro. Essa ponte tem altura reconstruída para o
Undercover; não é uma certificação da ponte original. Nenhuma missão foi movida.
O teste gráfico inclui travessia real nos dois sentidos e mantém os replays R15-R17.

Validação R18: **611 testes Node passaram**. O runner 40903434279 passou a
travessia nos dois sentidos com física real e os percursos R15-R17. O contorno
convexo do tabuleiro é compartilhado pela máscara de água, geometria e corrimãos;
as superfícies das rampas são cortadas nas mesmas mudanças de altura da física.
A revisão independente não encontrou bloqueios críticos/importantes. Os nove
arquivos gerados foram reproduzidos byte a byte. O mapa completo segue em
reconstrução; mudar as missões continua sendo a etapa posterior.

### Chicago R19 — entroncamento norte com três ruas conectadas

A ligação da ponte R18 agora continua por uma rede de três trechos extraídos do
pavimento observado do PS1: chegada ao entroncamento, continuação norte e ramal
para a avenida existente. São aproximadamente **242 unidades de ruas novas**,
com uma cabeceira única compartilhada entre os três trechos. O quarteirão comum
(-280,280) foi reconstruído com três casas fora das pistas; o estádio permanece
preservado. O teste gráfico inclui os dois caminhos nos dois sentidos com física
real do carro. A posição continua adaptada ao Undercover, e as missões não mudam.

Validação R19: **614 testes Node passaram**. O runner 40906667252 passou os
quatro percursos norte, sem colisões/submersão e sem pontos amostrados do volume
de colisão fora do asfalto renderizado. O entroncamento ganhou um alargamento
pavimentado real para as conversões. Os replays R15-R18, o estádio e o marcador
de missão foram preservados. Revisão independente sem bloqueios. A reconstrução
do mapa completo ainda não terminou; as missões permanecem nos lugares atuais.

### Chicago R20 — base mundial ampliada e arterial oeste

O limite antigo em 410 unidades impedia continuar a referência. Chicago agora
usa limites retangulares calculados para incluir a projeção completa dos 54
setores, na mesma escala da R15, mantendo todo o cenário anterior. O terreno,
o canal e o lago visível acompanham essa ampliação; Havana, Vegas e Rio mantêm
seus limites anteriores. A área nova gramada é **base ainda não reconstruída**,
não uma declaração de que o mapa original inteiro ficou pronto.

Uma arterial oeste de aproximadamente **380 unidades**, extraída de 346 pixels
de pavimento observado, continua a R19 e atravessa a antiga borda até z≈632.
Nenhuma missão ou construção existente foi reposicionada. A validação inclui
limites reais, troca de cidade, água visível/física e direção nos dois sentidos.

Validação R20: **619 testes Node passaram**. O runner 40924898757 passou a
direção nos dois sentidos além da antiga borda, os replays R15-R19 e a checagem
da extensão visível do lago. Revisão independente sem bloqueios após a correção
da água fora do cenário antigo. Os 15 arquivos gerados foram reproduzidos byte a
byte. Os três novos GLBs de pedestres enviados ao repositório foram preservados.

### Pedestres adicionais enviados ao GitHub

`mendingo.glb`, `mulher 2.glb` e `mulher 3.glb` agora ocupam três vagas normais
entre os 28 civis. Os modelos masculino e feminino anteriores permanecem ativos.
Cada novo personagem usa seu próprio esqueleto, caminhada e corrida, com as
mesmas rotas, travessias, paradas e esquivas da IA existente. Os modelos são
carregados em sequência e reutilizados ao trocar de cidade. Se um arquivo falhar,
o pedestre procedural continua visível. As texturas dos três novos modelos são
limitadas a 1024 no carregamento para reduzir memória; os GLBs originais não foram
alterados. As missões e a reconstrução do mapa não mudam nesta atualização.

Validação dos pedestres adicionais: **621 testes Node passaram**. O runner
40927658665 validou os cinco modelos em Chicago e Havana, skinning real, animações,
pausa, texturas até 1024 e reutilização dos mesmos rigs na troca de cidade, com
apenas um download por arquivo novo. Revisão independente sem bloqueios.

### Veículos adicionais enviados ao GitHub

Histórico R65: os modelos GLB das caminhonetes e da moto foram adicionados
ao repositório. **R66 substitui a localização estacionada anterior**: agora as
duas caminhonetes, a van e a moto circulam como tráfego de IA em faixas livres.
Tanner pode pará-los e dirigi-los; a física da moto e o armazenamento dos quatro
modelos na garagem permanecem independentes do visual GLB.

O barco de pesca fica ancorado ao sul do Navy Pier, em Chicago, como cenário;
não há controles de navegação. Os quatro GLBs originais foram preservados. O
carregador reutiliza um template por arquivo, limita texturas a 1024 e mantém
fallback procedural se houver falha. A tecla M alterna os modelos como antes.
