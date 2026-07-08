const XLSX = require('xlsx');
const businessPurposes = require('../data/business-purposes.json');

// Fall back to the category's default sentence when a row has no explicit
// Business Purpose (e.g. rows created before this feature, or left blank).
function defaultBusinessPurpose(category) {
  return businessPurposes[category] || businessPurposes.Uncategorized || '';
}

function buildWorkbook(rows) {
  // Key insertion order = column order in the sheet, so this yields:
  // Count | Date | Category | Description | Business Purpose | Amount
  const exportRows = rows.map((row, index) => ({
    Count: index + 1,
    Date: row.date || '',
    Category: row.category || '',
    Description: row.description || '',
    'Business Purpose': row.businessPurpose || defaultBusinessPurpose(row.category),
    Amount: row.amount || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Receipts');
  return workbook;
}

function workbookBuffer(rows) {
  const workbook = buildWorkbook(rows);
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = { workbookBuffer };
