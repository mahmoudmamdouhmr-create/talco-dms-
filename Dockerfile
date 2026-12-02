FROM node:22-slim
RUN apt-get update && apt-get install -y --no-install-recommends libreoffice-calc python3 python3-openpyxl python3-pil fonts-crosextra-carlito fonts-liberation fonts-dejavu-core fonts-noto-core && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
ENV NODE_ENV=production DATA_DIR=/data PORT=3000
VOLUME /data
EXPOSE 3000
CMD ["node","server.js"]
