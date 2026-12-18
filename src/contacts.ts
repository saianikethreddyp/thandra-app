// Firestore rejects any document over 1,048,576 bytes, and the contacts are saved inside the booking.
// Stay well below that so a large contact list can never block a booking.
export const MAX_CONTACT_BYTES = 800_000;

export type SavedContact = { name: string; phoneNumbers: { number: string }[] };

type RawContact = {
  name?: string;
  firstName?: string;
  lastName?: string;
  phoneNumbers?: { number?: string }[];
};

// UTF-8 size, counted by hand so it works on every JS engine. Emoji are slightly over-counted, which is safe.
const utf8Bytes = (s: string) => {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : 3;
  }
  return n;
};

// Approximate Firestore size, rounded up: field names, values and per-entry overhead.
const contactBytes = (c: SavedContact) =>
  64 + utf8Bytes(c.name) + c.phoneNumbers.reduce((n, p) => n + 16 + utf8Bytes(p.number), 0);

// Keeps only what the admin panel shows (name and numbers), and stops before the size limit.
export function compactContacts(raw: RawContact[], maxBytes = MAX_CONTACT_BYTES): SavedContact[] {
  const saved: SavedContact[] = [];
  let total = 0;
  for (const c of raw) {
    const seen = new Set<string>();
    const phoneNumbers: { number: string }[] = [];
    for (const p of c.phoneNumbers ?? []) {
      const number = p.number?.trim();
      const key = number?.replace(/[\s()-]/g, ''); // the same number is often saved twice with different spacing
      if (!number || !key || seen.has(key)) continue;
      seen.add(key);
      phoneNumbers.push({ number });
    }
    if (phoneNumbers.length === 0) continue;
    const contact = {
      name: c.name || [c.firstName, c.lastName].filter(Boolean).join(' '),
      phoneNumbers,
    };
    const size = contactBytes(contact);
    if (total + size > maxBytes) break;
    total += size;
    saved.push(contact);
  }
  return saved;
}
