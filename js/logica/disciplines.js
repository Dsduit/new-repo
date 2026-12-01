// Vaste gegevens per discipline.

export const DISCIPLINES = {
  indoor: {
    naam: 'Indoor',
    afstanden: [18, 25],
    blazoenen: ['40 cm', '60 cm', '40 cm 3-spot'],
    pijlenPerSerie: 3,
  },
  outdoor: {
    naam: 'Outdoor',
    afstanden: [25, 70],
    blazoenen: ['60 cm', '122 cm'],
    pijlenPerSerie: 6,
  },
};

export function disciplineNaam(discipline) {
  return DISCIPLINES[discipline]?.naam ?? discipline;
}
