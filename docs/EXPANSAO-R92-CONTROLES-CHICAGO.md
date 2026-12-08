# R92 — Controles, portas, fachadas, HUD e validação medida de Chicago (CP02)

## Controles
`js/input/driver-gamepad.js` (Gamepad API, mapeamento *standard*: Xbox, PlayStation, Switch Pro).
- **Stick esquerdo**: direção analógica (zona morta 18%). **RT/LT**: acelerador/freio-ré analógicos.
- **A** ativar missão/trabalho · **B** freio de mão (fecha mapa/painel abertos) · **X** burnout/correr · **Y** entrar/sair do veículo
- **LB** olhar para trás · **RB** buzina/sirene · **Select** mapa · **Start** pausa · **L3** comércio/atividades (K) · **R3** câmera
- **D-pad**: cima radar · baixo faróis · esquerda navegação para casa · direita salvar em casa
- Vibração ao bater (quando o controle suporta). Teclado e toque continuam iguais; o analógico só vale para o jogador.
- Reusa os atalhos existentes por eventos de teclado: sem lógica duplicada.
Testes: `tests/gamepad-r92.test.cjs` (zona morta, eixos, mapeamento) e `tests/gamepad-r92-browser.cjs` (controle simulado dirige o carro real, Start pausa, Select/B mapa, L3 painel).
**Pendente:** testar com um controle físico real (só foi simulado) e navegar menus iniciais só com o controle.

## CP02 — validação setor a setor (medida, não declarada)
`tools/chicago-r92-sector-validation.cjs` roda no jogo real e, para cada setor, amostra 196 pontos do quadrilátero
adaptado ao mundo (`chicago/sector-inventory-r30.json`) medindo água, prédios, faixas, degraus de altura e alcance por A*.
Resultado em `chicago/sector-validation-r92.json`:

| Veredito | Setores |
|---|---|
| via-ligada | 20 |
| alem-da-malha-dirigivel | 32 |
| via-ligada-com-degrau | 1 |
| sem-via-medida | 1 |

- **Nenhum setor está certificado** (`sectorsCertifiedForGameplay = 0`): falta teste humano (E4) e dispositivo real (E5).
- **Achado importante:** só 21 setores caem dentro da malha de ruas
  que o A* e as missões usam (±320 m). 32 setores ficam além dela
  (até z≈1.390). Neles existem corredores de referência antigos (R15–R81), mas não a grade de rotas/tráfego/missões.
- **Correção de medição:** a primeira versão contava 37 setores "ligados" porque o A* *encosta* o destino no limite da malha;
  passou a ser classificado como "além da malha". O número honesto é o da tabela.
- Setor `04_01`: 196/196 amostras bloqueadas por prédios, sem via medida. Setor `03_01`: degrau de 1,3 m entre vias vizinhas.

## Próximo passo real do CP02
Estender a grade de rotas/tráfego para os 32 setores restantes e tratar `04_01` e `03_01`, validando cada um com o mesmo relatório.

## Portas e animação de subir/descer (todos os veículos)
- **Causa:** os carros com modelo GLB perdiam as portas articuladas (só o fallback procedural tinha), então a porta nunca abria.
- `DriverVehicleDoorsR58.attachSized` cria portas a partir da caixa do modelo GLB (carro, picape, limusine, caminhão; **ônibus: porta de correr**). Fechada fica invisível; aberta mostra painel, vidro, maçaneta e vão escuro. A cor da lataria é estimada da textura do GLB (`estimatePaint`).
- `DriverVehicleMount.sway`: a carroceria afunda e assenta com um repique ao entrar e se alivia ao sair (mais forte em ônibus/caminhão); `playDoor` toca estalo ao abrir e batida ao fechar. Motos continuam com o rig próprio.
- Teste: `tests/vehicle-doors-r92-browser.cjs` (5 tipos de veículo com GLB; saída real abre 100% a porta, balança e restaura tudo).
- **Pendente:** viaturas com `policeDoorRig` seguem o rig próprio; porta de passageiro dupla em limusine e barco/ônibus escolar com porta dedicada.

