// Opstart en routing (hash-gebaseerd: #/schieten, #/geschiedenis/12, ...).

import { toonSchieten } from './ui/schieten.js';
import { toonGeschiedenis, toonSessieDetail } from './ui/geschiedenis.js';
import { toonStatistieken } from './ui/statistieken.js';
import { vraagBlijvendeOpslag } from './opslag/db.js';
import { veilig } from './ui/hulp.js';
import { startRipples, bewegingBeperkt } from './ui/beweging.js';

const inhoud = document.getElementById('inhoud');
const navigatie = document.getElementById('navigatie');

const ROUTES = [
  { patroon: /^\/schieten$/, menu: 'schieten', toon: (scherm) => toonSchieten(scherm) },
  { patroon: /^\/geschiedenis$/, menu: 'geschiedenis', toon: (scherm) => toonGeschiedenis(scherm) },
  {
    patroon: /^\/geschiedenis\/(\d+)$/,
    menu: 'geschiedenis',
    toon: (scherm, [id]) => toonSessieDetail(scherm, Number(id)),
  },
  { patroon: /^\/statistieken$/, menu: 'statistieken', toon: (scherm) => toonStatistieken(scherm) },
];

let navigatieTeller = 0;
let eersteWeergave = true;
let vorigPad = null;

function markeerMenu(menu) {
  for (const link of navigatie.querySelectorAll('[data-route]')) {
    if (link.dataset.route === menu) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/** Soort schermovergang: tussen tabbladen, of dieper/terug binnen hetzelfde tabblad. */
function bepaalOvergang(van, naar) {
  if (!van || van === naar) return null;
  const diepte = (pad) => pad.split('/').filter(Boolean).length;
  const zelfdeTabblad = van.split('/')[1] === naar.split('/')[1];
  if (zelfdeTabblad && diepte(naar) > diepte(van)) return 'vooruit';
  if (zelfdeTabblad && diepte(naar) < diepte(van)) return 'terug';
  return 'wissel';
}

async function toonRoute({ metOvergang = true } = {}) {
  const pad = location.hash.replace(/^#/, '') || '/schieten';
  const route = ROUTES.find((r) => r.patroon.test(pad));
  if (!route) {
    location.replace('#/schieten');
    return;
  }

  const ditNummer = ++navigatieTeller;
  markeerMenu(route.menu);

  // Bouw het nieuwe scherm los op en wissel pas als het klaar is,
  // zodat snelle navigatie geen half getekende schermen oplevert.
  const scherm = document.createElement('div');
  scherm.className = 'scherm';
  try {
    await route.toon(scherm, pad.match(route.patroon).slice(1));
  } catch (fout) {
    console.error(fout);
    scherm.innerHTML = `<div class="leeg"><p class="leeg__titel">Er ging iets mis</p><p>${veilig(fout.message)}</p></div>`;
  }
  if (ditNummer !== navigatieTeller) return;

  const wissel = () => {
    inhoud.replaceChildren(scherm);
    inhoud.scrollTop = 0;
  };
  const overgang = metOvergang ? bepaalOvergang(vorigPad, pad) : null;
  vorigPad = pad;

  if (overgang && document.startViewTransition && !bewegingBeperkt()) {
    const wortel = document.documentElement;
    wortel.dataset.overgang = overgang;
    const transitie = document.startViewTransition(wissel);
    transitie.finished.finally(() => {
      if (wortel.dataset.overgang === overgang) delete wortel.dataset.overgang;
    });
    await transitie.updateCallbackDone;
  } else {
    wissel();
  }

  // Na navigatie de focus naar de schermtitel, voor schermlezers.
  if (!eersteWeergave && metOvergang) scherm.querySelector('h1')?.focus({ preventScroll: true });
  eersteWeergave = false;
}

// Bovenbalk van kleur laten verschieten zodra de inhoud eronder schuift.
inhoud.addEventListener(
  'scroll',
  () => inhoud.querySelector('.app-balk')?.classList.toggle('app-balk--gescrold', inhoud.scrollTop > 4),
  { passive: true },
);

window.addEventListener('hashchange', () => toonRoute());
window.addEventListener('gegevens-gewijzigd', () => toonRoute({ metOvergang: false }));
toonRoute();
startRipples();
vraagBlijvendeOpslag();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch((fout) => console.warn('Service worker niet geregistreerd', fout));
}
