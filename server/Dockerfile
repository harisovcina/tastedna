FROM node:20-alpine

RUN corepack enable && corepack prepare pnpm@9 --activate
RUN npm install -g tsx

WORKDIR /app

COPY server/package.json server/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod=false

COPY server/ ./
COPY app/public/data ./public/data

CMD ["tsx", "src/index.ts"]
