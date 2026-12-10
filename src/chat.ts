import { classify, requireApiKey } from "./ecosort";

// Pemakaian:
//   bun run chat "botol plastik"
//   bun run chat "ini apa?" --image foto.jpg
//   bun run chat            (mode interaktif, ketik 'keluar' untuk berhenti)

requireApiKey();

const args = process.argv.slice(2);
const imageFlag = args.indexOf("--image");
const imagePath = imageFlag >= 0 ? args[imageFlag + 1] : undefined;
const text = args
  .filter((_, i) => imageFlag < 0 || (i !== imageFlag && i !== imageFlag + 1))
  .join(" ");

async function ask(message: string, image?: string) {
  try {
    const result = await classify({ text: message, imagePath: image });
    console.log(`\n[${result.category}] ${result.answer}\n`);
  } catch (error) {
    console.error("Gagal:", error instanceof Error ? error.message : error);
  }
}

if (text || imagePath) {
  await ask(text, imagePath);
} else {
  console.log("EcoSort (ketik 'keluar' untuk berhenti)");
  while (true) {
    const line = prompt("Sampah apa?");
    if (line === null || line.trim().toLowerCase() === "keluar") break;
    if (line.trim()) await ask(line);
  }
}
