# Avisos por Telegram e e-mail (câmera caiu / voltou)

**Status:** aprovado (18/12/2026) e implementado. Critérios conferidos em 18/12/2026.

## Objetivo
Avisar por Telegram e/ou e-mail quando a câmera sai do ar e quando volta. Qualquer pessoa que usar o Peephole configura isso pela tela, sem editar arquivo.

## Critérios de aceite
1. [x] **Desligado por padrão.** Sem configuração, o Peephole não abre nenhuma conexão de saída nova.
2. [x] **Detecção leve.** Reaproveita a checagem que já existe (`checkCamera`): uma checagem a cada 30 s, sem decodificar vídeo.
   - Só conta como "caiu" depois de 2 falhas seguidas (cerca de 1 min), pra não avisar por um soluço da rede.
   - "Voltou" é avisado na primeira checagem boa depois da queda.
3. [x] **Telegram.** O usuário cola o token do bot e o chat id. O envio vai só pra `api.telegram.org`, por HTTPS.
4. [x] **E-mail.** Por SMTP: servidor, porta, usuário, senha e destinatário. Exige TLS (nada de SMTP sem criptografia).
5. [x] **Botão "Enviar teste"** pra cada canal, com o resultado na tela ("enviado" ou o erro).
6. [x] **Segredos não voltam pro navegador.** O token e a senha do SMTP ficam só no `config.json` local. A API responde apenas "configurado: sim/não"; pra trocar, a pessoa digita de novo.
7. [x] **A mensagem não carrega nada sensível:** sem IP, sem URL da câmera, sem imagem. Exemplo: "Peephole: câmera fora do ar desde 14:02." / "Peephole: câmera voltou às 14:09 (fora por 7 min)."
8. [x] **Anti-spam.** No máximo 1 aviso de queda a cada 10 min se a câmera ficar caindo e voltando.
9. [x] **Falha no envio não derruba nada.** O erro aparece na tela ("último envio falhou: …") e vai pro log sem o token nem a senha.
10. [x] **Testes automatizados:**
    - a máquina de estados (ok → caiu → voltou, as 2 falhas e o anti-spam);
    - o texto da mensagem não contém IP nem URL;
    - a API nunca devolve o token nem a senha.

## Desenho rápido
- `src/server/alerts.js`: estado e regras (puro, testável) e os envios (Telegram com `fetch`; e-mail com `nodemailer`, que é a única dependência nova e não tem dependências próprias).
- Rotas `GET/POST /api/alerts` e `POST /api/alerts/test`, atrás do login como as outras.
- Na tela: painel "Avisos" aberto por um botão de sino no cabeçalho.

## Fora de escopo
- Aviso de movimento: pesa na CPU, e a câmera/iCSee já faz isso.
- Foto no aviso, WhatsApp e notificação push no celular.

## Decisões
- 30 s entre checagens e 2 falhas seguidas pra contar queda (aprovado).
- E-mail só nas portas 465 (TLS) e 587 (STARTTLS obrigatório).
- O passo a passo do Gmail (senha de app) fica no próprio painel e no README.

## Próxima feat (spec própria)
- Aviso de alguém numa área marcada da imagem (ex.: o portão), pedido pelo Jhow em 18/12/2026.
