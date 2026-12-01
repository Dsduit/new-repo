// Nette asindeling voor grafieken.

/** Rondt een stapgrootte af op 1, 2, 2,5 of 5 maal een macht van 10. */
function netteStap(ruweStap) {
  const macht = 10 ** Math.floor(Math.log10(ruweStap));
  const fractie = ruweStap / macht;
  const factor = fractie <= 1 ? 1 : fractie <= 2 ? 2 : fractie <= 2.5 ? 2.5 : fractie <= 5 ? 5 : 10;
  return factor * macht;
}

/**
 * Geeft een y-as die min en max omvat met ongeveer `aantal` intervallen.
 * Resultaat: { min, max, stappen: [...] }.
 */
export function netteAs(minimum, maximum, aantal = 4) {
  let laag = minimum;
  let hoog = maximum;
  if (laag === hoog) {
    const marge = Math.abs(laag) * 0.1 || 1;
    laag -= marge;
    hoog += marge;
  }
  const stap = netteStap((hoog - laag) / aantal);
  const min = Math.floor(laag / stap) * stap;
  const max = Math.ceil(hoog / stap) * stap;
  const stappen = [];
  for (let waarde = min; waarde <= max + stap / 1000; waarde += stap) {
    stappen.push(Number(waarde.toFixed(10)));
  }
  return { min, max, stappen };
}
