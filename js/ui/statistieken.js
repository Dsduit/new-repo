// Scherm 'Statistieken': kengetallen en grafiek over afgeronde sessies.

import { alleSessies } from '../opslag/db.js';
import { aantalPijlen } from '../logica/score.js';
import { DISCIPLINES } from '../logica/disciplines.js';
import { berekenStatistieken, filterSessies, scoreVerloop } from '../logica/statistiek.js';
import { icoon } from './iconen.js';
import { appBalk, getal, procent, veilig } from './hulp.js';
import { tekenLijnGrafiek } from './grafiek.js';
import { animeerGetal } from './beweging.js';

// Keuzes en laatst getoonde getallen blijven bewaard zolang de app open is.
const keuze = { discipline: null, afstand: null, maat: 'totaal' };
const vorigeGetallen = new Map();

export async function toonStatistieken(scherm) {
  const sessies = (await alleSessies()).filter((sessie) => sessie.afgerond && aantalPijlen(sessie) > 0);

  scherm.innerHTML = `${appBalk({ titel: 'Statistieken' })}<div class="scherm__inhoud" data-inhoud></div>`;
  const inhoud = scherm.querySelector('[data-inhoud]');

  if (sessies.length === 0) {
    inhoud.innerHTML = `
      <div class="leeg">
        ${icoon('statistiek')}
        <p class="leeg__titel">Nog geen statistieken</p>
        <p>Rond een sessie af om hier je cijfers en grafiek te zien.</p>
        <a class="knop knop--gevuld staatlaag" href="#/schieten">${icoon('start')}Start een sessie</a>
      </div>`;
    return;
  }

  // Filters en grafiekkop worden één keer opgebouwd, zodat de keuzes
  // hun eigen animatie (vinkje, vormverandering) kunnen laten zien.
  const disciplines = Object.keys(DISCIPLINES).filter((code) => sessies.some((sessie) => sessie.discipline === code));
  inhoud.innerHTML = `
    <fieldset class="veld">
      <legend class="alleen-schermlezer">Discipline</legend>
      <div class="chips">
        ${chip('discipline', '', 'Alles', keuze.discipline === null)}
        ${disciplines.map((code) => chip('discipline', code, DISCIPLINES[code].naam, keuze.discipline === code)).join('')}
      </div>
    </fieldset>
    <div data-afstanden></div>
    <div class="kengetallen" data-kengetallen></div>
    <section class="kaart" aria-labelledby="grafiek-titel">
      <div class="grafiek-kop">
        <h2 class="kaart__titel" id="grafiek-titel">Score per sessie</h2>
        <div class="knopgroep" role="radiogroup" aria-label="Weergave">
          ${groepknop('maat', 'totaal', 'Totaal', keuze.maat === 'totaal')}
          ${groepknop('maat', 'perPijl', 'Per pijl', keuze.maat === 'perPijl')}
        </div>
      </div>
      <div data-grafiek></div>
    </section>`;

  const afstandenVak = inhoud.querySelector('[data-afstanden]');
  const kengetallenVak = inhoud.querySelector('[data-kengetallen]');
  let getoondeAfstanden = null;

  function teken() {
    const afstanden = [
      ...new Set(filterSessies(sessies, { discipline: keuze.discipline }).map((sessie) => sessie.afstand)),
    ].sort((a, b) => a - b);
    if (!afstanden.includes(keuze.afstand)) keuze.afstand = null;

    // Afstandchips alleen opnieuw opbouwen als de lijst verandert.
    if (afstanden.join() !== getoondeAfstanden) {
      getoondeAfstanden = afstanden.join();
      afstandenVak.innerHTML =
        afstanden.length > 1
          ? `<fieldset class="veld">
              <legend class="alleen-schermlezer">Afstand</legend>
              <div class="chips">
                ${chip('afstand', '', 'Alle afstanden', keuze.afstand === null)}
                ${afstanden.map((meters) => chip('afstand', meters, `${meters} m`, keuze.afstand === meters)).join('')}
              </div>
            </fieldset>`
          : '';
    }

    const gekozen = filterSessies(sessies, keuze);
    const s = berekenStatistieken(gekozen);

    kengetallenVak.innerHTML = `
        <div class="kengetal kengetal--groot">
          <span class="kengetal__waarde" data-tel="pijlen"></span>
          <span class="kengetal__label">Geschoten pijlen</span>
          <span class="kengetal__extra">in ${s.aantalSessies} ${s.aantalSessies === 1 ? 'sessie' : 'sessies'} · ${getal(s.totaalPunten)} punten</span>
        </div>
        ${kengetal(
          'perSerie',
          'Gem. per serie',
          s.gemengdeSerieLengtes ? 'Let op: series van verschillende lengte' : `${getal(s.aantalVolleSeries)} series`,
        )}
        ${kengetal('perPijl', 'Gem. per pijl')}
        ${kengetal('x', 'Aantal X', `${procent(s.aantalX, s.totaalPijlen)} van de pijlen`)}
        ${kengetal('tien', 'Aantal 10', `${procent(s.aantal10, s.totaalPijlen)} · zonder X`)}
        ${kengetal('negen', 'Aantal 9', `${procent(s.aantal9, s.totaalPijlen)} van de pijlen`)}
        ${kengetal('perSessie', 'Gem. per sessie')}`;

    // Getallen lopen op vanaf wat er de vorige keer stond.
    const getallen = {
      pijlen: [s.totaalPijlen, 0],
      perSerie: [s.gemiddeldePerSerie, 1],
      perPijl: [s.gemiddeldePerPijl, 2],
      x: [s.aantalX, 0],
      tien: [s.aantal10, 0],
      negen: [s.aantal9, 0],
      perSessie: [s.gemiddeldePerSessie, 0],
    };
    for (const [sleutel, [waarde, decimalen]] of Object.entries(getallen)) {
      const element = kengetallenVak.querySelector(`[data-tel="${sleutel}"]`);
      if (vorigeGetallen.has(sleutel)) element.dataset.waarde = vorigeGetallen.get(sleutel);
      animeerGetal(element, waarde, decimalen);
      if (waarde !== null) vorigeGetallen.set(sleutel, waarde);
      else vorigeGetallen.delete(sleutel);
    }

    tekenLijnGrafiek(inhoud.querySelector('[data-grafiek]'), scoreVerloop(gekozen, keuze.maat), {
      titel: keuze.maat === 'totaal' ? 'Totaalscore per sessie' : 'Gemiddelde per pijl per sessie',
      decimalen: keuze.maat === 'totaal' ? 0 : 2,
    });
  }

  inhoud.addEventListener('change', (gebeurtenis) => {
    const { name, value } = gebeurtenis.target;
    if (name === 'discipline') keuze.discipline = value || null;
    else if (name === 'afstand') keuze.afstand = value ? Number(value) : null;
    else if (name === 'maat') keuze.maat = value;
    else return;
    const hadFocus = document.activeElement === gebeurtenis.target;
    teken();
    // Als de afstandchips opnieuw zijn opgebouwd: focus terug op dezelfde keuze.
    if (hadFocus && !gebeurtenis.target.isConnected) {
      inhoud.querySelector(`input[name="${name}"][value="${value}"]`)?.focus({ preventScroll: true });
    }
  });

  teken();
}

function chip(naam, waarde, label, gekozen) {
  return `
    <label class="chip">
      <input type="radio" name="${naam}" value="${veilig(waarde)}" ${gekozen ? 'checked' : ''}>
      <span class="chip__vorm staatlaag">${icoon('vink')}${veilig(label)}</span>
    </label>`;
}

function groepknop(naam, waarde, label, gekozen) {
  return `
    <label class="knopgroep__knop staatlaag">
      <input type="radio" name="${naam}" value="${waarde}" ${gekozen ? 'checked' : ''}>
      ${label}
    </label>`;
}

function kengetal(sleutel, label, extra = '') {
  return `
    <div class="kengetal">
      <span class="kengetal__waarde" data-tel="${sleutel}"></span>
      <span class="kengetal__label">${label}</span>
      ${extra ? `<span class="kengetal__extra">${veilig(extra)}</span>` : ''}
    </div>`;
}
