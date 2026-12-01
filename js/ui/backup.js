// Kaart 'Back-up': alle sessies exporteren naar een bestand en terugzetten.

import { alleSessies, bewaarSessies } from '../opslag/db.js';
import { maakBackup, leesBackup, bepaalNieuweSessies, backupBestandsnaam } from '../logica/backup.js';
import { icoon } from './iconen.js';
import { vandaag, datumLang, bevestig, toonMelding } from './hulp.js';

const LAATSTE_BACKUP_SLEUTEL = 'pijlenteller-laatste-backup';

function leesLaatsteBackup() {
  try {
    return localStorage.getItem(LAATSTE_BACKUP_SLEUTEL);
  } catch {
    return null;
  }
}

function onthoudLaatsteBackup(datum) {
  try {
    localStorage.setItem(LAATSTE_BACKUP_SLEUTEL, datum);
  } catch {
    // Niet beschikbaar (bv. privévenster); geen probleem.
  }
}

/** HTML van de back-upkaart. Zonder sessies valt er niets te exporteren. */
export function backupKaart({ magExporteren }) {
  const laatste = leesLaatsteBackup();
  return `
    <section class="kaart" aria-labelledby="backup-titel">
      <h2 class="kaart__titel" id="backup-titel">Back-up</h2>
      <p class="kaart__tekst">
        Je scores staan alleen op dit apparaat. Bewaar af en toe een back-up,
        bijvoorbeeld in Google Drive of je mail.
      </p>
      ${
        magExporteren
          ? `<p class="kaart__tekst">${laatste ? `Laatste back-up: ${datumLang(laatste)}` : 'Je hebt nog geen back-up gemaakt.'}</p>`
          : ''
      }
      <div class="knoppenrij">
        ${magExporteren ? `<button class="knop knop--tonaal staatlaag" type="button" data-exporteer>${icoon('downloaden')}Back-up maken</button>` : ''}
        <button class="knop knop--omlijnd staatlaag" type="button" data-importeer>${icoon('uploaden')}Back-up terugzetten</button>
        <input type="file" accept=".json,application/json" hidden data-bestand>
      </div>
    </section>`;
}

/** Koppelt de knoppen van de back-upkaart. naImport wordt aangeroepen na een geslaagde import. */
export function koppelBackup(scherm, naImport) {
  const bestandVeld = scherm.querySelector('[data-bestand]');

  scherm.querySelector('[data-exporteer]')?.addEventListener('click', async () => {
    try {
      const gedeeld = await exporteer();
      if (gedeeld === null) return; // Delen geannuleerd.
      onthoudLaatsteBackup(vandaag());
      toonMelding('Back-up gemaakt');
      await naImport();
    } catch (fout) {
      console.error(fout);
      toonMelding('Back-up maken is mislukt.');
    }
  });

  scherm.querySelector('[data-importeer]').addEventListener('click', () => bestandVeld.click());

  bestandVeld.addEventListener('change', async () => {
    const bestand = bestandVeld.files[0];
    bestandVeld.value = '';
    if (!bestand) return;
    try {
      const { sessies } = leesBackup(await bestand.text());
      const { nieuw, alAanwezig } = bepaalNieuweSessies(await alleSessies(), sessies);

      if (nieuw.length === 0) {
        toonMelding('Alle sessies uit deze back-up staan er al.');
        return;
      }

      const zeker = await bevestig({
        titel: 'Back-up terugzetten?',
        tekst:
          `${nieuw.length} ${nieuw.length === 1 ? 'sessie wordt' : 'sessies worden'} toegevoegd.` +
          (alAanwezig ? ` ${alAanwezig} ${alAanwezig === 1 ? 'stond' : 'stonden'} er al en ${alAanwezig === 1 ? 'wordt' : 'worden'} overgeslagen.` : '') +
          ' Je huidige sessies blijven staan.',
        bevestigLabel: 'Terugzetten',
      });
      if (!zeker) return;

      await bewaarSessies(nieuw);
      toonMelding(`${nieuw.length} ${nieuw.length === 1 ? 'sessie' : 'sessies'} teruggezet`);
      await naImport();
    } catch (fout) {
      console.error(fout);
      toonMelding(fout.message || 'Terugzetten is mislukt.');
    }
  });
}

/**
 * Maakt het back-upbestand. Op telefoons via het deelmenu (opslaan in Drive,
 * mailen, ...), anders als download. Geeft null terug als delen is geannuleerd.
 */
async function exporteer() {
  const tekst = JSON.stringify(maakBackup(await alleSessies()), null, 2);
  const bestand = new File([tekst], backupBestandsnaam(vandaag()), { type: 'application/json' });

  const isTelefoon = matchMedia('(pointer: coarse)').matches;
  if (isTelefoon && navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand], title: 'Pijlenteller back-up' });
      return true;
    } catch (fout) {
      if (fout.name === 'AbortError') return null;
      // Delen lukt niet: val terug op downloaden.
    }
  }

  const url = URL.createObjectURL(bestand);
  const link = document.createElement('a');
  link.href = url;
  link.download = bestand.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
