// Acorn Ledger — profession/character presets (Phase 2-2).
// Character-first onboarding: one card = one profession preset + one character.
// priorityCategories use ONLY existing category names (from category-list.json);
// they reorder (never lock) the category dropdown.
// businessPurposes = OPTIONAL per-profession override sentences, keyed by the same
// category value. Any category not listed here falls back to the universal
// business-purposes.json. Exposed as globals.
window.AcornPresetVersion = 1;
window.AcornPresets = [
  {
    id: 'artist', label: 'Artist / Musician', characterId: 'artist',
    image: '/assets/characters/artist.png', defaultCharacterName: 'Melody',
    description: 'Gigs, gear, and studio time.',
    priorityCategories: ['Wardrobe & Styling', 'Hair & Makeup', 'Studio & Rehearsal', 'Stage & Event Production', 'Equipment & Gear'],
    businessPurposes: {
      'Wardrobe & Styling': 'Wardrobe and styling expense for performances, shoots, or promotional appearances.',
      'Hair & Makeup': 'Hair and makeup expense for performances, shoots, or public appearances.',
      'Studio & Rehearsal': 'Studio or rehearsal space rental for music production, practice, or recording.',
      'Stage & Event Production': 'Stage, sound, and production expense for live performances or shows.',
      'Equipment & Gear': 'Instruments, gear, and equipment used for performances, rehearsals, or recording.'
    }
  },
  {
    id: 'creator', label: 'Content Creator', characterId: 'creator',
    image: '/assets/characters/creator.png', defaultCharacterName: 'Pixel',
    description: 'Cameras, editing, and promo.',
    priorityCategories: ['Editing & Design', 'Videography', 'Photography', 'Software & SaaS', 'AI Tools', 'Ads & Promotion'],
    businessPurposes: {
      'Editing & Design': 'Editing and design expense for producing video, thumbnail, or channel content.',
      'Videography': 'Video production expense for creating content for channels or clients.',
      'Photography': 'Photography expense for content, thumbnails, or promotional material.',
      'Software & SaaS': 'Software and subscription expense used to produce or publish content.',
      'AI Tools': 'AI tool subscription used to create, edit, or research content.',
      'Ads & Promotion': 'Advertising and promotion expense to grow audience or channel reach.'
    }
  },
  {
    id: 'designer', label: 'Designer / Freelancer', characterId: 'designer',
    image: '/assets/characters/designer.png', defaultCharacterName: 'Nib',
    description: 'Software, tools, and client work.',
    priorityCategories: ['Editing & Design', 'Software & SaaS', 'AI Tools', 'Creative Contractor', 'Office Supplies', 'Professional Fees'],
    businessPurposes: {
      'Editing & Design': 'Design and editing expense for client projects or deliverables.',
      'Software & SaaS': 'Design software and subscription used for client work.',
      'AI Tools': 'AI tool subscription used for design, research, or production work.',
      'Creative Contractor': 'Payment to a contractor supporting design or creative deliverables.',
      'Office Supplies': 'Office and workspace supplies used for design and freelance work.',
      'Professional Fees': 'Professional or service fees related to freelance design operations.'
    }
  },
  {
    id: 'photographer', label: 'Photographer / Videographer', characterId: 'photographer',
    image: '/assets/characters/photographer.png', defaultCharacterName: 'Flash',
    description: 'Shoots, lenses, and editing.',
    priorityCategories: ['Photography', 'Videography', 'Equipment & Gear', 'Editing & Design', 'Cloud Storage & Workspace'],
    businessPurposes: {
      'Photography': 'Photography expense for client shoots, sessions, or projects.',
      'Videography': 'Video production expense for client shoots or projects.',
      'Equipment & Gear': 'Camera, lens, and gear used for photo or video shoots.',
      'Editing & Design': 'Editing and retouching expense for delivering photo or video work.',
      'Cloud Storage & Workspace': 'Cloud storage and workspace used to store and deliver client media.'
    }
  },
  {
    id: 'fitness', label: 'Fitness Trainer / Coach', characterId: 'fitness',
    image: '/assets/characters/fitness.png', defaultCharacterName: 'Coach',
    description: 'Gear, sessions, and coaching.',
    priorityCategories: ['Equipment & Gear', 'Software & SaaS', 'Ads & Promotion', 'Business Meals', 'Professional Fees', 'Insurance & Licenses'],
    businessPurposes: {
      'Equipment & Gear': 'Training equipment and gear used for coaching sessions or classes.',
      'Software & SaaS': 'Software or app subscription used to manage clients, programs, or bookings.',
      'Ads & Promotion': 'Advertising and promotion expense to attract training clients.',
      'Business Meals': 'Business meal with a client or partner related to coaching work.',
      'Professional Fees': 'Professional or certification-related fees for training services.',
      'Insurance & Licenses': 'Insurance or licensing expense required to operate as a trainer.'
    }
  },
  {
    id: 'real-estate', label: 'Real Estate Agent', characterId: 'real-estate',
    image: '/assets/characters/real-estate.png', defaultCharacterName: 'Casa',
    description: 'Mileage, listings, and meetings.',
    priorityCategories: ['Gas & Parking', 'Mileage & Tolls', 'Ads & Promotion', 'Business Meals', 'Office Supplies', 'Professional Fees'],
    businessPurposes: {
      'Gas & Parking': 'Fuel and parking expense for showings, client meetings, or property visits.',
      'Mileage & Tolls': 'Mileage or toll expense for travel to listings, showings, or clients.',
      'Ads & Promotion': 'Advertising and promotion expense for listings or agent marketing.',
      'Business Meals': 'Business meal with a client or partner related to real estate work.',
      'Office Supplies': 'Office and workspace supplies used for real estate operations.',
      'Professional Fees': 'Professional, brokerage, or licensing fees related to real estate work.'
    }
  },
  {
    id: 'consultant', label: 'Consultant / Contractor', characterId: 'consultant',
    image: '/assets/characters/consultant.png', defaultCharacterName: 'Sage',
    description: 'Client fees, travel, and tools.',
    priorityCategories: ['Professional Fees', 'Software & SaaS', 'Office Supplies', 'Business Meals', 'Flights', 'Hotels & Lodging'],
    businessPurposes: {
      'Professional Fees': 'Professional or service fees related to consulting engagements.',
      'Software & SaaS': 'Software and subscription used to deliver consulting work.',
      'Office Supplies': 'Office and workspace supplies used for consulting operations.',
      'Business Meals': 'Business meal with a client or partner related to a consulting engagement.',
      'Flights': 'Business airfare for client meetings or on-site consulting work.',
      'Hotels & Lodging': 'Lodging expense for client visits or on-site consulting engagements.'
    }
  },
  {
    id: 'seller', label: 'Online Seller', characterId: 'seller',
    image: '/assets/characters/seller.png', defaultCharacterName: 'Cart',
    description: 'Inventory, shipping, and ads.',
    priorityCategories: ['Merch Production', 'Packaging & Shipping', 'Ads & Promotion', 'Software & SaaS', 'Cloud Storage & Workspace', 'Office Supplies'],
    businessPurposes: {
      'Merch Production': 'Product or inventory production expense for items sold to customers.',
      'Packaging & Shipping': 'Packaging and shipping expense for fulfilling customer orders.',
      'Ads & Promotion': 'Advertising and promotion expense to drive product sales.',
      'Software & SaaS': 'Software or platform subscription used to run the online store.',
      'Cloud Storage & Workspace': 'Cloud storage and workspace used for store operations and assets.',
      'Office Supplies': 'Office and packing supplies used for order fulfillment and operations.'
    }
  },
  {
    id: 'beauty', label: 'Beauty Professional', characterId: 'beauty',
    image: '/assets/characters/beauty.png', defaultCharacterName: 'Glow',
    description: 'Products, tools, and bookings.',
    priorityCategories: ['Hair & Makeup', 'Equipment & Gear', 'Software & SaaS', 'Ads & Promotion', 'Office Supplies', 'Insurance & Licenses'],
    businessPurposes: {
      'Hair & Makeup': 'Hair, makeup, and beauty product expense used for client services.',
      'Equipment & Gear': 'Tools and equipment used to provide beauty services.',
      'Software & SaaS': 'Booking or management software subscription for beauty services.',
      'Ads & Promotion': 'Advertising and promotion expense to attract beauty clients.',
      'Office Supplies': 'Studio or workspace supplies used for beauty operations.',
      'Insurance & Licenses': 'Insurance or licensing expense required to operate beauty services.'
    }
  },
  {
    id: 'general', label: 'General Self-Employed', characterId: 'general',
    image: '/assets/characters/general.png', defaultCharacterName: 'Acorn',
    description: 'A little bit of everything.',
    priorityCategories: [],
    // Broad, profession-neutral wording that fits any self-employed business.
    businessPurposes: {
      'Flights': 'Business airfare for work travel, meetings, or client engagements.',
      'Hotels & Lodging': 'Lodging expense for business travel or client engagements.',
      'Rideshare & Taxi': 'Local transportation expense for business travel or meetings.',
      'Gas & Parking': 'Fuel and parking expense for business travel or work activity.',
      'Mileage & Tolls': 'Mileage or toll expense for business travel or work activity.',
      'Wardrobe & Styling': 'Wardrobe or styling expense required for client-facing business work.',
      'Hair & Makeup': 'Hair or makeup expense required for client-facing business work.',
      'Studio & Rehearsal': 'Studio or workspace rental used for business activity.',
      'Equipment & Gear': 'Equipment and gear used to perform business work.',
      'Stage & Event Production': 'Event or production expense related to business activity.',
      'Photography': 'Photography expense for business or promotional use.',
      'Videography': 'Video production expense for business or promotional use.',
      'Editing & Design': 'Editing and design expense for business deliverables or materials.',
      'Creative Contractor': 'Payment to a contractor supporting business deliverables.',
      'Ads & Promotion': 'Advertising and promotion expense to market the business.',
      'Influencer & PR': 'Influencer or PR expense to promote the business.',
      'Events & Campaigns': 'Event or campaign expense related to business marketing.',
      'Software & SaaS': 'Software or subscription used to operate the business.',
      'Cloud Storage & Workspace': 'Cloud storage or workspace used for business operations.',
      'AI Tools': 'AI tool subscription used for business work.',
      'Merch Production': 'Production expense for products or goods sold by the business.',
      'Packaging & Shipping': 'Packaging and shipping expense for fulfilling business orders.',
      'Fan Event Supplies': 'Supplies for a business event or customer activity.',
      'Office Supplies': 'Office and workspace supplies used for business operations.',
      'Professional Fees': 'Professional or service fees related to business operations.',
      'Insurance & Licenses': 'Insurance or licensing expense required to operate the business.',
      'Business Meals': 'Business meal with a client or partner related to business work.',
      'Catering': 'Catering expense for a business meeting or event.',
      'Vehicle Payment': 'Business vehicle payment related to company operations.',
      'Maintenance & Repair': 'Maintenance or repair expense for a business vehicle.',
      'Car Wash & Detailing': 'Cleaning and detailing expense for a business vehicle.',
      'EV Charging': 'Charging expense for a business vehicle.',
      'Uncategorized': 'General business expense related to company operations.'
    }
  }
];
