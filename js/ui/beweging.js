// Kleine animaties: ripple, oplopende getallen. Alles respecteert
// de systeeminstelling 'minder beweging'.

import { getal } from './hulp.js';

const minderBeweging = matchMedia('(prefers-reduced-motion: reduce)');

export function bewegingBeperkt() {
  return minderBeweging.matches;
}

/** Ripple bij indrukken van elk element met de klasse .staatlaag. */
export function startRipples() {
  document.addEventListener(
    'pointerdown',
    (gebeurtenis) => {
      if (bewegingBeperkt() || gebeurtenis.button !== 0) return;
      const doel = gebeurtenis.target.closest('.staatlaag');
      if (!doel || doel.disabled) return;

      const kader = doel.getBoundingClientRect();
      const grootte = Math.hypot(kader.width, kader.height) * 2;
      const golf = document.createElement('span');
      golf.className = 'ripple';
      golf.setAttribute('aria-hidden', 'true');
      Object.assign(golf.style, {
        width: `${grootte}px`,
        height: `${grootte}px`,
        left: `${gebeurtenis.clientX - kader.left - grootte / 2}px`,
        top: `${gebeurtenis.clientY - kader.top - grootte / 2}px`,
      });
      doel.append(golf);

      golf.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
        duration: 450,
        easing: 'cubic-bezier(0.2, 0, 0, 1)',
        fill: 'forwards',
      });

      let weg = false;
      const vervaag = () => {
        if (weg) return;
        weg = true;
        golf
          .animate([{ opacity: 0.12 }, { opacity: 0 }], { duration: 300, delay: 100, fill: 'forwards' })
          .finished.then(() => golf.remove());
      };
      window.addEventListener('pointerup', vervaag, { once: true });
      window.addEventListener('pointercancel', vervaag, { once: true });
    },
    { passive: true },
  );
}

/**
 * Laat een getal in een element oplopen naar een nieuwe waarde.
 * De vorige waarde staat in data-waarde; zonder vorige waarde geen animatie.
 */
export function animeerGetal(element, naar, decimalen = 0, duur = 450) {
  if (naar === null || naar === undefined || Number.isNaN(naar)) {
    element.textContent = getal(null);
    delete element.dataset.waarde;
    return;
  }
  const van = element.dataset.waarde === undefined ? naar : Number(element.dataset.waarde);
  const doelWaarde = String(naar);
  element.dataset.waarde = doelWaarde;

  if (bewegingBeperkt() || van === naar || !Number.isFinite(van)) {
    element.textContent = getal(naar, decimalen);
    return;
  }

  const start = performance.now();
  const stap = (nu) => {
    // Een nieuwere animatie op hetzelfde element neemt het over.
    if (element.dataset.waarde !== doelWaarde) return;
    const t = Math.min(1, (nu - start) / duur);
    const verloop = 1 - (1 - t) ** 3;
    element.textContent = getal(van + (naar - van) * verloop, decimalen);
    if (t < 1) requestAnimationFrame(stap);
  };
  requestAnimationFrame(stap);
}

/** Speelt een CSS-animatieklasse (opnieuw) af. */
export function speelAf(element, klasse) {
  if (!element || bewegingBeperkt()) return;
  element.classList.remove(klasse);
  void element.offsetWidth; // Forceer een nieuwe start van de animatie.
  element.classList.add(klasse);
  element.addEventListener('animationend', () => element.classList.remove(klasse), { once: true });
}
