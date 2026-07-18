const fs = require('fs');
const path = require('path');
const { startServer } = require('../src/server');

function pass(message) {
  console.log(`PASS ${message}`);
}

function fail(message) {
  console.log(`FAIL ${message}`);
}

function loadRenderYaml() {
  const filePath = path.join(process.cwd(), 'render.yaml');
  return fs.readFileSync(filePath, 'utf8');
}

async function main() {
  const failures = [];
  const renderYaml = loadRenderYaml();

  const renderChecks = [
    ['render plan is free or starter', /plan:\s*(free|starter)/i.test(renderYaml)],
    ['render health check uses /healthz', /healthCheckPath:\s*\/healthz/i.test(renderYaml)],
    ['render sets NODE_ENV production', /key:\s*NODE_ENV[\s\S]*?value:\s*production/i.test(renderYaml)],
    ['render sets shutdown delay', /maxShutdownDelaySeconds:\s*\d+/i.test(renderYaml)]
  ];

  for (const [label, ok] of renderChecks) {
    if (ok) pass(label); else failures.push(label);
  }

  const { server, port } = await startServer({ host: '127.0.0.1', port: 0 });

  try {
    const response = await fetch(`http://127.0.0.1:${port}/healthz`);
    if (!response.ok) {
      failures.push('healthz route responds');
    } else {
      pass('healthz route responds');
      const data = await response.json();
      const healthChecks = [
        ['healthz returns ok=true', data.ok === true],
        ['healthz includes service name', data.service === 'acorn-ledger'],
        ['healthz includes version', typeof data.version === 'string' && data.version.length > 0],
        ['healthz includes uptime', Number.isFinite(data.uptimeSec)]
      ];

      for (const [label, ok] of healthChecks) {
        if (ok) pass(label); else failures.push(label);
      }
    }

    if (failures.length) {
      console.log('');
      failures.forEach((message) => fail(message));
      process.exitCode = 1;
      return;
    }

    console.log('');
    console.log('Deploy audit passed.');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
