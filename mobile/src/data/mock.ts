export type Area = { id: string; name: string; image: string };
export type Place = {
  id: string;
  areaId: string;
  name: string;
  category: string;
  images: string[];
  hours: string;
  closedDays: string;
  fee: string;
  contact: string;
  policies: string;
  verified: string;
};

// Sample photos for development only. Real photos will come from R2.
const img = (seed: string, w = 900, h = 700) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`;

export const areas: Area[] = ["Matalom", "Bato", "Hilongos"].map((n) => ({
  id: n.toLowerCase(),
  name: n,
  image: img(n, 900, 500),
}));

const cats = ["Resort", "Restobar", "Tourist spot", "Beach"];

export const places: Place[] = areas.flatMap((a) =>
  Array.from({ length: 8 }, (_, i) => {
    const id = `${a.id}-${i + 1}`;
    const category = cats[i % cats.length];
    return {
      id,
      areaId: a.id,
      category,
      name: `Sample ${category} ${i + 1}`,
      images: Array.from({ length: 7 }, (_, k) => img(`${id}-${k}`)),
      hours: "8:00 AM – 10:00 PM",
      closedDays: "Every Monday",
      fee: "₱50 adults, ₱20 kids",
      contact: "0900 000 0000",
      policies: "Pets allowed on a leash. No outside speakers.",
      verified: "Nov 1, 2026",
    };
  }),
);

export const getPlace = (id?: string) => places.find((p) => p.id === id);
