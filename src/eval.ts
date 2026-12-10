import { classify, requireApiKey } from "./ecosort";
import { dataset } from "./dataset";

// Jalankan: bun run eval
// Mengirim semua kasus di dataset.ts ke Claude, lalu menghitung akurasi kategori.

requireApiKey();

const CONCURRENCY = 3;
type Row = { input: string; expected: string; got: string; answer: string; ok: boolean };
const rows: Row[] = new Array(dataset.length);
let next = 0;

async function worker() {
  while (next < dataset.length) {
    const i = next++;
    const testCase = dataset[i]!;
    try {
      const result = await classify({ text: testCase.input });
      rows[i] = {
        input: testCase.input,
        expected: testCase.expected,
        got: result.category,
        answer: result.answer,
        ok: result.category === testCase.expected,
      };
    } catch (error) {
      rows[i] = {
        input: testCase.input,
        expected: testCase.expected,
        got: "ERROR",
        answer: error instanceof Error ? error.message : String(error),
        ok: false,
      };
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

for (const r of rows) {
  console.log(`${r.ok ? "✓" : "✗"} ${r.input.padEnd(32)} harapan=${r.expected.padEnd(10)} hasil=${r.got}`);
}

const correct = rows.filter((r) => r.ok).length;
console.log(`\nAkurasi: ${correct}/${rows.length} (${((correct / rows.length) * 100).toFixed(1)}%)`);

const wrong = rows.filter((r) => !r.ok);
if (wrong.length) {
  console.log("\nKasus yang salah:");
  for (const r of wrong) console.log(`- "${r.input}" → ${r.got}: ${r.answer}`);
}
