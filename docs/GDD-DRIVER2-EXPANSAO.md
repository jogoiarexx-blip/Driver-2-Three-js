# GDD — Driver 2 Three.js: expansão de mundo aberto

Documento de design vivo. Atualizar a cada checkpoint junto com `AUDITORIA-MESTRA-DRIVER2.md`.

## Pilares
1. **Direção clássica Driver** em primeiro lugar: física arcade, perseguições, câmera e controles preservados.
2. **Mundo com propósito fora da campanha:** trabalhar, comprar, construir patrimônio.
3. **Nada decorativo:** todo marcador abre um serviço que muda o estado do jogo.
4. **A campanha nunca é corrompida** por sistemas secundários.
5. **Roda em hardware modesto** com presets e LOD.

## Loop de jogo
Dirigir → aceitar trabalho (K) → ganhar dinheiro → oficina/concessionária/imóveis → carros melhores e mais vagas → trabalhos e contratos exclusivos → campanha principal com recompensas → mais cidades e imóveis.

## Economia (CP04)
| Item | Valor |
|---|---|
| Saldo inicial | $500 |
| Missão principal (1ª conclusão) | $1.500 (Chicago), $2.500 (capítulos de transição), $3.000 (Vegas/Rio) |
| Driving Games / outras | $400 (1ª conclusão) |
| Táxi | $90 + $0,90/m + bônus de tempo |
| Pizza (moto) | $60 + $0,80/m + bônus |
| Transportadora (van/caminhonete) | $140 + $1,10/m + bônus |
| Reparo | $6 por % de dano (mín. $25) |
| Pneus/calotas | $40 por calota |
| Pintura | $150 |
| Melhorias (3 níveis) | $600 / $1.200 / $2.400 |
| Combustível | $3 por % do tanque |
| Venda de carro / imóvel | 60% do preço |

Renda: imóveis comerciais acumulam renda a cada 5 minutos de jogo ativo, até 5 períodos, retirada no local.

## Imóveis (CP06)
| Id | Cidade | Preço | Renda | Vagas | Save | Extra |
|---|---|---|---|---|---|---|
| chi-garagem-pequena | Chicago | 2.500 | — | +2 | — | |
| chi-casa-simples | Chicago | 5.000 | — | +1 | sim | |
| chi-restaurante | Chicago | 12.000 | 150 | — | — | contrato pizza |
| chi-taxi | Chicago | 25.000 | 320 | +2 | — | contrato táxi |
| hav-garagem-ampliada | Havana | 8.000 | — | +4 | sim | |
| hav-oficina | Havana | 15.000 | 200 | +1 | — | 50% nas oficinas |
| veg-concessionaria | Las Vegas | 40.000 | 520 | +3 | — | |
| veg-luxo | Las Vegas | 75.000 | — | +5 | sim | |
| rio-casa-simples | Rio | 5.000 | — | +1 | sim | |
| rio-restaurante | Rio | 12.000 | 150 | — | — | contrato transporte |

## Veículos à venda (CP05/CP08)
Sedã 1978, Caminhonete antiga, Motocicleta 350, Furgão de entregas, Caminhonete nova, Muscle V8, Esportivo GT, Limusine — cada um com carroceria/GLB e velocidade/aceleração próprios.

## Atividades (R89)
| Atividade | Veículo | Dificuldade | Objetivo |
|---|---|---|---|
| Táxi | qualquer | ★ | buscar e entregar passageiro |
| Pizza | moto | ★ | entrega cronometrada |
| Transportadora | van/caminhonete | ★ | carga até o destino |
| Contrarrelógio | qualquer | ★★ | 5 checkpoints num só cronômetro |
| Recuperação | a pé ou carro | ★★ | entrar no carro pedido e entregar |
| Guincho | van/caminhonete | ★★ | engatar e rebocar até a oficina |
| Ambulância | van/caminhonete | ★★★ | paciente ao hospital, batidas reduzem pagamento |
| Motorista particular | limusine | ★★ | VIP com conforto (sem batidas, ≤110 km/h) |
| Perseguição | qualquer | ★★★ | causar 35% de dano no suspeito |
| Fuga | qualquer | ★★★ | começar com 4★ e zerar o procurado |
| Turismo | qualquer | ★ | 3 paradas de 3 s |
| Drift | qualquer | ★★ | 900 pontos em 45 s |
| Estacionamento | qualquer | ★★ | parar alinhado na vaga |
| Corrida de rua | qualquer | ★★★ | vencer piloto da IA em 4 checkpoints |
Colecionáveis: 6 por cidade, $250 cada + $1.000 pela coleção.

## Polícia (R90)
| Estrelas | Felony | Viaturas que respondem | Extra |
|---|---|---|---|
| ★ | 1–20 | até 110 m | — |
| ★★ | 21–40 | até 200 m | perseguição a partir de felony 26 |
| ★★★ | 41–60 | até 320 m | — |
| ★★★★/★★★★★ | 61–100 | todas | bloqueios móveis (felony ≥ 70) |
Rádio repassa avistamentos; sem visão de ninguém o procurado cai aos poucos. Civis encostam.

## Dirigibilidade (R90)
| Carroceria | Freio | Aderência |
|---|---|---|
| Muscle | 100% | 100% |
| Utilitário | 82% | 84% |
| Ônibus | 72% | 78% |
| Limusine | 86% | 90% |
| Moto | 112% | 118% |
| Viatura | 110% | 106% |

## Identidade das cidades (R91)
| Cidade | Quarteirões típicos | Cenário |
|---|---|---|
| Havana | casario colonial pastel, arcadas, sacadas, carros antigos | fortaleza e farol na baía |
| Las Vegas | cassinos, torres de hotel, neon, motéis com piscina | serras do deserto |
| Rio | torres claras com varandas, calçadão em ondas | morro de pedra no mar |

## Desbloqueio pela campanha (R91)
| Requisito | Libera |
|---|---|
| início | táxi, pizza, transportadora, turismo, drift, estacionamento; garagem pequena e casa em Chicago; sedã, caminhonete antiga, moto, furgão |
| 2 missões | contrarrelógio, recuperação, guincho, ambulância; restaurante de Chicago; caminhonete nova, muscle |
| 5 missões | VIP, perseguição, fuga, corrida; empresa de táxi; esportivo, limusine |
| capítulo de Havana / missão em Vegas / missão no Rio | imóveis dessas cidades |

## Controles novos
- **Tab** ou 🗺: mapa ampliável (clique = destino; rota pelas ruas).
- **K**: estabelecimento próximo ou Central de Tanner (trabalhos, progresso, mapa). **Esc** fecha.
- **F** a pé em imóvel próprio com save: grava a partida.
- Celular: botão 🏪.

## Qualidade gráfica (CP14)
| Preset | Resolução | Sombras | Plano distante | LOD carro / corte | Pedestres |
|---|---|---|---|---|---|
| Muito Baixo (sem MSAA) | 0,75× (mín. 0,5×) | não | 300 m | 40 / 210 m | 50 m |
| Baixo (sem MSAA) | 1× (mín. 0,6×) | não | 400 m | 65 / 300 m | 75 m |
| Médio | 1,25× (mín. 0,75×) | 512 | 560 m | 105 / 470 m | 120 m |
| Alto | 1,85× | 1024 | 620 m | 170 / 620 m | 235 m |

## Próximos checkpoints
CP02 ruas/setores → CP07 mais atividades (corrida, contrarrelógio, guincho, ambulância) → CP12 rota pelo grafo real → CP08/CP09 veículos e IA → CP11 campanha jogada → CP14 compressão de GLBs e medição em hardware real.
