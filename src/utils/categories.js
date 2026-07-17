const categories = require('../data/category-list.json');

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

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(value = '') {
  return String(value)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function containsKeyword(haystack, keyword) {
  const escaped = escapeRegex(keyword.toLowerCase()).replace(/\s+/g, '\\s+');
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

function inferCategory(input = '') {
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

module.exports = { categories, inferCategory };
