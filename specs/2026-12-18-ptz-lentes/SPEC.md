# Mover a lente e ver as lentes lado a lado

**Objetivo:** controlar a lente móvel (PTZ) pela página do Peephole e ver câmeras de lente dupla bem numa tela larga.

Aprovado pelo Jhow em 18/12/2026 ("pode fazer tudo isso").

## Critérios de aceite
1. [ ] Se a câmera responde ONVIF PTZ, a página mostra setas. Segurar uma seta move a lente e soltar para. Funciona com mouse, toque e as setas do teclado ou do controle da TV.
2. [ ] Se a página some no meio do movimento (aba fechada, rede caiu), o servidor para a lente sozinho em até 5 s.
3. [ ] A página lista as posições salvas na câmera. Clicar numa leva a lente até ela, e "Salvar posição" grava a posição atual com um nome.
4. [ ] O modo "Lado a lado" mostra a metade de cima e a de baixo do vídeo uma ao lado da outra. A escolha fica lembrada no aparelho.
5. [ ] Segurança:
   - Todas as rotas de PTZ exigem login e passam pela allowlist de Host/Origin.
   - Só aceitam JSON com valores validados: direção numa lista fechada, token e nome com tamanho e caracteres limitados.
   - Todo texto que vai pro XML é escapado.
   - O ONVIF só fala com o host da câmera já cadastrada. Endereços que a própria câmera devolve não mudam o host.
6. [ ] Câmera sem PTZ: nada de setas, e o resto continua funcionando.

## Estado (18/12/2026)
Testado com a câmera real (Xiongmai XM535, lente dupla):
- 1 [x] Setas e teclado testados no navegador. A lente girou e voltou. O toque usa os mesmos eventos de ponteiro, mas falta testar no celular.
- 2 [x] Parada automática testada: um movimento enviado sem stop pela API terminou parado.
- 3 [x] As posições "2" e "100" da câmera aparecem na página. Ir até uma e salvar ainda não foram clicados na câmera real (os testes unitários cobrem).
- 4 [x] Lado a lado testado no navegador. A escolha continua depois de recarregar.
- 5 [x] Testado:
  - Sem login: 302.
  - Origin estranho: 403.
  - `__proto__`, form-encoded, token com XML e nome com `<`: todos dão 400.
  - O host do XAddr é ignorado (teste unitário).
- 6 [x] Câmera sem PTZ: as setas ficam escondidas (teste unitário do probe + `ptz.hidden`).

## Fora de escopo
- Apagar ou renomear posição salva (dá pra fazer no iCSee).
- Zoom e foco.
- Ronda automática.

## Dúvidas
- Nenhuma.
