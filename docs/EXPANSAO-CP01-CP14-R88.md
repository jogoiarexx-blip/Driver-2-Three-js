# R88 — Expansão de mundo aberto: auditoria CP01, economia, comércio, propriedades, trabalhos e otimizações

**Data:** 06/12/2026 • **Base:** `main` em `8af1fbc` (R87) • **Natureza:** primeiro checkpoint incremental da expansão de mundo aberto. Não é a expansão completa.

## 1. CP01 — Auditoria técnica (leitura de código + medições)

Notas de 0 a 10 para o estado **antes** desta revisão. A nota reflete o que foi verificado por leitura de código, testes existentes e execução real no Chromium; não substitui partida humana completa nem hardware real.

| Subsistema | Nota | Estado | Observações verificadas |
|---|---|---|---|
| Motor principal (`driver2-game-engine.js`, 3.830 linhas) | 6 | Completo, monolítico | Loop único, HUD, radar, missões e eventos no mesmo arquivo. Pausa em aba oculta já existe. |
| Construção das cidades (`city-builder.js` + ~60 módulos Chicago) | 6 | Completo/experimental | Grade de 80 m com muitos remendos por revisão (R48–R85). 54 setores PS1 existem, **0 homologados** (ver R71). |
| Trânsito | 6 | Completo, com sobreposições | Vários grafos (R48, R49, R51) coexistem; IA distante já dorme parcialmente. |
| Física dos veículos | 7 | Completo | `DriverArcadePhysics` separado e testado. Não havia parâmetros de freio/aderência por carro. |
| Colisões | 7 | Completo | Grade espacial AABB (`DriverSpatialCollisionGrid`). |
| Polícia | 6 | Completo/incompleto | Busca por região (R57), bloqueios; sem níveis de procurado em estrelas. |
| Campanha e missões | 6 | Incompleto | 15 etapas descritas; testes automatizados de sequência, mas **partida humana integral ainda não certificada**. |
| Garagem e salvamento | 7 | Completo | Save v2 com migração v1; garagem fixa em 5 vagas. |
| Controles, interface, carregamento | 6 | Completo | Menu de pausa, carregamento progressivo real. |
| **Economia, comércio, propriedades** | **0** | **Ausente** | Nenhum dinheiro, loja ou imóvel existia. |
| **Missões secundárias de mundo aberto** | 2 | Ausente/parcial | Só os Driving Games clássicos e regionais. |
| **Desempenho em hardware fraco** | **3** | Crítico | Ver §2: ~1,2–1,6 milhão de triângulos por quadro. |

**Bugs e problemas encontrados:**
- **Sem LOD de veículos**: cada carro GLB (~39 mil triângulos) era desenhado mesmo a 300 m, encoberto pela névoa. Era ~90% do custo de geometria em Chicago.
- **Pedestres GLB muito pesados**: alguns modelos têm ~233 mil triângulos cada (`char1`) e eram desenhados até 235 m.
- **Sombra PCF suave 1024 sempre ligada**, inclusive em celulares.
- Sistemas duplicados: três redes de navegação de Chicago (R48/R49/R51) e várias camadas de conectores (R48/R50) convivem; não removidos nesta revisão para não quebrar missões.
- Tailwind e Three.js vêm de CDN; o jogo não abre se o CDN estiver bloqueado (observado neste ambiente de QA).

**Baseline de testes:** 1.105/1.105 testes Node 22 verdes antes das alterações.

## 2. Desempenho — antes e depois (CP01/CP14)

Ferramenta nova: `node tools/perf-probe.cjs --label X --preset baixo`. Chromium headless com **SwiftShader (CPU)**, 1280×720, carro acelerando 8 s por cidade. **Os FPS absolutos são de renderização por software: servem só para comparação relativa. As metas de 60 FPS (GTX 1050) e 30 FPS (Android) NÃO estão certificadas** — exigem medição em hardware real.

