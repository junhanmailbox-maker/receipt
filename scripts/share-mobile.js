const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const localtunnel = require('localtunnel');
const qrcode = require('qrcode-terminal');
const { startServer } = require('../src/server');

let serverHandle = null;
let cloudflaredProcess = null;
let localTunnelHandle = null;

const cloudflaredCandidates = [
  path.join(__dirname, '..', 'tools', 'cloudflared.exe'),
  path.join(__dirname, '..', 'tools', 'cloudflared')
];

function printShareUrl(url, provider) {
  console.log('');
  console.log('Mobile share URL');
  console.log(url);
  console.log('');
  console.log(`Tunnel provider: ${provider}`);
  console.log('');
  console.log('Open this on your phone, then install it:');
  console.log('- iPhone: Safari -> Share -> Add to Home Screen');
  console.log('- Android: Install prompt or browser menu -> Install app');
  console.log('');
  console.log('QR code');
  qrcode.generate(url, { small: true });
}

function resolveCloudflaredPath() {
  return cloudflaredCandidates.find((candidate) => fs.existsSync(candidate)) || null;
}

async function startCloudflareTunnel(port, binaryPath) {
  return new Promise((resolve, reject) => {
    const args = ['tunnel', '--url', `http://127.0.0.1:${port}`, '--no-autoupdate'];
    cloudflaredProcess = spawn(binaryPath, args, {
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

async function startLocalTunnel(port) {
  localTunnelHandle = await localtunnel({
    port,
    host: 'https://localtunnel.me',
    local_host: '127.0.0.1'
  });

  localTunnelHandle.on('error', (error) => {
    console.error('[share-mobile] localtunnel error:', error);
  });

  return localTunnelHandle.url;
}

async function startPublicTunnel(port) {
  const cloudflaredPath = resolveCloudflaredPath();

  if (cloudflaredPath) {
    try {
      const url = await startCloudflareTunnel(port, cloudflaredPath);
      return { url, provider: 'cloudflared' };
    } catch (error) {
      console.warn(`[share-mobile] cloudflared failed, falling back to localtunnel: ${error.message}`);
    }
  } else {
    console.warn('[share-mobile] cloudflared binary not found, using localtunnel instead.');
  }

  const url = await startLocalTunnel(port);
  return { url, provider: 'localtunnel' };
}

async function main() {
  serverHandle = await startServer({ port: 0, host: '127.0.0.1' });
  const { url, provider } = await startPublicTunnel(serverHandle.port);
  printShareUrl(url, provider);
}

async function cleanup() {
  if (cloudflaredProcess) {
    cloudflaredProcess.kill('SIGTERM');
    cloudflaredProcess = null;
  }

  if (localTunnelHandle) {
    try {
      localTunnelHandle.close();
    } catch {
      // Best-effort cleanup.
    }
    localTunnelHandle = null;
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
