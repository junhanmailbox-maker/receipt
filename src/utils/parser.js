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
    .replace(/[ \t]+/g, ' ')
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

  let cleaned = String(value)
    .replace(/[^\d.,\s-]/g, '')
    .trim();
  if (!cleaned) return null;

  cleaned = cleaned.replace(/\s+/g, ' ');
  if (/^-?\d+\s+\d{2}$/.test(cleaned) && !/[.,]/.test(cleaned)) {
    cleaned = cleaned.replace(/\s+/, '.');
  } else {
    cleaned = cleaned.replace(/\s+/g, '');
  }

  if (!/[.,]/.test(cleaned)) return null;

  let normalized = cleaned;
  if (normalized.includes('.') && normalized.includes(',')) {
    if (normalized.lastIndexOf('.') > normalized.lastIndexOf(',')) {
      normalized = normalized.replace(/,/g, '');
    } else {
      normalized = normalized.replace(/\./g, '').replace(/,/g, '.');
    }
  } else if (normalized.includes(',')) {
    if (/^-?\d+(?:,\d{2})$/.test(normalized)) {
      normalized = normalized.replace(/,/g, '.');
    } else {
      normalized = normalized.replace(/,/g, '');
    }
  }

  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) ? num.toFixed(2) : null;
}

function extractLineAmount(line) {
  if (!line) return null;

  const withoutRates = line.replace(/\b\d+(?:\.\d+)?%\b/g, ' ');
  const matches = [...withoutRates.matchAll(/-?\$?\s*\d{1,3}(?:[ ,]\d{3})*(?:[., ]\d{2})|-?\$?\s*\d+(?:[., ]\d{2})/g)];
  if (!matches.length) return null;

  for (let index = matches.length - 1; index >= 0; index -= 1) {
    const value = parseCurrency(matches[index][0]);
    if (value) return value;
  }

  return null;
}

function findLabeledAmount(ls, pattern) {
  for (const line of ls) {
    if (!pattern.test(line)) continue;
    const value = extractLineAmount(line);
    if (value) return Number(value);
  }
  return null;
}

function reconcileStructuredAmount(ls) {
  const subtotal = findLabeledAmount(ls, /subtotal/i);
  if (subtotal == null) return null;

  const extras = [];
  const discount = findLabeledAmount(ls, /discount/i);
  const tax = findLabeledAmount(ls, /tax/i);
  const tip = findLabeledAmount(ls, /tip|gratuity/i);
  const serviceFee = findLabeledAmount(ls, /service\s*fee/i);

  if (discount != null) extras.push(-Math.abs(discount));
  if (tax != null) extras.push(Math.abs(tax));
  if (tip != null) extras.push(Math.abs(tip));
  if (serviceFee != null) extras.push(Math.abs(serviceFee));
  if (!extras.length) return null;

  const total = Math.abs(subtotal) + extras.reduce((sum, item) => sum + item, 0);
  return {
    value: total.toFixed(2),
    score: 8 + (1 + extras.length) * 3,
    componentCount: 1 + extras.length,
    raw: '[structured-total]'
  };
}

function extractAmount(text) {
  const ls = lines(text);
  const candidates = [];
  const structured = reconcileStructuredAmount(ls);

  if (structured) candidates.push(structured);

  ls.forEach((line) => {
    const value = extractLineAmount(line);
    if (!value) return;

    // No positional preference: on real receipts the grand total sits at the
    // bottom, so an early-line bias wrongly favours the first line item.
    const score = TOTAL_HINTS.reduce((acc, hint) => acc + (hint.test(line) ? 10 : 0), 0)
      + (/amount\s*due|balance\s*due|grand\s*total|total\s*(?:tender|due|charged?)/i.test(line) ? 6 : 0)
      + (/project item|service charge item|business supply|misc line item/i.test(line) ? -10 : 0)
      + (/tax/i.test(line) ? -3 : 0)
      + (/subtotal/i.test(line) ? -4 : 0)
      + (/tip|gratuity/i.test(line) ? -2 : 0)
      + (/\bchange\b/i.test(line) ? -3 : 0);

    candidates.push({ value, score, raw: line });
  });

  if (structured) {
    const explicitTotal = candidates
      .filter((candidate) => candidate.raw !== '[structured-total]' && candidate.score >= 10)
      .sort((a, b) => b.score - a.score || Number(b.value) - Number(a.value))[0];

    if (explicitTotal) {
      const delta = Math.abs(Number(structured.value) - Number(explicitTotal.value));
      if (delta <= 5) {
        structured.score = explicitTotal.score - 1;
      }
    }
  }

  if (!candidates.length) return '';
  candidates.sort((a, b) => b.score - a.score || Number(b.value) - Number(a.value));
  return candidates[0].value;
}

// These words head a label/amount line ("Receipt #: ...", "Tax 17.94",
// "VISA **** 2542"), not a business name. We only reject when the keyword is
// used as a label, i.e. followed by end-of-line or a non-letter.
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

// Prefer a clean alpha-heavy header line over addresses, phone numbers, or
// OCR fragments when choosing the merchant name.
function merchantNameScore(line, index) {
  const letters = (line.match(/[a-zA-Z]/g) || []).length;
  const digits = (line.match(/\d/g) || []).length;
  const alphaRatio = letters / Math.max(line.length, 1);
  const words = line.split(/\s+/).filter(Boolean);
  const junkTokens = words.filter((word) => word.length <= 2 && /[^a-zA-Z]/.test(word)).length;

  return alphaRatio * 6
    - digits * 1.5
    - junkTokens * 0.6
    - (/[=_|~]/.test(line) ? 1 : 0)
    - index * 0.8;
}

function normalizeMerchantName(line = '') {
  return String(line)
    .replace(/([a-zA-Z])\s*[.:;,]+\s*(?=[a-zA-Z])/g, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractDescription(text) {
  const all = lines(text);
  const candidates = all.slice(0, 6)
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => looksLikeMerchant(line));

  if (!candidates.length) {
    const fallback = all.find(looksLikeMerchant) || 'Receipt';
    return normalizeMerchantName(fallback).slice(0, 120);
  }

  candidates.sort((a, b) => merchantNameScore(b.line, b.index) - merchantNameScore(a.line, a.index));
  return normalizeMerchantName(candidates[0].line).slice(0, 120);
}

function parseReceiptText(text, sourceName = '') {
  const cleaned = cleanText(text);
  const date = extractDate(cleaned);
  const amount = extractAmount(cleaned);
  const description = extractDescription(cleaned || sourceName);
  const category = inferCategory({ sourceName, rawText: cleaned, description });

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
