import type { Category } from "./ecosort";

export type TestCase = { input: string; expected: Category };

// Dataset tes. Tambah kasus sebanyak mungkin, terutama yang sering salah.
// Periksa label dengan aturan pemilahan daerahmu (mis. Bandung) sebelum dipakai sebagai patokan.
export const dataset: TestCase[] = [
  { input: "sisa nasi dan sayur", expected: "organic" },
  { input: "daun kering di halaman", expected: "organic" },
  { input: "ampas kopi", expected: "organic" },
  { input: "cangkang telur", expected: "organic" },
  { input: "kulit jeruk", expected: "organic" },

  { input: "botol plastik bekas minuman", expected: "inorganic" },
  { input: "kaleng sarden", expected: "inorganic" },
  { input: "kardus bekas paket", expected: "inorganic" },
  { input: "botol kaca sirup", expected: "inorganic" },
  { input: "koran lama", expected: "inorganic" },
  { input: "kantong kresek", expected: "inorganic" },

  { input: "baterai jam dinding", expected: "hazardous" },
  { input: "lampu neon yang mati", expected: "hazardous" },
  { input: "obat kedaluwarsa", expected: "hazardous" },
  { input: "sisa cat tembok", expected: "hazardous" },
  { input: "kaleng pilox bekas", expected: "hazardous" },
  { input: "aki motor rusak", expected: "hazardous" },

  { input: "resep nasi goreng enak", expected: "unknown" },
  { input: "halo apa kabar", expected: "unknown" },
];
