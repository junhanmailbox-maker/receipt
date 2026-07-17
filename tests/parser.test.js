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
  },
  {
    name: 'comma_decimal_total',
    text: `LAX PARKING LOT C\nTransaction Date: 2026-01-29\nProject item A $ 177.42\nSUBTOTAL 521.82\nDISCOUNT - 26.09\nTax 9.5% 46.87\nService Fee 1.25\nGRAND TOTAL 543,85`,
    expected: { date: '2026-01-29', category: 'Gas & Parking', description: 'LAX PARKING LOT C', amount: '543.85' }
  },
  {
    name: 'structured_amount_override',
    text: `DOWNTOWN HOTEL\nTransaction Date: 08 Feb 2026\nProject item A $ 39.45\nSUBTOTAL 116.04\nDISCOUNT - 17.41\nTax 9.5% 7.85\nService Fee 2.99\nBALANCE DUE 169.47`,
    expected: { date: '2026-02-08', category: 'Hotels & Lodging', description: 'DOWNTOWN HOTEL', amount: '109.47' }
  },
  {
    name: 'explicit_total_beats_near_structured',
    text: `ONLINE SELLER PACKING\nTransaction Date: 09 May 2026\nProject item A $ 68.73\nSUBTOTAL 202.14\nDISCOUNT = 20.21\nTax 9.5% 16.29\nTip / Gratuity 21.83\nService Fee 24899]\nBALANCE DUE 223.04`,
    expected: { date: '2026-05-09', category: 'Packaging & Shipping', description: 'ONLINE SELLER PACKING', amount: '223.04' }
  },
  {
    name: 'merchant_punctuation',
    text: `YOGA COACH. APP\nTransaction Date: 2026-04-15\nTOTAL 864.70`,
    expected: { date: '2026-04-15', category: 'Software & SaaS', description: 'YOGA COACH APP', amount: '864.70' }
  },
  {
    name: 'restaurant_boundary',
    text: `THE FAKE RESTAURANT\nProject item A 10.00\nNOT VALID FOR PURCHASE OR REIMBURSEMENT\nTOTAL 10.00`,
    expected: { date: '', category: 'Business Meals', description: 'THE FAKE RESTAURANT', amount: '10.00' }
  },
  {
    name: 'card_digits_not_gas',
    text: `RECEIPT TEST STORE\nTransaction Date: 2026-06-07\nVISA **** 7651\nBALANCE DUE 667.80`,
    expected: { date: '2026-06-07', category: 'Uncategorized', description: 'RECEIPT TEST STORE', amount: '667.80' }
  },
  {
    name: 'bank_fee_stays_uncategorized',
    text: `BANK SERVICE FEE\nTransaction Date: 2026-05-30\nAMOUNT DUE 117.16`,
    expected: { date: '2026-05-30', category: 'Uncategorized', description: 'BANK SERVICE FEE', amount: '117.16' }
  },
  {
    name: 'rideshare_keyword',
    text: `SUNSET RIDESHARE\nTransaction Date: 2026-01-31\nTOTAL 876.40`,
    expected: { date: '2026-01-31', category: 'Rideshare & Taxi', description: 'SUNSET RIDESHARE', amount: '876.40' }
  },
  {
    name: 'cloud_keyword',
    text: `CLOUD STORAGE PRO\nTransaction Date: 2026-02-13\nGRAND TOTAL 402.63`,
    expected: { date: '2026-02-13', category: 'Cloud Storage & Workspace', description: 'CLOUD STORAGE PRO', amount: '402.63' }
  },
  {
    name: 'ai_keyword',
    text: `AI TRANSCRIBE PLUS\nTransaction Date: 2026-02-26\nTOTAL 112.67`,
    expected: { date: '2026-02-26', category: 'AI Tools', description: 'AI TRANSCRIBE PLUS', amount: '112.67' }
  },
  {
    name: 'noodle_house_keyword',
    text: `K-TOWN NOODLE HOUSE\nTransaction Date: 2026-01-22\nBALANCE DUE 889.20`,
    expected: { date: '2026-01-22', category: 'Business Meals', description: 'K-TOWN NOODLE HOUSE', amount: '889.20' }
  },
  {
    name: 'air_keyword',
    text: `SKYLINE AIR\nTransaction Date: 2026-02-10\nTOTAL 51.39`,
    expected: { date: '2026-02-10', category: 'Flights', description: 'SKYLINE AIR', amount: '51.39' }
  },
  {
    name: 'cpa_keyword',
    text: `TAX HELPER CPA\nTransaction Date: 2026-03-03\nAMOUNT DUE 371.05`,
    expected: { date: '2026-03-03', category: 'Professional Fees', description: 'TAX HELPER CPA', amount: '371.05' }
  },
  {
    name: 'print_shop_priority',
    text: `STUDIO CITY PRINT SHOP\nTransaction Date: 2026-03-05\nTOTAL PAID 182.21`,
    expected: { date: '2026-03-05', category: 'Merch Production', description: 'STUDIO CITY PRINT SHOP', amount: '182.21' }
  },
  {
    name: 'workshop_space_keyword',
    text: `CLIENT WORKSHOP SPACE\nTransaction Date: 2026-05-09\nTOTAL PAID 661.62`,
    expected: { date: '2026-05-09', category: 'Stage & Event Production', description: 'CLIENT WORKSHOP SPACE', amount: '661.62' }
  },
  {
    name: 'filing_portal_keyword',
    text: `STATE FILING PORTAL\nTransaction Date: 2026-05-30\nGRAND TOTAL 781.75`,
    expected: { date: '2026-05-30', category: 'Insurance & Licenses', description: 'STATE FILING PORTAL', amount: '781.75' }
  },
  {
    name: 'gift_shop_keyword',
    text: `TEAM GIFT SHOP\nTransaction Date: 2026-06-06\nTOTAL PAID 1,013.45`,
    expected: { date: '2026-06-06', category: 'Fan Event Supplies', description: 'TEAM GIFT SHOP', amount: '1013.45' }
  },
  {
    name: 'ads_beats_market',
    text: `OPEN MARKET ADS\nTransaction Date: 2026-03-17\nTOTAL 851.63`,
    expected: { date: '2026-03-17', category: 'Ads & Promotion', description: 'OPEN MARKET ADS', amount: '851.63' }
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
