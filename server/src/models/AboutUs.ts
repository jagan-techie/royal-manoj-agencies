import mongoose, { Schema, Document } from 'mongoose';

// ==========================================
// 1. BUSINESS PROFILE & ABOUT PAGE SETTINGS
// ==========================================

export interface IBusinessHighlight {
  label: string;
  value: string;
  numericValue?: number | null;
  suffix?: string;
  isVisible: boolean;
}

export interface IWhyChooseItem {
  icon: string;
  title: string;
  description: string;
  isVisible: boolean;
}

export interface IBusinessProfile extends Document {
  key: string;
  // Hero & Page Settings
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroImageAlt: string;
  showWholesaleBadge: boolean;
  showRetailBadge: boolean;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  // Company Overview
  businessName: string;
  establishedYear: number | null;
  introduction: string;
  history: string;
  vision: string;
  mission: string;
  coreValues: string[];
  experienceSummary: string;
  mainActivities: string[];
  customerSegments: string[];
  locationSummary: string;
  // Highlights & Why Choose Us
  highlights: IBusinessHighlight[];
  whyChooseUs: IWhyChooseItem[];
  // Gallery Categories
  galleryCategories: string[];
  // Section toggles
  sections: {
    showOverview: boolean;
    showCapabilities: boolean;
    showTeam: boolean;
    showGallery: boolean;
    showHighlights: boolean;
    showWhyChooseUs: boolean;
    showTimeline: boolean;
    showContact: boolean;
  };
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const highlightSchema = new Schema<IBusinessHighlight>(
  {
    label: { type: String, required: true, trim: true, maxlength: 80 },
    value: { type: String, default: '', trim: true, maxlength: 60 },
    numericValue: { type: Number, default: null },
    suffix: { type: String, default: '', trim: true, maxlength: 16 },
    isVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const whyChooseSchema = new Schema<IWhyChooseItem>(
  {
    icon: { type: String, default: 'ShieldCheck', trim: true, maxlength: 40 },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 400 },
    isVisible: { type: Boolean, default: true },
  },
  { _id: false }
);

const businessProfileSchema = new Schema<IBusinessProfile>(
  {
    key: { type: String, default: 'primary', unique: true },
    heroEyebrow: { type: String, default: 'ABOUT OUR BUSINESS', trim: true, maxlength: 80 },
    heroHeadline: {
      type: String,
      default: 'Driven by Trust. Powered by Quality.',
      trim: true,
      maxlength: 140,
    },
    heroSubtitle: {
      type: String,
      default:
        'Royal Manoj Agencies supplies commercial automobile spare parts for Mahindra Bolero and Pickup goods vehicles, Eicher trucks, and heavy lorries — serving workshops, retailers, fleets, and individual owners.',
      trim: true,
      maxlength: 500,
    },
    heroImageUrl: { type: String, default: '', trim: true, maxlength: 600 },
    heroImageAlt: {
      type: String,
      default: 'Royal Manoj Agencies commercial vehicle spare parts business',
      trim: true,
      maxlength: 200,
    },
    showWholesaleBadge: { type: Boolean, default: true },
    showRetailBadge: { type: Boolean, default: true },
    metaTitle: {
      type: String,
      default: 'About Us | Royal Manoj Agencies — Commercial Vehicle Spare Parts',
      trim: true,
      maxlength: 160,
    },
    metaDescription: {
      type: String,
      default:
        'Learn about Royal Manoj Agencies, our commercial vehicle spare-parts capabilities for Bolero, Eicher, and heavy lorries, our team, and our operations.',
      trim: true,
      maxlength: 300,
    },
    ogImageUrl: { type: String, default: '', trim: true, maxlength: 600 },

    businessName: { type: String, default: 'Royal Manoj Agencies', trim: true, maxlength: 140 },
    establishedYear: { type: Number, default: null, min: 1900, max: 2100 },
    introduction: {
      type: String,
      default:
        'Led by proprietor B. Manoj Kumar, Royal Manoj Agencies operates as a dedicated wholesale and retail spare-parts desk focused on commercial vehicles across Mahindra Bolero / Pickup goods vehicles, Eicher commercial trucks, and heavy multi-axle lorries.',
      trim: true,
      maxlength: 2500,
    },
    history: { type: String, default: '', trim: true, maxlength: 2500 },
    vision: { type: String, default: '', trim: true, maxlength: 1000 },
    mission: { type: String, default: '', trim: true, maxlength: 1000 },
    coreValues: {
      type: [String],
      default: ['Accurate Fitment', 'Transparent Dealings', 'Wholesale & Retail Support', 'Dependable Response'],
    },
    experienceSummary: { type: String, default: '', trim: true, maxlength: 1000 },
    mainActivities: {
      type: [String],
      default: [
        'Wholesale commercial vehicle spare-parts distribution',
        'Retail counter supply for vehicle owners and mechanics',
        'OEM & part-number compatibility verification',
        'Bulk quotation and fleet procurement support',
      ],
    },
    customerSegments: {
      type: [String],
      default: ['Wholesale Buyers', 'Spare Parts Retailers', 'Mechanics & Workshops', 'Fleet Operators', 'Individual Owners'],
    },
    locationSummary: { type: String, default: '', trim: true, maxlength: 400 },
    highlights: { type: [highlightSchema], default: [] },
    whyChooseUs: { type: [whyChooseSchema], default: [] },
    galleryCategories: {
      type: [String],
      default: [
        'Shop Exterior',
        'Shop Interior',
        'Warehouse Exterior',
        'Warehouse Interior',
        'Storage Shelves',
        'Spare Parts Inventory',
        'Product Collections',
        'Packaging & Dispatch',
        'Daily Operations',
        'Team at Work',
      ],
    },
    sections: {
      showOverview: { type: Boolean, default: true },
      showCapabilities: { type: Boolean, default: true },
      showTeam: { type: Boolean, default: true },
      showGallery: { type: Boolean, default: true },
      showHighlights: { type: Boolean, default: true },
      showWhyChooseUs: { type: Boolean, default: true },
      showTimeline: { type: Boolean, default: true },
      showContact: { type: Boolean, default: true },
    },
    isPublished: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const BusinessProfile = mongoose.model<IBusinessProfile>('BusinessProfile', businessProfileSchema);

// ==========================================
// 2. TEAM MEMBERS
// ==========================================

export interface ITeamMember extends Document {
  fullName: string;
  designation: string;
  department: string;
  responsibilities: string[];
  bio: string;
  experience: string;
  imageUrl: string;
  imageAlt: string;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const teamMemberSchema = new Schema<ITeamMember>(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    designation: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, default: '', trim: true, maxlength: 100 },
    responsibilities: { type: [String], default: [] },
    bio: { type: String, default: '', trim: true, maxlength: 1500 },
    experience: { type: String, default: '', trim: true, maxlength: 120 },
    imageUrl: { type: String, default: '', trim: true, maxlength: 600 },
    imageAlt: { type: String, default: '', trim: true, maxlength: 200 },
    sortOrder: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const TeamMember = mongoose.model<ITeamMember>('TeamMember', teamMemberSchema);

// ==========================================
// 3. BUSINESS INFRASTRUCTURE GALLERY
// ==========================================

export interface IBusinessGalleryItem extends Document {
  title: string;
  description: string;
  category: string;
  imageUrl: string;
  imageAlt: string;
  isFeatured: boolean;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const businessGallerySchema = new Schema<IBusinessGalleryItem>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    imageUrl: { type: String, required: true, trim: true, maxlength: 600 },
    imageAlt: { type: String, default: '', trim: true, maxlength: 200 },
    isFeatured: { type: Boolean, default: false, index: true },
    sortOrder: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const BusinessGallery = mongoose.model<IBusinessGalleryItem>('BusinessGallery', businessGallerySchema);

// ==========================================
// 4. BUSINESS CAPABILITIES
// ==========================================

export interface IBusinessCapability extends Document {
  title: string;
  description: string;
  icon: string;
  imageUrl: string;
  catalogLink: string;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const businessCapabilitySchema = new Schema<IBusinessCapability>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    icon: { type: String, default: 'Wrench', trim: true, maxlength: 40 },
    imageUrl: { type: String, default: '', trim: true, maxlength: 600 },
    catalogLink: { type: String, default: '', trim: true, maxlength: 240 },
    sortOrder: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const BusinessCapability = mongoose.model<IBusinessCapability>(
  'BusinessCapability',
  businessCapabilitySchema
);

// ==========================================
// 5. BUSINESS MILESTONES / TIMELINE
// ==========================================

export interface IBusinessMilestone extends Document {
  year: string;
  title: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const businessMilestoneSchema = new Schema<IBusinessMilestone>(
  {
    year: { type: String, required: true, trim: true, maxlength: 20 },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, default: '', trim: true, maxlength: 800 },
    imageUrl: { type: String, default: '', trim: true, maxlength: 600 },
    sortOrder: { type: Number, default: 0 },
    isVisible: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const BusinessMilestone = mongoose.model<IBusinessMilestone>(
  'BusinessMilestone',
  businessMilestoneSchema
);
