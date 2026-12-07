const photos = [[21, "62% 55%", "62% 50%"], [13, "50% 73%", "50% 50%"], [16, "57% 45%", "58% 50%"], [19, "51% 49%", "51% 50%"], [20, "53% 66%", "53% 50%"], [23, "55% 61%", "55% 50%"], [15, "50% 69%", "54% 50%"], [6, "50% 48%", "40% 50%"], [14, "52% 61%", "57% 50%"], [4, "50% 60%", "49% 50%"], [11, "48% 72%", "48% 50%"], [9, "64% 69%", "58% 50%"], [12, "50% 93%", "50% 50%"], [25, "74% 56%", "74% 50%"], [1, "50% 37%", "50% 52%"], [22, "46% 54%", "46% 50%"], [3, "68% 52%", "70% 50%"], [27, "44% 42%", "44% 50%"], [10, "52% 65%", "55% 50%"], [26, "58% 64%", "58% 50%"], [17, "51% 69%", "51% 50%"], [7, "55% 52%", "55% 50%"], [8, "55% 70%", "55% 50%"], [28, "47% 36%", "47% 50%"], [24, "50% 60%", "50% 50%"], [5, "65% 60%", "58% 50%"], [2, "50% 35%", "50% 50%"], [18, "41% 71%", "40% 50%"]];
(() => {
  const interval = 3026, fade = 1250;
  const frames = [...document.querySelectorAll('.frame')], count = document.querySelector('.count'), controls = document.querySelector('.control');
  const pause = document.querySelector('#pause'), motion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !motion.matches, timer, active = 0, current = 0, busy = false;
  const path = (n, size) => './bilder/' + size + '/' + String(n).padStart(2,'0') + '.webp';
  function schedule() {
    clearTimeout(timer);
    if (playing && !document.hidden && !busy) timer = setTimeout(() => change(1), interval);
  }
  function sync() {
    pause.textContent = playing ? 'Set på pause' : 'Spel av';
    pause.setAttribute('aria-label', playing ? 'Set biletserien på pause' : 'Spel av biletserien');
    schedule();
  }
  async function change(step) {
    if (busy) return;
    busy = true; clearTimeout(timer);
    try {
      const index = (current + step + photos.length) % photos.length;
      const [n, wide, mobile] = photos[index], back = frames[1-active], front = frames[active];
      const picture = back.querySelector('img');
      back.style.setProperty('--wide',wide); back.style.setProperty('--mobile',mobile);
      back.querySelector('source').srcset = path(n,'mobil'); picture.src = path(n,'stor');
      await picture.decode();
      // The incoming image is always above the fully opaque outgoing image.
      back.style.zIndex = 1; front.style.zIndex = 0;
      back.classList.add('active');
      await new Promise(resolve => setTimeout(resolve,motion.matches ? 0 : fade + 50));
      front.classList.remove('active');
      active = 1-active; current = index;
      count.textContent = (index+1) + '/' + photos.length;
      count.setAttribute('aria-label','Bilete '+(index+1)+' av '+photos.length);
    } catch (_) { /* keep the last available photograph */ }
    finally { busy = false; schedule(); }
  }
  document.querySelector('#prev').onclick = () => change(-1);
  document.querySelector('#next').onclick = () => change(1);
  pause.onclick = () => { playing = !playing; sync(); };
  document.addEventListener('visibilitychange',schedule);
  motion.addEventListener('change', () => { if (motion.matches) { playing = false; sync(); } });
  controls.hidden = false;
  sync();
})();
