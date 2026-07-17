const { startServer } = require('../src/server');

function pass(message) {
  console.log(`PASS ${message}`);
}

function fail(message) {
  console.log(`FAIL ${message}`);
}

function hasTag(text, pattern) {
  return pattern.test(text);
}

async function fetchText(url) {
  const response = await fetch(url);
  const text = await response.text();
  return { response, text };
}

async function main() {
  const failures = [];
  const { server, port } = await startServer({ host: '127.0.0.1', port: 0 });
  const origin = `http://127.0.0.1:${port}`;

  try {
    const { response: indexResponse, text: indexHtml } = await fetchText(`${origin}/`);
    if (indexResponse.ok) pass('index route responds'); else failures.push('index route failed');

    const indexChecks = [
      ['manifest link present', /<link[^>]+rel=["']manifest["']/i],
      ['apple touch icon present', /<link[^>]+rel=["']apple-touch-icon["']/i],
      ['apple mobile capable meta present', /<meta[^>]+name=["']apple-mobile-web-app-capable["']/i],
      ['apple mobile title meta present', /<meta[^>]+name=["']apple-mobile-web-app-title["']/i],
      ['apple status bar meta present', /<meta[^>]+name=["']apple-mobile-web-app-status-bar-style["']/i],
      ['viewport-fit cover present', /viewport-fit=cover/i]
    ];

    for (const [label, pattern] of indexChecks) {
      if (hasTag(indexHtml, pattern)) pass(label); else failures.push(label);
    }

    const manifestResponse = await fetch(`${origin}/manifest.webmanifest`);
    if (manifestResponse.ok) {
      pass('manifest route responds');
      const manifest = await manifestResponse.json();
      const manifestChecks = [
        ['manifest has id', Object.prototype.hasOwnProperty.call(manifest, 'id')],
        ['manifest has scope', Object.prototype.hasOwnProperty.call(manifest, 'scope')],
        ['manifest has standalone display', manifest.display === 'standalone'],
        ['manifest has portrait orientation', manifest.orientation === 'portrait'],
        ['manifest has icons', Array.isArray(manifest.icons) && manifest.icons.length >= 2]
      ];
      for (const [label, ok] of manifestChecks) {
        if (ok) pass(label); else failures.push(label);
      }
    } else {
      failures.push('manifest route failed');
    }

    const iconResponse = await fetch(`${origin}/apple-touch-icon.png`);
    if (iconResponse.ok) {
      pass('root apple-touch-icon route responds');
    } else {
      failures.push('root apple-touch-icon route failed');
    }

    const swResponse = await fetch(`${origin}/service-worker.js`);
    if (swResponse.ok) {
      const swText = await swResponse.text();
      pass('service worker route responds');
      if (/CACHE_VERSION/.test(swText)) pass('service worker contains cache version'); else failures.push('service worker cache version missing');
    } else {
      failures.push('service worker route failed');
    }

    if (failures.length) {
      console.log('');
      failures.forEach((message) => fail(message));
      process.exitCode = 1;
      return;
    }

    console.log('');
    console.log('PWA audit passed.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
