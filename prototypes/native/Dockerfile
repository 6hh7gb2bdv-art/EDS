FROM node:22-bookworm-slim

ARG FFMPEG_PACKAGE_VERSION=7:5.1.9-0+deb12u1
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 FFMPEG_PACKAGE_VERSION=${FFMPEG_PACKAGE_VERSION}

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ffmpeg=${FFMPEG_PACKAGE_VERSION} \
    fonts-dejavu-core \
    ca-certificates \
  && ffmpeg -version | grep -F "ffmpeg version 5.1.9" \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./server.mjs
USER node
EXPOSE 8787
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 CMD node -e "fetch('http://127.0.0.1:8787/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.mjs"]
