export type InterestType =
  | 'Work From Home Business Opportunity'
  | 'Work From Home Opportunity'
  | 'Product Information'
  | 'Both';

export type LeadStatus =
  | 'New'
  | 'Contacted'
  | 'Interested'
  | 'Follow-up'
  | 'Converted'
  | 'Not Interested';

export type ProductCategory =
  | 'Skincare'
  | 'Wellness'
  | 'Oral Care'
  | 'Other'
  | 'Personal Care'
  | 'Aloe Vera Products';

export type GalleryCategory =
  | 'Wellness'
  | 'Business'
  | 'Skincare'
  | 'Lifestyle'
  | 'Oral Care';

export interface LeadRecord {
  id: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  state?: string;
  interest: InterestType;
  message?: string;
  status: LeadStatus;
  ageConfirmed: boolean;
  consent: boolean;
  sourceExternalId?: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ProductItem {
  id: string;
  name: string;
  category: ProductCategory;
  shortDescription: string;
  fullDescription: string;
  features?: string[];
  ingredients?: string;
  usageNotes?: string;
  imageUrl: string;
  imageStoragePath?: string;
  galleryUrls: string[];
  galleryStoragePaths?: string[];
  displayOrder: number;
  isActive: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption?: string;
  category: GalleryCategory;
  imageUrl: string;
  storagePath?: string;
  displayOrder: number;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface SiteSettings {
  heroBannerUrl: string;
  heroBannerStoragePath?: string;
  opportunityImageUrl: string;
  opportunityImageStoragePath?: string;
  aboutImageUrl?: string;
  aboutImageStoragePath?: string;
  whatsappNumber: string;
  updatedAt?: string | null;
}
