import { ReportReason, ReportTargetType } from '@/types/database';

export const ALL_REPORT_REASONS: ReportReason[] = [
  'spam',
  'not_food',
  'inappropriate',
  'abusive',
  'violence',
  'fake',
  'copyright',
  'scam',
  'wrong_info',
  'other',
];

export const ALL_REPORT_TARGET_TYPES: ReportTargetType[] = [
  'post',
  'comment',
  'story',
  'place',
  'review',
  'message',
  'profile',
];

export const REPORT_REASONS_BY_TYPE: Record<ReportTargetType, ReportReason[]> = {
  post: [
    'spam',
    'not_food',
    'inappropriate',
    'abusive',
    'violence',
    'fake',
    'copyright',
    'scam',
    'other',
  ],
  story: [
    'spam',
    'not_food',
    'inappropriate',
    'abusive',
    'violence',
    'fake',
    'copyright',
    'scam',
    'other',
  ],
  comment: ['spam', 'inappropriate', 'abusive', 'violence', 'scam', 'other'],
  message: ['spam', 'inappropriate', 'abusive', 'violence', 'scam', 'other'],
  place: ['fake', 'wrong_info', 'spam', 'scam', 'other'],
  review: ['spam', 'fake', 'abusive', 'inappropriate', 'other'],
  profile: ['spam', 'abusive', 'inappropriate', 'fake', 'scam', 'other'],
};
