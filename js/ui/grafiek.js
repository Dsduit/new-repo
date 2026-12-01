// Eenvoudige lijngrafiek in SVG, zonder bibliotheek.
// Bij een nieuwe selectie tekent de lijn zich van links naar rechts;
// bij dezelfde sessies met een andere maat schuift de lijn naar de nieuwe vorm.

import { netteAs } from '../logica/schaal.js';
import { getal, datumKort, datumLang, veilig } from './hulp.js';
import { bewegingBeperkt } from './beweging.js';

const BREEDTE = 340;
const HOOGTE = 200;
const MARGE = { links: 40, rechts: 14, boven: 12, onder: 26 };
const ONDERKANT = HOOGTE - MARGE.onder;

// Vorige weergave, om te bepalen of we kunnen 'morphen'.
let vorige = null;

const lijnPad = (xs, ys) => xs.map((x, index) => `${index ? 'L' : 'M'}${x},${ys[index]}`).join(' ');
const vlakPad = (xs, ys) => `${lijnPad(xs, ys)} L${xs.at(-1)},${ONDERKANT} L${xs[0]},${ONDERKANT} Z`;

/**
 * Tekent een lijngrafiek in `container`.
 * punten: [{ id, datum, waarde }] (chronologisch)
 */
export function tekenLijnGrafiek(container, punten, { titel, decimalen = 0 }) {
  if (punten.length === 0) {
    container.innerHTML = '<p class="leeg">Geen sessies voor deze selectie.</p>';
    vorige = null;
    return;
  }

  const waarden = punten.map((punt) => punt.waarde);
  const as = netteAs(Math.min(...waarden), Math.max(...waarden));
  const plotBreedte = BREEDTE - MARGE.links - MARGE.rechts;
  const plotHoogte = HOOGTE - MARGE.boven - MARGE.onder;
  const laatste = punten.length - 1;

  const x = (index) => MARGE.links + (laatste === 0 ? plotBreedte / 2 : (index / laatste) * plotBreedte);
  const y = (waarde) => MARGE.boven + plotHoogte - ((waarde - as.min) / (as.max - as.min)) * plotHoogte;
  const xs = punten.map((_, index) => x(index));
  const ys = punten.map((punt) => y(punt.waarde));
  const asDecimalen = as.stappen.some((stap) => !Number.isInteger(stap)) ? 1 : 0;

  const raster = as.stappen
    .map(
      (stap) => `
      <line class="grafiek__raster" x1="${MARGE.links}" x2="${BREEDTE - MARGE.rechts}" y1="${y(stap)}" y2="${y(stap)}"/>
      <text class="grafiek__as-tekst" x="${MARGE.links - 6}" y="${y(stap)}" text-anchor="end" dominant-baseline="middle">${getal(stap, asDecimalen)}</text>`,
    )
    .join('');

  // Datumlabels: eerste, laatste en (bij genoeg punten) de middelste.
  const labelIndexen = laatste === 0 ? [0] : laatste >= 4 ? [0, Math.round(laatste / 2), laatste] : [0, laatste];
  const datumLabels = labelIndexen
    .map((index) => {
      const anker = laatste === 0 ? 'middle' : index === 0 ? 'start' : index === laatste ? 'end' : 'middle';
      return `<text class="grafiek__as-tekst" x="${x(index)}" y="${HOOGTE - 6}" text-anchor="${anker}">${veilig(datumKort(punten[index].datum))}</text>`;
    })
    .join('');

  const toonPunten = punten.length <= 60;

  container.innerHTML = `
    <svg class="grafiek" viewBox="0 0 ${BREEDTE} ${HOOGTE}" role="img" tabindex="0"
         aria-label="${veilig(`${titel}: ${punten.length} sessies. Gebruik de pijltjestoetsen om door de sessies te gaan.`)}">
      ${raster}
      ${datumLabels}
      ${punten.length > 1 ? `<path class="grafiek__vlak" d="${vlakPad(xs, ys)}"/>` : ''}
      <path class="grafiek__lijn" d="${lijnPad(xs, ys)}"/>
      ${toonPunten ? xs.map((px, index) => `<circle class="grafiek__punt" cx="${px}" cy="${ys[index]}" r="3.5"/>`).join('') : ''}
      <line class="grafiek__markering" y1="${MARGE.boven}" y2="${ONDERKANT}" data-markering/>
      <circle class="grafiek__punt grafiek__punt--actief" r="5.5" data-actief/>
    </svg>
    <div class="grafiek__uitleg" aria-live="polite">
      <a data-datum></a>
      <strong data-waarde></strong>
    </div>
    <table class="alleen-schermlezer">
      <caption>${veilig(titel)}</caption>
      <thead><tr><th scope="col">Datum</th><th scope="col">Score</th></tr></thead>
      <tbody>
        ${punten.map((punt) => `<tr><td>${veilig(datumLang(punt.datum))}</td><td>${getal(punt.waarde, decimalen)}</td></tr>`).join('')}
      </tbody>
    </table>`;

  const svg = container.querySelector('svg');
  const lijn = svg.querySelector('.grafiek__lijn');
  const vlak = svg.querySelector('.grafiek__vlak');
  const cirkels = [...svg.querySelectorAll('.grafiek__punt:not([data-actief])')];
  const markering = svg.querySelector('[data-markering]');
  const actief = svg.querySelector('[data-actief]');
  const datumLink = container.querySelector('[data-datum]');
  const waardeVak = container.querySelector('[data-waarde]');
  let gekozen = laatste;
  let huidigeYs = ys;

  function kies(index) {
    gekozen = Math.min(laatste, Math.max(0, index));
    const punt = punten[gekozen];
    markering.setAttribute('x1', xs[gekozen]);
    markering.setAttribute('x2', xs[gekozen]);
    actief.setAttribute('cx', xs[gekozen]);
    actief.setAttribute('cy', huidigeYs[gekozen]);
    datumLink.textContent = datumLang(punt.datum);
    datumLink.href = `#/geschiedenis/${punt.id}`;
    waardeVak.textContent = getal(punt.waarde, decimalen);
  }

  function kiesBijPositie(gebeurtenis) {
    const kader = svg.getBoundingClientRect();
    const svgX = ((gebeurtenis.clientX - kader.left) / kader.width) * BREEDTE;
    kies(Math.round(((svgX - MARGE.links) / plotBreedte) * laatste));
  }

  svg.addEventListener('pointerdown', (gebeurtenis) => {
    kiesBijPositie(gebeurtenis);
    svg.setPointerCapture(gebeurtenis.pointerId);
  });
  svg.addEventListener('pointermove', (gebeurtenis) => {
    if (svg.hasPointerCapture(gebeurtenis.pointerId)) kiesBijPositie(gebeurtenis);
  });
  svg.addEventListener('keydown', (gebeurtenis) => {
    const stappen = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
    if (!(gebeurtenis.key in stappen)) return;
    gebeurtenis.preventDefault();
    const stap = stappen[gebeurtenis.key];
    kies(Number.isFinite(stap) ? gekozen + stap : stap < 0 ? 0 : laatste);
  });

  /* ---------- Animatie ---------- */

  const sleutel = punten.map((punt) => punt.id).join(',');
  // Morphen alleen bij dezelfde sessies met een andere vorm; anders opnieuw intekenen.
  const kanMorphen =
    vorige?.sleutel === sleutel && vorige.ys.length === ys.length && vorige.ys.some((oud, index) => oud !== ys[index]);
  const vanYs = kanMorphen ? vorige.ys : null;
  vorige = { sleutel, ys };

  if (bewegingBeperkt()) {
    kies(laatste);
    return;
  }

  if (kanMorphen) {
    // Zelfde sessies, andere maat: de lijn schuift naar de nieuwe vorm.
    const duur = 500;
    const start = performance.now();
    const stap = (nu) => {
      if (!svg.isConnected) return;
      const t = Math.min(1, (nu - start) / duur);
      // Veer met lichte doorschot.
      const verloop = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      huidigeYs = ys.map((doelY, index) => vanYs[index] + (doelY - vanYs[index]) * verloop);
      lijn.setAttribute('d', lijnPad(xs, huidigeYs));
      vlak?.setAttribute('d', vlakPad(xs, huidigeYs));
      cirkels.forEach((cirkel, index) => cirkel.setAttribute('cy', huidigeYs[index]));
      actief.setAttribute('cy', huidigeYs[gekozen]);
      if (t < 1) requestAnimationFrame(stap);
    };
    huidigeYs = vanYs;
    kies(laatste);
    requestAnimationFrame(stap);
    return;
  }

  // Nieuwe selectie: de lijn tekent zich in, daarna verschijnen vlak en punten.
  kies(laatste);
  const lengte = lijn.getTotalLength();
  const tekenduur = Math.min(900, 300 + punten.length * 40);
  lijn.animate(
    [
      { strokeDasharray: `${lengte}`, strokeDashoffset: lengte },
      { strokeDasharray: `${lengte}`, strokeDashoffset: 0 },
    ],
    { duration: tekenduur, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
  );
  vlak?.animate([{ opacity: 0 }, { opacity: 0.12 }], {
    duration: 400,
    delay: tekenduur * 0.5,
    easing: 'linear',
    fill: 'backwards',
  });
  cirkels.forEach((cirkel, index) => {
    cirkel.animate([{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 350,
      delay: laatste ? (index / laatste) * tekenduur * 0.8 : 0,
      easing: 'linear(0, 0.13 4.5%, 0.45 11%, 0.78 19%, 0.96 27%, 1.04 35%, 1.06 42%, 1.04 52%, 1.01 64%, 1)',
      fill: 'backwards',
    });
  });
  for (const element of [actief, markering]) {
    element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: tekenduur, fill: 'backwards' });
  }
}
