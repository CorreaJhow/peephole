---
version: alpha
name: "Peephole"
colors:
  primary: "#D9A441"        # latão: UMA função, a ação principal (baixar / ver no GitHub) e a lente do logo
  neutral: "#0F0E0C"
  surface: "#1A1815"
  on-surface: "#EFEAE0"
  muted: "#8C857A"
  success: "#5FD38D"        # só o ponto "ao vivo" e estado ok
  error: "#FF6B6B"
typography:
  display: { fontFamily: "Schibsted Grotesk", fontSize: 64px, fontWeight: 700, lineHeight: 1.02 }
  body: { fontFamily: "IBM Plex Sans", fontSize: 17px, fontWeight: 400, lineHeight: 1.6 }
  mono: { fontFamily: "IBM Plex Mono", fontSize: 14px, fontWeight: 500, lineHeight: 1.5 }
rounded:
  sm: 6px
  full: 999px
spacing:
  md: 16px
  section: 112px
components:
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.neutral}", rounded: "{rounded.sm}" }
  code-block: { backgroundColor: "{colors.surface}", textColor: "{colors.on-surface}", rounded: "{rounded.sm}" }
---

# DESIGN.md — Peephole

> Contrato visual do site (Vercel), do README e das peças dos posts. O app usa os mesmos tokens.
> Aprovada pelo Jhow em 18/12/2026.

## 1. Produto
- **O que é:** visualizador ao vivo, leve e open source (MIT), pra câmeras IP de casa (RTSP/ONVIF, iCSee/Xiongmai). Funciona no PC, no celular e na TV, e só fica acessível pela sua rede ou pelo Tailscale.
- **Quem visita:** dev ou pessoa técnica que tem câmera barata em casa e está cansada do app pesado. Chega pelo GitHub, pelo LinkedIn ou pelo Instagram do Jhow.
- **Ação principal:** instalar, ou seja, copiar o comando ou ir pro GitHub. Depois disso, entender que é seguro.
- **Porquê:** a página inteira existe pra levar até o comando de instalação e pra explicar por que é seguro.

## Marca (do zero, não há identidade anterior)
| Item | Decisão | De onde saiu |
|---|---|---|
| Conceito | **Olho mágico** da porta: você olha pra fora, ninguém olha pra dentro | O próprio nome (peephole = olho mágico) |
| Cores | Preto quente #0F0E0C + latão #D9A441 | O latão é a cor do olho mágico de verdade; o fundo escuro é de noite, tela de câmera |
| Tipografia | Schibsted Grotesk (título) / IBM Plex Sans (texto) / IBM Plex Mono (comando) | Grotesca firme no título, Plex com cara de ferramenta técnica e honesta |
| Forma | Círculo: anel grosso + lente | O olho mágico. Vira máscara do hero, avatar e favicon |
| Imagem | Só da **camera-fake** (vídeo de teste), nunca de casa real | Regra de privacidade do projeto |
| Voz | Direta, calma, sem medo vendido. "Você" | Ver §9 |

## 2. Dials (1–10)
`VARIANCE 5  MOTION 4  DENSITY 5`
- V5: hero com o produto à direita, maior que o texto (7/5); o resto em coluna com uma seção que quebra (diagrama de rede).
- M4: um momento assinatura e entradas discretas. É ferramenta de segurança, então não deve parecer show.
- D5: tem comando, tabela de compatibilidade e regras de segurança; precisa de informação, mas com respiro.

## 3. Referências e momento assinatura
| Referência | Pego | Não pego |
|---|---|---|
| tailscale.com | O tom calmo e confiável, que explica segurança em linguagem de gente | O azul-acinzentado e as ilustrações fofas |
| ghostty.org | O produto rodando de verdade como protagonista do hero, em fundo escuro | A animação ASCII pesada e o efeito de terminal |
| bun.sh | O comando de instalação em mono, grande e copiável, logo no hero | A paleta rosa/creme e as tabelas de benchmark |

