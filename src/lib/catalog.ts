import type { Post } from "./market";

export function isExample(p: Post) {
  return (
    p.photos.length > 0 &&
    p.photos.every((key) => key.startsWith("https://images.unsplash.com/"))
  );
}

export function priceIssue(floor: string, ceiling: string) {
  if (
    [floor, ceiling].some(
      (value) => value !== "" && (!Number.isSafeInteger(+value) || +value < 0),
    )
  )
    return "Gunakan rupiah bulat mulai dari nol.";
  if (floor && ceiling && +floor > +ceiling)
    return "Harga minimum melebihi harga maksimum.";
  return "";
}
type Filters = {
  q: string;
  cat: string;
  area: string;
  grade: string;
  sort: string;
  floor: string;
  ceiling: string;
  kind: string;
  myArea?: string;
};
export function catalogResults(
  live: Post[],
  name: (id: string) => string,
  { q, cat, area, grade, sort, floor, ceiling, kind, myArea }: Filters,
) {
  const when = Date.parse;
  const keywords = q
    .trim()
    .toLocaleLowerCase("id-ID")
    .split(/\s+/)
    .filter(Boolean);
  const relevance = (p: Post) =>
    keywords.reduce(
      (sum, word) =>
        sum +
        (p.title.toLowerCase().includes(word)
          ? 5
          : p.category.toLowerCase().includes(word)
            ? 3
            : 1),
      0,
    );
  return live
    .filter(
      (p) =>
        p.kind === kind &&
        keywords.every((word) =>
          [p.title, p.description, p.category, p.area, name(p.seller)]
            .join(" ")
            .toLowerCase()
            .includes(word),
        ) &&
        (!cat || p.category === cat) &&
        (!area || p.area === area) &&
        (!grade || grade === p.quality) &&
        (!floor || p.price >= +floor) &&
        (!ceiling || p.price <= +ceiling),
    )
    .sort((a, b) =>
      sort === "Relevansi"
        ? relevance(b) - relevance(a) || when(b.bumped) - when(a.bumped)
        : sort === "Kecamatan saya" && myArea
          ? Number(b.area === myArea) - Number(a.area === myArea) ||
            when(b.bumped) - when(a.bumped)
          : sort === "Termurah"
            ? a.price - b.price
            : sort === "Termahal"
              ? b.price - a.price
              : when(b.bumped) - when(a.bumped),
    );
}