| Cidade | Versão | FPS médio | 1% low | Frame p50/p99 (ms) | Draw calls | Triângulos | Carga (ms) |
|---|---|---|---|---|---|---|---|
| Chicago | Antes | 1,92 | 1,58 | 533/633 | 583 | 1.456.649 | 6010 |
| Chicago | Médio* | 4,60 | 2,86 | 200/350 | 544 | 774.908 | 3112 |
| Chicago | Baixo | 7,31 | 4,28 | 133/233 | 452 | 265.878 | 3170 |
| Chicago | Muito Baixo | 11,43 | 6,00 | 83/167 | 325 | 201.706 | 2951 |
| Havana | Antes | 2,98 | 2,14 | 317/467 | 402 | 1.361.465 | 2149 |
| Havana | Baixo | 9,61 | 4,00 | 100/250 | 304 | 347.833 | 1581 |
| Havana | Muito Baixo | 13,82 | 6,00 | 67/150 | 233 | 184.551 | 1139 |
| Las Vegas | Antes | 3,18 | 2,14 | 300/467 | 419 | 1.243.032 | 1705 |
| Las Vegas | Baixo | 11,23 | 5,45 | 83/183 | 287 | 324.995 | 1157 |
| Las Vegas | Muito Baixo | 15,75 | 9,23 | 67/100 | 235 | 207.409 | 852 |
| Rio | Antes | 2,73 | 1,94 | 350/517 | 403 | 1.583.951 | 2240 |
| Rio | Baixo | 9,32 | 5,00 | 100/200 | 294 | 400.181 | 741 |
| Rio | Muito Baixo | 15,93 | 10,01 | 67/100 | 224 | 198.515 | 710 |

\* Médio e Alto foram medidos antes do corte de distância dos pedestres por preset. Tabela completa (inclui Alto) nos JSON de `qa-artifacts/perf/` gerados pela ferramenta.

**Resumo:** no preset Baixo, triângulos caíram 72–82% e o FPS relativo subiu de 2,9× a 3,8×. Heap JS variou entre execuções (110–270 MB) sem tendência confiável; memória não é declarada como melhorada.

## 3. O que foi implementado

### CP14 — `js/render/driver-graphics-quality.js`
- Presets **Muito Baixo / Baixo / Médio / Alto** no menu de pausa (persistidos em `driver2-graphics-v1`); escolha automática conservadora por tipo de ponteiro, memória e núcleos.
- **LOD de veículos**: carros distantes trocam o GLB por um volume de 24 triângulos (geometria/material compartilhados) e são ocultados além da distância de corte. O carro do jogador, alvos de missão e carros em animação de porta nunca são simplificados. Atualização escalonada (~0,25 s por carro) com histerese de 8%.
- **Resolução dinâmica** em todas as situações (antes, só em interiores no mobile): cai uma etapa abaixo de 80% da meta (60 FPS desktop / 30 mobile) e só sobe após 3 janelas boas.
- Névoa, plano distante, sombra (desligada em Muito Baixo/Baixo; mapa 512 no Médio) e raio visível de pedestres por preset.

### CP04 — `js/gameplay/driver-economy.js`
Saldo inicial $500, crédito/débito validados (inteiros, positivos, finitos, limite máximo), histórico (150 últimas), **recompensas por id único** (missão paga só na 1ª conclusão; cada trabalho tem id próprio), compra/venda de imóveis, renda periódica (a cada 5 min de jogo, acumula até 5 dias), combustível opcional, patrimônio. Chave própria `driver2-economy-v1` + cópia de segurança; save corrompido recupera a cópia ou recomeça sem travar. **Saves antigos da casa continuam válidos** (formato intocado). Dinheiro exclusivamente virtual.

