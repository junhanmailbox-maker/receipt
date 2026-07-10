// Acorn Ledger — profession/character presets (Phase 2-2).
// Character-first onboarding: one card = one profession preset + one character.
// priorityCategories use ONLY existing category names (from category-list.json);
// they reorder (never lock) the category dropdown. Exposed as globals.
window.AcornPresetVersion = 1;
window.AcornPresets = [
  {
    id: 'artist', label: 'Artist / Musician', characterId: 'artist',
    image: '/assets/characters/artist.png', defaultCharacterName: 'Melody',
    priorityCategories: ['Wardrobe & Styling', 'Hair & Makeup', 'Studio & Rehearsal', 'Stage & Event Production', 'Equipment & Gear']
  },
  {
    id: 'creator', label: 'Content Creator', characterId: 'creator',
    image: '/assets/characters/creator.png', defaultCharacterName: 'Pixel',
    priorityCategories: ['Editing & Design', 'Videography', 'Photography', 'Software & SaaS', 'AI Tools', 'Ads & Promotion']
  },
  {
    id: 'designer', label: 'Designer / Freelancer', characterId: 'designer',
    image: '/assets/characters/designer.png', defaultCharacterName: 'Nib',
    priorityCategories: ['Editing & Design', 'Software & SaaS', 'AI Tools', 'Creative Contractor', 'Office Supplies', 'Professional Fees']
  },
  {
    id: 'photographer', label: 'Photographer / Videographer', characterId: 'photographer',
    image: '/assets/characters/photographer.png', defaultCharacterName: 'Flash',
    priorityCategories: ['Photography', 'Videography', 'Equipment & Gear', 'Editing & Design', 'Cloud Storage & Workspace']
  },
  {
    id: 'fitness', label: 'Fitness Trainer / Coach', characterId: 'fitness',
    image: '/assets/characters/fitness.png', defaultCharacterName: 'Coach',
    priorityCategories: ['Equipment & Gear', 'Software & SaaS', 'Ads & Promotion', 'Business Meals', 'Professional Fees', 'Insurance & Licenses']
  },
  {
    id: 'real-estate', label: 'Real Estate Agent', characterId: 'real-estate',
    image: '/assets/characters/real-estate.png', defaultCharacterName: 'Casa',
    priorityCategories: ['Gas & Parking', 'Mileage & Tolls', 'Ads & Promotion', 'Business Meals', 'Office Supplies', 'Professional Fees']
  },
  {
    id: 'consultant', label: 'Consultant / Contractor', characterId: 'consultant',
    image: '/assets/characters/consultant.png', defaultCharacterName: 'Sage',
    priorityCategories: ['Professional Fees', 'Software & SaaS', 'Office Supplies', 'Business Meals', 'Flights', 'Hotels & Lodging']
  },
  {
    id: 'seller', label: 'Online Seller', characterId: 'seller',
    image: '/assets/characters/seller.png', defaultCharacterName: 'Cart',
    priorityCategories: ['Merch Production', 'Packaging & Shipping', 'Ads & Promotion', 'Software & SaaS', 'Cloud Storage & Workspace', 'Office Supplies']
  },
  {
    id: 'beauty', label: 'Beauty Professional', characterId: 'beauty',
    image: '/assets/characters/beauty.png', defaultCharacterName: 'Glow',
    priorityCategories: ['Hair & Makeup', 'Equipment & Gear', 'Software & SaaS', 'Ads & Promotion', 'Office Supplies', 'Insurance & Licenses']
  },
  {
    id: 'general', label: 'General Self-Employed', characterId: 'general',
    image: '/assets/characters/general.png', defaultCharacterName: 'Acorn',
    priorityCategories: []
  }
];
