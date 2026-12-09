(() => {
  const controls = document.getElementById('music-controls');
  const button = document.getElementById('music-toggle');
  const audio = document.getElementById('background-music');
  const volume = document.getElementById('music-volume');
  const volumeLabel = document.getElementById('music-volume-label');
  if (!controls || !button || !volume || !volumeLabel || !audio?.canPlayType('audio/mpeg')) return;

  const ownExam = controls.dataset.scope === 'exam';
  let exam = ownExam;
  let host;
  try { if (window.parent !== window && parent.location.origin === location.origin) host = parent.giMusicHost?.connect(window); } catch (_) {}
  if (host) {
    const no = ['nb','nn'].includes(document.documentElement.lang);
    const retry = document.createElement('button');
    retry.type='button'; retry.className=button.className;
    retry.textContent=no?'Start lyd':'Starta ljudet';
    controls.append(retry);
    const sync = state => {
      button.setAttribute('aria-pressed', String(state.wanted));
      button.textContent=state.wanted?(no?'♫ Musikk på':'♫ Musik på'):(no?'♫ Musikk av':'♫ Musik av');
      if(document.activeElement!==volume) volume.value=String(state.percent);
      volumeLabel.hidden=!state.volumeSupported;
      retry.hidden=!state.attention;
    };
    host.register(sync, ownExam);
    controls.hidden=false;
    button.addEventListener('click',()=>host.toggle());
    retry.addEventListener('click',()=>host.start());
    volume.addEventListener('input',()=>host.volume(Number(volume.value)));
    document.addEventListener('click',event=>{
      if(event.isTrusted&&!controls.contains(event.target)) host.start();
      host.navigate(event);
    });
    window.addEventListener('pageshow',()=> host.register(sync, ownExam));
    return;
  }
  const no = ['nb', 'nn'].includes(document.documentElement.lang);
  // Standalone quiz pages from the previous release use the old cache key.
  const source = audio.dataset.src === './nordiska-toner.mp3?v=3' ? './nordiska-toner.mp3?v=4' : audio.dataset.src;
  const choiceKey = 'gi-music-choice-v1', volumeKey = 'gi-home-music-volume', timeKey = 'gi-music-position-v3:' + source;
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

  let childSync;
  function paint() {
    const playing = !audio.paused && !audio.error && (!context || context.state === 'running');
    button.setAttribute('aria-pressed', String(wanted));
    button.textContent = wanted ? (no ? '♫ Musikk på' : '♫ Musik på') : (no ? '♫ Musikk av' : '♫ Musik av');
    retry.hidden = !wanted || playing || !attention;
    childSync?.({wanted, attention:!retry.hidden, percent:Math.round(level*100), volumeSupported:nativeVolume||!!AudioEngine});
  }
  const trackTrim = source === './nordiska-toner.mp3?v=3' ? .32 : 1;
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
      audio.src = source;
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
  function toggleMusic() {
    wanted = !wanted;
    set(choiceKey, wanted ? 'on' : 'off');
    attention = false;
    if (wanted) start(true);
    else { rememberPosition(); audio.pause(); }
    paint();
  }
  button.addEventListener('click', toggleMusic);
  retry.addEventListener('click', () => start(true));
  document.addEventListener('click', event => {
    if (event.isTrusted && !controls.contains(event.target) &&
        (audio.paused || (context && context.state !== 'running'))) start(true);
  }, true);
  function setVolume(percent) {
    level = clamp(percent / 100);
    if (!exam) set(volumeKey, String(level), true);
    volume.value = String(Math.round(level * 100));
    applyLevel();
    start(true);
    paint();
  }
  volume.addEventListener('input',()=>setVolume(Number(volume.value)));

  // Keep the original, trusted audio element alive; only the visible view navigates.
  const routes=new Set(['/', 'index.html','nynorsk.html','mina-prov.html','mina-prov-nn.html',
    'prov-europa-esmo.html','prov-europa-esmo-nn.html','prov-norge-bokmal.html',
    'prov-norge-nynorsk.html','prov-norge-svenska.html','prov-sverige.html',
    'prov-sverige-rcc.html','prov-usa-nci.html','prov-usa-nci-nn.html']);
  const rootTitle=document.title;
  let frame=null, suppressed=[], oldOverflow='', beforeFrame;
  const frameTitle='GI-onkologi';
  function present(url) {
    childSync=undefined;
    if(!frame) {
      beforeFrame=document.activeElement;
      oldOverflow=document.body.style.overflow;
      document.body.style.overflow='hidden';
      suppressed=Array.from(document.body.children).filter(n=>!n.inert);
      for(const n of suppressed)n.inert=true;
      frame=document.createElement('iframe');
      frame.title=frameTitle;
      frame.allow='autoplay';
      frame.style.cssText='position:fixed;inset:0;display:block;width:100%;height:100%;border:0;z-index:2147483000;background:#15231f';
      frame.src=url.href;
      frame.addEventListener('load',()=>{
        if(!frame) return;
        try { document.title=frame.contentDocument.title||rootTitle; frame.title=document.title; }catch(_){}
        frame.focus({preventScroll:true});
      });
      document.body.append(frame);
    } else {
      frame.contentWindow.location.replace(url.href);
    }
  }
  function restoreRoot() {
    if(!frame)return;
    childSync=undefined;
    frame.remove();frame=null;
    for(const n of suppressed)n.inert=false;
    suppressed=[];
    document.body.style.overflow=oldOverflow;
    document.title=rootTitle;
    exam=ownExam;
    level=getLevel();
    volume.value=String(Math.round(level*100));
    applyLevel();
    paint();
    beforeFrame?.focus?.({preventScroll:true});
  }
  function follow(event, origin) {
    if(event.defaultPrevented||!event.isTrusted||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const a=event.target?.closest?.('a[href]');
    if(!a || a.hasAttribute('download') || (a.target&&a.target!=='_self'))return;
    let url;
    try { url = new URL(a.href,origin); }catch(_){return;}
    if(url.origin!==location.origin||!routes.has(url.pathname==='/'?'/':url.pathname.slice(1)))return;
    const previous=new URL(origin);
    if(previous.pathname===url.pathname && previous.search===url.search)return;
    try {
      if (frame && previous.href!==location.href) history.replaceState({giMusicRoute:previous.href},'',previous);
      history.pushState({giMusicRoute:url.href},'',url);
    }catch(_){return;}
    event.preventDefault();
    start(true);
    present(url);
  }
  if(window===window.top){
    window.giMusicHost={
      get active(){return !!frame;},
      connect(win){
        if(win!==frame?.contentWindow)return;
        return {
          register(fn, isExam) {
            if(childSync!==fn || exam!==isExam){
              childSync=fn; exam=isExam; level=getLevel(); applyLevel();
            }
            paint();
          },
          start:()=>start(true), toggle:toggleMusic, volume:setVolume,
          navigate:e=>follow(e,win.location.href)
        };
      }
    };
    document.addEventListener('click',event=>follow(event,location.href));
    window.addEventListener('popstate',event=>{
      if(event.state?.giMusicRoute){
        try{present(new URL(event.state.giMusicRoute));}catch(_){}
      }else restoreRoot();
    });
  }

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
