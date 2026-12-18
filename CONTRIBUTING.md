# Contribuindo com o Peephole

## Rodando local

```bash
npm install
node scripts/baixar-go2rtc.mjs   # baixa o go2rtc fixado e confere o SHA256
node scripts/camera-fake.mjs     # (outro terminal) câmera RTSP de teste em rtsp://127.0.0.1:8554/fake
npm start                        # http://127.0.0.1:4173
npm test
```

## Regras de segurança (não negociáveis)

O Peephole mostra a câmera da casa de alguém. Todo PR respeita:

- **Nunca escutar em todas as interfaces.** Só `127.0.0.1` e o IP do Tailscale. O IP privado da rede local (10/8, 172.16/12, 192.168/16) só entra quando o usuário liga o "modo rede local", que vem desligado. Nada de abrir porta no roteador.
- **Nada de UPnP, NAT-PMP, PCP, mDNS, SSDP** — nem em dependência transitiva. O `security.test.js` quebra se entrar.
- **Nenhum segredo no código.** O segredo de sessão é gerado por instalação e fica só na máquina do usuário.
- **Nenhuma credencial padrão.** Nem em exemplo de guia (`admin/admin` e afins).
- **A URL da câmera nunca sai do servidor** (ela tem usuário e senha). A API do go2rtc nunca é exposta; só o WebSocket do stream, com `src` fixo.
- **Toda requisição HTTP/WebSocket passa pela allowlist de Host/Origin** (proteção contra DNS rebinding).

## Releases

- Todo binário publicado no GitHub Releases sobe com um `.sha256` ao lado.
- Atualização automática (quando existir) só executa o binário novo se o SHA256 bater com o publicado.
- Binário de terceiro (go2rtc) é fixado por versão + SHA256 em `scripts/baixar-go2rtc.mjs`.

## Commits

Em PT-BR, no formato `tipo: o que mudou` (`feat`, `fix`, `test`, `docs`, `chore`).
