FROM node:20-alpine

RUN corepack enable && corepack prepare pnpm@9 --activate
RUN npm install -g tsx

WORKDIR /app

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod=false

COPY src ./src
COPY tsconfig.json ./

RUN ls -la /app && ls -la /app/src

CMD ["tsx", "src/index.ts"]
