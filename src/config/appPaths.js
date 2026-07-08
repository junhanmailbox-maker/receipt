const fs = require('fs');
const os = require('os');
const path = require('path');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

function getProjectRoot() {
  return path.resolve(__dirname, '..', '..');
}

function getResourceCandidates(relativePath) {
  const candidates = [
    path.join(process.cwd(), relativePath),
    path.join(getProjectRoot(), relativePath)
  ];

  if (process.resourcesPath) {
    candidates.push(path.join(process.resourcesPath, relativePath));
  }

  return candidates;
}

function resolveExistingPath(relativePath) {
  const match = getResourceCandidates(relativePath).find((candidate) => fs.existsSync(candidate));
  return match || getResourceCandidates(relativePath)[0];
}

function getTessdataPath() {
  return resolveExistingPath('tessdata');
}

function getUploadTempPath() {
  return ensureDir(path.join(os.tmpdir(), 'acorn-ledger', 'uploads'));
}

function getTesseractCachePath() {
  return ensureDir(path.join(os.tmpdir(), 'acorn-ledger', 'tesseract-cache'));
}

module.exports = {
  ensureDir,
  getProjectRoot,
  getTessdataPath,
  getUploadTempPath,
  getTesseractCachePath
};
