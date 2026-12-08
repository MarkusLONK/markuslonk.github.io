(() => {
  const controls = document.getElementById('music-controls');
  const button = document.getElementById('music-toggle');
  const audio = document.getElementById('background-music');
  const volume = document.getElementById('music-volume');
  const volumeLabel = document.getElementById('music-volume-label');
  if (!controls || !button || !volume || !volumeLabel || !audio?.canPlayType('audio/mpeg')) return;

  const exam = controls.dataset.scope === 'exam';
  const no = ['nb', 'nn'].includes(document.documentElement.lang);
  const choiceKey = 'gi-music-choice-v1', volumeKey = 'gi-home-music-volume', timeKey = 'gi-music-position-v3:' + audio.dataset.src;
  const get = (key, persistent = false) => { try { return (persistent ? localStorage : sessionStorage).getItem(key); } catch (_) { return null; } };
  const set = (key, value, persistent = false) => { try { (persistent ? localStorage : sessionStorage).setItem(key, value); } catch (_) {} };
  const clamp = n => Math.max(0, Math.min(1, n));
  const getLevel = () => {
    const v = get(volumeKey, true);
    return Math.round((v !== null && Number.isFinite(Number(v)) ? clamp(Number(v)) : .7) * (exam ? 80 : 100)) / 100;
  };

  let level = getLevel(), wanted = get(choiceKey) !== 'off';
  let pending = false, retryRequested = false, attention = false, leaving = false;
  let context, gain;
  let nativeVolume = false;
  try { audio.volume = .6; nativeVolume = Math.abs(audio.volume - .6) < .01; } catch (_) {}
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = button.className;
  retry.textContent = no ? 'Start lyd' : 'Starta ljudet';
  retry.hidden = true;
  controls.append(retry);

  function paint() {
    const playing = !audio.paused && !audio.error && (!context || context.state === 'running');
    button.setAttribute('aria-pressed', String(wanted));
    button.textContent = wanted ? (no ? '♫ Musikk på' : '♫ Musik på') : (no ? '♫ Musikk av' : '♫ Musik av');
    retry.hidden = !wanted || playing || !attention;
  }
  const trackTrim = audio.dataset.src === './nordiska-toner.mp3?v=3' ? .32 : 1;
  function applyLevel() {
    if (nativeVolume) audio.volume = level * trackTrim;
    else if (gain) { gain.gain.value = level * trackTrim; audio.muted = false; }
    else audio.muted = level === 0;
  }
  function initializeGain() {
    if (nativeVolume || !AudioEngine || context) return;
    try {
      const engine = new AudioEngine();
      const adjustment = engine.createGain();
      adjustment.gain.value = level * trackTrim;
      adjustment.connect(engine.destination);
      engine.createMediaElementSource(audio).connect(adjustment);
      context = engine;
      gain = adjustment;
      audio.muted = false;
      engine.addEventListener('statechange', paint);
    } catch (_) { volumeLabel.hidden = true; }
  }
  function restore() {
    const at = Number(get(timeKey));
    if (at >= 0 && Number.isFinite(at) && Number.isFinite(audio.duration) && audio.duration > 0) {
      try { audio.currentTime = at % audio.duration; } catch (_) {}
    }
  }
  function rememberPosition() {
    if (audio.readyState > 0 && Number.isFinite(audio.currentTime)) set(timeKey, String(audio.currentTime));
  }
  function start(gesture = false) {
    if (!wanted || leaving) return;
    if (!nativeVolume && AudioEngine && !gesture && !context) { attention = true; paint(); return; }
    if (gesture) {
      initializeGain();
      if (context && context.state !== 'running') context.resume().then(paint, paint);
    }
    if (!audio.paused && !audio.error) return;
    if (pending && !gesture) return;
    // A fresh trusted click can grant permission even while a previous attempt is settling.
    pending = true;
    retryRequested = false;
    if (!audio.hasAttribute('src') || audio.error) {
      const hadError = Boolean(audio.error);
      audio.src = audio.dataset.src;
      if (hadError) audio.load();
    }
    const attempt = audio.play();
    retryRequested = attempt;
    Promise.resolve(attempt).then(() => {
      if (!wanted || leaving) audio.pause();
      else attention = !!context && context.state !== 'running';
    }, () => {
      if (attempt === retryRequested) attention = wanted && !leaving;
    }).finally(() => {
      if (attempt === retryRequested) pending = false;
      paint();
    });
  }
  button.addEventListener('click', () => {
    wanted = !wanted;
    set(choiceKey, wanted ? 'on' : 'off');
    attention = false;
    if (wanted) start(true);
    else { rememberPosition(); audio.pause(); }
    paint();
  });
  retry.addEventListener('click', () => start(true));
  document.addEventListener('click', event => {
    if (event.isTrusted && !controls.contains(event.target) &&
        (audio.paused || (context && context.state !== 'running'))) start(true);
  }, true);
  volume.addEventListener('input', () => {
    level = clamp(Number(volume.value) / 100);
    if (!exam) set(volumeKey, String(level), true);
    applyLevel();
    start(true);
  });
  audio.addEventListener('loadedmetadata', restore);
  audio.addEventListener('play', paint);
  audio.addEventListener('pause', () => {
    if (wanted && !leaving) attention = true;
    paint();
  });
  audio.addEventListener('error', () => { attention = wanted; paint(); });
  window.addEventListener('pagehide', () => {
    leaving = true;
    if (!audio.paused) rememberPosition();
    audio.pause();
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    leaving = false;
    wanted = get(choiceKey) !== 'off';
    if (!exam) {
      level = getLevel();
      volume.value = String(Math.round(level * 100));
      applyLevel();
    }
    restore();
    if (wanted) start(); else audio.pause();
    paint();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && audio.paused) start();
  });
  volume.value = String(Math.round(level * 100));
  volumeLabel.hidden = !nativeVolume && !AudioEngine;
  applyLevel();
  controls.hidden = false;
  paint();
  start();
})();
