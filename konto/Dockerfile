FROM node:24-alpine
WORKDIR /app
COPY package.json index.html datenschutz.html manifest.webmanifest ./
COPY css css
COPY js js
COPY bilder bilder
COPY konto/server.js konto/package.json konto/tor.html konto/tor.js konto/mitteilung.js konto/
CMD ["node", "konto/server.js"]
