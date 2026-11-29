import {
  GetOwnerInsightsOverviewParams,
  GetPlaceInsightsDailyParams,
  GetPlaceInsightsSummaryParams,
  GetPlaceTopPostsParams,
  GetPlaceViewHoursParams,
  OwnerInsightsOverviewRow,
  PlaceEventRow,
  PlaceEventType,
  PlaceEventsTable,
  PlaceInsightSummaryMetric,
  PlaceInsightsDailyRow,
  PlaceInsightsSummaryRow,
  PlaceTopPostRow,
  PlaceViewHoursRow,
  TrackPlaceEventParams,
} from '@/types/database';

export type PlaceEvent = PlaceEventRow;

export type {
  GetOwnerInsightsOverviewParams,
  GetPlaceInsightsDailyParams,
  GetPlaceInsightsSummaryParams,
  GetPlaceTopPostsParams,
  GetPlaceViewHoursParams,
  OwnerInsightsOverviewRow,
  PlaceEventRow,
  PlaceEventType,
  PlaceEventsTable,
  PlaceInsightSummaryMetric,
  PlaceInsightsDailyRow,
  PlaceInsightsSummaryRow,
  PlaceTopPostRow,
  PlaceViewHoursRow,
  TrackPlaceEventParams,
};

export type InsightsPeriod = 7 | 30;

export type DailyMetricType = 'views' | 'directions' | 'saves' | 'yums';

export interface PlaceInsightsData {
  summary: PlaceInsightsSummaryRow[];
  daily: PlaceInsightsDailyRow[];
  hours: PlaceViewHoursRow[];
  topPosts: PlaceTopPostRow[];
}

export interface MetricChange {
  label: string;
  type: 'positive' | 'negative' | 'neutral';
}
