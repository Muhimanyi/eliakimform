export type CourseLevel = 'débutant' | 'intermédiaire' | 'avancé' | 'tous niveaux';
export type CourseStatus = 'draft' | 'published';
export type BlogStatus = 'draft' | 'published';
export type OrderStatus = 'pending' | 'paid' | 'cancelled' | 'refunded';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'refunded';
export type DeliveryMethod = 'telegram' | 'email';
export type DeliveryStatus = 'pending' | 'sent' | 'failed';
export type UserRole = 'user' | 'admin';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  short_description: string | null;
  long_content: string | null;
  parent_id: string | null;
  image_url: string | null;
  icon_name: string | null;
  position: number;
  is_featured: boolean;
  seo_title: string | null;
  meta_description: string | null;
  og_image: string | null;
  created_at: string;
  updated_at: string;
}

export interface Instructor {
  id: string;
  name: string;
  slug: string;
  bio: string | null;
  specialties: string[];
  photo_url: string | null;
  position: number;
  seo_title: string | null;
  meta_description: string | null;
  og_image: string | null;
  created_at: string;
  updated_at: string;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  subtitle: string | null;
  description: string | null;
  category_id: string | null;
  instructor_id: string | null;
  level: CourseLevel;
  language: string;
  duration_hours: number | null;
  price: number;
  old_price: number | null;
  image_url: string | null;
  status: CourseStatus;
  is_featured: boolean;
  is_new: boolean;
  position: number;
  seo_title: string | null;
  meta_description: string | null;
  primary_keyword: string | null;
  secondary_keywords: string[];
  canonical_url: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  image_alt: string | null;
  video_proof_url: string | null;
  download_url?: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  instructor?: Instructor | null;
  module_count?: number;
}

export interface Module {
  id: string;
  course_id: string;
  title: string;
  position: number;
  created_at: string;
  lessons?: Lesson[];
}

export interface Lesson {
  id: string;
  module_id: string;
  title: string;
  position: number;
  duration_minutes: number | null;
  content: string | null;
  video_url: string | null;
  is_preview: boolean;
  created_at: string;
}

export interface Faq {
  id: string;
  course_id: string | null;
  category_id: string | null;
  question: string;
  answer: string;
  position: number;
  created_at: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string | null;
  category: string | null;
  author_name: string | null;
  image_url: string | null;
  status: BlogStatus;
  published_at: string | null;
  seo_title: string | null;
  meta_description: string | null;
  canonical_url: string | null;
  og_image: string | null;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: string;
  course_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profiles?: Profile | null;
}

export interface Order {
  id: string;
  user_id: string | null;
  guest_email: string | null;
  total: number;
  status: OrderStatus;
  delivery_method: DeliveryMethod | null;
  delivery_contact: string | null;
  delivery_status: DeliveryStatus;
  created_at: string;
  order_items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  order_id: string;
  course_id: string | null;
  course_title: string | null;
  price: number;
  created_at: string;
}

export interface Payment {
  id: string;
  order_id: string;
  provider: string | null;
  amount: number;
  status: PaymentStatus;
  transaction_id: string | null;
  created_at: string;
}

export interface Enrollment {
  id: string;
  user_id: string;
  course_id: string;
  created_at: string;
  course?: Course | null;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface MyDownloadLink {
  course_id: string;
  title: string;
  slug: string;
  image_url: string | null;
  video_proof_url: string | null;
  download_url: string;
}
