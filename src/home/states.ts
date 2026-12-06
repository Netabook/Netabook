/** States and union territories for the home page tile map.
 *  seats: Lok Sabha seats per state/UT (543 in all), as listed state-wise on sansad.in.
 *  col/row: a tile grid that keeps each state roughly where it sits; no boundaries are drawn,
 *  so nothing here is a map of India's borders. slug: the data/states/<slug> folder name. */
export const SEATS_SOURCE = { url: "https://sansad.in/ls/members", label: "sansad.in, Lok Sabha members by state", checked: "2026-12-06" };

/** Map shapes (src/home/india-states.json): DataMeet's States/Admin2 layer, projected (Lambert conformal conic) and simplified with mapshaper.
 *  Its union matches DataMeet's Survey of India outline (Country/india-soi.geojson) within 0.06% of area; the differences are coastal. */
export const MAP_SOURCE = { url: "https://github.com/datameet/maps/tree/master/States", label: "DataMeet India community", licence: "CC BY 4.0" };

export type Tile = { code: string; name: string; slug: string; seats: number; col: number; row: number; ut?: boolean };

export const TILES: Tile[] = [
  { code: "JK", name: "Jammu and Kashmir", slug: "jammu-and-kashmir", seats: 5, col: 2, row: 0, ut: true },
  { code: "LA", name: "Ladakh", slug: "ladakh", seats: 1, col: 3, row: 0, ut: true },
  { code: "CH", name: "Chandigarh", slug: "chandigarh", seats: 1, col: 0, row: 1, ut: true },
  { code: "PB", name: "Punjab", slug: "punjab", seats: 13, col: 1, row: 1 },
  { code: "HP", name: "Himachal Pradesh", slug: "himachal-pradesh", seats: 4, col: 2, row: 1 },
  { code: "UK", name: "Uttarakhand", slug: "uttarakhand", seats: 5, col: 3, row: 1 },
  { code: "RJ", name: "Rajasthan", slug: "rajasthan", seats: 25, col: 0, row: 2 },
  { code: "HR", name: "Haryana", slug: "haryana", seats: 10, col: 1, row: 2 },
  { code: "DL", name: "Delhi", slug: "delhi", seats: 7, col: 2, row: 2, ut: true },
  { code: "UP", name: "Uttar Pradesh", slug: "uttar-pradesh", seats: 80, col: 3, row: 2 },
  { code: "BR", name: "Bihar", slug: "bihar", seats: 40, col: 4, row: 2 },
  { code: "SK", name: "Sikkim", slug: "sikkim", seats: 1, col: 5, row: 2 },
  { code: "AR", name: "Arunachal Pradesh", slug: "arunachal-pradesh", seats: 2, col: 7, row: 2 },
  { code: "GJ", name: "Gujarat", slug: "gujarat", seats: 26, col: 0, row: 3 },
  { code: "MP", name: "Madhya Pradesh", slug: "madhya-pradesh", seats: 29, col: 1, row: 3 },
  { code: "CG", name: "Chhattisgarh", slug: "chhattisgarh", seats: 11, col: 2, row: 3 },
  { code: "JH", name: "Jharkhand", slug: "jharkhand", seats: 14, col: 3, row: 3 },
  { code: "WB", name: "West Bengal", slug: "west-bengal", seats: 42, col: 4, row: 3 },
  { code: "ML", name: "Meghalaya", slug: "meghalaya", seats: 2, col: 5, row: 3 },
  { code: "AS", name: "Assam", slug: "assam", seats: 14, col: 6, row: 3 },
  { code: "NL", name: "Nagaland", slug: "nagaland", seats: 1, col: 7, row: 3 },
  { code: "DD", name: "Dadra and Nagar Haveli and Daman and Diu", slug: "dadra-and-nagar-haveli-and-daman-and-diu", seats: 2, col: 0, row: 4, ut: true },
  { code: "MH", name: "Maharashtra", slug: "maharashtra", seats: 48, col: 1, row: 4 },
  { code: "TG", name: "Telangana", slug: "telangana", seats: 17, col: 2, row: 4 },
  { code: "OD", name: "Odisha", slug: "odisha", seats: 21, col: 3, row: 4 },
  { code: "TR", name: "Tripura", slug: "tripura", seats: 2, col: 5, row: 4 },
  { code: "MZ", name: "Mizoram", slug: "mizoram", seats: 1, col: 6, row: 4 },
  { code: "MN", name: "Manipur", slug: "manipur", seats: 2, col: 7, row: 4 },
  { code: "GA", name: "Goa", slug: "goa", seats: 2, col: 0, row: 5 },
  { code: "KA", name: "Karnataka", slug: "karnataka", seats: 28, col: 1, row: 5 },
  { code: "AP", name: "Andhra Pradesh", slug: "andhra-pradesh", seats: 25, col: 2, row: 5 },
  { code: "AN", name: "Andaman and Nicobar Islands", slug: "andaman-and-nicobar-islands", seats: 1, col: 4, row: 5, ut: true },
  { code: "LD", name: "Lakshadweep", slug: "lakshadweep", seats: 1, col: 0, row: 6, ut: true },
  { code: "KL", name: "Kerala", slug: "kerala", seats: 20, col: 1, row: 6 },
  { code: "TN", name: "Tamil Nadu", slug: "tamil-nadu", seats: 39, col: 2, row: 6 },
  { code: "PY", name: "Puducherry", slug: "puducherry", seats: 1, col: 3, row: 6, ut: true },
];

/** States whose profile pages are built and published. Others with a data folder are researched, in review. */
export const PUBLISHED = new Set(["karnataka", "kerala", "goa"]);
