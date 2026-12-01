// Schermen 'Geschiedenis': lijst van sessies en detail van één sessie.

import { alleSessies, haalSessie, verwijderSessie, bewaarSessie } from '../opslag/db.js';
import { aantalPijlen, sessieTotaal, maximaleScore, serieTotaal, telScores } from '../logica/score.js';
import { berekenStatistieken, sorteerChronologisch } from '../logica/statistiek.js';
import { icoon } from './iconen.js';
import { backupKaart, koppelBackup } from './backup.js';
import {
  appBalk,
  veilig,
  datumLang,
  datumKort,
  maandJaar,
  getal,
  sessieTitel,
  scorechip,
  toonMelding,
  meldWijziging,
} from './hulp.js';

export async function toonGeschiedenis(scherm) {
  const sessies = sorteerChronologisch(await alleSessies()).reverse();

  // Na exporteren of importeren het scherm opnieuw opbouwen.
  const vernieuw = () => toonGeschiedenis(scherm);

  if (sessies.length === 0) {
    scherm.innerHTML = `
      ${appBalk({ titel: 'Geschiedenis' })}
      <div class="leeg">
        ${icoon('geschiedenis')}
        <p class="leeg__titel">Nog geen sessies</p>
        <p>Je geschoten sessies verschijnen hier.</p>
        <a class="knop knop--gevuld staatlaag" href="#/schieten">${icoon('start')}Start een sessie</a>
      </div>
      <div class="scherm__inhoud">${backupKaart({ magExporteren: false })}</div>`;
    koppelBackup(scherm, vernieuw);
    return;
  }

  // Groepeer per maand.
  const groepen = new Map();
  for (const sessie of sessies) {
    const maand = maandJaar(sessie.datum);
    if (!groepen.has(maand)) groepen.set(maand, []);
    groepen.get(maand).push(sessie);
  }

  scherm.innerHTML = `
    ${appBalk({ titel: 'Geschiedenis', sub: `${sessies.length} ${sessies.length === 1 ? 'sessie' : 'sessies'}` })}
    <div class="scherm__inhoud">
      ${[...groepen]
        .map(
          ([maand, groep]) => `
          <h2 class="lijstkop">${veilig(maand)}</h2>
          <ul class="lijst">${groep.map(lijstitem).join('')}</ul>`,
        )
        .join('')}
      ${backupKaart({ magExporteren: true })}
    </div>`;
  koppelBackup(scherm, vernieuw);
}

function lijstitem(sessie) {
  const pijlen = aantalPijlen(sessie);
  const link = sessie.afgerond ? `#/geschiedenis/${sessie.id}` : '#/schieten';
  return `
    <li>
      <a class="lijstitem staatlaag" href="${link}">
        <span class="lijstitem__avatar ${sessie.discipline === 'outdoor' ? 'lijstitem__avatar--outdoor' : ''}" aria-hidden="true">${sessie.afstand}</span>
        <span class="lijstitem__tekst">
          <span class="lijstitem__titel">${veilig(sessieTitel(sessie))}</span>
          ${sessie.afgerond ? '' : ' <span class="badge">Bezig</span>'}
          <span class="lijstitem__sub">${veilig(datumKort(sessie.datum))} · ${veilig(sessie.blazoen)} · ${pijlen} pijlen</span>
        </span>
        <span class="lijstitem__score">${sessieTotaal(sessie)}<br><small>van ${maximaleScore(sessie)}</small></span>
      </a>
    </li>`;
}

export async function toonSessieDetail(scherm, id) {
  const sessie = await haalSessie(id);

  if (!sessie) {
    scherm.innerHTML = `
      ${appBalk({ titel: 'Sessie niet gevonden', terug: '#/geschiedenis' })}
      <div class="leeg"><p>Deze sessie bestaat niet (meer).</p></div>`;
    return;
  }

  const statistiek = berekenStatistieken([sessie]);
  const telling = telScores(sessie.series);
  let lopend = 0;

  scherm.innerHTML = `
    ${appBalk({
      titel: sessieTitel(sessie),
      sub: `${sessie.blazoen} · ${datumLang(sessie.datum)}`,
      terug: '#/geschiedenis',
      acties: `<button class="icoonknop staatlaag" type="button" data-verwijder aria-label="Sessie verwijderen">${icoon('verwijderen')}</button>`,
    })}
    <div class="scherm__inhoud">
      ${sessie.afgerond ? '' : `<a class="knop knop--tonaal staatlaag" href="#/schieten">${icoon('start')}Verder schieten</a>`}

      <div class="kengetallen">
        <div class="kengetal kengetal--groot">
          <span class="kengetal__waarde">${sessieTotaal(sessie)}</span>
          <span class="kengetal__label">punten van ${maximaleScore(sessie)}</span>
          <span class="kengetal__extra">${statistiek.totaalPijlen} pijlen in ${sessie.series.length} series</span>
        </div>
        ${kengetal(getal(statistiek.gemiddeldePerPijl, 2), 'Gem. per pijl')}
        ${kengetal(getal(statistiek.gemiddeldePerSerie, 1), 'Gem. per serie')}
        ${kengetal(telling.X, 'Aantal X')}
        ${kengetal(telling['10'], 'Aantal 10')}
        ${kengetal(telling['9'], 'Aantal 9')}
        ${kengetal(telling.M, 'Missers')}
      </div>

      <section class="kaart" aria-labelledby="series-titel">
        <h2 class="kaart__titel" id="series-titel">Series</h2>
        <table class="tabel">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Pijlen</th>
              <th scope="col" class="rechts">Som</th>
              <th scope="col" class="rechts">Totaal</th>
            </tr>
          </thead>
          <tbody>
            ${sessie.series
              .map((serie, index) => {
                const som = serieTotaal(serie);
                lopend += som;
                return `
                  <tr>
                    <td>${index + 1}</td>
                    <td><span class="pijlrij">${serie.map(scorechip).join('')}</span></td>
                    <td class="rechts">${som}</td>
                    <td class="rechts">${lopend}</td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </section>
    </div>`;

  // Direct verwijderen, met 'Ongedaan maken' in de melding (in plaats van een bevestigingsvraag).
  scherm.querySelector('[data-verwijder]').addEventListener('click', async () => {
    await verwijderSessie(sessie.id);
    location.hash = '#/geschiedenis';
    toonMelding('Sessie verwijderd', {
      actie: {
        label: 'Ongedaan maken',
        bijKlik: async () => {
          await bewaarSessie(sessie);
          meldWijziging();
        },
      },
    });
  });
}

function kengetal(waarde, label) {
  return `<div class="kengetal"><span class="kengetal__waarde">${waarde}</span><span class="kengetal__label">${label}</span></div>`;
}
