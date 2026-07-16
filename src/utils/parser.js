const { inferCategory } = require('./categories');

const MONTHS = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12
};

const DATE_PATTERNS = [
  /\b(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})\b/g,
  /\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/g,
  /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)[\s,]+(\d{1,2})(?:st|nd|rd|th)?(?:[\s,'’]+)(\d{2,4})\b/gi,
  /\b(\d{1,2})(?:st|nd|rd|th)?\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)(?:[\s,'’]+)(\d{2,4})\b/gi
];

const TOTAL_HINTS = [
  /grand\s*total/i,
  /amount\s*due/i,
  /\btotal\b/i,
  /total\s*usd/i,
  /balance\s*due/i,
  /net\s*amount/i,
  /charged/i,
  /debit/i,
  /credit/i
];

function cleanText(text = '') {
  return text
    .replace(/\r/g, '\n')
    .replace(/[|]+/g, ' ')
    .replace(/[ 	]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function lines(text = '') {
  return cleanText(text)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function normalizeYear(year) {
  const numeric = Number.parseInt(year, 10);
  if (!Number.isFinite(numeric)) return null;
  if (String(year).length === 2) {
    return numeric <= 69 ? 2000 + numeric : 1900 + numeric;
  }
  return numeric;
}

function monthNumber(token) {
  return MONTHS[String(token || '').toLowerCase()] || null;
}

function isValidDateParts(year, month, day) {
  if (!year || !month || !day) return false;
  const guess = new Date(Date.UTC(year, month - 1, day));
  return guess.getUTCFullYear() === year
    && guess.getUTCMonth() === month - 1
    && guess.getUTCDate() === day;
}

function toIsoDate(year, month, day) {
  if (!isValidDateParts(year, month, day)) return '';
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function normalizeDate(raw) {
  if (!raw) return '';
  const cleaned = String(raw)
    .replace(/[’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  let match = cleaned.match(/^(\d{4})[\/.-](\d{1,2})[\/.-](\d{1,2})$/);
  if (match) {
    return toIsoDate(Number(match[1]), Number(match[2]), Number(match[3]));
  }

  match = cleaned.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = normalizeYear(match[3]);
    const monthFirst = toIsoDate(year, first, second);
    if (monthFirst) return monthFirst;
    return toIsoDate(year, second, first);
  }

  match = cleaned.match(/^((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s|,|')+(\d{2,4})$/i);
  if (match) {
    return toIsoDate(normalizeYear(match[3]), monthNumber(match[1]), Number(match[2]));
  }

  match = cleaned.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)(?:\s|,|')+(\d{2,4})$/i);
  if (match) {
    return toIsoDate(normalizeYear(match[3]), monthNumber(match[2]), Number(match[1]));
  }

  const guess = new Date(cleaned.replace(/(\d{1,2})[.](\d{1,2})[.](\d{2,4})/, '$1/$2/$3'));
  if (!Number.isNaN(guess.getTime())) {
    return guess.toISOString().slice(0, 10);
  }
  return '';
}

function dateContextScore(line = '') {
  return (/date|dated|issued|check|stay|arrival|departure|txn|transaction|posted/i.test(line) ? 8 : 0)
    + (/time/i.test(line) ? -1 : 0)
    + (/thank you|subtotal|tax|total/i.test(line) ? -2 : 0);
}

function extractDateCandidates(text) {
  const candidates = [];
  const ls = lines(text);

  ls.forEach((line, index) => {
    DATE_PATTERNS.forEach((pattern) => {
      pattern.lastIndex = 0;
      for (const match of line.matchAll(pattern)) {
        const value = normalizeDate(match[0].replace(/\b(?:at\s+)?\d{1,2}:\d{2}\s*[APMH]{1,2}\b/gi, '').trim());
        if (!value) continue;
        candidates.push({
          value,
          score: dateContextScore(line)
            + Math.max(0, 6 - index * 0.2)
            + (/\d{4}/.test(match[0]) ? 2 : 1)
            + (/[A-Za-z]{3,}/.test(match[0]) ? 2 : 0),
          raw: match[0]
        });
      }
    });
  });

  return candidates;
}

function extractDate(text) {
  const candidates = extractDateCandidates(text);
  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].value;
}

function parseCurrency(value) {
  if (!value) return null;
  const cleaned = value.replace(/[^\d.,-]/g, '');
  if (!cleaned) return null;
  // Receipts here use US formatting, so commas are thousands separators — strip them.
  const normalized = cleaned.replace(/,/g, '');
  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) ? num.toFixed(2) : null;
}

function extractAmount(text) {
  const ls = lines(text);
  const candidates = [];

  ls.forEach((line, index) => {
    const moneyMatches = [...line.matchAll(/([$€£]?\s?\d+[\d,]*\.\d{2})/g)];
    if (!moneyMatches.length) return;
    // No positional preference: on real receipts the grand total sits at the
    // BOTTOM, so an early-line bias wrongly favours the first line item. When
    // OCR mangles the "total" keyword (e.g. "Total" -> "Tota]") the keyword
    // bonus is lost, and we fall back to the largest surviving money value
    // (candidates are tie-broken by value below), which is almost always the
    // real total on a receipt.
    const score = TOTAL_HINTS.reduce((acc, hint) => acc + (hint.test(line) ? 10 : 0), 0)
      // Policy: record the amount actually PAID, tip included. The final-charge
      // line ("amount due", "grand total", "total tender/due/charged") is
      // preferred over a pre-tip "total"; when two total-labelled lines survive
      // (e.g. "Total 33.22" vs "Total Tender 36.54") the larger value wins via
      // the value tie-break below, which is the tip-inclusive charge.
      + (/amount\s*due|balance\s*due|grand\s*total|total\s*(?:tender|due|charged?)/i.test(line) ? 6 : 0)
      + (/tax/i.test(line) ? -3 : 0)
      + (/subtotal/i.test(line) ? -4 : 0)
      + (/tip|gratuity/i.test(line) ? -2 : 0)
      + (/\bchange\b/i.test(line) ? -3 : 0); // money returned to the customer, never the expense

    for (const match of moneyMatches) {
      const value = parseCurrency(match[1]);
      if (value) candidates.push({ value, score, raw: line });
    }
  });

  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score || Number(b.value) - Number(a.value));
  return candidates[0].value;
}

// These words head a *label/amount* line ("Receipt #: ...", "Tax 17.94",
// "VISA **** 2542"), not a business name. We only reject when the keyword is
// used as a label — i.e. followed by end-of-line or a non-letter (digit, #,
// :, *, $). A keyword followed by another WORD is a real merchant name
// ("Tax Helper CPA", "Receipt Test Store", "Order Up Kitchen") and is kept.
const MERCHANT_LABEL_WORDS = 'receipt|invoice|thank you|order|visa|mastercard|amex|discover|approved|terminal|server|cashier|table|guest|change|subtotal|tax|tip|gratuity|total|balance|payment|card|account|auth|date|time';
const MERCHANT_LABEL_LINE = new RegExp(`^(?:${MERCHANT_LABEL_WORDS})\\b\\s*(?:$|[^a-zA-Z\\s])`, 'i');

function looksLikeMerchant(line) {
  if (!line) return false;
  if (line.length < 2) return false;
  if (MERCHANT_LABEL_LINE.test(line)) return false;
  if (/^\d+$/.test(line)) return false;
  if (/^[#*\-=_]+$/.test(line)) return false;
  return true;
}

// How much a header line reads like a real business name rather than an
// address, a phone number, or OCR noise from a logo/background. Used to pick
// the merchant among the top lines instead of blindly taking the first line
// that passes looksLikeMerchant — on real photos the first line is often a
// mangled logo/tagline while the real name sits a line or two below.
function merchantNameScore(line, index) {
  const letters = (line.match(/[a-zA-Z]/g) || []).length;
  const digits = (line.match(/\d/g) || []).length;
  const alphaRatio = letters / Math.max(line.length, 1);
  const words = line.split(/\s+/).filter(Boolean);
  // short tokens that aren't plain words (e.g. "=", "8", "x0") read as noise
  const junkTokens = words.filter((w) => w.length <= 2 && /[^a-zA-Z]/.test(w)).length;
  return alphaRatio * 6          // mostly-letters looks like a name
    - digits * 1.5               // digits => address / phone / zip / amount
    - junkTokens * 0.6           // stray OCR fragments
    - (/[=_|~]/.test(line) ? 1 : 0) // separator / background artefacts
    - index * 0.8;               // mild preference for lines near the top
}

function extractDescription(text) {
  const all = lines(text);
  // Only the header region can hold the merchant; item lines further down
  // must never win.
  const candidates = all.slice(0, 6)
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => looksLikeMerchant(line));
  if (!candidates.length) {
    const fallback = all.find(looksLikeMerchant) || 'Receipt';
    return fallback.slice(0, 120);
  }
  candidates.sort((a, b) => merchantNameScore(b.line, b.index) - merchantNameScore(a.line, a.index));
  return candidates[0].line.slice(0, 120);
}

function parseReceiptText(text, sourceName = '') {
  const cleaned = cleanText(text);
  const date = extractDate(cleaned);
  const amount = extractAmount(cleaned);
  const description = extractDescription(cleaned || sourceName);
  const category = inferCategory(`${sourceName}\n${cleaned}\n${description}`);

  return {
    date: date || '',
    category,
    description,
    amount: amount || '',
    rawText: cleaned,
    sourceName
  };
}

module.exports = {
  parseReceiptText,
  cleanText,
  extractDate,
  extractAmount,
  extractDescription,
  normalizeDate
};