## Prédios que eram caixas lisas
- `js/world/building-facade-r92.js` troca UV/material da caixa por fachada com janelas (4 estilos, textura compartilhada), cornija e equipamentos de telhado. **Mesma pegada, altura e colisores.**
- Aplicado a: Sears Tower (9 hastes em cortina de vidro, era a caixa escura gigante da captura), Merchandise Mart, 34 prédios das ruas secundárias R48/R50/R52 e galpões da Goose Island Norte.
- Teste: `tests/building-facade-r92.test.cjs` (UV) e `tests/hud-facades-r92-browser.cjs` (0 caixas lisas nesses grupos).
- **Pendente:** Marina City e Water Tower já tinham detalhes; galpão enterable `(200,-200)` das outras cidades ainda é um volume simples; iluminação noturna das janelas.

## HUD
`js/ui/driver-hud-r92.js`: bússola de objetivo (seta + distância até destino/atividade/marca da missão), dicas de controle contextuais (teclado ou controle, conforme o último dispositivo usado), alertas de combustível baixo e carro quase destruído, barras de dano/delito pulsam em estado crítico. Só lê o estado do jogo. Teste: `tests/hud-r92.test.cjs` + navegador.

## R93 — Tanner a pé (CP10, primeira parte)
- **Deslizar em paredes e postes:** ao bater na diagonal, Tanner agora segue ao longo da superfície (testa os componentes X e Z), em vez de parar seco. Interiores R83–R85 continuam com a varredura própria.
- **Fôlego:** correr gasta ~7 s, andar recupera e, sem fôlego, ele continua andando (nunca trava); volta a correr com 25%. Barra de fôlego no HUD só quando não está cheio. Comida (CP05) reduz o gasto.
- **Controle analógico a pé:** stick gira proporcionalmente; gatilho define andar/correr.
- Teste: `tests/tanner-foot-r93-browser.cjs`.
- **Pendente do CP10:** pular/escalar, mira e armas a pé, roubar carro parado na rua com animação própria, interação com pedestres.

## R94 — Locais reais, interiores e trabalhos físicos

Pedido: remover placas que não fazem sentido, imóveis diferentes entre si com porta e interior, e acabar com a "central" de trabalhos.

- **Sem placas soltas.** Postes/sprites ("À VENDA $5000", "OFICINA MECÂNICA"…) foram removidos. Cada local recebe uma **fachada colada na parede** (`js/world/driver-place-buildings-r94.js`): porta, vitrine, toldo e letreiro rente à parede; se não há parede, um pequeno quiosque. Posto = cobertura + bombas. Imóveis à venda têm só uma plaqueta pequena ao lado da porta.
- **Locais com identidade própria:** casa, apartamento de luxo, garagem, restaurante, ponto de táxi, oficina, concessionária, loja, hospital, delegacia, transportadora, clube de corridas e posto — cada um com fachada e layout interior próprios.
- **Interiores sob demanda** (`js/gameplay/driver-place-interiors-r94.js`): a pé, perto da porta, `E` entra; só um interior fica carregado; ao sair é descartado (geometria, material, colisores). Atendimento (K/E) só no balcão, dentro do local. Parede e móveis são sólidos; a saída é a porta verde.
- **Sem central.** O painel "Trabalhos" e o mapa dentro do painel foram removidos (o mapa é a tecla Tab). `K` fora de um balcão abre só o resumo (saldo/progresso).
- **Trabalho por veículo (`X`, ou LB+RB no controle):** entre em qualquer **táxi** (do trânsito ou o táxi da empresa no ponto) → táxi / turismo; **moto de entrega** → pizza; **van/caminhonete** → transporte; **limusine** → motorista particular.
- **Trabalho por local:** hospital → ambulância; delegacia → perseguição; clube de corridas → corrida, contrarrelógio, drift, fuga; oficina → guincho; concessionária → recuperação; restaurante → estacionamento (manobrista).
- Veículos da empresa estacionam em frente (táxi, moto, van, ambulância, guincho). Reparos/melhorias na oficina valem para o seu carro estacionado a até 30 m.
- Portas novas respeitam as portas já existentes (≥ 14 m).

