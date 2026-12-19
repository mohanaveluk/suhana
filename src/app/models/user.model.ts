import type { ReportLanguageInfo } from '../features/astrology/astrology.model';

export type UserRole = 'guest' | 'registered' | 'admin' | 'tester';
export type Gender = 'bride' | 'groom';
export type ProfileStatus = 'active' | 'inactive' | 'pending' | 'reported' | 'blocked';
export type MatchStatus = 'suggested' | 'shortlisted' | 'interested' | 'connected' | 'skipped' | 'reconsidered';
export type PhotoPrivacy = 'everyone' | 'mutual_matches' | 'premium_only' | 'on_request';
/** Membership tier ids — labels/taglines/icons in features/membership/membership-tiers.ts. */
export type MembershipTier = 'essential' | 'signature' | 'prestige';
export type FamilyType = 'joint' | 'nuclear';
export type FoodPreference = 'vegetarian' | 'non_vegetarian' | 'vegan' | 'eggetarian';
export type MessageDeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type AttachmentType = 'image' | 'video' | 'audio' | 'document';
export type CallType = 'audio' | 'video';
export type CallStatus = 'pending' | 'ringing' | 'accepted' | 'declined' | 'missed' | 'completed' | 'failed';
export type InterestStatus = 'pending' | 'accepted' | 'declined' | 'expired';
/**
 * Application roles of the one shared Aurora identity (suhana-api account-roles) —
 * separate from `UserRole` (the legacy admin/registered/guest/tester tier, unchanged).
 * Aurora Matrimony needs MEMBER (or ADMIN); Aurora for Providers needs PROVIDER / PROVIDER_STAFF.
 */
export type AppRole = 'MEMBER' | 'PROVIDER' | 'PROVIDER_STAFF' | 'ADMIN' | 'SUPER_ADMIN';
export const MEMBER_APP_ROLES: readonly AppRole[] = ['MEMBER', 'ADMIN', 'SUPER_ADMIN'];
export const PROVIDER_APP_ROLES: readonly AppRole[] = ['PROVIDER', 'PROVIDER_STAFF'];

export interface User {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  mobile?: string;
  role: UserRole;
  gender: Gender;
  membership: MembershipTier;
  createdAt: Date;
  lastActive: Date;
  isVerified?: boolean;
  is_email_verified?: boolean;
  isMobileVerified?: boolean;
  profile?: UserProfile;
  tempGuid?: string;
  /** Application roles from /auth/login. Absent on sessions cached before roles existed (= member). */
  appRoles?: AppRole[];
}

export interface UserProfile {
  id?: string;
  userId: string;
  firstName: string;
  lastName: string;
  age: number;
  dateOfBirth: Date;
  gender: Gender;
  religion: string;
  caste?: string;
  motherTongue: string;
  location: Location;
  education: Education;
  occupation: Occupation;
  height: string;
  weight?: string;
  complexion?: string;
  interests?: string;
  aboutMe: string;
  photos: ProfilePhoto[];
  videoIntroUrl?: string;
  voiceIntroductionUrl?: string;
  isMobileVerified?: boolean;
  familyDetails: FamilyDetails;
  preferences: MatchPreferences;
  horoscope?: HoroscopeDetails;
  photoPrivacy: PhotoPrivacy;
  status: ProfileStatus;
  profileCompleteness: number;
  profileCode?: string;
  /** Aurora Personality Assessment type (e.g. 'INFJ'). Only sent in signed-in search results; null/absent when not taken. */
  personalityType?: string | null;
  isProfileVerified?: boolean;
  isProfileLocked?: boolean;
  isProfileReported?: boolean;
  isProfileBlocked?: boolean;
  isPremiumMember?: boolean;
  lastActive?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  tempGuid?: string;
  timezone?: string;
  user?: User;
}

export interface MobileVerificationStatus {
  mobileNumber: string;
  isMobileVerified: boolean;
}

export type TrustIndicatorLevel = 'GREEN_FLAG' | 'YELLOW_FLAG' | 'RED_FLAG';

export interface ProfileTrustIndicator {
  userId: string;
  updateCount: number;
  trustIndicator: TrustIndicatorLevel;
}

export interface Location {
  city: string;
  state: string;
  country: string;
  willingToRelocate: boolean;
  /** Street address — private; only present for authenticated viewers. */
  addressLine1?: string | null;
  addressLine2?: string | null;
}

export interface Education {
  level: string;
  field: string;
  institution?: string;
}

export interface Occupation {
  title: string;
  company?: string;
  annualIncome?: string;
  workingStatus: string;
}

export interface ProfilePhoto {
  id?: string;
  url: string;
  variants?: ProfilePhotoVariant;
  isPrimary: boolean;
  isVerified: boolean;
}

export interface ProfilePhotoVariant {
  originalUrl: string;
  displayUrl: string;
  thumbnailUrl: string;
}

export interface FamilyDetails {
  familyType: FamilyType;
  fatherOccupation?: string;
  motherOccupation?: string;
  /** Private; only present for authenticated viewers. */
  fatherName?: string | null;
  motherName?: string | null;
  /** Free text, e.g. "1 elder brother (married)" — distinct from the numeric `siblings`. */
  brothers?: string | null;
  sisters?: string | null;
  siblings?: number;
  familyValues?: string;
  familyPreferenceNote?: string;
}

