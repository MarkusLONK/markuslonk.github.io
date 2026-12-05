(() => {
  const panels = new Map([...document.querySelectorAll('[data-view]')].map(panel => [panel.dataset.view,panel]));
  function render(event) {
    const key = location.hash.slice(1);
    const active = panels.get(key) || panels.get('start');
    for (const panel of panels.values()) {
      panel.hidden = panel !== active;
      panel.classList.toggle('is-entering',!!event && panel === active);
    }
    if (event) {
      active.querySelector('h2').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  window.addEventListener('hashchange',render);
  render();
})();
