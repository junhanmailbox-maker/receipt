(function () {
  const keywordMap = [
    { category: 'Flights', keywords: ['airlines', 'airline', 'delta', 'united', 'southwest', 'flight', 'boarding', 'airport', 'air'] },
    { category: 'Hotels & Lodging', keywords: ['hotel', 'inn', 'marriott', 'hilton', 'hyatt', 'lodging'] },
    { category: 'Rideshare & Taxi', keywords: ['uber', 'lyft', 'taxi', 'cab', 'rideshare', 'shuttle'] },
    { category: 'Gas & Parking', keywords: ['parking lot', 'parking', 'garage', 'shell', 'chevron', 'exxon', 'fuel'] },
    { category: 'Mileage & Tolls', keywords: ['toll', 'fastrak', 'mileage'] },
    { category: 'Wardrobe & Styling', keywords: ['zara', 'hm', 'styling', 'wardrobe', 'boutique', 'costume', 'garment'] },
    { category: 'Hair & Makeup', keywords: ['sephora', 'ulta', 'makeup', 'hair', 'beauty', 'cosmetic'] },
    { category: 'Studio & Rehearsal', keywords: ['rehearsal', 'practice room', 'recording studio', 'studio rental', 'studio space', 'studio'] },
    { category: 'Equipment & Gear', keywords: ['bhphotovideo', 'guitar center', 'camera', 'mic', 'microphone', 'equipment', 'gear', 'props'] },
    { category: 'Stage & Event Production', keywords: ['stage', 'lighting', 'production', 'venue', 'workshop space'] },
    { category: 'Photography', keywords: ['photo', 'photography', 'camera rental'] },
    { category: 'Videography', keywords: ['video', 'videography', 'film'] },
    { category: 'Editing & Design', keywords: ['adobe', 'figma', 'canva', 'design', 'editing', 'sound mix', 'mix mastering', 'mastering'] },
    { category: 'Creative Contractor', keywords: ['freelance', 'contractor', 'creative services'] },
    { category: 'Ads & Promotion', keywords: ['open market ads', 'market ads', 'ads', 'meta', 'facebook', 'instagram ads', 'google ads', 'promotion'] },
    { category: 'Influencer & PR', keywords: ['pr', 'public relations', 'influencer'] },
    { category: 'Events & Campaigns', keywords: ['event space', 'campaign', 'event', 'festival'] },
    { category: 'Software & SaaS', keywords: ['coach app', 'subscription', 'saas', 'software'] },
    { category: 'Cloud Storage & Workspace', keywords: ['google workspace', 'dropbox', 'icloud', 'drive', 'storage', 'workspace', 'domain'] },
    { category: 'AI Tools', keywords: ['openai', 'chatgpt', 'claude', 'midjourney', 'runway', 'transcribe'] },
    { category: 'Merch Production', keywords: ['print shop', 'apparel printing', 'merch', 'print', 'sign'] },
    { category: 'Packaging & Shipping', keywords: ['shipping', 'ups', 'fedex', 'usps', 'label', 'labels', 'packing'] },
    { category: 'Fan Event Supplies', keywords: ['gift shop', 'fan event', 'banner', 'giveaway'] },
    { category: 'Office Supplies', keywords: ['office supplies', 'office supply', 'staples', 'office depot', 'paper', 'printer', 'notebook', 'notebooks'] },
    { category: 'Professional Fees', keywords: ['tax helper cpa', 'cpa', 'legal', 'attorney', 'accounting', 'bookkeeping', 'consulting'] },
    { category: 'Insurance & Licenses', keywords: ['state filing', 'filing portal', 'insurance', 'license', 'permit'] },
    { category: 'Business Meals', keywords: ['cold brew', 'noodle', 'restaurant', 'cafe', 'coffee', 'brew', 'grocery', 'snacks', 'market', 'mart', 'grill', 'kitchen', 'bakery', 'meal'] },
    { category: 'Catering', keywords: ['catering', 'tray', 'banquet'] },
    { category: 'Vehicle Payment', keywords: ['lease', 'finance payment', 'vehicle payment'] },
    { category: 'Maintenance & Repair', keywords: ['repair', 'maintenance', 'tire'] },
    { category: 'Car Wash & Detailing', keywords: ['car wash', 'detailing'] },
    { category: 'EV Charging', keywords: ['supercharger', 'evgo', 'electrify america', 'charging'] }
  ];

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
    /\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)[\s,]+(\d{1,2})(?:st|nd|rd|th)?(?:[\s,']+)(\d{2,4})\b/gi,
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*)(?:[\s,']+)(\d{2,4})\b/gi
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

  const MERCHANT_LABEL_WORDS = 'receipt|invoice|thank you|order|visa|mastercard|amex|discover|approved|terminal|server|cashier|table|guest|change|subtotal|tax|tip|gratuity|total|balance|payment|card|account|auth|date|time';
  const MERCHANT_LABEL_LINE = new RegExp(`^(?:${MERCHANT_LABEL_WORDS})\\b\\s*(?:$|[^a-zA-Z\\s])`, 'i');

  function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function normalizeText(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/[_-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function containsKeyword(haystack, keyword) {
    const escaped = escapeRegex(String(keyword || '').toLowerCase()).replace(/\s+/g, '\\s+');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}(?=[^a-z0-9]|$)`, 'i');
    return pattern.test(haystack);
  }

  function keywordSpecificity(keyword) {
    const compact = keyword.replace(/\s+/g, '');
    const words = keyword.trim().split(/\s+/).filter(Boolean).length;
    return 4 + words * 3 + Math.min(compact.length, 12);
  }

  function scoreRule(text, rule, weight) {
    let score = 0;

    for (const keyword of rule.keywords) {
      if (containsKeyword(text, keyword)) {
        score += weight * keywordSpecificity(keyword);
      }
    }

    return score;
  }

  function inferCategory(input) {
    const description = typeof input === 'object' ? input.description || '' : '';
    const sourceName = typeof input === 'object' ? input.sourceName || '' : '';
    const rawText = typeof input === 'object' ? input.rawText || '' : String(input || '');

    const fields = [
      { text: normalizeText(description), weight: 8 },
      { text: normalizeText(sourceName), weight: 4 },
      { text: normalizeText(rawText), weight: 1 }
    ].filter((field) => field.text);

    let bestCategory = 'Uncategorized';
    let bestScore = 0;

    for (const rule of keywordMap) {
      let score = 0;

      for (const field of fields) {
        score += scoreRule(field.text, rule, field.weight);
      }

      if (score > bestScore) {
        bestScore = score;
        bestCategory = rule.category;
      }
    }

    return bestScore > 0 ? bestCategory : 'Uncategorized';
  }

  function cleanText(text) {
    return String(text || '')
      .replace(/\r/g, '\n')
      .replace(/[|]+/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function lines(text) {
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
      .replace(/[’‘`]/g, "'")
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

  function dateContextScore(line) {
    return (/date|dated|issued|check|stay|arrival|departure|txn|transaction|posted/i.test(line) ? 8 : 0)
      + (/time/i.test(line) ? -1 : 0)
      + (/thank you|subtotal|tax|total/i.test(line) ? -2 : 0);
  }

  function extractDateCandidates(text) {
    const candidates = [];
    const contentLines = lines(text);

    contentLines.forEach((line, index) => {
      DATE_PATTERNS.forEach((pattern) => {
        pattern.lastIndex = 0;
        for (const match of line.matchAll(pattern)) {
          const value = normalizeDate(match[0].replace(/\b(?:at\s+)?\d{1,2}:\d{2}\s*[APM]{1,2}\b/gi, '').trim());
          if (!value) continue;
          candidates.push({
            value,
            score: dateContextScore(line)
              + Math.max(0, 6 - index * 0.2)
              + (/\d{4}/.test(match[0]) ? 2 : 1)
              + (/[A-Za-z]{3,}/.test(match[0]) ? 2 : 0)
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

  function findLabeledAmount(contentLines, pattern) {
    for (const line of contentLines) {
      if (!pattern.test(line)) continue;
      const value = extractLineAmount(line);
      if (value) return Number(value);
    }
    return null;
  }

  function reconcileStructuredAmount(contentLines) {
    const subtotal = findLabeledAmount(contentLines, /subtotal/i);
    if (subtotal == null) return null;

    const extras = [];
    const discount = findLabeledAmount(contentLines, /discount/i);
    const tax = findLabeledAmount(contentLines, /tax/i);
    const tip = findLabeledAmount(contentLines, /tip|gratuity/i);
    const serviceFee = findLabeledAmount(contentLines, /service\s*fee/i);

    if (discount != null) extras.push(-Math.abs(discount));
    if (tax != null) extras.push(Math.abs(tax));
    if (tip != null) extras.push(Math.abs(tip));
    if (serviceFee != null) extras.push(Math.abs(serviceFee));
    if (!extras.length) return null;

    const total = Math.abs(subtotal) + extras.reduce((sum, item) => sum + item, 0);
    return {
      value: total.toFixed(2),
      score: 8 + (1 + extras.length) * 3,
      raw: '[structured-total]'
    };
  }

  function extractAmount(text) {
    const contentLines = lines(text);
    const candidates = [];
    const structured = reconcileStructuredAmount(contentLines);

    if (structured) candidates.push(structured);

    contentLines.forEach((line) => {
      const value = extractLineAmount(line);
      if (!value) return;

      const score = TOTAL_HINTS.reduce((acc, hint) => acc + (hint.test(line) ? 10 : 0), 0)
        + (/amount\s*due|balance\s*due|grand\s*total|total\s*(?:tender|due|charged?)/i.test(line) ? 6 : 0)
        + (/project item|service charge item|business supply|misc line item/i.test(line) ? -10 : 0)
        + (/tax/i.test(line) ? -3 : 0)
        + (/subtotal/i.test(line) ? -4 : 0)
        + (/tip|gratuity/i.test(line) ? -2 : 0)
        + (/\bchange\b/i.test(line) ? -3 : 0);

      candidates.push({ value, score, raw: line });
    });

    if (!candidates.length) return '';
    candidates.sort((a, b) => b.score - a.score || Number(b.value) - Number(a.value));
    return candidates[0].value;
  }

  function looksLikeMerchant(line) {
    if (!line) return false;
    if (line.length < 2) return false;
    if (MERCHANT_LABEL_LINE.test(line)) return false;
    if (/^\d+$/.test(line)) return false;
    if (/^[#*\-=_]+$/.test(line)) return false;
    return true;
  }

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

  function normalizeMerchantName(line) {
    return String(line || '')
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

  function parseReceiptText(text, sourceName) {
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
      sourceName: sourceName || ''
    };
  }

  window.AcornReceiptParser = {
    cleanText,
    extractAmount,
    extractDate,
    extractDescription,
    inferCategory,
    normalizeDate,
    parseReceiptText
  };
})();
