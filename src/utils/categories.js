const categories = require('../data/category-list.json');

const keywordMap = [
  { category: 'Flights', keywords: ['airlines', 'delta', 'united', 'southwest', 'flight', 'boarding', 'airport'] },
  { category: 'Hotels & Lodging', keywords: ['hotel', 'inn', 'marriott', 'hilton', 'hyatt', 'lodging'] },
  { category: 'Rideshare & Taxi', keywords: ['uber', 'lyft', 'taxi', 'cab'] },
  { category: 'Gas & Parking', keywords: ['shell', 'chevron', '76', 'exxon', 'parking', 'garage', 'fuel'] },
  { category: 'Mileage & Tolls', keywords: ['toll', 'fastrak', 'mileage'] },
  { category: 'Wardrobe & Styling', keywords: ['zara', 'hm', 'styling', 'wardrobe', 'boutique', 'costume', 'garment'] },
  { category: 'Hair & Makeup', keywords: ['sephora', 'ulta', 'makeup', 'hair', 'beauty', 'cosmetic'] },
  { category: 'Studio & Rehearsal', keywords: ['studio', 'rehearsal', 'practice room'] },
  { category: 'Equipment & Gear', keywords: ['bhphotovideo', 'guitar center', 'camera', 'mic', 'equipment', 'gear'] },
  { category: 'Stage & Event Production', keywords: ['stage', 'lighting', 'production', 'venue'] },
  { category: 'Photography', keywords: ['photo', 'photography', 'camera rental'] },
  { category: 'Videography', keywords: ['video', 'videography', 'film'] },
  { category: 'Editing & Design', keywords: ['adobe', 'figma', 'canva', 'design', 'editing'] },
  { category: 'Creative Contractor', keywords: ['freelance', 'contractor', 'creative services'] },
  { category: 'Ads & Promotion', keywords: ['ads', 'meta', 'facebook', 'instagram ads', 'google ads', 'promotion'] },
  { category: 'Influencer & PR', keywords: ['pr', 'public relations', 'influencer'] },
  { category: 'Events & Campaigns', keywords: ['campaign', 'event', 'festival'] },
  { category: 'Software & SaaS', keywords: ['subscription', 'saas', 'software'] },
  { category: 'Cloud Storage & Workspace', keywords: ['google workspace', 'dropbox', 'icloud', 'drive'] },
  { category: 'AI Tools', keywords: ['openai', 'chatgpt', 'claude', 'midjourney', 'runway'] },
  { category: 'Merch Production', keywords: ['merch', 'print', 'apparel printing'] },
  { category: 'Packaging & Shipping', keywords: ['shipping', 'ups', 'fedex', 'usps', 'label'] },
  { category: 'Fan Event Supplies', keywords: ['fan event', 'banner', 'giveaway'] },
  { category: 'Office Supplies', keywords: ['staples', 'office depot', 'paper', 'printer'] },
  { category: 'Professional Fees', keywords: ['legal', 'attorney', 'accounting', 'bookkeeping', 'consulting'] },
  { category: 'Insurance & Licenses', keywords: ['insurance', 'license', 'permit'] },
  { category: 'Business Meals', keywords: ['restaurant', 'cafe', 'coffee', 'grill', 'kitchen', 'bakery', 'meal'] },
  { category: 'Catering', keywords: ['catering', 'tray', 'banquet'] },
  { category: 'Vehicle Payment', keywords: ['lease', 'finance payment', 'vehicle payment'] },
  { category: 'Maintenance & Repair', keywords: ['repair', 'service', 'maintenance', 'tire'] },
  { category: 'Car Wash & Detailing', keywords: ['car wash', 'detailing'] },
  { category: 'EV Charging', keywords: ['supercharger', 'evgo', 'electrify america', 'charging'] }
];

function inferCategory(text = '') {
  const haystack = text.toLowerCase();
  for (const rule of keywordMap) {
    if (rule.keywords.some((keyword) => haystack.includes(keyword))) {
      return rule.category;
    }
  }
  return 'Uncategorized';
}

module.exports = { categories, inferCategory };