**Limites conhecidos:** interiores usam geometria agrupada simples (sem texturas); placas de bairro (GREEKTOWN etc.) ainda não foram revisadas; sem teste em hardware real nem com controle físico.

## R95 — Arma, vozes, bairros na tela, locais como edifícios reais

- **Posto, oficina, loja, concessionária, restaurante e táxi** agora são **edifícios próprios** em terreno livre (volume, portões/vitrines, toldo, bombas e cobertura do posto com loja de conveniência e totem de preços), não uma placa na parede de outro prédio. Se não há terreno, cai na fachada de parede.
- **Bairros:** as placas foram removidas do mundo. O nome aparece na tela ao entrar no bairro (estilo Vice City), `js/ui/driver-district-banner-r95.js`.
- **Arma do Tanner:** `B` saca/guarda (LT no controle), disparo com botão esquerdo do mouse ou `U` (RT), `Z` recarrega (12 balas + 60 de reserva, recarga automática), cadência limitada, pistola na mão ou no coldre, braço levantado. Atirar na rua gera procurado; entrar em veículo ou local guarda a arma; dentro de locais não se saca.
- **Sons:** tiro, recarga, saque/guardar, estalo sem munição, passos (rua/interior/corrida), sino da porta e zumbido de ambiente por tipo de local.
- **Vozes dos pedestres:** fala ambiente, reações a tiro/buzina/batida e conversa com `Y` perto de um pedestre. Usa a voz do navegador (pt-BR quando disponível, tom/velocidade por pedestre) e **sempre mostra legenda**.
- **Interiores:** rodapé, friso, luminárias e vigas; hospital com leitos, cortinas, monitores, recepção com cadeiras, raio-X e macas; delegacia com **cadeia (3 celas)**, beliches, quadro de procurados e mesas. Trabalho de policial na delegacia: "Policial: perseguição".

**Limites:** vozes dependem do navegador (sem vozes instaladas só há legenda); sem teste em hardware real/controle físico; jogador ainda não prende o suspeito na cela.

### R95 (complemento) — Policial, cadeia e mira
- **Trabalho de policial:** na delegacia, "Policial: perseguição" — abalroe o suspeito do trânsito até detê-lo e **leve-o à delegacia**; ele fica preso (até 3 presos aparecem nas celas ao entrar).
- **Mira da pistola:** a pose agora é calculada em espaço de mundo (braço e antebraço apontam para a frente do Tanner; cano alinhado ao tiro), independente dos eixos do esqueleto.

### R95 (complemento) — Diário de missões
Painel de resumo (K) com o **Diário de missões**: 15 missões da campanha por capítulo (Chicago, Havana, Las Vegas, Rio) marcadas como concluída, próxima ou bloqueada, com recompensa em dinheiro virtual. Lógica pura em `DriverCampaignFlow.journal` (teste `tests/mission-journal-r95.test.cjs`).

## R96 — Campanha validada, salto e malha de Chicago ampliada

- **Campanha:** `tests/campaign-r96-browser.cjs` inicia as **15 missões** (Chicago 8, Havana 1, Las Vegas 3, Rio 3) cada uma na sua cidade, confere objetivo e alvo, conclui pelo caminho real de conclusão, confere que a recompensa é paga **uma vez** e que o diário marca como feita. É teste de integração: **não substitui jogar cada missão** (não dirige os trajetos).
- **Salto do Tanner:** `Space` a pé (B no controle). Altura ~0,9 m, custa 12% de fôlego, não repete segurando, não salta sem fôlego, som ao saltar/cair. Obstáculos baixos que respeitam altura podem ser transpostos.
- **CP02 — malha de Chicago:** a rota A* (`DriverPursuitNavigation`) cobria só ±320 m; agora cobre todo o mundo quando origem ou destino ficam além disso (limite 900 nós). Missões atuais ficam idênticas. Medido (`chicago/sector-validation-r96.json`): **47 setores com via ligada** (antes 21), 1 com degrau, 5 isolados (00_05, 03_10, 04_09, 04_10, 06_07), 1 sem via. **Nenhum certificado** — falta teste humano (E4) e dispositivo real (E5).
- **Não feito nesta rodada:** animação de roubo de carro; armas além da pistola; escalada real de muros.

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

