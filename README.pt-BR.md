<p align="center">
  <img src="brand/logo.svg" alt="Logo do Peephole" width="72" height="72" />
</p>

<h1 align="center">Peephole</h1>

<p align="center"><b>Suas câmeras. Sua rede. Mais ninguém.</b></p>

<p align="center">
  <a href="README.md">English</a> | <b>Português (BR)</b> · <a href="https://peephole-zeta.vercel.app">Site</a>
</p>

<p align="center">
  <a href="LICENSE"><img alt="Licença: MIT" src="https://img.shields.io/badge/licen%C3%A7a-MIT-D9A441?style=flat-square&labelColor=1A1815" /></a>
  <img alt="Node 22+" src="https://img.shields.io/badge/node-22%2B-D9A441?style=flat-square&labelColor=1A1815" />
  <img alt="Windows" src="https://img.shields.io/badge/plataforma-Windows-D9A441?style=flat-square&labelColor=1A1815" />
</p>

Visualizador leve e open source de câmeras IP de casa (RTSP/ONVIF, incluindo iCSee/Xiongmai). Roda no seu PC e você assiste em qualquer navegador: PC, celular ou TV. **Sem nuvem, sem conta, sem abrir porta no roteador.**

<p align="center">
  <img src="site/public/app.jpg" alt="Peephole mostrando uma câmera ao vivo com as setas de PTZ ao lado" width="100%" />
</p>
<p align="center"><sub>Print feito com a câmera de teste (<code>npm run camera-fake</code>), não com uma casa de verdade.</sub></p>

## Por quê

Apps de câmera como o iCSee são pesados, cheios de anúncio e passam o seu vídeo pelo servidor de outra empresa só pra mostrar a sua própria sala. O Peephole faz uma coisa só, ver ao vivo, e deixa tudo na sua máquina:

