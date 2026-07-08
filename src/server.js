require('dotenv').config();
const express = require('express');
const path = require('path');
const apiRouter = require('./routes/api');

function createApp() {
  const app = express();

  app.use('/api', apiRouter);
  app.use(express.static(path.join(__dirname, 'public')));

  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  return app;
}

function startServer(options = {}) {
  const { port = process.env.PORT || 3000, host = process.env.HOST || '0.0.0.0' } = options;
  const app = createApp();

  return new Promise((resolve, reject) => {
    const server = app.listen(port, host, () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : port;
      console.log(`Receipt app running on http://${host}:${actualPort}`);
      resolve({ app, server, port: actualPort, host });
    });

    server.on('error', reject);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
