FROM apify/actor-node:20

COPY package*.json ./
RUN npm install --omit=dev --audit=false --fund=false

COPY . ./

CMD ["node", "src/main.js"]
