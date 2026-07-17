const fs = require('fs');
const path = require('path');

function resolveInput(filePath) {
  return path.resolve(process.cwd(), filePath);
}

function loadResults(filePath) {
  const resolved = resolveInput(filePath);
  const raw = fs.readFileSync(resolved, 'utf8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error(`Expected an array in ${filePath}`);
  }

  return { filePath, resolved, rows: parsed };
}

function categoryCounts(rows) {
  const counts = new Map();

  for (const row of rows) {
    const category = row?.parsed?.category || 'Uncategorized';
    counts.set(category, (counts.get(category) || 0) + 1);
  }

  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function uncategorizedRows(rows) {
  return rows.filter((row) => (row?.parsed?.category || 'Uncategorized') === 'Uncategorized');
}

function compareRows(currentRows, baselineRows) {
  const baselineByName = new Map(baselineRows.map((row) => [row.name, row.parsed || {}]));
  const changes = [];

  for (const row of currentRows) {
    const before = baselineByName.get(row.name) || {};
    const after = row.parsed || {};
    const diff = {};

    for (const key of ['date', 'category', 'description', 'amount']) {
      if ((before[key] || '') !== (after[key] || '')) {
        diff[key] = { before: before[key] || '', after: after[key] || '' };
      }
    }

    if (Object.keys(diff).length) {
      changes.push({ name: row.name, diff });
    }
  }

  return changes;
}

function printHeader(title) {
  console.log(`\n${title}`);
}

function printUsage() {
  console.log('Usage: node scripts/analyze-batch-results.js <current-json> [baseline-json]');
}

function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    printUsage();
    process.exitCode = 1;
    return;
  }

  const current = loadResults(args[0]);
  const baseline = args[1] ? loadResults(args[1]) : null;

  console.log(`Current file: ${current.filePath}`);
  console.log(`Receipts: ${current.rows.length}`);

  const uncategorized = uncategorizedRows(current.rows);
  console.log(`Uncategorized: ${uncategorized.length}`);

  printHeader('Category Counts');
  for (const [category, count] of categoryCounts(current.rows)) {
    console.log(`- ${category}: ${count}`);
  }

  printHeader('Uncategorized Receipts');
  if (!uncategorized.length) {
    console.log('- none');
  } else {
    for (const row of uncategorized) {
      console.log(`- ${row.name} | ${row.parsed.description} | ${row.parsed.amount}`);
    }
  }

  if (!baseline) return;

  const changes = compareRows(current.rows, baseline.rows);
  const categoryChanges = changes.filter((row) => row.diff.category).length;
  const descriptionChanges = changes.filter((row) => row.diff.description).length;
  const amountChanges = changes.filter((row) => row.diff.amount).length;
  const dateChanges = changes.filter((row) => row.diff.date).length;

  printHeader(`Changes vs ${baseline.filePath}`);
  console.log(`- changed receipts: ${changes.length}`);
  console.log(`- category changes: ${categoryChanges}`);
  console.log(`- description changes: ${descriptionChanges}`);
  console.log(`- amount changes: ${amountChanges}`);
  console.log(`- date changes: ${dateChanges}`);

  if (changes.length) {
    printHeader('Changed Receipts');
    for (const row of changes) {
      const parts = [];
      for (const key of Object.keys(row.diff)) {
        const diff = row.diff[key];
        parts.push(`${key}: "${diff.before}" -> "${diff.after}"`);
      }
      console.log(`- ${row.name} | ${parts.join(' | ')}`);
    }
  }
}

try {
  main();
} catch (error) {
  console.error(error.message || error);
  process.exitCode = 1;
}
