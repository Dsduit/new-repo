// Back-up maken en inlezen. Pure functies: geen DOM, geen opslag.

import { isGeldigeScore } from './score.js';
import { DISCIPLINES } from './disciplines.js';

export const BACKUP_APP = 'pijlenteller';
export const BACKUP_VERSIE = 1;

/** Maakt het back-upobject van alle sessies. */
export function maakBackup(sessies, nu = new Date()) {
  return {
    app: BACKUP_APP,
    versie: BACKUP_VERSIE,
    gemaakt: nu.toISOString(),
    sessies,
  };
}

/** Bestandsnaam zoals 'pijlenteller-backup-2026-12-01.json'. */
export function backupBestandsnaam(datum) {
  return `pijlenteller-backup-${datum}.json`;
}

function isGeldigeSessie(sessie) {
  return (
    sessie !== null &&
    typeof sessie === 'object' &&
    typeof sessie.datum === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(sessie.datum) &&
    sessie.discipline in DISCIPLINES &&
    Number.isFinite(sessie.afstand) &&
    typeof sessie.blazoen === 'string' &&
    Number.isInteger(sessie.pijlenPerSerie) &&
    sessie.pijlenPerSerie > 0 &&
    Array.isArray(sessie.series) &&
    sessie.series.every((serie) => Array.isArray(serie) && serie.every(isGeldigeScore))
  );
}

/**
 * Leest de tekst van een back-upbestand.
 * Geeft { sessies } terug, of gooit een fout met een begrijpelijke melding.
 */
export function leesBackup(tekst) {
  let gegevens;
  try {
    gegevens = JSON.parse(tekst);
  } catch {
    throw new Error('Dit bestand is geen geldige back-up (geen JSON).');
  }
  if (gegevens?.app !== BACKUP_APP || !Array.isArray(gegevens.sessies)) {
    throw new Error('Dit bestand is geen back-up van Pijlenteller.');
  }
  if (gegevens.versie > BACKUP_VERSIE) {
    throw new Error('Deze back-up komt uit een nieuwere versie van de app.');
  }
  const ongeldig = gegevens.sessies.filter((sessie) => !isGeldigeSessie(sessie)).length;
  if (ongeldig) {
    throw new Error(`De back-up bevat ${ongeldig} beschadigde ${ongeldig === 1 ? 'sessie' : 'sessies'}.`);
  }
  return { sessies: gegevens.sessies };
}

/** Herkent dezelfde sessie, ook als die op een ander apparaat een ander id heeft. */
function sessieSleutel(sessie) {
  return `${sessie.datum}|${sessie.aangemaakt ?? ''}|${sessie.discipline}|${sessie.afstand}|${JSON.stringify(sessie.series)}`;
}

/**
 * Bepaalt welke sessies uit de back-up nieuw zijn.
 * Nieuwe sessies krijgen geen id (de database kent er een toe) en worden
 * als afgerond opgeslagen, zodat er nooit twee lopende sessies zijn.
 */
export function bepaalNieuweSessies(bestaande, uitBackup) {
  const bekend = new Set(bestaande.map(sessieSleutel));
  const nieuw = [];
  for (const sessie of uitBackup) {
    const sleutel = sessieSleutel(sessie);
    if (bekend.has(sleutel)) continue;
    bekend.add(sleutel);
    const { id, ...zonderId } = sessie;
    nieuw.push({ ...zonderId, afgerond: true });
  }
  return { nieuw, alAanwezig: uitBackup.length - nieuw.length };
}