- **Momento assinatura (um só):** o hero abre como um **olho mágico**, um círculo com a imagem da camera-fake em leve olho-de-peixe. No scroll, o círculo se abre até virar o print do app inteiro. Feito com CSS `clip-path` mais Motion (scroll), só `transform`/`clip-path`.
- **Apoios (3):**
  - Botão de copiar o comando, com "copiado" em 300 ms.
  - Ponto verde "ao vivo" pulsando. É o único loop permitido, porque é estado, não decoração.
  - Fade curto de 16 px nas seções.

## 4. Cor
| Token | Hex | Função |
|---|---|---|
| `--bg` | #0F0E0C | fundo (preto quente, não azul) |
| `--surface` | #1A1815 | bloco de código, cards, barra do app |
| `--line` | #2A2722 | hairline e divisores (profundidade sem sombra) |
| `--text` | #EFEAE0 | corpo (contraste 16,1:1 com o fundo) |
| `--muted` | #8C857A | rótulos e metadados (5,3:1) |
| `--accent` | #D9A441 | **UMA função:** a ação principal (copiar/baixar/GitHub) e a lente do logo. No máximo 3 usos por tela |
| `--live` | #5FD38D | só o ponto "ao vivo" e o estado ok |

- Texto sobre o latão: #0F0E0C (contraste 8,6:1).
- Versão clara (README em tema claro do GitHub): fundo #F6F2EA, texto #15130F e latão escurecido #8A5F0F pra texto/link (contraste 5,0:1).

## 5. Tipografia
- **Display:** Schibsted Grotesk 700/800, entrelinha 1.02 e tracking −0.02em.
- **Texto:** IBM Plex Sans 400/500.
- **Mono:** IBM Plex Mono 500, para comando, porta, IP de exemplo e rótulos em caixa-alta.
- Escala (px): 13 · 15 · 17 · 20 · 28 · 40 · 64 · 88 (no celular o hero fica entre 44 e 52).
- Wordmark: **peephole** em minúsculas, Schibsted 800, tracking −0.03em.

## 6. Espaço, grid e raios
- Base 4 px. Seções com 112 px no desktop e 72 px no celular.
- Grid de 12 colunas: hero 6/6 (texto/produto; 5/7 quebrava o título em 4 linhas), segurança 7/5.
- Raios: 6 px em botão, código e card. 999 px só no ponto ao vivo e nas tags. Sombra nenhuma.

## 7. Movimento
- Ease `cubic-bezier(0.22, 1, 0.36, 1)` com 200–500 ms. Só opacity, transform e clip-path. Respeita `prefers-reduced-motion`: o hero já aparece aberto.

## 8. Ícones e imagem
- Phosphor, peso regular. Os ícones seguem o tema dos pilares: escudo, câmera, monitor/TV, celular e rede.
- Imagens só da camera-fake e da UI com dados falsos. **Nunca** frame de câmera real.

## 9. Voz
- Tagline EN: **"Your cameras. Your network. Nobody else."**
- Tagline PT: **"Suas câmeras. Sua rede. Mais ninguém."**
- Frases-modelo:
  - "Abre no navegador da TV, do celular e do PC. Nada de app pesado."
  - "Nada de porta aberta pra internet. Fora de casa, só pelo Tailscale."
  - "Leve o bastante pra deixar aberto o dia todo."
- Não usar: medo exagerado ("hackers estão vendo sua casa!"), "revolucionário", emoji em título, ✦ ou cara de IA.

## 10. Faça / Não faça
- **Faça:**
  - Mostrar o app rodando.
  - Deixar o comando visível no primeiro scroll.
  - Explicar a segurança em 4 regras concretas.
- **Não faça:**
  - Gradiente roxo ou azul.
  - Sombra ou glow.
  - Três cards iguais de "features".
  - Foto de stock de câmera.
  - Mockup de casa inteligente genérico.

## 11. Registro de decisões
- 2026-12-18: identidade "olho mágico", latão sobre preto quente. Porquê: nasce do nome e fica longe do azul e do roxo de todo produto de segurança e de IA.
