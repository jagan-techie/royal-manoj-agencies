import type { SiteSettings } from '../../types';

export interface BusinessHighlight {
  label: string;
  value: string;
  numericValue?: number | null;
  suffix?: string;
  isVisible: boolean;
}

export interface WhyChooseItem {
  icon: string;
  title: string;
  description: string;
  isVisible: boolean;
}

export interface BusinessProfile {
  _id?: string;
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
  highlights: BusinessHighlight[];
  whyChooseUs: WhyChooseItem[];
  galleryCategories: string[];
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
}

export interface TeamMember {
  _id: string;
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
}

export interface BusinessGalleryItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  imageUrl: string;
  imageAlt: string;
  isFeatured: boolean;
  sortOrder: number;
  isVisible: boolean;
}

export interface BusinessCapability {
  _id: string;
  title: string;
  description: string;
  icon: string;
  imageUrl: string;
  catalogLink: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface BusinessMilestone {
  _id: string;
  year: string;
  title: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isVisible: boolean;
}

export interface AboutPayload {
  profile: BusinessProfile;
  team: TeamMember[];
  gallery: BusinessGalleryItem[];
  capabilities: BusinessCapability[];
  milestones: BusinessMilestone[];
  contact: SiteSettings | null;
}
