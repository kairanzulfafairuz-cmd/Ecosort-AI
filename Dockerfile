FROM oven/bun:1
WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --production

COPY . .

ENV PORT=7860
EXPOSE 7860

CMD ["bun", "run", "src/server.ts"]