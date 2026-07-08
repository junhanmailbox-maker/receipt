const sharp = require('sharp');

// Compressed thumbnail for the Excel "Receipt Image" column.
// Small on purpose (keeps the .xlsx light): ~300px wide JPEG at modest quality.
const THUMB_WIDTH = Number(process.env.THUMB_WIDTH) || 300;
const THUMB_QUALITY = Number(process.env.THUMB_QUALITY) || 60;

// Returns a data URL string ("data:image/jpeg;base64,...") or null on failure.
async function makeThumbnailDataUrl(filePath) {
  try {
    const buffer = await sharp(filePath, { limitInputPixels: 100000000 })
      .rotate() // honor EXIF orientation
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .jpeg({ quality: THUMB_QUALITY })
      .toBuffer();
    return `data:image/jpeg;base64,${buffer.toString('base64')}`;
  } catch {
    // Non-image or unreadable file → no thumbnail (row still exports as text).
    return null;
  }
}

module.exports = { makeThumbnailDataUrl };
