FROM node:24-alpine AS build
WORKDIR /site
RUN npm install --global pnpm@12.11.2
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# A site that fails its checks gets no image, so it cannot be deployed.
RUN pnpm check && pnpm build && node scripts/check-site.mjs
# The Markdown copies name the public site. Here their links stay on the server that
# sends them, so that a reader of the next version is not led to the released one.
# What `ae` printed and the addresses of pages keep the public name.
RUN find dist -name '*.md' -not -path '*/.well-known/*' -exec sed -i -e 's#](https://assemblyengine\.org/#](/#g' -e 's#All pages: https://assemblyengine\.org/#All pages: /#' {} + \
    && sed -i 's#https://assemblyengine\.org/#/#g' dist/llms.txt dist/404.md dist/docs/*.md
RUN find dist -type f \( -name '*.html' -o -name '*.css' -o -name '*.js' -o -name '*.svg' -o -name '*.md' -o -name '*.txt' -o -name '*.json' -o -name '*.xml' \) -exec gzip -9 -k {} +
RUN node -e "const { version } = require('./src/docs/latest/version.json'); const fs = require('fs'); fs.writeFileSync('nginx/filled.conf', fs.readFileSync('nginx/default.conf', 'utf8').replaceAll('LATEST_VERSION', version.replaceAll('.', '[.]')))"

FROM nginxinc/nginx-unprivileged:1.28.2-alpine
COPY --from=build /site/nginx/filled.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site/dist /usr/share/nginx/html
