// Pure functies voor scores, series en sessies. Geen DOM, geen opslag.

/** Alle geldige scores, van hoog naar laag. */
export const SCORES = ['X', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1', 'M'];

export function isGeldigeScore(score) {
  return SCORES.includes(score);
}

/** Puntwaarde van één pijl: X telt als 10, M als 0. */
export function waardeVanPijl(score) {
  if (score === 'X') return 10;
  if (score === 'M') return 0;
  const waarde = Number(score);
  if (!isGeldigeScore(score)) throw new Error(`Ongeldige score: ${score}`);
  return waarde;
}

export function serieTotaal(serie) {
  return serie.reduce((som, score) => som + waardeVanPijl(score), 0);
}

export function sessieTotaal(sessie) {
  return sessie.series.reduce((som, serie) => som + serieTotaal(serie), 0);
}

export function aantalPijlen(sessie) {
  return sessie.series.reduce((som, serie) => som + serie.length, 0);
}

/** Hoogst haalbare score voor het aantal geschoten pijlen. */
export function maximaleScore(sessie) {
  return aantalPijlen(sessie) * 10;
}

/** Telt hoe vaak elke score voorkomt. */
export function telScores(series) {
  const telling = Object.fromEntries(SCORES.map((score) => [score, 0]));
  for (const serie of series) {
    for (const score of serie) telling[score] += 1;
  }
  return telling;
}

/** Is de laatste serie vol (of zijn er nog geen series)? */
function laatsteSerieIsVol(sessie) {
  const laatste = sessie.series.at(-1);
  return !laatste || laatste.length >= sessie.pijlenPerSerie;
}

/** Nummer (vanaf 1) en inhoud van de serie waarin de volgende pijl valt. */
export function huidigeSerie(sessie) {
  if (laatsteSerieIsVol(sessie)) {
    return { nummer: sessie.series.length + 1, pijlen: [] };
  }
  return { nummer: sessie.series.length, pijlen: sessie.series.at(-1) };
}

/** Geeft een nieuwe sessie terug met de pijl toegevoegd. */
export function voegPijlToe(sessie, score) {
  if (!isGeldigeScore(score)) throw new Error(`Ongeldige score: ${score}`);
  const series = sessie.series.map((serie) => [...serie]);
  if (laatsteSerieIsVol(sessie)) series.push([score]);
  else series.at(-1).push(score);
  return { ...sessie, series };
}

/** Geeft een nieuwe sessie terug zonder de laatst ingevoerde pijl. */
export function verwijderLaatstePijl(sessie) {
  const series = sessie.series.map((serie) => [...serie]);
  const laatste = series.at(-1);
  if (!laatste) return { ...sessie, series };
  laatste.pop();
  if (laatste.length === 0) series.pop();
  return { ...sessie, series };
}
