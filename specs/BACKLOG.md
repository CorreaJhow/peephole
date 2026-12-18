# Possíveis novas feats (backlog)

Registrado em 2026-12-18. Público no site (seção "Possíveis novas feats") e nos READMEs.
Cada item vira `specs/AAAA-MM-DD-nome/SPEC.md` aprovado pelo Jhow antes de código.

**Foco do projeto:** uso em casa primeiro, mas aberto pra quem quiser usar (decisão do Jhow, 18/12/2026).

| # | Feat | Estado | Notas |
|---|---|---|---|
| 1 | Aviso quando alguém entra numa área marcada | Feito (18/12) | Pedido do Jhow (portão). Movimento primeiro, pessoa depois. `specs/2026-12-18-area-marcada/SPEC.md`, aprovada em 18/12. |
| 2 | Foto junto do aviso | **Próxima (no gatilho)** | Spec só quando o Jhow pedir (18/12). Opcional, **desligada por padrão** (expõe imagem da casa no Telegram/e-mail). |
| 3 | Várias câmeras | Ideia | Grade + toque pra abrir uma. Feats 1 e 2 já devem nascer com id de câmera. |
| 4 | Instalador de 1 clique, Linux e macOS | Ideia | Sem Node/git. Release com `.sha256` (regra do CONTRIBUTING). |
| 5 | Achar a câmera sozinho (ONVIF WS-Discovery) | Ideia | Só na LAN, sob demanda (botão), nunca anunciar o Peephole na rede. |
| 6 | Clipe curto do momento | Ideia | Alguns segundos quando um aviso dispara. Primeiro passo de gravação. |
| 7 | Senha pra cada pessoa da casa | Ideia | Cada um com a sua; dá pra revogar uma. |

## Ordem
1 → 2 → 3, e o 4 entra quando for divulgar mais. Ideias de fora chegam por issue (card "Sua ideia aqui" no site).

## Já feito (pra referência)
Som, janela flutuante (PiP), app de desktop (PWA), tela cheia, PTZ, lado a lado, avisos de câmera caiu/voltou (Telegram/e-mail), modo LAN pra TV, log sem senha da câmera, apoio via Mercado Pago.
