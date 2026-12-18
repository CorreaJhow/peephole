# Peephole — V1 (MVP)

## Objetivo
Visualizador leve de câmeras IP de casa (RTSP/ONVIF), ao vivo, aberto na mesma URL em PC/celular/TV, sem o peso e a instabilidade do app iCSee — sem gravação e sem acesso remoto por nuvem de terceiro.

## Contexto
- Concorrentes pesquisados (ZoneMinder, Shinobi, Agent DVR, Frigate): nenhum entrega "leve + grátis + sem Docker/YAML + acesso remoto sem paywall". Agent DVR é o mais próximo, mas cobra assinatura pra ver de fora de casa.
- Produto: open source (MIT), sem paywall, apoio via Pix/Ko-fi opcional. Não substitui o iCSee — convive com ele (gravação/nuvem continuam lá).
- Nome: Peephole. Repo GitHub público, molde `gaveta-cam` (README bilíngue EN/pt-BR, screenshots, Buy me a coffee/Pix).

## Critérios de aceite

**Funcionais**
1. Conecta 1 câmera RTSP/ONVIF e mostra vídeo ao vivo numa página web.
2. Mesma URL abre em PC, celular e TV (via navegador), sem app nativo.
3. Botão de "validar conexão" por câmera (health-check), sem recarregar a página toda.
4. Zero porta aberta no roteador. Acesso de fora de casa só via Tailscale/WireGuard — nunca relay em nuvem de terceiro.

**Segurança (validados com security-audit em modo guidance, 18/12/2026)**
5. Servidor escuta só em `localhost` + IP da interface Tailscale — nunca `0.0.0.0`. Nenhum código chama UPnP/NAT-PMP/PCP em hipótese alguma (vira teste automatizado que falha se isso for adicionado).
6. Chave de sessão gerada aleatória **por instalação**, na primeira execução, guardada só localmente — nunca fixa no código-fonte, nunca logada, nunca em mensagem de erro.
7. Primeiro acesso obriga o usuário a criar senha própria; não existe credencial padrão funcional (nenhum exemplo tipo `admin/admin` em guia de instalação).
8. Toda requisição HTTP/WebSocket valida o cabeçalho `Host`/`Origin` contra allowlist (`localhost` + hostname Tailscale da própria máquina) — bloqueia DNS rebinding.
9. Sem mDNS/SSDP/broadcast anunciando o serviço pra além do próprio loopback.
10. Releases distribuídos com checksum; atualização nunca executa binário sem validar contra o checksum publicado.

## Fora de escopo (V1)
- Gravação de vídeo.
- Múltiplas câmeras simultâneas.
- Notificação por movimento (fica pra V2).
- Instalador de 1 clique (fica pra V3).
- Detecção de movimento com IA/objeto (overkill pro MVP — ver pesquisa sobre Frigate).

## Stack (decidido no plan mode, 18/12/2026)
- **Node.js** no servidor (Express + ws). Mesma linguagem que o Jhow já usa nos sites; facilita empacotar depois num instalador Windows.
- **go2rtc** (binário único, MIT, usado pelo Frigate) como sidecar local: puxa o RTSP da câmera e serve WebRTC/MSE com latência baixa (sub-segundo), sem recodificar. Escuta só em `127.0.0.1`; só o servidor Node fala com ele, usuário nunca acessa direto.
- **ONVIF**: V1 usa URL RTSP colada manualmente (o usuário já tem essa URL configurada hoje no iCSee). Descoberta automática via ONVIF (WS-Discovery) fica pra V2 — não bloqueia o critério 1, a câmera continua sendo RTSP/ONVIF.
- Auditoria de dependências: nenhuma lib de UPnP/NAT-PMP/mDNS/SSDP (`nat-upnp`, `node-upnp`, `bonjour`, `node-ssdp`, `mdns`) entra no `package.json` — checagem automatizada nos testes (critérios 5 e 9).

## Conteúdo / lançamento (decidido com o Jhow, 18/12/2026)
- Canais: só LinkedIn e Instagram do Jhow (sem Reddit/HN/Product Hunt por ora).
- Nunca mostrar o feed real das câmeras de casa (endereço, cômodo, rotina) nos posts — só câmera de teste/mock ou blur total.
- Foco do post é o problema técnico e a solução, não detalhe da casa.
- Build in public: 2-3 posts de progresso antes do lançamento, post de lançamento, posts de update depois (não murchar depois do dia 1).
