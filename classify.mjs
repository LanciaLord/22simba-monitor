export const TARGET = 'Vip Pack Early Entry Parterre';
const norm = value => String(value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
export const isTarget = value => {
  const text = norm(value);
  return /\bvip\b/.test(text) && /\bearly\s+entry\b/.test(text) && /\bparterre\b/.test(text);
};

export function primaryStatus(cards) {
  const matching = cards.filter(card => isTarget(card.label));
  if (!matching.length) return { status: 'unknown', reason: 'Categoria VIP non leggibile' };
  if (matching.some(card => card.canSelectOne && !/sold out|esaurit|non disponibil/i.test(card.hint))) {
    return { status: 'available', reason: 'Selettore attivo per almeno un VIP' };
  }
  if (matching.every(card => /sold out|esaurit|non disponibil/i.test(card.hint))) {
    return { status: 'unavailable', reason: 'VIP esplicitamente esaurito' };
  }
  return { status: 'unknown', reason: 'Stato della categoria non riconosciuto' };
}

export function resaleStatus({ loaded, text = '', offers = [] }) {
  if (!loaded || !/biglietti da fan a fan/i.test(text)) {
    return { status: 'unknown', reason: 'Widget fanSALE non caricato' };
  }
  const matching = offers.filter(offer => isTarget(offer.text) && offer.quantity >= 1 && offer.url);
  if (matching.length) return { status: 'available', reason: 'Offerta fanSALE VIP', offers: matching };
  if (offers.some(offer => /parterre|vip|early entry/i.test(offer.text) && !isTarget(offer.text))) {
    return { status: 'unknown', reason: 'Offerta da verificare: pacchetto non identificato completamente' };
  }
  if (offers.length || /vendi ora i tuoi biglietti su fansale/i.test(text)) {
    return { status: 'unavailable', reason: 'Nessuna offerta VIP identificata nel widget' };
  }
  return { status: 'unknown', reason: 'Contenuto fanSALE non riconosciuto' };
}

export function combinedStatus(primary, resale) {
  if ([primary, resale].some(item => item.status === 'available')) return 'available';
  if ([primary, resale].every(item => item.status === 'unavailable')) return 'unavailable';
  return 'unknown';
}
