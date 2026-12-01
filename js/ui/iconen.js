// Material-iconen als inline SVG, zodat ze ook offline altijd werken.

const PADEN = {
  doel: 'M12 2C6.49 2 2 6.49 2 12s4.49 10 10 10 10-4.49 10-10S17.51 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm3-8c0 1.66-1.34 3-3 3s-3-1.34-3-3 1.34-3 3-3 3 1.34 3 3z',
  geschiedenis: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
  statistiek: 'M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z',
  toevoegen: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  min: 'M19 13H5v-2h14v2z',
  terug: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  verwijderen: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
  ongedaan: 'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z',
  vink: 'M9 16.17 4.83 12l-1.42 1.41L9 19 21 7.59 19.59 6.17z',
  vlag: 'M14.4 6 14 4H5v17h2v-7h5.6l.4 2h7V6z',
  start: 'M8 5v14l11-7z',
  downloaden: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  uploaden: 'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
};

export function icoon(naam) {
  return `<svg class="icoon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${PADEN[naam]}"/></svg>`;
}
