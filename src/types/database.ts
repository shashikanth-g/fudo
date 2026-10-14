/**
 * Database schema TypeScript definitions for Fudo (Supabase / PostgreSQL)
 * Strict typing adhering to PROJECT_RULES.md (no any).
 */

export type AccountType = 'user' | 'owner';

export type PlaceType =
  | 'street_food'
  | 'restaurant'
  | 'cafe'
  | 'resto_bar'
  | 'bakery_desserts'
  | 'beverages'
  | 'fast_food';

export type PriceTier = 1 | 2 | 3 | 4 | 5;

export type DietType = 'veg' | 'non_veg' | 'both';

export type PlaceStatus = 'pending' | 'approved' | 'rejected';

export type ClaimStatus = 'pending' | 'approved' | 'rejected';

export type FavouriteListType = 'want_to_visit' | 'visited';

export interface PlaceTimings {
  open?: string;
  close?: string;
  days?: string[];
  [key: string]: unknown;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  account_type: AccountType;
  is_verified: boolean;
  followers_count: number;
  following_count: number;
  created_at: string;
  updated_at: string;
}

export interface Admin {
  user_id: string;
  created_at: string;
}

export interface Place {
  id: string;
  name: string;
  place_type: PlaceType;
  description: string | null;
  address: string | null;
  location: string; // PostGIS geography point binary/WKT
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  timings: PlaceTimings | null;
  owner_id: string | null;
  created_by: string | null;
  status: PlaceStatus;
  source: string | null;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  updated_at: string;
}

export interface PlaceClaim {
  id: string;
  place_id: string;
  user_id: string;
  status: ClaimStatus;
  note: string | null;
  contact_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface Dish {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface PlaceDish {
  place_id: string;
  dish_id: string;
  price_tier: PriceTier | null;
  is_popular: boolean;
  created_at: string;
  updated_at: string;
}

export interface PlaceDishWithDetails {
  dish_id: string;
  name: string;
  price_tier: PriceTier | null;
  is_popular: boolean;
}

export interface Review {
  id: string;
  place_id: string;
  user_id: string;
  rating: number;
  taste: number | null;
  value: number | null;
  hygiene: number | null;
  body: string | null;
  media_urls: string[];
  created_at: string;
  updated_at: string;
}

export interface ReviewReply {
  review_id: string;
  place_owner_id: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export interface Favourite {
  user_id: string;
  place_id: string;
  list_type: FavouriteListType;
  created_at: string;
}

export interface Follow {
  follower_id: string;
  following_id: string;
  created_at: string;
}

/**
 * search_places RPC Parameters (Search v2)
 */
export interface SearchPlacesParams {
  q?: string | null;
  lat?: number | null;
  lng?: number | null;
  radius_m?: number;
  types?: PlaceType[] | null;
  tiers?: PriceTier[] | null;
  min_rating?: number;
  page_size?: number;
  page_offset?: number;
  diets?: DietType[] | null;
  open_now?: boolean;
}

/**
 * search_places RPC Result Row (Search v2)
 */
export interface SearchPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  rating_avg: number;
  rating_count: number;
  distance_m: number | null;
  quality_score: number;
  is_owner_verified: boolean;
  is_open: boolean | null;
  place_lat: number | null;
  place_lng: number | null;
}

/**
 * search_suggestions RPC Types
 */
export type SearchSuggestionKind = 'dish' | 'place';

export interface SearchSuggestionResult {
  kind: SearchSuggestionKind;
  label: string;
}

export interface SearchSuggestionsParams {
  q: string;
  max_items?: number;
}

/**
 * is_open_now Helper Parameters
 */
export interface IsOpenNowParams {
  timings: PlaceTimings | null;
  at_time?: string;
}

/**
 * get_place_details RPC Types
 */
export interface GetPlaceDetailsParams {
  p_place_id: string;
}

export interface GetPlaceDetailsResult {
  id: string;
  name: string;
  place_type: PlaceType;
  description: string | null;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  timings: PlaceTimings | null;
  status: PlaceStatus;
  rating_avg: number;
  rating_count: number;
  avg_taste: number | null;
  avg_value: number | null;
  avg_hygiene: number | null;
  is_open: boolean | null;
  is_owner_verified: boolean;
  has_owner: boolean;
  place_lat: number | null;
  place_lng: number | null;
  is_mine: boolean;
}

/**
 * get_place_reviews RPC Types
 */
export interface GetPlaceReviewsParams {
  p_place_id: string;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GetPlaceReviewsResult {
  id: string;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_reviewer_verified: boolean;
  rating: number;
  taste: number | null;
  value: number | null;
  hygiene: number | null;
  body: string | null;
  media_urls: string[];
  created_at: string;
  reply_body: string | null;
  reply_at: string | null;
}

/**
 * get_my_favourites RPC Types
 */
export interface GetMyFavouritesParams {
  p_list_type?: FavouriteListType | null;
  p_lat?: number | null;
  p_lng?: number | null;
  p_page_size?: number;
  p_page_offset?: number;
}

export interface GetMyFavouritesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  cover_url: string | null;
  price_tier: PriceTier | null;
  diet_type: DietType | null;
  rating_avg: number;
  rating_count: number;
  is_open: boolean | null;
  is_owner_verified: boolean;
  place_lat: number | null;
  place_lng: number | null;
  distance_m: number | null;
  list_type: FavouriteListType;
  saved_at: string;
}

/**
 * find_similar_places RPC Types
 */
export interface FindSimilarPlacesParams {
  p_name: string;
  p_lat: number;
  p_lng: number;
  p_radius_m?: number;
}

export interface FindSimilarPlacesResult {
  id: string;
  name: string;
  place_type: PlaceType;
  address: string | null;
  distance_m: number;
  has_owner: boolean;
}

/**
 * submit_place RPC Types
 */
export interface SubmitPlaceParams {
  p_name: string;
  p_place_type: PlaceType;
  p_lat: number;
  p_lng: number;
  p_address?: string | null;
  p_description?: string | null;
  p_price_tier?: PriceTier | null;
  p_diet_type?: DietType | null;
  p_cover_url?: string | null;
}

/**
 * claim_place RPC Types
 */
export interface ClaimPlaceParams {
  p_place_id: string;
  p_note: string;
  p_contact_phone?: string | null;
}

/**
 * User places and claims management types
 */
export interface MyPlaceItem {
  id: string;
  name: string;
  place_type: PlaceType;
  status: PlaceStatus;
  owner_id: string | null;
  cover_url: string | null;
  created_at: string;
}

export interface MyClaimItem {
  id: string;
  place_id: string;
  status: ClaimStatus;
  note: string | null;
  contact_phone: string | null;
  created_at: string;
  place_name: string;
  place_cover_url: string | null;
}