### CP05/CP06/CP07/CP12 — `js/gameplay/driver-open-world.js`
- **5 estabelecimentos por cidade** (oficina, posto, restaurante, concessionária, loja) e **10 imóveis** com os preços do documento, posicionados em calçadas **validadas em execução** (sem prédio, sem água, sem desnível, com faixa livre ao lado), priorizando calçadas com fachada atrás. Placa 3D, anel no chão e ícone no radar.
- Tecla **K** (ou botão 🏪 no celular) abre o painel; o jogo pausa enquanto ele está aberto.
- **Oficina:** reparo real de motor/carroceria, pneus/calotas, pintura (6 cores) e melhorias de motor/freios/suspensão em 3 níveis que alteram a física (novos multiplicadores opcionais em `arcade-dynamics.js`, padrão 1 = comportamento original).
- **Concessionária:** 8 modelos com carrocerias e físicas diferentes, escolha de cor, compra enviada à garagem de Tanner, venda a 60%.
- **Posto:** abastecimento, lavagem e **opção para desligar o consumo** (experiência clássica). Tanque vazio limita a velocidade, nunca imobiliza; missões principais não consomem combustível.
- **Restaurante/loja:** comida (fôlego extra de corrida a pé — não há sistema de vida) e contratos de entrega.
- **Imóveis:** compra/venda, renda acumulada para retirar no local, vagas extras de garagem (garagem agora expansível até 20 sem descartar carros salvos), **salvar o jogo em imóveis com esse serviço** (tecla F a pé), desconto da oficina de Havana e contratos exclusivos.
- **Trabalhos:** Táxi, Entrega de pizza (exige moto) e Transportadora (exige van/caminhonete): busca/entrega, cronômetro, pagamento por distância e tempo, desconto por dano, derrota por tempo, abandono ou destruição, repetição ilimitada. Só no passeio livre; **cancelados sem efeito na campanha** quando uma missão principal começa ou a cidade muda.
- **HUD:** saldo, combustível, notificações de recompensa/compra, cronômetro e distância do trabalho. **Painel Central:** Progresso (saldo, patrimônio, missões, trabalhos, imóveis, veículos, vagas, melhorias, últimas transações) e Mapa (filtros dos ícones do radar e distâncias).

## 4. Testes executados
- Node 22: **1.122/1.122** (1.105 anteriores + 17 novos em `tests/open-world-economy.test.cjs`). Node 24 **não executado** neste ambiente (sem rede para instalar); fica para o CI.
- Chromium real (novo): `tests/open-world-economy-browser.cjs` — locais válidos nas 4 cidades, reparo, melhoria, compra negada sem saldo, imóvel amplia garagem, carro comprado na garagem, valores inválidos, táxi completo pago uma vez, cancelamento por missão, persistência após recarregar, LOD ativo, zero erros de página.
- Regressão Chromium existente aprovada: `playtest-gameforge-p0`, `p1-save`, `p1-city-transitions`, `driver2-garage-wrigley-radar.smoke`, `structure-smoke`, `chicago-r85-mobile-browser`, `chicago-mission-completion.smoke`, `chicago-missions-home.smoke`, `uploaded-traffic-r66-browser`.

## 5. Pendências reais (não feitas nesta revisão)
- **CP02** ruas/setores PS1, **CP03** interiores novos e bairros, **CP08** novos GLBs/animações de veículos, **CP09** IA de trânsito/polícia, **CP10** a pé, **CP11** auditoria jogada das 15 missões: **não iniciados**.
- CP07: 12 das 15 atividades secundárias ainda faltam (corridas, contrarrelógio, guincho, ambulância, etc.).
- CP12: rota pelo grafo real de ruas (hoje a linha do radar é direta) e mapa em tela cheia.
- CP14: compressão/decimação dos GLBs de pedestres (~233 mil triângulos) e veículos; InstancedMesh adicional; medição em GTX 1050 e Android real.
- Economia: multas policiais e renda de empresa de táxi vinculada a frota ainda não implementadas.
- Melhorias da oficina valem para qualquer carro dirigido por Tanner (não por veículo).
