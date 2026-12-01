// De enige plek die IndexedDB aanraakt.
//
// Een sessie ziet er zo uit:
// {
//   id: number (automatisch),
//   datum: 'JJJJ-MM-DD',
//   discipline: 'indoor' | 'outdoor',
//   afstand: number (meter),
//   blazoen: string,
//   pijlenPerSerie: number,
//   series: [['X', '10', '9'], ...],
//   afgerond: boolean,
//   aangemaakt: number (tijdstempel)
// }

const DB_NAAM = 'pijlenteller';
const DB_VERSIE = 1;
const SESSIES = 'sessies';

let dbBelofte = null;

function openDb() {
  dbBelofte ??= new Promise((resolve, reject) => {
    const verzoek = indexedDB.open(DB_NAAM, DB_VERSIE);
    verzoek.onupgradeneeded = () => {
      const db = verzoek.result;
      if (!db.objectStoreNames.contains(SESSIES)) {
        const winkel = db.createObjectStore(SESSIES, { keyPath: 'id', autoIncrement: true });
        winkel.createIndex('datum', 'datum');
      }
    };
    verzoek.onsuccess = () => {
      const db = verzoek.result;
      // Sluit netjes als een nieuwere versie van de app de database wil upgraden.
      db.onversionchange = () => {
        db.close();
        dbBelofte = null;
      };
      resolve(db);
    };
    verzoek.onerror = () => {
      dbBelofte = null;
      reject(verzoek.error);
    };
  });
  return dbBelofte;
}

/** Voert één actie uit in een transactie en geeft het resultaat als de transactie klaar is. */
async function metSessies(modus, actie) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transactie = db.transaction(SESSIES, modus);
    const verzoek = actie(transactie.objectStore(SESSIES));
    transactie.oncomplete = () => resolve(verzoek.result);
    transactie.onerror = () => reject(transactie.error);
    transactie.onabort = () => reject(transactie.error ?? new Error('Transactie afgebroken'));
  });
}

export function alleSessies() {
  return metSessies('readonly', (winkel) => winkel.getAll());
}

export async function haalSessie(id) {
  return (await metSessies('readonly', (winkel) => winkel.get(id))) ?? null;
}

/** Sessie die nog niet is afgerond (er is er hooguit één). */
export async function haalActieveSessie() {
  const sessies = await alleSessies();
  return sessies.find((sessie) => !sessie.afgerond) ?? null;
}

/** Slaat een sessie op en geeft het id terug. Een nieuwe sessie heeft nog geen id. */
export function bewaarSessie(sessie) {
  return metSessies('readwrite', (winkel) => winkel.put(sessie));
}

/** Slaat meerdere sessies op in één transactie: alles of niets. */
export async function bewaarSessies(sessies) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transactie = db.transaction(SESSIES, 'readwrite');
    const winkel = transactie.objectStore(SESSIES);
    for (const sessie of sessies) winkel.put(sessie);
    transactie.oncomplete = () => resolve();
    transactie.onerror = () => reject(transactie.error);
    transactie.onabort = () => reject(transactie.error ?? new Error('Transactie afgebroken'));
  });
}

export function verwijderSessie(id) {
  return metSessies('readwrite', (winkel) => winkel.delete(id));
}

/** Vraagt de browser om de gegevens niet automatisch op te ruimen. */
export async function vraagBlijvendeOpslag() {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Niet ondersteund; geen probleem.
  }
}
