# Inventário de assets e renderização urbana

A comparação usa R99 (`0d172d3`) com a frota compactada (`6766962`) nas duas versões.

## Arquivos no repositório e uso no navegador

| Categoria | Arquivos | Espaço |
|---|---:|---:|
| Conteúdo original em `assets` | 33 | 368,411 MiB |
| Modelos de veículos compactados em `assets/vehicles/packed` | 12 | 148,056 MiB |
| Texturas urbanas em dois formatos | 14 | 143,04 KiB |
| Total de `assets` nesta revisão | 59 | 516,607 MiB |
| Dados e chunks do modo alternativo em `chicago` | 113 | 103,768 MiB |

O teste abriu o modo livre e visitou Chicago, Havana, Las Vegas e Rio no mesmo navegador. Com HTTP local sem gzip, o controle solicitou 27 arquivos distintos de `assets`, totalizando 280,609 MiB. A versão otimizada solicitou 34 arquivos, totalizando 280,722 MiB. O roteiro carregou Tanner, 15 arquivos de pedestres e animais, oito GLBs compactados da frota e três imagens de céu e efeitos. Os sete novos pedidos foram de texturas urbanas, incluindo o WebP de meio-fio carregado após uma falha KTX2 induzida. A medição corresponde ao roteiro inteiro e inclui downloads em segundo plano. O cenário original em tiles de Chicago está fora desse roteiro.

As quatro variantes compactadas restantes e os GLBs originais ficaram sem pedidos no roteiro. O carregador mantém os originais disponíveis para recuperação. O tamanho do repositório inclui as duas versões dos GLBs.

## Renderização

- Fachadas dos distritos e letreiros de Chicago usam atlas com bordas estendidas, mipmaps e malhas agrupadas por distrito e material. Acabamentos opacos compartilham um material e carregam suas cores na geometria.
- Asfalto, pintura viária, calçadas, meios-fios, postes, semáforos, árvores, placas, cercas e outros objetos de rua usam lotes com limites calculados pelas instâncias de cada setor. Peças longas demais para seu setor recebem um lote próprio. Os lotes com mais de uma instância mediram até 304 m no roteiro. As cercas e postes ainda podem ser destruídos individualmente. Cones e lixeiras que voam após colisões continuam renderizados durante a animação.
- Estabelecimentos reaproveitam materiais de letreiros e caixas. Os móveis continuam em lotes instanciados por cômodo, com materiais compartilhados e descarte dos buffers de instância ao sair.
- Faixas de pedestres usam pintura opaca em tom aproximado do acabamento anterior. Janelas e iluminação mantêm transparência com culling local. Reflexos no asfalto enviam à GPU somente instâncias ativas.
- Sete superfícies têm KTX2/Basis UASTC com cadeia de mipmaps e alternativa em WebP. A troca ocorre depois de a cidade ficar jogável. A textura procedural permanece disponível se ambos os formatos falharem. Os WebPs somam 23,65 KiB e os KTX2 somam 119,39 KiB. O código e o transcodificador KTX2 adicionam até 562,5 KiB fora de `assets`, antes da compressão HTTP, na primeira ativação do recurso.
- A anisotropia respeita o preset e o limite da GPU. Em presets dinâmicos, as superfícies vão para nível 1 quando a escala de renderização já atingiu o mínimo e a taxa medida cai abaixo de 24 FPS.

## Medições

Chromium com SwiftShader, preset Médio, quatro câmeras estáticas em cada cidade e foco no cenário. Os números somam 16 quadros de cada versão.

| Métrica | Antes | Depois | Variação |
|---|---:|---:|---:|
| Triângulos enviados | 3.131.419 | 2.756.816 | −12,0% |
| Chamadas a `useProgram` | 1.839 | 1.714 | −6,8% |
| Chamadas de desenho | 5.305 | 5.450 | +2,7% |

Chicago passou de 1.727 para 1.876 chamadas de desenho nas quatro câmeras. A variação nas demais cidades somou −4 chamadas. O culling por setor troca chamadas adicionais em certos enquadramentos por menos geometria enviada. FPS em hardware físico e tempo total de abertura ainda precisam de medição.

`tests/city-sector-browser.cjs` registra os pedidos de assets e as métricas. Com `DRIVER_CITY_BASELINE=1`, o mesmo roteiro roda contra a revisão de controle. `tests/places-r94-browser.cjs` valida acesso, renderização e saída dos interiores. `tools/build-city-surfaces.cjs` regenera as superfícies com Node 24, `basisu@1.16.3`, `@napi-rs/canvas@0.1.80`, `esbuild@0.25.12` e `three@0.128.0`.

## Segundo checkpoint de Chicago

Os elementos de telhado dos conectores e das zonas industriais agora são instanciados em setores de 160 m dentro do grupo de origem. As faixas de pedestres usam o mesmo lote da pintura viária. As frentes dos lotes de Chicago compartilham instâncias de fachada dentro de cada distrito, com materiais separados para estrutura e iluminação.

O teste repetiu as mesmas quatro câmeras em Chicago, com SwiftShader, preset Médio e o cenário isolado. O controle é o commit `6af4599`.

| Métrica | `6af4599` | Segundo checkpoint | Variação |
|---|---:|---:|---:|
| Chamadas de desenho | 1.876 | 1.713 | −8,7% |
| Triângulos enviados | 763.932 | 765.704 | +0,2% |
| Chamadas a `useProgram` | 585 | 581 | −0,7% |

O número de chamadas em Chicago também ficou abaixo das 1.727 do controle anterior à otimização urbana. O pequeno aumento de triângulos em relação à primeira rodada decorre da união de peças próximas dentro de cada setor. O maior lote com múltiplas instâncias manteve a extensão de 304 m nas câmeras medidas. O teste confere a quantidade de peças de telhado e a presença das faixas compartilhadas. O efeito em FPS depende do hardware.
