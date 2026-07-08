const XLSX = require('xlsx');
const ExcelJS = require('exceljs');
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

// --- Thumbnail export (ExcelJS) ---------------------------------------------
// Same columns as the text export, plus a "Receipt Image" column with each
// row's compressed thumbnail floated into the cell. Kept separate from the
// SheetJS path above so the plain text export is never affected.
const THUMB_COL_WIDTH = 22;   // Excel column-width units (~154px)
const THUMB_ROW_HEIGHT = 78;  // points (~104px) — fits the image box
const THUMB_PX = 96;          // rendered image size in the cell

async function workbookWithThumbnailsBuffer(rows) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Receipts');

  ws.columns = [
    { header: 'Count', key: 'count', width: 8 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Description', key: 'description', width: 30 },
    { header: 'Business Purpose', key: 'businessPurpose', width: 48 },
    { header: 'Amount', key: 'amount', width: 12 },
    { header: 'Receipt Image', key: 'receiptImage', width: THUMB_COL_WIDTH }
  ];
  ws.getRow(1).font = { bold: true };

  rows.forEach((row, index) => {
    ws.addRow({
      count: index + 1,
      date: row.date || '',
      category: row.category || '',
      description: row.description || '',
      businessPurpose: row.businessPurpose || defaultBusinessPurpose(row.category),
      amount: row.amount || ''
    });

    const dataUrl = typeof row.thumbnail === 'string' ? row.thumbnail : '';
    const match = dataUrl.match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
    if (!match) return;

    const extension = /png/i.test(match[1]) ? 'png' : 'jpeg';
    const imageId = wb.addImage({ buffer: Buffer.from(match[2], 'base64'), extension });
    ws.getRow(index + 2).height = THUMB_ROW_HEIGHT; // +2: header row (1) + 1-based
    // Float the image over the "Receipt Image" cell (col index 6, row index+1; 0-based).
    ws.addImage(imageId, {
      tl: { col: 6.1, row: index + 1.1 },
      ext: { width: THUMB_PX, height: THUMB_PX }
    });
  });

  return wb.xlsx.writeBuffer();
}

module.exports = { workbookBuffer, workbookWithThumbnailsBuffer };
