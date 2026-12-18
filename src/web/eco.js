// Modo economia: tela ligada (Wake Lock) só com o modo ligado e a página visível.
// Sem Wake Lock (iPhone antigo), segue sem: a tela escura continua valendo.
export function createWakeLock(doc = document, nav = navigator) {
  let on = false;
  let lock = null; // Promise<WakeLockSentinel | null>

  function sync() {
    const want = on && !doc.hidden;
    if (want && !lock && nav.wakeLock) {
      const p = nav.wakeLock.request("screen").then(
        (s) => {
          // O navegador também solta sozinho (aba escondida); aí pede de novo ao voltar.
          s.addEventListener("release", () => lock === p && (lock = null));
          return s;
        },
        () => null,
      );
      lock = p;
    } else if (!want && lock) {
      const p = lock;
      lock = null;
      return p.then((s) => s?.release());
    }
    return lock;
  }

  doc.addEventListener("visibilitychange", sync);
  return {
    set(value) {
      on = Boolean(value);
      return sync();
    },
  };
}
