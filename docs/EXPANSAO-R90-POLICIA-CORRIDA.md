# R90 — Polícia por nível de procurado, corrida de rua contra IA e dirigibilidade por veículo

**Data:** 06/12/2026 • **Base:** R89 • Terceiro checkpoint da expansão.

## Implementado
- **CP09 — Despacho policial (`js/police/police-dispatch.js`):** estrelas (felony) definem quantas viaturas respondem: 1★ até 110 m, 2★ 200 m, 3★ 320 m, 4–5★ todas (4★ continua ativando os bloqueios móveis existentes). Viatura engajada segue na perseguição até o procurado zerar (redução gradual). **Rádio entre viaturas:** quem enxerga Tanner repassa a posição às engajadas sem visão (a cada 1 s, válida 4 s); sem ninguém vendo, todas vão ao último ponto conhecido e a busca R57 assume. HUD mostra ★ + **AVISTADO/BUSCA**. Nenhuma viatura é criada ou teletransportada. **Civis encostam** quando uma viatura engajada mais rápida chega a até 32 m atrás.
- **CP07 #4 — Corrida de rua contra IA (15/15 atividades):** um carro civil próximo vira rival, com contagem de 3 s, rota A* pelas ruas até 4 checkpoints, posição (1º/2º) e distâncias no HUD; derrota se o rival cruzar antes. O rival fura o vermelho como a polícia em perseguição, mas para para carros e bloqueios.
- **CP09 — Ultrapassagem e recuperação de rota:** preso >1,2 s atrás de veículo parado, o rival desvia para a lateral livre por 3 s numa reta travada no mundo. Sem progresso real por 4 s, o vigia marca o quarteirão como engarrafado e replaneja com A* que evita trechos bloqueados, partindo do cruzamento atrás do carro quando ele está dentro do engarrafamento. 3 falhas seguidas = rival abandona (o jogador não perde).
- **Correção no planejador compartilhado (`DriverPursuitNavigation.plan`):** o cruzamento inicial é descartado quando fica atrás do veículo e o trecho direto é dirigível. Antes, o carro dava meia-volta até ele. Vale também para missões e polícia; regressões de missão e perseguição aprovadas.
- **CP08 — Dirigibilidade por carroceria (carro do jogador):** muscle, utilitário, ônibus, limusine, moto e viatura com freio/aderência próprios, combinados às melhorias da oficina; mostrados na oficina e na concessionária. O carro volta à física original quando deixa de ser dirigido pelo jogador (NPCs e missões intactos).

## Bugs encontrados e corrigidos no caminho
1. Rival dava meia-volta: nó inicial do A* atrás do carro (corrigido no planejador compartilhado).
2. Rival preso no vermelho (comportamento de piloto de racha ajustado).
3. Ultrapassagem em círculo: alvo calculado pelo heading atual (agora reta travada).
4. Rival preso em engarrafamento de duas faixas (A* com trechos evitados).
5. Vigia por velocidade não detectava vai-e-vem (agora por progresso real).
6. Viaturas continuavam engajadas após zerar o procurado (limpeza no rádio).

## Testes
- Node 22: **1.147/1.147** (12 novos em `tests/police-race-handling-r90.test.cjs`).
- Chromium novo `tests/police-race-r90-browser.cjs` (3 execuções seguidas aprovadas): 30 s simulados com IA/física/colisões reais — rival percorre 294–469 m sem água/prédios e avança após desvios; 2★ deixa viaturas distantes de fora, 4★ engaja as 4; sem teletransporte (≤37 m em 3 s); HUD AVISTADO; desengaja ao zerar; utilitário 0,82/0,84 e restauração ao virar NPC.
- Regressões aprovadas: navegação de perseguição de Chicago, `playtest-gameforge-p0`, `p1-save`, `p1-city-transitions`, conclusão/sequência/guia de missões, testes R88 e R89.

## Pendências reais
Ultrapassagem/desvio para civis comuns (hoje só o rival); polícia ainda usa a frota fixa por cidade (sem reforço vindo de fora do mapa); CP02, CP03, CP10, CP11; decimação de GLBs; hardware real; Node 24 no CI.
