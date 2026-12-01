// Statistieken over één of meer sessies. Pure functies.

import { waardeVanPijl, aantalPijlen, sessieTotaal } from './score.js';

/**
 * Berekent kengetallen over een lijst sessies.
 * Gemiddelde per serie telt alleen volle series mee, zodat een
 * afgebroken laatste serie het gemiddelde niet omlaag trekt.
 */
export function berekenStatistieken(sessies) {
  let totaalPijlen = 0;
  let totaalPunten = 0;
  let aantalX = 0;
  let aantal10 = 0;
  let aantal9 = 0;
  let volleSeries = 0;
  let puntenVolleSeries = 0;
  let aantalSessies = 0;
  const serieLengtes = new Set();

  for (const sessie of sessies) {
    if (aantalPijlen(sessie) === 0) continue;
    aantalSessies += 1;
    for (const serie of sessie.series) {
      let serieSom = 0;
      for (const score of serie) {
        const waarde = waardeVanPijl(score);
        totaalPijlen += 1;
        totaalPunten += waarde;
        serieSom += waarde;
        if (score === 'X') aantalX += 1;
        else if (score === '10') aantal10 += 1;
        else if (score === '9') aantal9 += 1;
      }
      if (serie.length === sessie.pijlenPerSerie) {
        volleSeries += 1;
        puntenVolleSeries += serieSom;
        serieLengtes.add(serie.length);
      }
    }
  }

  return {
    aantalSessies,
    totaalPijlen,
    totaalPunten,
    aantalVolleSeries: volleSeries,
    aantalX,
    aantal10,
    aantal9,
    gemiddeldePerPijl: totaalPijlen ? totaalPunten / totaalPijlen : null,
    gemiddeldePerSerie: volleSeries ? puntenVolleSeries / volleSeries : null,
    gemiddeldePerSessie: aantalSessies ? totaalPunten / aantalSessies : null,
    gemengdeSerieLengtes: serieLengtes.size > 1,
  };
}

/** Sorteert op datum en daarna op aanmaakmoment (oud naar nieuw). */
export function sorteerChronologisch(sessies) {
  return [...sessies].sort(
    (a, b) => a.datum.localeCompare(b.datum) || (a.aangemaakt ?? 0) - (b.aangemaakt ?? 0),
  );
}

/**
 * Punten voor de grafiek: één punt per sessie met pijlen.
 * maat: 'totaal' (totaalscore) of 'perPijl' (gemiddelde per pijl).
 */
export function scoreVerloop(sessies, maat = 'totaal') {
  return sorteerChronologisch(sessies)
    .filter((sessie) => aantalPijlen(sessie) > 0)
    .map((sessie) => {
      const totaal = sessieTotaal(sessie);
      const pijlen = aantalPijlen(sessie);
      return {
        id: sessie.id,
        datum: sessie.datum,
        waarde: maat === 'perPijl' ? totaal / pijlen : totaal,
      };
    });
}

/** Filtert op discipline en afstand; null betekent 'alles'. */
export function filterSessies(sessies, { discipline = null, afstand = null } = {}) {
  return sessies.filter(
    (sessie) =>
      (discipline === null || sessie.discipline === discipline) &&
      (afstand === null || sessie.afstand === afstand),
  );
}
