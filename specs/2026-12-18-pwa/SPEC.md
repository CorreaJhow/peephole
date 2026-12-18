# Peephole como app no celular (PWA) + modo economia

**Status:** aprovado (18/12/2026).

## Objetivo
Instalar o Peephole como app no celular (ícone na tela inicial, abre em tela cheia) e deixar a câmera aberta por horas com o mínimo de bateria possível.

## Por que precisa de HTTPS
Hoje o celular abre `http://<ip-tailscale>:4173`. Sem HTTPS o navegador não instala como app de verdade (só cria um atalho) e bloqueia o "manter tela ligada" (Wake Lock). O caminho sem abrir porta é o `tailscale serve`, que dá um endereço `https://<pc>.<tailnet>.ts.net` com certificado válido. Ele só é visível dentro da sua rede Tailscale, nunca na internet.

## Critérios de aceite
1. [x] **HTTPS pelo Tailscale.** O README ensina, em 3 passos, a ligar o `tailscale serve` apontando pro Peephole. O Peephole aceita o host `*.ts.net` da própria máquina na allowlist de Host/Origin, e só esse host (nada de curinga pra outros domínios).
   - Nada de Funnel (o modo que expõe na internet): o README diz pra não usar, e o Peephole recusa requisições que chegam por ele, se der pra detectar.
2. [ ] **Instalável.** _(código pronto: manifest, metas do iOS e service worker; falta o teste no iPhone, ver roteiro abaixo)_ No Chrome do Android aparece "Instalar app", e no iPhone funciona "Adicionar à Tela de Início". Abre em tela cheia, com ícone e nome do Peephole.
3. [x] **Service worker mínimo.** Guarda em cache só os arquivos fixos da página (HTML, CSS, JS, ícones, fontes).
   - _Feito mais estrito: não guarda nada. Página, CSS, JS e ícones ficam atrás do login, e resposta que precisa de login não pode ir pro cache. Ao ativar, apaga qualquer cache antigo._
   - Nunca guarda vídeo, `/api/*`, foto da câmera nem resposta que precise de login.
   - Sem rede, mostra "sem conexão com o Peephole" em vez da tela de erro do navegador.
4. [x] **Modo economia** (botão na tela, lembra a escolha no aparelho):
   - **Tela escura:** fundo preto e controles escondidos, com o vídeo no brilho mínimo útil. Toque na tela traz os controles de volta.
   - **Manter tela ligada** (Wake Lock), só com o modo ligado e a página visível.
   - **Para o vídeo quando o app vai pro fundo** (tela bloqueada ou outro app) e volta sozinho ao reabrir. Celular no bolso não gasta com vídeo.
   - **Qualidade menor:** usa o substream da câmera (resolução baixa) quando ela tiver um. Se não tiver, fica no principal e avisa.
5. [x] **Login continua valendo.** _(sem cache nenhum; sessão de 30 dias, Secure no HTTPS; botão Sair apaga a sessão no servidor e manda Clear-Site-Data, aprovado pelo Jhow em 18/12)_ O app instalado usa a mesma sessão. Sessão expirada pede a senha de novo, e nada fica salvo em cache depois do logout.
6. [x] **Testes automatizados:**
   - o service worker não guarda nenhuma rota `/api/*` nem o stream;
   - a allowlist aceita o `.ts.net` da máquina e recusa outro `.ts.net`;
   - o modo economia libera o Wake Lock quando a página some.
7. [ ] **Medição real:** 1 h com a camera-fake no celular, modo economia ligado e desligado, e anotar o consumo de bateria no README (números reais, sem chute). _(pendente: depende do Jhow com o iPhone)_

## Roteiro de teste no iPhone (Jhow)
1. PC: painel do Tailscale > DNS > ligar MagicDNS e HTTPS Certificates. Depois `tailscale serve --bg 4173` e reiniciar o Peephole.
2. Rodar `npm run camera-fake` e cadastrar `rtsp://127.0.0.1:8554/fake` (nunca a câmera real nos prints).
3. iPhone, Safari: abrir `https://<pc>.<tailnet>.ts.net`, entrar, Compartilhar > Adicionar à Tela de Início. Abrir pelo ícone: tela cheia, nome e ícone do Peephole? O vídeo aparece? (se não aparecer, anotar a versão do iOS: o próximo passo é o HLS do go2rtc)
4. Ligar a lua (modo economia): tela preta, controles somem em 3 s, toque traz de volta, tela não apaga sozinha.
5. Bloquear o iPhone 1 min e desbloquear: o vídeo volta sozinho.
6. Desligar o Wi-Fi/Tailscale do iPhone e abrir o app: aparece "Sem conexão com o Peephole".
7. Bateria: carregar até 100%, tirar da tomada, brilho fixo, 1 h com o modo economia ligado e anotar o %. Recarregar e repetir 1 h com ele desligado. Mandar os dois números pro README.

## Fora de escopo
- App nativo (APK, loja).
- Notificação push pelo navegador: os avisos continuam por Telegram e e-mail.
- Acesso pela internet sem Tailscale.
- Gravação.

## Dúvidas
1. ~~Bot?~~ É o bot do Telegram pros avisos (movimento e câmera fora), que já existe. Nada novo nesta spec (Jhow, 18/12).
2. ~~Android ou iPhone?~~ **iPhone** (Jhow, 18/12). Alvo principal é o Safari do iOS com "Adicionar à Tela de Início".
   - O "Instalar app" do Android continua funcionando, mas o teste de verdade é no iPhone.
   - Wake Lock em app da Tela de Início só funciona bem no iOS mais novo. Se falhar, a tela escura continua valendo e o README avisa pra ajustar o bloqueio automático do iPhone.
   - MSE no iPhone: conferir se o vídeo abre no app da Tela de Início. Se não abrir, cair pro modo que o go2rtc oferece pro iOS (HLS/MP4), sem expor nada novo.
3. ~~Substream?~~ Usar quando a câmera tiver; se não tiver, segue no principal (Jhow, 18/12).
