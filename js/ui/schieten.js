// Scherm 'Schieten': nieuwe sessie starten en scores invoeren.

import {
  alleSessies,
  haalActieveSessie,
  bewaarSessie,
  verwijderSessie,
} from '../opslag/db.js';
import {
  SCORES,
  voegPijlToe,
  verwijderLaatstePijl,
  huidigeSerie,
  serieTotaal,
  sessieTotaal,
  aantalPijlen,
  telScores,
} from '../logica/score.js';
import { DISCIPLINES } from '../logica/disciplines.js';
import { sorteerChronologisch } from '../logica/statistiek.js';
import { icoon } from './iconen.js';
import {
  appBalk,
  veilig,
  vandaag,
  datumLang,
  sessieTitel,
  ringKlasse,
  scorechip,
  kies,
  toonMelding,
  meldWijziging,
} from './hulp.js';
import { animeerGetal, speelAf, bewegingBeperkt } from './beweging.js';

export async function toonSchieten(scherm) {
  const actief = await haalActieveSessie();
  if (actief) toonInvoer(scherm, actief);
  else await toonNieuweSessie(scherm);
}

/* ---------- Nieuwe sessie ---------- */

async function toonNieuweSessie(scherm) {
  // Neem de instellingen van de vorige sessie over als startpunt.
  const vorige = sorteerChronologisch(await alleSessies()).at(-1) ?? null;
  const startDiscipline = vorige?.discipline in DISCIPLINES ? vorige.discipline : 'indoor';

  scherm.innerHTML = `
    ${appBalk({ titel: 'Nieuwe sessie' })}
    <div class="scherm__inhoud">
      <form class="formulier" novalidate>
        <fieldset class="veld">
          <legend class="veld__label">Discipline</legend>
          <div class="knopgroep">
            ${Object.entries(DISCIPLINES)
              .map(
                ([code, discipline]) => `
                <label class="knopgroep__knop staatlaag">
                  <input type="radio" name="discipline" value="${code}" ${code === startDiscipline ? 'checked' : ''}>
                  ${veilig(discipline.naam)}
                </label>`,
              )
              .join('')}
          </div>
        </fieldset>

        <fieldset class="veld">
          <legend class="veld__label">Afstand</legend>
          <div class="chips" data-afstanden></div>
        </fieldset>

        <div class="tekstveld">
          <label class="tekstveld__label" for="blazoen">Blazoen</label>
          <select class="invoer" id="blazoen" name="blazoen"></select>
        </div>

        <div class="veld">
          <span class="veld__label" id="pijlen-label">Pijlen per serie</span>
          <div class="teller" role="group" aria-labelledby="pijlen-label">
            <button type="button" class="icoonknop icoonknop--tonaal staatlaag" data-stap="-1" aria-label="Eén pijl minder">${icoon('min')}</button>
            <output class="teller__waarde" data-pijlen aria-live="polite"></output>
            <button type="button" class="icoonknop icoonknop--tonaal staatlaag" data-stap="1" aria-label="Eén pijl meer">${icoon('toevoegen')}</button>
          </div>
        </div>

        <div class="tekstveld">
          <label class="tekstveld__label" for="datum">Datum</label>
          <input class="invoer" type="date" id="datum" name="datum" value="${vandaag()}">
        </div>

        <button class="knop knop--gevuld knop--groot knop--breed staatlaag" type="submit">
          ${icoon('start')}Start sessie
        </button>
      </form>
    </div>`;

  const formulier = scherm.querySelector('form');
  const afstandenVak = formulier.querySelector('[data-afstanden]');
  const blazoenVeld = formulier.querySelector('#blazoen');
  const pijlenUitvoer = formulier.querySelector('[data-pijlen]');
  let pijlenPerSerie = 3;

  function vulVelden(discipline) {
    const gegevens = DISCIPLINES[discipline];
    const voorkeur = vorige?.discipline === discipline ? vorige : null;
    const afstand = gegevens.afstanden.includes(voorkeur?.afstand) ? voorkeur.afstand : gegevens.afstanden[0];
    const blazoen = gegevens.blazoenen.includes(voorkeur?.blazoen) ? voorkeur.blazoen : gegevens.blazoenen[0];

    afstandenVak.innerHTML = gegevens.afstanden
      .map(
        (meters) => `
        <label class="chip">
          <input type="radio" name="afstand" value="${meters}" ${meters === afstand ? 'checked' : ''}>
          <span class="chip__vorm staatlaag">${icoon('vink')}${meters} m</span>
        </label>`,
      )
      .join('');
    blazoenVeld.innerHTML = gegevens.blazoenen
      .map((naam) => `<option ${naam === blazoen ? 'selected' : ''}>${veilig(naam)}</option>`)
      .join('');
    pijlenPerSerie = voorkeur?.pijlenPerSerie ?? gegevens.pijlenPerSerie;
    pijlenUitvoer.value = pijlenPerSerie;
  }

  vulVelden(startDiscipline);

  formulier.addEventListener('change', (gebeurtenis) => {
    if (gebeurtenis.target.name === 'discipline') vulVelden(gebeurtenis.target.value);
  });

  formulier.addEventListener('click', (gebeurtenis) => {
    const knop = gebeurtenis.target.closest('[data-stap]');
    if (!knop) return;
    pijlenPerSerie = Math.min(12, Math.max(1, pijlenPerSerie + Number(knop.dataset.stap)));
    pijlenUitvoer.value = pijlenPerSerie;
  });

  formulier.addEventListener('submit', async (gebeurtenis) => {
    gebeurtenis.preventDefault();
    const gegevens = new FormData(formulier);
    // Een nieuwe sessie krijgt nog geen id-veld: IndexedDB kent dat zelf toe.
    const sessie = {
      datum: gegevens.get('datum') || vandaag(),
      discipline: gegevens.get('discipline'),
      afstand: Number(gegevens.get('afstand')),
      blazoen: gegevens.get('blazoen'),
      pijlenPerSerie,
      series: [],
      afgerond: false,
      aangemaakt: Date.now(),
    };
    sessie.id = await bewaarSessie(sessie);
    toonInvoer(scherm, sessie);
    scherm.querySelector('h1').focus();
  });
}

