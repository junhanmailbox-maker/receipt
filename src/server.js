require('dotenv').config();
const express = require('express');
const path = require('path');
const apiRouter = require('./routes/api');
const packageJson = require('../package.json');

function createApp() {
  const app = express();
  const publicDir = path.join(__dirname, 'public');

  // Render terminates TLS at the edge and forwards requests to the app over
  // HTTP. Trust the proxy so req.protocol reflects the original HTTPS request.
  app.set('trust proxy', 1);

  app.get('/healthz', (req, res) => {
    res.json({
      ok: true,
      service: 'acorn-ledger',
      version: packageJson.version,
      uptimeSec: Math.round(process.uptime()),
      now: new Date().toISOString()
    });
  });

  app.use('/api', apiRouter);
  // iOS also looks for a root apple-touch-icon when adding a web app to the
  // Home Screen, so expose the project icon at the conventional path too.
  app.get('/apple-touch-icon.png', (req, res) => {
    res.sendFile(path.join(publicDir, 'assets', 'apple-touch-icon.png'));
  });

  app.use(express.static(publicDir));

  app.get('*', (req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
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
