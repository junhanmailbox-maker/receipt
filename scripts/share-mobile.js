const path = require('path');
const { spawn } = require('child_process');
const qrcode = require('qrcode-terminal');
const { startServer } = require('../src/server');

let serverHandle = null;
let cloudflaredProcess = null;

const cloudflaredPath = path.join(__dirname, '..', 'tools', 'cloudflared');

function printShareUrl(url) {
  console.log('');
  console.log('Mobile share URL');
  console.log(url);
  console.log('');
  console.log('Open this on your phone, then install it:');
  console.log('- iPhone: Share -> Add to Home Screen');
  console.log('- Android: Install prompt or browser menu -> Install app');
  console.log('');
  console.log('QR code');
  qrcode.generate(url, { small: true });
}

async function startCloudflareTunnel(port) {
  return new Promise((resolve, reject) => {
    const args = ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate'];
    cloudflaredProcess = spawn(cloudflaredPath, args, {
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let resolved = false;

    const handleOutput = (chunk) => {
      const text = chunk.toString();
      process.stdout.write(text);

      const match = text.match(/https:\/\/[-a-z0-9]+\.trycloudflare\.com/i);
      if (match && !resolved) {
        resolved = true;
        resolve(match[0]);
      }
    };

    cloudflaredProcess.stdout.on('data', handleOutput);
    cloudflaredProcess.stderr.on('data', handleOutput);

    cloudflaredProcess.on('error', reject);
    cloudflaredProcess.on('exit', (code) => {
      if (!resolved) {
        reject(new Error(`cloudflared exited before creating a tunnel (code ${code ?? 'unknown'})`));
      }
    });
  });
}

async function main() {
  serverHandle = await startServer({ port: 0, host: '127.0.0.1' });
  const url = await startCloudflareTunnel(serverHandle.port);
  printShareUrl(url);
}

async function cleanup() {
  if (cloudflaredProcess) {
    cloudflaredProcess.kill('SIGTERM');
    cloudflaredProcess = null;
  }

  if (serverHandle?.server) {
    await new Promise((resolve) => serverHandle.server.close(resolve));
    serverHandle = null;
  }
}

process.on('SIGINT', async () => {
  await cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await cleanup();
  process.exit(0);
});

main().catch(async (error) => {
  console.error(error);
  await cleanup();
  process.exit(1);
});
