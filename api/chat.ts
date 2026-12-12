import { classify, type Turn } from "../src/ecosort";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Batas payload body di Vercel Functions adalah 4.5 MB
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const MAX_HISTORY_TURNS = 6;
const MAX_HISTORY_CHARS = 20_000;
const MAX_TURN_CHARS = 500;
const CATEGORIES = ["organic", "inorganic", "hazardous", "unknown"];

const hits = new Map<string, number[]>();
function isRateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 15;
}

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

function parseHistory(raw: unknown): Turn[] {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_HISTORY_CHARS) return [];

  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const turns: Turn[] = [];
  for (const item of data.slice(-MAX_HISTORY_TURNS)) {
    if (!item || typeof item !== "object") continue;
    const { role, text, category } = item as { role?: unknown; text?: unknown; category?: unknown };
    if (typeof text !== "string") continue;
    const clean = text.trim().slice(0, MAX_TURN_CHARS);
    if (!clean) continue;

    if (role === "user") {
      turns.push({ role: "user", text: clean });
    } else if (role === "assistant") {
      const safeCategory =
        typeof category === "string" && CATEGORIES.includes(category) ? category : "unknown";
      turns.push({ role: "model", text: JSON.stringify({ category: safeCategory, answer: clean }) });
    }
  }
  return turns;
}

export async function POST(req: Request) {
  if (!process.env.GEMINI_API_KEY) {
    return json({ error: "GEMINI_API_KEY belum diatur di Environment Variables Vercel." }, 500);
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (isRateLimited(ip)) {
    return json({ error: "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi." }, 429);
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return json({ error: "Format permintaan tidak valid." }, 400);
  }

  const message = String(form.get("message") ?? "").trim().slice(0, 1000);
  const history = parseHistory(form.get("history"));
  const file = form.get("image");

  let image: { mimeType: string; data: string } | undefined;
  if (file instanceof File && file.size > 0) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return json(
        { error: "File belum bisa digunakan. Silakan pilih gambar JPG, PNG, atau WEBP." },
        400,
      );
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return json(
        { error: "Ukuran foto maksimal 4 MB. Silakan pilih gambar yang lebih kecil." },
        400,
      );
    }
    image = {
      mimeType: file.type,
      data: Buffer.from(await file.arrayBuffer()).toString("base64"),
    };
  }

  if (!message && !image) {
    return json({ error: "Tulis nama sampah atau kirim foto dulu, ya." }, 400);
  }

  try {
    const result = await classify({ text: message, image, history });
    return json({
      style: result.category === "unknown" ? null : result.category,
      answer: result.answer,
    });
  } catch (error) {
    console.error("classify gagal:", error);
    const name = (error as { name?: string })?.name;
    const text = error instanceof Error ? error.message : "";
    if (text.includes("429") || text.includes("RESOURCE_EXHAUSTED")) {
      return json({ error: "Kuota AI sedang penuh. Coba lagi sebentar lagi." }, 429);
    }
    if (
      name === "TimeoutError" ||
      name === "AbortError" ||
      text.includes("503") ||
      text.includes("UNAVAILABLE")
    ) {
      return json({ error: "AI sedang sibuk. Coba lagi beberapa detik lagi." }, 503);
    }
    return json({ error: "Maaf, EcoSort sedang bermasalah. Coba lagi sebentar lagi." }, 500);
  }
}