# Molbhav web app (Next.js 16). Starts with no keys: `docker compose up --build`, then open http://localhost:3000.
# The landing page works fully without keys; the app and demo screens say "backend not set" until the values in
# .env.example are provided.

FROM node:24-bookworm-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.18.0
COPY . .
RUN pnpm install --frozen-lockfile
# NEXT_PUBLIC_* values are fixed at build time. Empty by default: no keys are needed to start the app.
ARG NEXT_PUBLIC_CONVEX_URL=""
ARG NEXT_PUBLIC_WHATSAPP_NUMBER=""
ENV NEXT_PUBLIC_CONVEX_URL=$NEXT_PUBLIC_CONVEX_URL \
    NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER
RUN pnpm build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
RUN npm install -g pnpm@12.18.0
COPY --from=build /app /app
EXPOSE 3000
CMD ["pnpm", "exec", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
