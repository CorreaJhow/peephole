# Aviso de movimento numa área marcada

**Status:** aprovado (18/12/2026), implementado em 18/12/2026. Falta só o Jhow testar o toque num celular de verdade e um aviso real no Telegram.

## Objetivo
Avisar por Telegram e/ou e-mail quando algo se mexe dentro de uma área marcada da imagem (ex.: o portão), sem pesar no PC e sem a imagem sair de casa.

## Critérios de aceite
1. [x] **Desligado por padrão.** Sem área marcada e sem ligar, o Peephole não pega nenhuma foto da câmera além do vídeo que já mostra.
2. [x] **Marcar áreas arrastando.** Botão "Áreas" no vídeo abre o modo de edição: arrastar cria um retângulo. São até 3 áreas, cada uma com nome curto (até 20 caracteres), e dá pra mover, redimensionar e apagar. Funciona com mouse e com toque no celular.
3. [x] **Coordenadas relativas** (0–1) à imagem original da câmera, valem em qualquer tamanho de tela. Na câmera de lente dupla, a edição mostra a imagem empilhada original, então dá pra marcar área em qualquer lente.
4. [x] **Liga/desliga + horário opcional** (ex.: 22:00–06:00, pode virar a meia-noite), valendo pra todas as áreas. Sem horário = o dia todo.
5. [x] **Detecção no PC, leve:**
   - Compara fotos pequenas (cerca de 320 px de largura, umas 2 por segundo) só dentro das áreas.
   - Sensibilidade baixa/média/alta, começando na média.
   - O movimento precisa durar uns 2 s, em fotos seguidas.
   - Se a imagem inteira muda de uma vez (troca de luz, modo noturno), ignora.
   - Meta de CPU: menos de 5% de um núcleo no PC do Jhow com 1 câmera.
6. [x] **Anti-spam:** no máximo 1 aviso a cada 5 min por área.
7. [x] **Calibrar ao vivo:** no modo de edição, a área pisca no vídeo quando detecta movimento, sem mandar aviso.
8. [x] **Mensagem sem nada sensível:** só o nome da área e o horário. Ex.: "Peephole: movimento em Portão às 21:04." Usa os canais já configurados no painel de Avisos.
9. [x] **A imagem nunca sai do PC nem vai pro disco:** as fotos de comparação ficam só na memória e são descartadas. Nenhuma rota nova devolve imagem fora do login.
10. [x] **Testes automatizados:**
    - o detector, com quadros sintéticos (parado, movimento na área, movimento fora da área, troca de luz inteira, movimento de 1 quadro só);
    - o horário, inclusive virando a meia-noite;
    - o anti-spam por área;
    - a validação das áreas (máx. 3, coordenadas 0–1, nome);
    - a mensagem sem IP, URL nem imagem.
11. [x] **Conferido com a camera-fake:** um objeto passando dentro da área gera aviso; passando fora, não.

## Como ficou (18/12/2026)
- **Fonte da foto:** snapshot ONVIF da câmera (`GetSnapshotUri`), sempre no host cadastrado (do endereço que a câmera devolve só aproveitamos porta, caminho e query). Câmera sem snapshot ONVIF: cai na foto do go2rtc (`/api/frame.jpeg`), que precisa de ffmpeg instalado e pesa mais. ffmpeg lendo o RTSP direto foi descartado: 22% de um núcleo.
- **Decodificação:** `jpeg-js` 0.4.4 (BSD-3, JS puro, sem dependências), com limite de 12 MP e de 5 MB por foto.
- **Tamanho e ritmo:** a foto vira cinza de ~160 px de largura (mais barato que 320 e suficiente pra área de portão). 1 foto a cada 1,25 s com tudo parado; 2 por segundo enquanto alguma área está mexendo, até confirmar os 2 s.
- **CPU medida na câmera real (XM535, 640x720):** 4,6% de um núcleo parado. A 2 fotos/s fica perto de 10%, mas só enquanto tem movimento. O que pesa é decodificar o JPEG (~33 ms).
- **Calibração:** com a tela de áreas aberta, a página chama `/api/motion/live` a cada 0,5 s; enquanto chama (até 10 s depois), o detector roda mesmo com o aviso desligado e nenhum aviso sai.
- **Conferido com a camera-fake** (o carro agora anda: `overlay` em vez de `drawbox`): área no caminho do carro pisca e gerou 1 aviso; a segunda passada ficou presa no anti-spam. "Fora da área não avisa" está coberto pelo teste com quadros sintéticos.
- **Toque:** eventos de ponteiro com `touch-action: none` (mesmo código do mouse). Layout de celular conferido em 360 px; falta testar o dedo num celular de verdade.
- **Mensagem também vai pro log do servidor** (só nome da área e horário).

## Fora de escopo
- Detectar pessoa (IA): fica como melhoria depois.
- Foto junto do aviso (feat 2 do backlog, spec própria).
- Contorno ponto a ponto, horário diferente por área, várias câmeras.
- Gravar clipe do momento.

## Decisões (do levantamento, 18/12/2026)
- Movimento primeiro, pessoa depois.
- Retângulos, até 3, cada um com nome.
- Liga/desliga + horário opcional pra todas as áreas.
- Anti-falso: sensibilidade em 3 níveis, 2 s de duração, ignorar mudança da imagem inteira, 5 min por área, área pisca ao calibrar.

## Dúvidas (técnicas, resolvo no plano)
- **De onde vem a foto pequena:**
  - Opção 1: o snapshot da própria câmera via ONVIF (`GetSnapshotUri`), que não precisa de dependência nova. Muitas Xiongmai têm.
  - Opção 2: o go2rtc gerar a foto, que exige ffmpeg pra câmera H.264.
  - Plano: testar a 1 na câmera real; se não der, a 2, com ffmpeg baixado no `npm run setup` e checksum conferido.
- **Decodificar JPEG no Node:** usar uma lib pequena e sem dependências (ex.: `jpeg-js`, licença BSD/Apache), ou pedir a imagem já em escala de cinza pelo ffmpeg.
