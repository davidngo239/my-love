FROM node:24-alpine AS builder

WORKDIR /app
COPY . .

ARG SUNNY_SITE_URL
ENV SUNNY_SITE_URL=${SUNNY_SITE_URL}

RUN npm run build && npm run check

FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/ /usr/share/nginx/html/

EXPOSE 80
