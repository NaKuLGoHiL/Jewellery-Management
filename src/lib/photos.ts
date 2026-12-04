/**
 * Real jewellery photography, served from Unsplash's image CDN (free under the Unsplash License).
 * `photo(id, w)` returns a cropped, compressed URL at the requested width.
 */
export const photo = (id: string, w = 1200, h?: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80&w=${w}${h ? `&h=${h}` : ""}`;

export const HERO = {
  hand: "1786101638986-c4a65e2b213a", // sculpted wooden hand wearing rings
  ring: "1793054514822-e704c2d4bd1e", // gold bands, studio white
  portrait: "1785273926014-ca2f71ea856a", // portrait with gold earrings
};

/** Category slug → photo. */
export const CATEGORY_PHOTO: Record<string, string> = {
  rings: "1598560917807-1bae44bd2be8",
  earrings: "1617038220319-276d3cfab638",
  necklaces: "1705326454924-f6777522b030",
  bangles: "1611107683227-e9060eccd846",
  pendants: "1773929269191-813b7eca6954",
};

/** Product name → three photos (main, close-up, styled). Used by the seed and the image migration. */
export const PRODUCT_PHOTOS: Record<string, [string, string, string]> = {
  "Lakshmi Temple Necklace": ["1758995115857-2de1eb6283d0", "1721103418312-b0057a8c31c2", "1758995115518-26f90aa61b97"],
  "Solitaire Halo Ring": ["1786228578869-71ecde3dc43e", "1611955167811-4711904bb9f8", "1766174731065-551e4bdb0a23"],
  "Peacock Jhumka": ["1651160670627-2896ddf7822f", "1762686130435-897de4b26aac", "1763578590148-fbac0711f3b2"],
  "Classic Gold Bangle Pair": ["1679156272446-30738eb5c4e7", "1690175867343-2af70ea57537", "1611107683227-e9060eccd846"],
  "Diamond Tennis Bracelet Bangle": ["1639065643006-e217c4fee12e", "1573408301185-9146fe634ad0", "1689397136362-dce64e557fcc"],
  "Everyday Diamond Studs": ["1787520309842-6a8e4b7cdd7f", "1693212793204-bcea856c75fe", "1758142634620-88bc83e5a4d0"],
  "Initial Bar Pendant": ["1773929269191-813b7eca6954", "1601121141461-920cb1993441", "1705326454924-f6777522b030"],
  "Evil Eye Diamond Pendant": ["1671513514080-170dd9ac2d58", "1599402351487-36f31596dde0", "1705326452390-3ecf6070595f"],
  "Bridal Polki Rani Haar": ["1640183298005-3a4497cc6a37", "1770838446917-cf324f1be078", "1769706039344-7ad8d7ec2442"],
  "Twisted Rope Chain": ["1625908733875-efa9c75c084d", "1633555234296-657a18d8b81a", "1616837874254-8d5aaa63e273"],
  "Platinum Men's Band": ["1620968867360-5cda83d2bffd", "1768843831654-d54ea7f38c45", "1550368566-f9cc32d7392d"],
  "Sterling Silver Anklet Charm Pendant": ["1705326452390-3ecf6070595f", "1617493255060-2745a8c22ebf", "1655255114527-d0a834d9a774"],
  "Cocktail Emerald Ring": ["1623449567043-e0cad8ee793a", "1778000000809-0ca41be9452b", "1685970730959-eb22c7b2bcd9"],
  "Hoop Huggies": ["1632525230528-ec17c49bc168", "1786520995818-db8a1620531e", "1671644730555-916aa8d8157f"],
  "Vintage Filigree Bangle": ["1758995116383-f51775896add", "1679156271456-d6068c543ee7", "1728381031272-ba3f537feadd"],
};

/** Homepage editorial photography. */
export const HOME = {
  hero: "1785273926014-ca2f71ea856a", // portrait in gold earrings, white top
  bridal: "1770838446917-cf324f1be078", // bride in green sari with gold necklace
  boutique: "1640183298005-3a4497cc6a37", // necklace set in a display case
};

/** Collection slug → photo. */
export const COLLECTION_PHOTO: Record<string, string> = {
  bridal: "1769706039344-7ad8d7ec2442",
  "everyday-diamonds": "1787520309842-6a8e4b7cdd7f",
  heritage: "1758995116383-f51775896add",
};

/** Olive catalog: centred model portrait + editorial model tiles. */
export const EDITORIAL = {
  hero: "1793390631958-f498b710dee0",
  tiles: [
    "1698259947580-90ffe913b711",
    "1649810703076-55cc1293a9f7",
    "1728646996588-9ae7ef3c9633",
    "1728647771865-636b715674f4",
    "1633555234540-bb6db7f1ab80",
  ],
};

/** Atelier homepage: close, warm "worn" photography. */
export const ATELIER = {
  /** Orbit hero thumbnails (worn on neck, hand, ear). */
  orbit: [
    { id: "1633555234296-657a18d8b81a", label: "Layered chain" },
    { id: "1616837874254-8d5aaa63e273", label: "Snake chain" },
    { id: "1601121141461-920cb1993441", label: "Temple pendant" },
    { id: "1786228578869-71ecde3dc43e", label: "Solitaire" },
    { id: "1728647771865-636b715674f4", label: "Curb link" },
    { id: "1671644730555-916aa8d8157f", label: "Gold hoop" },
    { id: "1633555234540-bb6db7f1ab80", label: "Herringbone" },
    { id: "1766174731065-551e4bdb0a23", label: "Cocktail ring" },
  ],
  /** Full-bleed scroll reveal. */
  reveal: "1793390631958-f498b710dee0",
  /** Collection slug → worn photo; "all" for the catch-all card. */
  collections: {
    bridal: "1770838446917-cf324f1be078",
    "everyday-diamonds": "1698259947580-90ffe913b711",
    heritage: "1769706039344-7ad8d7ec2442",
    all: "1649810703076-55cc1293a9f7",
  } as Record<string, string>,
  studio: "1633555234540-bb6db7f1ab80",
  studioThumb: "1728646996588-9ae7ef3c9633",
};