/* ---------- Scores invoeren ---------- */

function toonInvoer(scherm, beginSessie) {
  let sessie = beginSessie;

  scherm.innerHTML = `
    ${appBalk({
      titel: sessieTitel(sessie),
      sub: `${sessie.blazoen} · ${datumLang(sessie.datum)}`,
      acties: `<button class="knop knop--tonaal staatlaag" type="button" data-afronden>${icoon('vlag')}Afronden</button>`,
    })}
    <div class="scherm__inhoud">
      <section class="tussenstand" aria-label="Tussenstand" data-tussenstand></section>
      <section aria-label="Geschoten series" data-series></section>
    </div>
    <div class="toetsenbord-zone">
      <div class="huidige-serie">
        <span class="huidige-serie__label" data-serie-label></span>
        <div class="pijlrij" data-huidige></div>
        <button class="icoonknop staatlaag" type="button" data-ongedaan aria-label="Laatste pijl ongedaan maken">${icoon('ongedaan')}</button>
      </div>
      <div class="toetsenbord" role="group" aria-label="Score van de pijl">
        ${SCORES.map(
          (score) =>
            `<button type="button" class="scoreknop staatlaag ${ringKlasse(score)}" data-score="${score}" aria-label="${score === 'M' ? 'Mis' : score}">${score}</button>`,
        ).join('')}
      </div>
      <p class="alleen-schermlezer" aria-live="polite" data-aankondiging></p>
    </div>`;

  const tussenstandVak = scherm.querySelector('[data-tussenstand]');
  const seriesVak = scherm.querySelector('[data-series]');
  const serieLabel = scherm.querySelector('[data-serie-label]');
  const huidigVak = scherm.querySelector('[data-huidige]');
  const ongedaanKnop = scherm.querySelector('[data-ongedaan]');
  const aankondiging = scherm.querySelector('[data-aankondiging]');

  // De tussenstand wordt één keer opgebouwd; daarna lopen de getallen op.
  const TUSSENSTAND = [
    ['totaal', 'Totaal', 0],
    ['pijlen', 'Pijlen', 0],
    ['gemiddelde', 'Gem./pijl', 2],
    ['x', 'X', 0],
  ];
  tussenstandVak.innerHTML = TUSSENSTAND.map(
    ([sleutel, label]) =>
      `<div data-cel="${sleutel}"><span class="tussenstand__waarde" data-tel="${sleutel}"></span><span class="tussenstand__label">${label}</span></div>`,
  ).join('');

  /**
   * Werkt het scherm bij. Met nieuwePijl: true krijgt de nieuwe score een
   * kleine animatie (in het pijlvak, of de hele serie schuift in de lijst).
   */
  function werkBij({ nieuwePijl = false } = {}) {
    const pijlen = aantalPijlen(sessie);
    const totaal = sessieTotaal(sessie);
    const telling = telScores(sessie.series);

    const waarden = { totaal, pijlen, gemiddelde: pijlen ? totaal / pijlen : null, x: telling.X };
    for (const [sleutel, , decimalen] of TUSSENSTAND) {
      animeerGetal(tussenstandVak.querySelector(`[data-tel="${sleutel}"]`), waarden[sleutel], decimalen);
    }

    // Afgeronde series, nieuwste bovenaan.
    const huidig = huidigeSerie(sessie);
    const volleSeries = huidig.pijlen.length ? sessie.series.slice(0, -1) : sessie.series;
    let lopend = 0;
    const rijen = volleSeries.map((serie, index) => {
      const som = serieTotaal(serie);
      lopend += som;
      return `
        <li class="serierij">
          <span class="serierij__nummer">${index + 1}</span>
          <span class="pijlrij">${serie.map(scorechip).join('')}</span>
          <span class="serierij__som">${som}<small>totaal ${lopend}</small></span>
        </li>`;
    });
    seriesVak.innerHTML = rijen.length
      ? `<ol class="serielijst" reversed>${rijen.reverse().join('')}</ol>`
      : `<p class="leeg">Tik onderaan de score van elke pijl.<br>Een nieuwe serie begint vanzelf.</p>`;

    serieLabel.textContent = `Serie ${huidig.nummer}`;
    const lege = sessie.pijlenPerSerie - huidig.pijlen.length;
    huidigVak.innerHTML =
      huidig.pijlen.map(scorechip).join('') + '<span class="pijlvak" aria-hidden="true"></span>'.repeat(lege);
    ongedaanKnop.disabled = pijlen === 0;

    if (nieuwePijl) {
      if (huidig.pijlen.length) speelAf(huidigVak.querySelectorAll('.scorechip')[huidig.pijlen.length - 1], 'plop');
      else speelAf(seriesVak.querySelector('.serierij'), 'serierij--nieuw');
    }
  }

  function bewaar() {
    bewaarSessie(sessie).catch((fout) => {
      console.error(fout);
      toonMelding('Opslaan is mislukt. Probeer het opnieuw.');
    });
  }

  scherm.querySelector('.toetsenbord').addEventListener('click', (gebeurtenis) => {
    const knop = gebeurtenis.target.closest('[data-score]');
    if (!knop) return;
    const score = knop.dataset.score;
    sessie = voegPijlToe(sessie, score);
    bewaar();
    werkBij({ nieuwePijl: true });

    const serie = sessie.series.at(-1);
    const serieKlaar = serie.length === sessie.pijlenPerSerie;
    // Korte tik per pijl, een dubbele tik als de serie vol is.
    navigator.vibrate?.(serieKlaar ? [15, 60, 25] : 10);
    if (score === 'X') speelAf(tussenstandVak.querySelector('[data-cel="x"]'), 'flits');

    const label = score === 'M' ? 'mis' : score;
    aankondiging.textContent = serieKlaar
      ? `${label}. Serie klaar: ${serieTotaal(serie)}. Totaal ${sessieTotaal(sessie)}.`
      : label;
  });

  let bezigMetOngedaan = false;
  ongedaanKnop.addEventListener('click', async () => {
    if (bezigMetOngedaan) return;
    bezigMetOngedaan = true;
    // De laatste score in het pijlvak krimpt eerst weg.
    const chips = huidigVak.querySelectorAll('.scorechip');
    const laatste = chips[chips.length - 1];
    if (laatste && !bewegingBeperkt()) {
      await laatste
        .animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.3)', opacity: 0 }], {
          duration: 150,
          easing: 'cubic-bezier(0.3, 0, 1, 1)',
          fill: 'forwards',
        })
        .finished.catch(() => {});
    }
    sessie = verwijderLaatstePijl(sessie);
    bewaar();
    werkBij();
    aankondiging.textContent = 'Laatste pijl verwijderd';
    bezigMetOngedaan = false;
  });

  scherm.querySelector('[data-afronden]').addEventListener('click', async () => {
    const pijlen = aantalPijlen(sessie);

    if (pijlen === 0) {
      const keuze = await kies({
        titel: 'Sessie stoppen?',
        tekst: 'Er zijn nog geen pijlen ingevoerd. Wil je deze sessie weggooien?',
        acties: [
          { label: 'Doorgaan', waarde: 'door' },
          { label: 'Weggooien', waarde: 'weg', stijl: 'gevaar-tekst' },
        ],
      });
      if (keuze === 'weg') await gooiWeg();
      return;
    }

    const keuze = await kies({
      titel: 'Sessie afronden?',
      tekst: `${pijlen} ${pijlen === 1 ? 'pijl' : 'pijlen'}, ${sessieTotaal(sessie)} punten. Daarna vind je de sessie bij Geschiedenis.`,
      acties: [
        { label: 'Weggooien', waarde: 'weg', stijl: 'gevaar-tekst' },
        { label: 'Doorgaan', waarde: 'door' },
        { label: 'Afronden', waarde: 'af' },
      ],
    });

    if (keuze === 'af') {
      sessie = { ...sessie, afgerond: true };
      await bewaarSessie(sessie);
      toonMelding('Sessie opgeslagen');
      location.hash = `#/geschiedenis/${sessie.id}`;
    } else if (keuze === 'weg') {
      await gooiWeg();
    }
  });

  /** Gooit de sessie weg; via de melding is dat nog ongedaan te maken. */
  async function gooiWeg() {
    const weggegooid = sessie;
    await verwijderSessie(weggegooid.id);
    toonMelding('Sessie weggegooid', {
      actie: {
        label: 'Ongedaan maken',
        bijKlik: async () => {
          await bewaarSessie(weggegooid);
          meldWijziging();
        },
      },
    });
    await toonNieuweSessie(scherm);
    scherm.querySelector('h1').focus();
  }

  werkBij();
}
