// Kleine hulpfuncties voor de schermen.

import { disciplineNaam } from '../logica/disciplines.js';
import { icoon } from './iconen.js';

const HTML_TEKENS = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Maakt tekst veilig voor gebruik in HTML. */
export function veilig(waarde) {
  return String(waarde).replace(/[&<>"']/g, (teken) => HTML_TEKENS[teken]);
}

function naarDatum(iso) {
  const [jaar, maand, dag] = iso.split('-').map(Number);
  return new Date(jaar, maand - 1, dag);
}

/** 'di 1 dec 2026' */
export function datumLang(iso) {
  return naarDatum(iso).toLocaleDateString('nl-NL', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** '1 dec' */
export function datumKort(iso) {
  return naarDatum(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
}

/** 'december 2026' */
export function maandJaar(iso) {
  return naarDatum(iso).toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' });
}

/** Datum van vandaag als 'JJJJ-MM-DD' in lokale tijd. */
export function vandaag() {
  const nu = new Date();
  const maand = String(nu.getMonth() + 1).padStart(2, '0');
  const dag = String(nu.getDate()).padStart(2, '0');
  return `${nu.getFullYear()}-${maand}-${dag}`;
}

/** Getal in Nederlandse notatie; null wordt een streepje. */
export function getal(waarde, decimalen = 0) {
  if (waarde === null || waarde === undefined || Number.isNaN(waarde)) return '–';
  return waarde.toLocaleString('nl-NL', {
    minimumFractionDigits: decimalen,
    maximumFractionDigits: decimalen,
  });
}

/** Percentage van een deel ten opzichte van het geheel. */
export function procent(deel, geheel) {
  if (!geheel) return '–';
  return `${getal((deel / geheel) * 100, 1)}%`;
}

/** 'Indoor · 18 m' */
export function sessieTitel(sessie) {
  return `${disciplineNaam(sessie.discipline)} · ${sessie.afstand} m`;
}

/** CSS-klasse met de blazoenkleur van een score. */
export function ringKlasse(score) {
  switch (score) {
    case 'X':
    case '10':
    case '9':
      return 'ring-goud';
    case '8':
    case '7':
      return 'ring-rood';
    case '6':
    case '5':
      return 'ring-blauw';
    case '4':
    case '3':
      return 'ring-zwart';
    case '2':
    case '1':
      return 'ring-wit';
    default:
      return 'ring-mis';
  }
}

export function scorechip(score) {
  const label = score === 'M' ? 'mis' : score;
  return `<span class="scorechip ${ringKlasse(score)}" aria-label="${label}">${score}</span>`;
}

/**
 * Toont een dialoog met knoppen en geeft de waarde van de gekozen knop terug.
 * Sluiten met Escape geeft null.
 * acties: [{ label, waarde, stijl: 'tekst' | 'gevuld' | 'gevaar' | 'gevaar-tekst' }]
 */
export function kies({ titel, tekst, acties }) {
  return new Promise((resolve) => {
    const dialoog = document.createElement('dialog');
    dialoog.className = 'dialoog';
    dialoog.setAttribute('aria-labelledby', 'dialoog-titel');
    dialoog.innerHTML = `
      <form method="dialog">
        <h2 class="dialoog__titel" id="dialoog-titel">${veilig(titel)}</h2>
        <p class="dialoog__tekst">${veilig(tekst)}</p>
        <div class="dialoog__acties">
          ${acties
            .map(
              (actie) =>
                `<button class="knop knop--${actie.stijl ?? 'tekst'} staatlaag" value="${veilig(actie.waarde)}">${veilig(actie.label)}</button>`,
            )
            .join('')}
        </div>
      </form>`;
    dialoog.addEventListener('close', () => {
      resolve(dialoog.returnValue || null);
      dialoog.remove();
    });
    document.body.append(dialoog);
    dialoog.showModal();
  });
}

/** Ja/nee-vraag. Geeft true als er bevestigd is. */
export async function bevestig({ titel, tekst, bevestigLabel, gevaarlijk = false }) {
  const keuze = await kies({
    titel,
    tekst,
    acties: [
      { label: 'Annuleren', waarde: 'nee' },
      { label: bevestigLabel, waarde: 'ja', stijl: gevaarlijk ? 'gevaar-tekst' : 'tekst' },
    ],
  });
  return keuze === 'ja';
}

let meldingTimer = null;
let meldingActie = null;

function verbergMelding() {
  document.querySelector('.melding')?.classList.remove('melding--zichtbaar');
  meldingActie = null;
}

/**
 * Korte melding onderin beeld (snackbar), optioneel met een actie:
 * toonMelding('Sessie verwijderd', { actie: { label: 'Ongedaan maken', bijKlik: () => ... } })
 */
export function toonMelding(tekst, { actie = null } = {}) {
  let melding = document.querySelector('.melding');
  if (!melding) {
    melding = document.createElement('div');
    melding.className = 'melding';
    melding.setAttribute('role', 'status');
    melding.innerHTML = `
      <span class="melding__tekst"></span>
      <button class="knop knop--tekst melding__actie staatlaag" type="button" hidden></button>`;
    melding.querySelector('.melding__actie').addEventListener('click', () => {
      const uitvoeren = meldingActie;
      verbergMelding();
      uitvoeren?.();
    });
    document.body.append(melding);
  }
  melding.querySelector('.melding__tekst').textContent = tekst;
  const knop = melding.querySelector('.melding__actie');
  knop.hidden = !actie;
  knop.textContent = actie?.label ?? '';
  meldingActie = actie?.bijKlik ?? null;

  requestAnimationFrame(() => melding.classList.add('melding--zichtbaar'));
  clearTimeout(meldingTimer);
  meldingTimer = setTimeout(verbergMelding, actie ? 6000 : 4000);
}

/** Laat de app het huidige scherm opnieuw opbouwen (bv. na Ongedaan maken). */
export function meldWijziging() {
  window.dispatchEvent(new Event('gegevens-gewijzigd'));
}

/** Bovenbalk van een scherm. */
export function appBalk({ titel, sub = '', terug = null, acties = '' }) {
  return `
    <header class="app-balk">
      ${terug ? `<a class="icoonknop staatlaag" href="${terug}" aria-label="Terug">${icoon('terug')}</a>` : ''}
      <div class="app-balk__tekst">
        <h1 class="app-balk__titel" tabindex="-1">${veilig(titel)}</h1>
        ${sub ? `<p class="app-balk__sub">${veilig(sub)}</p>` : ''}
      </div>
      ${acties}
    </header>`;
}
