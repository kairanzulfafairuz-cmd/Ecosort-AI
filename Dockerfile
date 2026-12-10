FROM oven/bun:1

WORKDIR /app

# Install dependency dulu (supaya build berikutnya lebih cepat)
COPY package.json bun.lock* ./
RUN bun install --production

# Salin kode backend dan frontend
COPY src ./src
COPY public ./public

ENV NODE_ENV=production
EXPOSE 3000

# Jalankan sebagai user biasa, bukan root
USER bun

# Render mengisi variabel PORT otomatis; server.ts membacanya
CMD ["bun", "run", "src/server.ts"]