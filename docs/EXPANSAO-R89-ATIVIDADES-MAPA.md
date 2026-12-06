# R89 — Atividades secundárias, mapa em tela cheia, rota pelas ruas, HUD e otimização

**Data:** 06/12/2026 • **Base:** R88 (`r88-open-world-economy`) • Segundo checkpoint da expansão.

## Implementado
- **CP07 — 13 atividades + colecionáveis + contratos (14 de 15 itens):** Táxi, Pizza, Transportadora, Contrarrelógio (5 checkpoints), Recuperação de veículo, Guincho (reboque real 7,5 m atrás), Ambulância (pagamento cai com batidas), Motorista particular (limusine; conforto: batidas e >110 km/h reduzem o valor), Perseguição (abalroar suspeito real do trânsito), Fuga (nível de procurado real, vence ao despistar a polícia), Transporte turístico (3 paradas), Desafio de drift e Desafio de estacionamento. Motor genérico de etapas em `js/gameplay/driver-side-activities.js`; cada atividade tem requisito de veículo, dificuldade (★), cronômetro, derrotas (tempo, abandono >12 s, carro destruído, alvo perdido), pagamento único por id e repetição. **Colecionáveis:** 6 por cidade, $250 cada, $1.000 pela coleção, posições determinísticas e persistentes. **Pendente:** corridas de rua contra IA (item 4).
- **CP12 — Mapa ampliável (Tab / botão 🗺):** `js/ui/driver-world-map.js` desenha a cidade a partir dos dados físicos (água, caixas de colisão dos prédios, faixas dirigíveis) em 33–139 ms, uma vez por cidade. Zoom, arrasto, filtros (inclui polícia e colecionáveis), clique marca destino na faixa livre mais próxima. **Rota A\*** pela grade viária real (`DriverPursuitNavigation`), recalculada só quando destino ou quarteirão mudam (0,3–2,7 ms medidos); radar e mapa desenham a rota pelas ruas e a distância real. Estrelas de procurado (felony → 0–5 ★) no HUD.
- **HUD:** painel de dinheiro no estilo retrô, saldo anima ao ganhar/gastar, estrelas pulsam a partir de 2 ★, notificações animadas, caixa de objetivo com distância/tempo/pontuação por tipo de atividade, botões escondidos nos menus.
- **Gráficos:** carros distantes com rodas e vidros (silhueta de carro, ainda ~1% do GLB); filtragem anisotrópica 4× (Médio) / 8× (Alto) nas texturas da cidade.
- **Otimização:** MSAA desligado em Muito Baixo/Baixo (vale ao recarregar, com aviso no menu), `powerPreference: high-performance` (GPU dedicada em notebooks), radar 2D limitado a ~30 Hz.

## Desempenho (SwiftShader, comparação relativa — não certifica hardware real)
| Cidade | Antes (R87) FPS / triângulos | R88 Baixo | R89 Baixo FPS / 1% low / draw calls / triângulos |
|---|---|---|---|
| Chicago | 1,92 / 1.456.649 | 7,31 | **13,57 / 6,32 / 373 / 247.198** |
| Havana | 2,98 / 1.361.465 | 9,61 | **15,40 / 5,22 / 243 / 352.710** |
| Las Vegas | 3,18 / 1.243.032 | 11,23 | **16,59 / 8,00 / 242 / 412.111** |
| Rio | 2,73 / 1.583.951 | 9,32 | **14,22 / 7,06 / 266 / 465.065** |

## Testes
- Node 22: **1.135/1.135** (13 novos em `tests/side-activities-r89.test.cjs`; teste R58 atualizado: o AA agora segue o preset e continua ligado sem preset salvo).
- Chromium novo `tests/side-activities-r89-browser.cjs`: rota A* válida trecho a trecho nas 4 cidades, mapa abre/pausa/marca destino/fecha, colecionável, contrarrelógio, fuga com polícia real, perseguição, recuperação, estacionamento e guincho com caminhonete da frota; zero erros de página.
- Regressões aprovadas: teste R88, `playtest-gameforge-p0`, `p1-save`, `p1-city-transitions`, garagem/radar, conclusão e sequência de missões.

## Pendências reais
Corrida contra IA; CP02 ruas/setores PS1 (o mapa novo desenha a malha jogável atual, **não** certifica os 54 setores originais); CP03, CP08, CP09 (IA de polícia por níveis — hoje as estrelas só exibem o felony existente), CP10, CP11; decimação de GLBs; medição em GTX 1050/Android; Node 24 no CI.
