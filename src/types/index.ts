import type { Timestamp } from 'firebase/firestore';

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
  | 'Closed';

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
  fullName: string;
  whatsappNumber: string;
  email?: string;
  city: string;
  state: string;
  ageConfirmed: boolean;
  interestType: InterestType;
  message?: string;
  consent: boolean;
  leadStatus: LeadStatus;
  submittedAt: Timestamp | null;
  updatedAt: Timestamp | null;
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
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption?: string;
  category: GalleryCategory;
  imageUrl: string;
  storagePath?: string;
  displayOrder: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SiteSettings {
  heroBannerUrl: string;
  heroBannerStoragePath?: string;
  opportunityImageUrl: string;
  opportunityImageStoragePath?: string;
  aboutImageUrl?: string;
  aboutImageStoragePath?: string;
  whatsappNumber: string;
  updatedAt?: Timestamp | null;
}
