FROM node:24-alpine AS build
WORKDIR /site
RUN npm install --global pnpm@12.11.2
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build \
    && find dist -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.md' -o -name '*.txt' -o -name '*.json' \) -exec gzip -9 -k {} +

FROM nginxinc/nginx-unprivileged:1.28.2-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist /usr/share/nginx/html
