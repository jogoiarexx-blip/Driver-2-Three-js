# R91 — Identidade de Havana, Las Vegas e Rio, desbloqueio pela campanha, civis que desviam e IA escalonada

**Data:** 06/12/2026 • **Base:** R90 • Quarto checkpoint da expansão.

## Implementado
- **CP03 — Cidades com cara de cidade (`js/world/regional-city-identity-r91.js`):** fora de Chicago, metade das quadras era praça (xadrez `(x+z)%160`). Agora ~2/3 dessas praças viram quarteirões típicos (23 por cidade), com geometria procedural própria:
  - **Havana:** casarões coloniais de 3–5 andares em tons pastel, arcadas com colunas no térreo, sacadas, cornijas, venezianas; carros antigos coloridos estacionados; fortaleza com farol do outro lado da baía (cenário).
  - **Las Vegas:** cassinos com torres de hotel e faixas de janelas acesas, letreiros neon verticais e marquises; motéis em L com piscina.
  - **Rio:** torres de apartamentos altas e claras com faixas de varanda/vidro, calçadão em ondas; morro de pedra arredondado no mar (cenário).
  Tudo em **até 2 malhas por cidade** (sólidos com cor por vértice + neon/janelas sem iluminação). Cada prédio e carro estacionado tem colisor real dentro do lote/faixa de estacionamento; nenhuma faixa de rua, calçada, cruzamento, quadra especial ou quadra junto ao canal é tocada. Determinístico por cidade.
- **CP11 — Desbloqueio gradual pela campanha:** atividades, imóveis e modelos da concessionária liberam por progresso (2 e 5 missões; imóveis de Havana/Vegas/Rio ao chegar nesses capítulos). O progresso une jogo, save da casa, capítulos e recibos de recompensa; quem já possui ou já fez algo não perde. A recompensa de missão anuncia o que foi desbloqueado; o painel mostra 🔒 e o requisito.
- **CP09 — Civis desviam de acidentes e carros abandonados:** carro com dano ≥ 60, parado por missão, rebocado ou abandonado pelo jogador na pista vira obstáculo contornável. Fila de semáforo e trânsito comum continuam como espera normal. A manobra tenta primeiro o lado do eixo da rua e, durante ela, só o obstáculo contornado é ignorado, a 9 m/s no máximo.
- **CP14 — IA distante escalonada:** civis comuns a mais de 260 m (ou 2× a distância de LOD) atualizam a cada 3 quadros com passo acumulado (máx. 0,1 s). Polícia, alvos, missões e rivais seguem a cada quadro.

## Bugs encontrados e corrigidos
1. Ultrapassagem nunca acontecia para civis: a regra "parar para o carro da frente" zerava a velocidade durante a manobra.
2. Manobra escolhia o lado do meio-fio (calçada/estacionados) antes da contramão.

## Desempenho (preset Baixo, SwiftShader — comparação relativa)
| Cidade | R90 FPS / draw calls / triângulos | R91 FPS / draw calls / triângulos |
|---|---|---|
| Chicago | 13,57 / 373 / 247.198 | 13,33 / 376 / 246.318 |
| Havana | 15,40 / 243 / 352.710 | **16,36 / 199** / 325.715 |
| Las Vegas | 16,59 / 242 / 412.111 | **17,11 / 221** / 306.045 |
| Rio | 14,22 / 266 / 465.065 | 13,20 / 235 / 449.941 |
Cidades mais densas sem custo de draw calls (praças tinham muitos objetos soltos). Variação de ±1 FPS entre medições.

## Testes
- Node 22: **1.154/1.154** (6 novos em `tests/city-identity-r91.test.cjs`; desbloqueio em `tests/police-race-handling-r90.test.cjs`).
- Chromium novo `tests/city-identity-r91-browser.cjs` (2 execuções aprovadas): 23 quarteirões por cidade, ≤ 2 malhas, nenhum colisor sobre faixa, estabelecimentos e rota de ponta a ponta mantidos; civis reais contornam destroço surgido na faixa (2/2, nenhum preso, nunca em água/prédio).
- Regressões aprovadas: testes R88, R89, R90, navegação de perseguição, `playtest-gameforge-p0`, `p1-save`, `p1-city-transitions`, conclusão/sequência de missões, trânsito GLB das 4 cidades.

## Pendências reais
Chicago (CP02, 54 setores PS1) não alterada; interiores novos e pedestres entrando em lojas (CP03); Tanner a pé (CP10); campanha jogada missão a missão (CP11); decimação de GLBs; hardware real; Node 24 no CI.