- **Atraso baixo.** O vídeo é remuxado (não recodificado) pelo [go2rtc](https://github.com/AlexxIT/go2rtc) e tocado via MSE. Menos de um segundo na prática.
- **Leve.** Um processo Node e um binário. A gravação continua com o app da câmera ou o NVR.
- **Acesso de fora sem se expor.** Fora de casa você entra pelo [Tailscale](https://tailscale.com), uma rede privada entre os seus próprios aparelhos. Nada fica escutando na internet.

## Como funciona

```
câmera (RTSP) ──► go2rtc (só 127.0.0.1) ──► servidor Peephole ──► seu navegador
                                            login + checagem de Host/Origin
```

A URL da câmera (com usuário e senha) nunca sai do servidor. O navegador só recebe o vídeo, depois do login.

## O que faz

- Ao vivo no navegador, funciona no celular
- Tela cheia (botão, toque duplo ou `F`), modo "preencher a tela" e controles que somem sozinhos
- Instala como app de computador (Chrome/Edge: "Instalar app"), com janela e ícone próprios
- Instala como app no celular (iPhone: "Adicionar à Tela de Início"; Android: "Instalar app") pelo HTTPS do `tailscale serve`
- Modo economia pra deixar o celular ligado como monitor: tela preta, tela sempre acesa, vídeo para em segundo plano e usa o fluxo leve da câmera
- Janela flutuante pequena que fica por cima das outras (picture-in-picture)
- Botão de som (começa mudo)
- Aviso no Telegram ou por e-mail quando a câmera cai e quando volta (vem desligado; a mensagem só leva o horário, sem IP, endereço ou imagem)
- Aviso de movimento em até 3 áreas que você desenha na imagem (ex.: o portão), com horário opcional (vem desligado; a mensagem só leva o nome da área e o horário)
- Setas pra mexer a câmera (PTZ via ONVIF) e posições salvas
- Modo lado a lado pra câmeras de duas lentes que mandam as duas empilhadas no mesmo vídeo
- Botões "validar conexão" e "reconectar"
- Modo rede local opcional pra TV (vem desligado)

## Começando

Requisitos: Windows 10/11, [Node.js 22+](https://nodejs.org).

```bash
git clone https://github.com/CorreaJhow/peephole.git
cd peephole
npm run setup     # instala as dependências e baixa o go2rtc (com SHA256 conferido)
npm start
```

Abra http://127.0.0.1:4173, crie sua senha e cole o endereço RTSP da câmera (no iCSee/Xiongmai costuma ser `rtsp://<ip-da-camera>:554/...`, confira o do seu modelo).

Sem câmera por perto? `npm run camera-fake` sobe uma câmera RTSP de teste em `rtsp://127.0.0.1:8554/fake` (precisa do [ffmpeg](https://ffmpeg.org)).

### Vendo pelo celular

1. Instale o Tailscale no PC e no celular, na mesma conta.
2. Reinicie o Peephole. Ele acha o IP do Tailscale e passa a escutar nele também.
3. No celular, abra `http://<ip-tailscale-do-pc>:4173`.

### App no celular (HTTPS com `tailscale serve`)

O celular só instala app de verdade (e só deixa a tela acesa) com HTTPS. O `tailscale serve` dá ao Peephole um endereço `https://<pc>.<tailnet>.ts.net` com certificado válido, visível só dentro da sua rede Tailscale. Nenhuma porta é aberta no roteador.

1. No painel do Tailscale, em **DNS**, ligue **MagicDNS** e **HTTPS Certificates** (uma vez só).
2. No PC: `tailscale serve --bg 4173`
3. Reinicie o Peephole e abra `https://<pc>.<tailnet>.ts.net` no celular (o endereço aparece em `tailscale serve status`). iPhone: Safari, Compartilhar, **Adicionar à Tela de Início**. Android: menu do Chrome, **Instalar app**.

O Peephole só aceita o nome da própria máquina (lido do `tailscale status`), nunca outro `.ts.net`. **Não use `tailscale funnel`**: ele põe a câmera na internet aberta. O Peephole recusa o que chega pelo Funnel de qualquer jeito. Pra desligar: `tailscale serve reset`.

O service worker não guarda nada em cache: página, `/api`, vídeo e fotos sempre vêm do PC, atrás da senha. Sem conexão, o app mostra "sem conexão com o Peephole" em vez da tela de erro do navegador.

### Modo economia

Botão da lua em cima do vídeo. A escolha fica lembrada no aparelho.

- Tela preta, vídeo mais escuro e controles que somem em 3 s (toque pra voltar).
- Mantém a tela acesa (Wake Lock) só com o app aberto e visível. Em iPhone antigo sem Wake Lock, ponha **Ajustes > Tela e Brilho > Bloqueio Automático** em "Nunca" enquanto usa.
- Para o vídeo quando o app vai pro fundo (tela bloqueada, outro app) e reconecta sozinho quando você volta.
- Usa o fluxo leve da câmera (substream, resolução baixa) quando o Peephole sabe montar (iCSee/Xiongmai, Hikvision, Dahua/Intelbras). Se não, fica no principal e avisa no status.

Consumo de bateria: _pendente, medido com a câmera de teste (1 h, com e sem o modo economia)._

### Avisos (Telegram ou e-mail)

Clique no sino. O Peephole confere a câmera a cada 30 s e só considera "fora do ar" depois de 2 falhas seguidas. No máximo um aviso de queda a cada 10 min.

- **Telegram:** crie um bot no @BotFather, cole o token, pegue seu chat id no @userinfobot e mande um "oi" pro seu bot.
- **Gmail:** servidor `smtp.gmail.com`, porta 465 e uma [senha de app](https://myaccount.google.com/apppasswords) (precisa da verificação em 2 etapas). Só portas 465 e 587, sempre com criptografia.

O token do bot e a senha do e-mail ficam na configuração local e nunca voltam pro navegador.

### Aviso de movimento numa área marcada

Clique no quadrado tracejado, arraste na imagem pra marcar até 3 áreas e dê um nome ("Portão"). Com esse painel aberto, a área pisca quando algo se mexe nela, então dá pra acertar a sensibilidade sem receber mensagem. Ligue o aviso, coloque um horário se quiser (ex.: 22:00 às 06:00) e salve.

- O movimento precisa durar uns 2 s, e mudança na imagem inteira (luz, modo noturno) é ignorada.
- No máximo 1 aviso a cada 5 min por área. Vai pelos canais configurados no sino.
- O Peephole pede uma foto parada pra câmera via ONVIF (cerca de 1 por segundo, ~5% de um núcleo no PC de teste). Câmera sem foto ONVIF cai no go2rtc, que precisa do [ffmpeg](https://ffmpeg.org) e pesa mais.

## Segurança

O Peephole mostra o lado de dentro da casa de alguém, então as regras são rígidas e testadas (`npm test`):

1. **Nunca escuta em todas as interfaces.** Só `127.0.0.1` e o IP do Tailscale. O IP da rede local só quando você liga o modo rede local. O HTTPS vem do `tailscale serve` (só a sua rede Tailscale); o que chega pelo Funnel é recusado.
2. **Sem UPnP, NAT-PMP, mDNS ou SSDP**, nem em dependência transitiva. Um teste quebra se aparecer.
3. **Sem senha padrão.** O primeiro acesso pede pra você criar uma. O segredo da sessão é gerado por instalação e fica na sua máquina. O login dura 30 dias no aparelho (HttpOnly, SameSite=Strict, Secure no HTTPS); o botão **Sair** apaga a sessão no servidor e limpa o cache do navegador. A sessão sobrevive a reinício: `%APPDATA%/peephole/sessions.json` guarda só o hash SHA-256 do id de cada sessão e a expiração, nunca o id.
4. **Allowlist de Host/Origin** em toda requisição e WebSocket, o que bloqueia DNS rebinding.
5. **A detecção de movimento não sai de casa.** As fotos de comparação ficam só na memória, nunca vão pro disco nem saem do PC; nenhuma rota devolve imagem.
6. **Nada fica salvo no celular.** O service worker nunca guarda página, `/api`, vídeo nem foto.

Confira você mesmo:

```bash
curl -i -H "Host: evil.example" http://127.0.0.1:4173/   # 403
curl -i http://127.0.0.1:4173/                           # 302 -> /login
```

Achou um problema? Reporte em particular: veja o [SECURITY.md](SECURITY.md).

## Limites

- Só ao vivo, sem gravação (de propósito).
- Uma câmera por enquanto. Várias câmeras estão nos planos.
- Só Windows por enquanto (o download do go2rtc está fixado na versão Windows).
- Testado com uma câmera Xiongmai XM535 de duas lentes. Outras câmeras RTSP/ONVIF devem funcionar; o sentido do PTZ pode variar por marca.

## Possíveis novas feats

Ideias, em ordem e sem data. Quer alguma antes ou tem outra? Abra uma [issue](https://github.com/CorreaJhow/peephole/issues).

1. **Foto junto do aviso.** Opcional e desligada por padrão: uma imagem vai junto da mensagem.
2. **Várias câmeras.** Uma grade com todas e um toque pra abrir qualquer uma.
3. **Instalador de 1 clique, Linux e macOS.** Sem precisar de Node nem git pra começar.
4. **Achar a câmera sozinho.** Lista as câmeras da sua rede, sem colar URL RTSP.
5. **Clipe curto do momento.** Guarda alguns segundos quando um aviso dispara.
6. **Senha pra cada pessoa da casa.** Cada um com a sua senha, e dá pra tirar o acesso de alguém.

## Contribuindo

Veja o [CONTRIBUTING.md](CONTRIBUTING.md). As regras de segurança de lá não se negociam.

## Contato

Dúvida, ideia ou bug: abra uma [issue](https://github.com/CorreaJhow/peephole/issues). Pra falar comigo: [LinkedIn](https://www.linkedin.com/in/jhonatas-r-correa) · [Instagram](https://www.instagram.com/jhow_correa). Falha de segurança vai pelo [relato privado](https://github.com/CorreaJhow/peephole/security), nunca em issue pública.

## Apoie

O Peephole é de graça e continua de graça. Se ele te ajudou, [me pague um café](https://link.mercadopago.com.br/coffewithpeephole) (Mercado Pago: Pix ou cartão, qualquer valor).

## Licença

[MIT](LICENSE) · feito por Jhonatas Correa
