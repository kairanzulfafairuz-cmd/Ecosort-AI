import { join } from "node:path";
import { classify, requireApiKey, type Turn } from "./ecosort";

requireApiKey();

const PORT = Number(process.env.PORT ?? 3000);
const PUBLIC_DIR = join(import.meta.dir, "..", "public");

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

// Batas riwayat percakapan (menjaga biaya token tetap kecil dan mencegah penyalahgunaan)
const MAX_HISTORY_TURNS = 6;
const MAX_HISTORY_CHARS = 20_000;
const MAX_TURN_CHARS = 500;
const CATEGORIES = ["organic", "inorganic", "hazardous", "unknown"];

// Pembatas sederhana: maksimal 15 permintaan per menit per IP (melindungi kuota API)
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

// Riwayat datang dari browser, jadi tidak boleh dipercaya begitu saja: periksa bentuk dan batasi ukurannya.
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
      // Balasan AI sebelumnya dikembalikan ke format JSON yang sama dengan keluaran model
      const safeCategory = typeof category === "string" && CATEGORIES.includes(category) ? category : "unknown";
      turns.push({ role: "model", text: JSON.stringify({ category: safeCategory, answer: clean }) });
    }
  }
  return turns;
}

async function handleChat(req: Request, ip: string) {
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
      return json({ error: "File belum bisa digunakan. Silakan pilih gambar JPG, PNG, atau WEBP." }, 400);
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return json({ error: "Ukuran foto maksimal 10 MB. Silakan pilih gambar yang lebih kecil." }, 400);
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
    // Frontend memakai "style"; kategori "unknown" ditampilkan sebagai bubble biasa
    return json({
      style: result.category === "unknown" ? null : result.category,
      answer: result.answer,
    });
  } catch (error) {
    console.error("classify gagal:", error);
    const text = error instanceof Error ? error.message : "";
    if (text.includes("429") || text.includes("RESOURCE_EXHAUSTED")) {
      return json({ error: "Kuota AI sedang penuh. Coba lagi sebentar lagi." }, 429);
    }
    if (text.includes("503") || text.includes("UNAVAILABLE")) {
      return json({ error: "AI sedang sibuk. Coba lagi beberapa detik lagi." }, 503);
    }
    return json({ error: "Maaf, EcoSort sedang bermasalah. Coba lagi sebentar lagi." }, 500);
  }
}

const server = Bun.serve({
  port: PORT,
  async fetch(req, srv) {
    const url = new URL(req.url);

    if (url.pathname === "/api/chat" && req.method === "POST") {
      const ip =
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? srv.requestIP?.(req)?.address ?? "unknown";
return handleChat(req, ip);
    }

    // File statis (index.html, index.css, app.js, dst.) dari folder public
    const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
    const filePath = join(PUBLIC_DIR, requested);
    if (!filePath.startsWith(PUBLIC_DIR)) return new Response("Forbidden", { status: 403 });

    const file = Bun.file(filePath);
    if (await file.exists()) return new Response(file);
    return new Response("Not found", { status: 404 });
  },
});

console.log(`EcoSort berjalan di http://localhost:${server.port}`);
