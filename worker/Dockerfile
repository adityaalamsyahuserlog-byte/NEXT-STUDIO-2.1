FROM node:20-bookworm-slim

# Install ffmpeg + font dasar + xvfb (untuk kebutuhan rendering headless Editly)
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg xvfb fonts-dejavu-core libgl1 libxi6 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund

COPY src ./src

# Jalankan worker di bawah xvfb-run supaya Editly (GL) bekerja di server Linux headless
CMD ["xvfb-run", "-a", "node", "src/index.mjs"]