export interface MatchPreferences {
  ageRange: { min: number; max: number };
  heightRange?: { min: string; max: string };
  religions?: string[];
  castes?: string[];
  education?: string[];
  occupations?: string[];
  locations?: string[];
  foodPreference?: FoodPreference;
  familyType?: FamilyType;
}

export interface HoroscopeDetails {
  dateOfBirth: Date;
  timeOfBirth?: string;
  placeOfBirth?: string;
  rashi?: string;
  nakshatra?: string;
  lagna?: string;
  tossing?: string;
  manglikStatus?: string;
  documentUrl?: string;
}

export interface MatchResult {
  id: string;
  userId: string;
  matchedUserId?: string;
  profile: UserProfile;
  matchPercentage: number;
  compatibilityBreakdown: CompatibilityBreakdown;
  explanationText: string;
  badges: CompatibilityBadge[];
  status: MatchStatus;
  suggestedAt: Date;
  interestStatus?: string;
  trustIndicator?: string;
  currentStep?: number;
  /** API returns this as 0 | 1; may also arrive as a boolean. */
  isMobileVerified?: boolean | number;
  user?: User;
  /**
   * AI reading of the two members' birth details (suhana-api HoroscopeService.analyzeMatch).
   * Only sent when asked for (`includeBirthDateMatch`); null when it couldn't be produced
   * (missing date of birth, AI provider out of credit, timeout…).
   */
  birthDateMatchInfo?: BirthDateMatchInfo | null;
  /** Language of birthDateMatchInfo's text (suhana-api ReportTranslationService.info). */
  reportLanguage?: ReportLanguageInfo | null;
}

/** Mirrors suhana-api `HoroscopeMatchResult` (src/modules/horoscope/horoscope.service.ts). */
export interface BirthDateMatchInfo {
  compatibilityScore: number;
  summary: string;
  emotionalCompatibility: string;
  communicationStyle: string;
  strengths: string[];
  challenges: string[];
}

export interface CompatibilityBreakdown {
  ageGap: number;
  income: number;
  lifestyle: number;
  education: number;
  location: number;
  familyValues: number;
  interests: number;
  career: number;
  emotional: number;
  horoscope?: number;
  religion: number;
  motherTongue: number;
}

export interface CompatibilityBadge {
  label: string;
  icon: string;
  score: number;
}

export interface ChatAttachment {
  id: string;
  type: AttachmentType;
  url: string;
  name: string;
  size: number;
  mimeType: string;
  thumbnailUrl?: string;
}

export interface MessageReaction {
  emoji: string;
  userId: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  timestamp: Date;
  isRead: boolean;
  type: 'text' | 'icebreaker' | 'system' | 'attachment';
  deliveryStatus?: MessageDeliveryStatus;
  attachments?: ChatAttachment[];
  reactions?: MessageReaction[];
  /** Set when the sender deleted it for everyone; content and attachment are then withheld. */
  deletedAt?: Date | null;
  isDeleted?: boolean;
  isForwarded?: boolean;
  replyToId?: string | null;
  /** The quoted message, when this one is a reply. */
  replyTo?: ChatReplyPreview | null;
  attachmentUrl?: string | null;
}

/** Mirrors suhana-api `chat.service.ts` ReplyPreview. */
export interface ChatReplyPreview {
  id: string;
  senderId: string;
  type: ChatMessage['type'];
  content: string;
  attachmentUrl: string | null;
  isDeleted: boolean;
}

export interface InterestRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  fromProfile?: UserProfile;
  toProfile?: UserProfile;
  fromUser?: User;
  toUser?: User;
  message?: string;
  status: InterestStatus;
  sentAt: Date;
  respondedAt?: Date;
}

export interface CallRecord {
  id: string;
  conversationId: string;
  initiatorId: string;
  receiverId: string;
  type: CallType;
  status: CallStatus;
  durationSeconds?: number;
  startedAt: Date;
  answeredAt?: Date;
  endedAt?: Date;
}

export interface Conversation {
  id: string;
  participants: string[];
  partnerProfile?: UserProfile;
  lastMessage?: ChatMessage;
  unreadCount: number;
  isUnlocked: boolean;
  isOnline?: boolean;
  isTyping?: boolean;
  lastSeen?: Date;
}

export interface MatchTracker {
  matchId: string;
  steps: MatchStep[];
  currentStep: number;
}

export interface MatchStep {
  label: string;
  status: 'completed' | 'active' | 'pending';
  timestamp?: Date;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalMatches: number;
  successfulConnections: number;
  reportedProfiles: number;
  premiumUsers: number;
  newRegistrationsToday: number;
  pendingProfiles?: number;
  blockedProfiles?: number;
}

export interface BannerSlide {
  id: number;
  imageUrl: string;
  title: string;
  subtitle: string;
  midTitle?: string;
  ctaText: string;
  ctaLink: string;
}

export interface Testimonial {
  id: number;
  name: string;
  partnerName: string;
  photo: string;
  quote: string;
  matchDate: string;
}

export interface PremiumPlan {
  id: string;
  name: string;
  tier: MembershipTier;
  price: number;
  duration: string;
  features: string[];
  isPopular: boolean;
}

export interface UserToken {
  access_token: string;
  refresh_token: string;
  user: User;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface RefreshTokenResponse {
  access_token: string;
}