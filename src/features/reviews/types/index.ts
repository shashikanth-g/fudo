export interface ReviewData {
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

export interface CreateReviewParams {
  placeId: string;
  rating: number;
  taste?: number | null;
  value?: number | null;
  hygiene?: number | null;
  body?: string | null;
  media_urls?: string[];
}

export interface UpdateReviewFields {
  rating: number;
  taste?: number | null;
  value?: number | null;
  hygiene?: number | null;
  body?: string | null;
  media_urls?: string[];
}

export interface UpdateReviewParams extends UpdateReviewFields {
  reviewId: string;
}

