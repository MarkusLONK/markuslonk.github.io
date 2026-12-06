(() => {
  const controls = document.getElementById('music-controls');
  const button = document.getElementById('music-toggle');
  const audio = document.getElementById('background-music');
  const volume = document.getElementById('music-volume');
  const volumeLabel = document.getElementById('music-volume-label');
  if (!audio?.canPlayType('audio/mpeg')) return;
  const exam = controls.dataset.scope === 'exam';
  const no = document.documentElement.lang === 'nb' || document.documentElement.lang === 'nn';
  const offKey = 'gi-home-music-off', volumeKey = 'gi-home-music-volume', timeKey = 'gi-music-position-v2';
  const get = (key, session = false) => { try { return (session ? sessionStorage : localStorage).getItem(key); } catch (_) { return null; } };
  const set = (key, value, session = false) => { try { (session ? sessionStorage : localStorage).setItem(key, value); } catch (_) {} };
  const clamp = v => Math.max(0, Math.min(1, v));
  function homeLevel() { const v = get(volumeKey); return v !== null && Number.isFinite(Number(v)) ? clamp(Number(v)) : .7; }
  let level = Math.round(homeLevel() * (exam ? 80 : 100)) / 100;
  let wanted = get(offKey) !== '1', pending = false, blocked = false, failed = false;
  let context, gain;
  let nativeVolume = false;
  try { audio.volume = .6; nativeVolume = Math.abs(audio.volume - .6) < .01; } catch (_) {}
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const paint = () => {
    const playing = wanted && !audio.paused && !audio.error && (!context || context.state === 'running');
    button.setAttribute('aria-pressed', String(playing));
    button.textContent = playing ? (no ? '♫ Musikk på' : '♫ Musik på')
      : (blocked && wanted) ? (no ? '♫ Start musikken' : '♫ Starta musik')
      : (failed && wanted) ? (no ? '♫ Prøv igjen' : '♫ Försök igen')
      : (no ? '♫ Musikk av' : '♫ Musik av');
  };
  function applyLevel() {
    if (nativeVolume) audio.volume = level;
    else if (gain) gain.gain.value = level;
    else audio.muted = level === 0;
  }
  function initializeGain(gesture) {
    if (nativeVolume || !AudioEngine || context || !gesture) return;
    try {
      const engine = new AudioEngine();
      const adjustment = engine.createGain();
      adjustment.gain.value = level;
      adjustment.connect(engine.destination);
      engine.createMediaElementSource(audio).connect(adjustment);
      context = engine;
      gain = adjustment;
      audio.muted = false;
      engine.addEventListener('statechange', paint);
    } catch (_) {
      volumeLabel.hidden = true;
    }
  }
  function restore() {
    const at = Number(get(timeKey, true));
    if (Number.isFinite(at) && at > 0 && Number.isFinite(audio.duration) && audio.duration > 0) {
      try { audio.currentTime = at % audio.duration; } catch (_) {}
    }
  }
  function rememberPosition() {
    if (audio.readyState > 0 && Number.isFinite(audio.currentTime)) set(timeKey, String(audio.currentTime), true);
  }
  function start(gesture = false) {
    if (!wanted) return;
    if (!nativeVolume && AudioEngine && !gesture && !context) { blocked = true; paint(); return; }
    initializeGain(gesture);
    if (context && context.state !== 'running' && gesture) context.resume().then(paint).catch(() => {});
    if (pending) return;
    if (!audio.hasAttribute('src') || audio.error) {
      const hadError = Boolean(audio.error);
      audio.src = audio.dataset.src;
      if (hadError) audio.load();
    }
    pending = true; blocked = false; failed = false;
    audio.play().then(() => {
      if (!wanted) audio.pause();
      if (context && context.state !== 'running') blocked = true;
    }).catch(error => {
      blocked = wanted && error.name === 'NotAllowedError';
      failed = wanted && !blocked && error.name !== 'AbortError';
    }).finally(() => { pending = false; paint(); });
  }
  button.addEventListener('click', () => {
    if (wanted && !blocked && (!audio.paused || pending)) {
      wanted = false; blocked = false; failed = false;
      set(offKey, '1'); rememberPosition(); audio.pause(); paint();
    } else {
      wanted = true; set(offKey, '0'); start(true);
    }
  });
  document.addEventListener('click', event => {
    if (event.isTrusted && !controls.contains(event.target) && wanted && blocked) start(true);
  }, true);
  volume.addEventListener('input', () => {
    level = clamp(Number(volume.value) / 100);
    if (!exam) set(volumeKey, String(level));
    if (wanted && blocked) start(true);
    applyLevel();
  });
  audio.addEventListener('loadedmetadata', restore);
  audio.addEventListener('play', paint);
  audio.addEventListener('pause', paint);
  audio.addEventListener('error', () => { failed = true; paint(); });
  window.addEventListener('pagehide', () => { rememberPosition(); audio.pause(); });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    wanted = get(offKey) !== '1';
    restore();
    if (wanted) start(); else audio.pause();
    paint();
  });
  window.addEventListener('storage', event => {
    if (event.key === offKey && event.newValue === '1') { wanted = false; audio.pause(); paint(); }
  });
  volume.value = String(Math.round(level * 100));
  volumeLabel.hidden = !nativeVolume && !AudioEngine;
  applyLevel();
  controls.hidden = false;
  paint();
  start();
})();
