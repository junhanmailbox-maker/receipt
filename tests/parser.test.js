const assert = require('assert');
const { parseReceiptText } = require('../src/utils/parser');

const samples = [
  {
    name: 'restaurant',
    text: `GRAND CENTRAL KITCHEN\n123 Main St\n02/11/2026\nSubtotal 38.00\nTax 3.42\nTotal $41.42`,
    expected: { date: '2026-02-11', category: 'Business Meals', description: 'GRAND CENTRAL KITCHEN', amount: '41.42' }
  },
  {
    name: 'uber',
    text: `Uber\nTrip Help\nMar 5, 2026\nCharged to Visa $18.76`,
    expected: { date: '2026-03-05', category: 'Rideshare & Taxi', description: 'Uber', amount: '18.76' }
  },
  {
    name: 'adobe',
    text: `Adobe Creative Cloud\nInvoice Date 2026-01-09\nAmount Due $59.99`,
    expected: { date: '2026-01-09', category: 'Editing & Design', description: 'Adobe Creative Cloud', amount: '59.99' }
  },
  {
    name: 'hotel',
    text: `Marriott Marquis\n5 Mar 2026\nRoom Charge 289.00\nTax 31.79\nGrand Total 320.79`,
    expected: { date: '2026-03-05', category: 'Hotels & Lodging', description: 'Marriott Marquis', amount: '320.79' }
  },
  {
    name: 'charging',
    text: `TESLA SUPERCHARGER\nDate: 03-01-2026\nTotal USD 24.55`,
    expected: { date: '2026-03-01', category: 'EV Charging', description: 'TESLA SUPERCHARGER', amount: '24.55' }
  },
  {
    name: 'courtyard_timestamp',
    text: `COURTYARD BY MARRIOTT\nSEATTLE BELLEVUE\n11010 NE 8th ST\n4 Dec'25 7:33 PM\nCAESAR SALAD 14.00\nTOTAL 42.24`,
    expected: { date: '2025-12-04', category: 'Hotels & Lodging', description: 'COURTYARD BY MARRIOTT', amount: '42.24' }
  }
];

for (const sample of samples) {
  const result = parseReceiptText(sample.text, `${sample.name}.txt`);
  assert.strictEqual(result.date, sample.expected.date, `${sample.name} date mismatch`);
  assert.strictEqual(result.category, sample.expected.category, `${sample.name} category mismatch`);
  assert.strictEqual(result.description, sample.expected.description, `${sample.name} description mismatch`);
  assert.strictEqual(result.amount, sample.expected.amount, `${sample.name} amount mismatch`);
}

console.log(`Parser tests passed: ${samples.length}/${samples.length}`);
