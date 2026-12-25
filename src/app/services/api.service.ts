import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { AppRole, UserProfile, RefreshTokenResponse, MobileVerificationStatus, ProfileTrustIndicator } from '../models/user.model';
import { AiSearchRequest, AiSearchResponse, SearchSuggestionsResponse } from '../models/ai-search.model';
import { FacetCount, FailedSearch, FallbackRate, TrendFacet } from '../models/admin-search-analytics.model';
import { PaginatedProfileVisits, ProfileVisitMutationResult, VisitStats } from '../models/profile-visit.model';
import {
  AssessmentResult, PersonalityCompatibility, PersonalityQuestionsResponse,
  StartAssessmentResponse, SubmitAssessmentRequest,
} from '../features/personality/models/personality.model';
import { PublicBlogPost } from '../features/blog/blog.model';
import { SmsSettings } from '../models/sms-settings.model';
import {
  ErasureDryRun, ErasureOverview, MemberReportDetail, MemberReportPage, MemberReportStatus, ReportDecision,
} from '../models/member-report.model';
import { UpdateUserPreferencesDto, UserPreferencesDto } from '../features/preferences/models/preferences.model';
import {
  InteractionDashboard, InteractionListResponse, InteractionQuery, InterestSource,
} from '../features/my-interests/models/member-interaction.model';
import {
  AdminProvider, AdminProviderQuery, AdminProviderSummary, AdminReview, CreateReviewRequest, DiscoverCategory,
  DiscoverReview, DiscoverReviewList, DiscoverSearchQuery, FavoriteResult, GeocodeResult, LocationInput, Paged,
  ProviderCard, ProviderContact, ProviderDetail, ProviderInput, ProviderSearchResponse, ReviewStatus, VerificationStatus,
} from '../features/discover/models/discover.model';
import {
  ClaimableListing, ClaimStatus, CreateClaimRequest, ListingClaim, ManagementType, ProviderDashboard, ProviderListing,
  ProviderRegisterRequest, ReviewDecision,
} from '../features/provider-portal/models/provider-portal.model';
import { AstrologyTerms } from '../features/astrology/astrology.model';

/** Query params for Discover: drops empty values, joins arrays with commas. */
function discoverParams(query: object): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length) params = params.set(key, value.join(','));
    } else {
      params = params.set(key, String(value));
    }
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  healthCheck(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/health`, { responseType: 'text' as const });
  }

  // Auth
  register(data: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    gender: string;
    mobile: string;
    created_at: string;
    updated_at: string | null;
    role_guid: string;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/register`, data);
  }

  login(data: { email: string; password: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/login`, data);
  }

  /** Passwordless login — request a one-time code for the given email. */
  sendLoginOtc(email: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/login/send-otc`, { email });
  }

  /** Passwordless login — validate the email + one-time code and receive auth tokens. */
  validateLoginOtc(email: string, code: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/login/validate-otc`, { email, code });
  }

  sendVerificationEmail(email: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/resend-verification`, { email });
  }

  passwordResetRequest(email: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/forgot-password`, { email });
  }

  verifyResetCode(email: string, code: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/verify-reset-code`, { email, code });
  }

  updatePassword(data: { email: string; resetToken: string; password: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/update-password`, data);
  }

  updatePasswordLegacy(data: { currentPassword: string; newPassword: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/update-password-legacy`, data);
  }

  loginAsRole(role: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/demo/${role}`, {});
  }

  verifyEmail(userGuid: string, verificationCode: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/verify-email`, { userGuid, code: verificationCode });
  }

  resendVerificationMail(userGuid: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/resend-verification`, { userGuid });
  }

  /** Existing signed-in account (e.g. Aurora for Providers only) joins Aurora Matrimony — grants MEMBER, no new user. */
  joinAsMember(data: { gender: string; firstName?: string; lastName?: string }): Observable<{ roles: AppRole[]; tempGuid: string | null }> {
    return this.http.post<{ roles: AppRole[]; tempGuid: string | null }>(`${this.baseUrl}/v1/auth/join-as-member`, data);
  }

  /** "Switch Aurora experience": 60-second single-use code for the other web app. */
  createHandoff(target: 'matrimony' | 'providers'): Observable<{ code: string; expiresInSeconds: number }> {
    return this.http.post<{ code: string; expiresInSeconds: number }>(`${this.baseUrl}/v1/auth/handoff`, { target });
  }

  /** Burns a handoff code from Aurora for Providers and returns a session for this app (same shape as login). */
  exchangeHandoff(code: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/auth/handoff/exchange`, { code, target: 'matrimony' });
  }

  // Token
  refreshToken(refreshToken: string): Observable<RefreshTokenResponse> {
    return this.http.post<RefreshTokenResponse>(`${this.baseUrl}/v1/token/refresh`, { refreshToken });
  }

  // Profiles
  getProfiles(params?: Record<string, string | number | boolean>): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles`, { params: params as any });
  }

  getMyProfile(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/me`);
  }

  getProfileByEmail(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/email/${id}`);
  }
  
  getProfileByNewEmail(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/newemail/${id}`);
  }
  
  getProfileById(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/${id}`);
  }

  
  getProfileByCode(code: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/code/${code}`);
  }

  updateNewProfile(data: Record<string, unknown>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/profiles/new`, data);
  }

  updateProfile(data: Record<string, unknown>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/profiles/me`, data);
  }

  uploadPhoto(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post(`${this.baseUrl}/v1/profiles/profile/image`, formData);
  }

  uploadPhotoVariant(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('context', 'profile');
    return this.http.post(`${this.baseUrl}/v1/images/upload-variants`, formData);
  }

  /** Downloads one of our stored images through the API (the bucket has no CORS headers, so a canvas cannot read it directly). */
  fetchStoredImage(url: string): Observable<Blob> {
    const params = new HttpParams().set('url', url);
    return this.http.get(`${this.baseUrl}/v1/images/proxy`, { params, responseType: 'blob' });
  }

  /** Stores the rendered "share profile" card at profile-media/{profileId}-{datetime}.jpg; resolves { data: { imageUrl, fileName } }. */
  uploadProfileMediaImage(profileId: string, image: Blob): Observable<any> {
    const formData = new FormData();
    formData.append('file', image, 'profile-card.jpg');
    formData.append('profileId', profileId);
    return this.http.post(`${this.baseUrl}/v1/images/profile-media`, formData);
  }

  /** Stores a rendered profile poster at social-media/{profileId}-{datetime}.jpg; resolves { data: { imageUrl, fileName } }. */
  uploadSocialMediaImage(profileId: string, image: Blob): Observable<any> {
    const formData = new FormData();
    formData.append('file', image, 'profile-poster.jpg');
    formData.append('profileId', profileId);
    return this.http.post(`${this.baseUrl}/v1/images/social-media`, formData);
  }

  uploadAdmxPhoto(id: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post(`${this.baseUrl}/v1/profiles/profile/admx/image/${id}`, formData);
  }

  uploadHoroscopeDoc(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post(`${this.baseUrl}/v1/profiles/horoscope/document`, formData);
  }

  uploadHoroscopeDocAdmx(id: string, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    return this.http.post(`${this.baseUrl}/v1/profiles/horoscope/admx/document/${id}`, formData);
  }

  addPhoto(url: string, isPrimary = false): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profiles/me/photos`, { url, isPrimary });
  }

  deletePhoto(photoId: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/profiles/me/photos/${photoId}`);
  }

  updateVoiceIntruduction(data: Record<string, unknown>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/profiles/me/voice-introduction`, data);
  }

  // Matches
  generateMatches(count = 4, profileId?: string): Observable<any> {
    const body: Record<string, unknown> = { count };
    if (profileId) body['profileId'] = profileId;
    return this.http.post(`${this.baseUrl}/v1/matches/generate`, body);
  }

  getMatches(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/matches`);
  }

  /** `includeBirthDateMatch` also asks for `birthDateMatchInfo` (an AI call on the API — use only where it is shown). */
  getMatchByUserId(id: string, includeBirthDateMatch = false, lang?: string): Observable<any> {
    const params: Record<string, string> = {};
    if (includeBirthDateMatch) params['includeBirthDateMatch'] = 'true';
    // Report language for birthDateMatchInfo; without it the API uses the saved preference.
    if (includeBirthDateMatch && lang) params['lang'] = lang;
    const options = Object.keys(params).length ? { params } : {};
    return this.http.get(`${this.baseUrl}/v1/matches/user/${id}`, options);
  }
  
  getMatchById(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/matches/${id}`);
  }

  updateMatchStatus(id: string, status: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/matches/${id}/status`, { status });
  }

  // Shortlist
  getShortlisted(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/shortlist`);
  }

  getInterested(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/shortlist/interested`);
  }

  getConnected(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/shortlist/connected`);
  }

  shortlist(matchId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/shortlist/${matchId}/shortlist`, {});
  }

  /** Shortlist by user ID (used from profile/search pages where matchId is unavailable). */
  shortlistUser(userId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/shortlist/user/${userId}`, {});
  }

  removeShortlistUser(userId: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/shortlist/user/${userId}`);
  }

  expressInterest(matchId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/shortlist/${matchId}/interest`, {});
  }

  connectMatch(matchId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/shortlist/${matchId}/connect`, {});
  }

  skipMatch(matchId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/shortlist/${matchId}/skip`, {});
  }

  reconsiderMatch(matchId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/shortlist/${matchId}/reconsider`, {});
  }

  // Chat
  getConversations(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/chat/conversations`);
  }

  getMessages(conversationId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/chat/conversations/${conversationId}/messages`);
  }

  startConversation(receiverId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/chat/conversations`, { receiverId });
  }

  /** `replyToId` quotes an earlier message of the same conversation. */
  sendMessage(conversationId: string, content: string, type = 'text', replyToId?: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/chat/conversations/${conversationId}/messages`, {
      content, type, ...(replyToId ? { replyToId } : {}),
    });
  }

  markAsRead(conversationId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/chat/conversations/${conversationId}/read`, {});
  }

  getIcebreakers(): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/v1/chat/icebreakers`);
  }

  sendAttachment(conversationId: string, file: File, replyToId?: string): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    if (replyToId) formData.append('replyToId', replyToId);
    return this.http.post(`${this.baseUrl}/v1/chat/conversations/${conversationId}/attachments`, formData);
  }

  sendTypingIndicator(conversationId: string, isTyping: boolean): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/chat/conversations/${conversationId}/typing`, { isTyping });
  }

  getTypingStatus(conversationId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/chat/conversations/${conversationId}/typing`);
  }

  /**
   * Soft delete. `everyone` (sender only, within an hour of sending) leaves "This message was
   * deleted" for both members; `me` hides the message from the caller only.
   */
  deleteMessage(conversationId: string, messageId: string, scope: 'everyone' | 'me' = 'everyone'): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/chat/conversations/${conversationId}/messages/${messageId}`, {
      params: { for: scope },
    });
  }

  /** Deletes up to 100 messages of one conversation at once — all or nothing. */
  deleteMessages(conversationId: string, messageIds: string[], scope: 'everyone' | 'me'): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/chat/conversations/${conversationId}/messages/delete`, {
      messageIds, for: scope,
    });
  }

  /** Copies up to 10 messages into up to 5 conversations, marked as forwarded. */
  forwardMessages(messageIds: string[], conversationIds: string[]): Observable<{ forwarded: number }> {
    return this.http.post<{ forwarded: number }>(`${this.baseUrl}/v1/chat/messages/forward`, { messageIds, conversationIds });
  }

  // Interests
  getReceivedInterests(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/interests/received`);
  }

  getSentInterests(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/interests/sent`);
  }

  /** `source` = where the member found the profile (reporting only; never gates sending). */
  sendInterest(toUserId: string, message?: string, source?: InterestSource): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/interests/send`, { toUserId, message, ...(source ? { source } : {}) });
  }

  acceptInterest(interestId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/interests/${interestId}/accept`, {});
  }

  acceptInterestByLink(interestId: string, guid: string): Observable<{
    success: boolean;
    message: string;
    requesterName: string;
    requesterUserId: number;
  }> {
    return this.http.patch<any>(`${this.baseUrl}/v1/interests/${interestId}/accept/${guid}`, {});
  }

  declineInterest(interestId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/interests/${interestId}/decline`, {});
  }

  /** Sender retracts a pending interest (kept as history). */
  withdrawInterest(interestId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/interests/${interestId}/withdraw`, {});
  }

  /** Recipient opened a received interest ("New" → "Viewed"). */
  markInterestRead(interestId: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/interests/${interestId}/read`, {});
  }

  // My Interests (member interactions) — always scoped to the signed-in member
  getInteractionDashboard(): Observable<InteractionDashboard> {
    return this.http.get<InteractionDashboard>(`${this.baseUrl}/v1/member-interactions/dashboard`);
  }

  getInteractions(query: InteractionQuery): Observable<InteractionListResponse> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
    }
    return this.http.get<InteractionListResponse>(`${this.baseUrl}/v1/member-interactions`, { params });
  }

  // Calls (premium)
  initiateCall(conversationId: string, type: 'audio' | 'video'): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/calls/initiate`, { conversationId, type });
  }

  getCallHistory(conversationId?: string): Observable<any> {
    const params: Record<string, string> = {};
    if (conversationId) params['conversationId'] = conversationId;
    return this.http.get(`${this.baseUrl}/v1/calls/history`, { params });
  }

  endCall(callId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/calls/${callId}/end`, {});
  }

  heartbeat(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/v1/user/heartbeat`, {});
  }

  // User online status
  getUserOnlineStatus(userId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/user/${userId}/status`);
  }

  revealPhoneNumber(userId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/user/${userId}/phone`);
  }

  // Connected profiles for chat list
  getConnectedProfiles(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/shortlist/connected`);
  }

  blockUser(userId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/user/${userId}/block`, {});
  }

  reportUser(userId: string, reason: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/user/${userId}/report`, { reason });
  }

  // Premium
  getPlans(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/premium/plans`);
  }

  /** billingPeriod sets the end date (1 month / 1 year); omitted → the API's legacy term per tier. */
  subscribePlan(planId: string, billingPeriod?: 'monthly' | 'yearly'): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/premium/subscribe/${planId}`, billingPeriod ? { billingPeriod } : {});
  }

  getRole(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/user/role`);
  }

  // Admin
  getAdminStats(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/stats`);
  }

  getAdminUsers(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/users`);
  }

  updateUserStatus(userId: string, status: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/admin/users/${userId}/status`, { status });
  }

  getMatchAnalytics(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/analytics/matches`);
  }

  getRegistrationTrends(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/analytics/registrations`);
  }

  getMatchWeights(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/match-weights`);
  }

  updateMatchWeights(weights: Record<string, number>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/admin/match-weights`, weights);
  }

  // Member reports and erasure of deleted accounts (admin only)
  getMemberReports(status: MemberReportStatus | '', page: number, limit: number): Observable<MemberReportPage> {
    const params: Record<string, string | number> = { page, limit, ...(status ? { status } : {}) };
    return this.http.get<{ data: MemberReportPage }>(`${this.baseUrl}/v1/admin/member-reports`, { params }).pipe(map(r => r.data));
  }

  getMemberReport(id: string): Observable<MemberReportDetail> {
    return this.http.get<{ data: MemberReportDetail }>(`${this.baseUrl}/v1/admin/member-reports/${id}`).pipe(map(r => r.data));
  }

  decideMemberReport(id: string, decision: ReportDecision, note: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/v1/admin/member-reports/${id}/decision`, { decision, ...(note ? { note } : {}) });
  }

  liftMemberSuspension(userId: string): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/v1/admin/member-reports/members/${userId}/lift-suspension`, {});
  }

  getAccountErasure(): Observable<ErasureOverview> {
    return this.http.get<{ data: ErasureOverview }>(`${this.baseUrl}/v1/admin/account-erasure`).pipe(map(r => r.data));
  }

  /** Counts what the next run would erase; changes nothing. */
  dryRunAccountErasure(): Observable<ErasureDryRun> {
    return this.http.post<{ data: ErasureDryRun }>(`${this.baseUrl}/v1/admin/account-erasure/dry-run`, {}).pipe(map(r => r.data));
  }

  /** Site-wide SMS switch (admin only). */
  getSmsSettings(): Observable<SmsSettings> {
    return this.http.get<SmsSettings>(`${this.baseUrl}/v1/admin/settings/sms`);
  }

  updateSmsSettings(enabled: boolean): Observable<SmsSettings> {
    return this.http.patch<SmsSettings>(`${this.baseUrl}/v1/admin/settings/sms`, { enabled });
  }

  // Email history / notification center
  getEmailNotifications(): Observable<any> {
    return this.http.get<any[]>(`${this.baseUrl}/v1/email-history/notifications`);
  }

  getEmailNotificationDetail(guid: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/v1/email-history/${guid}`);
  }

  markEmailOpened(id: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/email-history/${id}/open`, {});
  }

  markEmailRead(id: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/email-history/${id}/read`, {});
  }

  markAllEmailRead(): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/email-history/read-all`, {});
  }

  // Lookup values (cities, occupations, educationLevels)
  getLookupValues(): Observable<{
    cities: { id: number; name: string }[];
    occupations: { id: number; name: string }[];
    educationLevels: { id: number; name: string }[];
  }> {
    return this.http.get<any>(`${this.baseUrl}/v1/lookup/values`);
  }

  /** Rashi / Nakshatra / Manglik names in each supported language (display only, public). */
  getAstrologyTerms(): Observable<AstrologyTerms> {
    return this.http.get<AstrologyTerms>(`${this.baseUrl}/v1/lookup/astrology-terms`);
  }

  // Countries / States
  getCountries(): Observable<{
    status: boolean;
    message: string;
    data: { id: string; name: string; isoCode: string; createdAt: string }[];
    timestamp: string;
  }> {
    return this.http.get<any>(`${this.baseUrl}/v1/countries`);
  }

  getCountryStates(countryId: string): Observable<{ id: string; code: string; name: string; countryId: string }[]> {
    return this.http.get<any>(`${this.baseUrl}/v1/countries/${countryId}/states`);
  }

  // Notifications
  getNotifications(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/notifications`);
  }

  markNotificationRead(id: string): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/notifications/${id}/read`, {});
  }

  markAllNotificationsRead(): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/notifications/read-all`, {});
  }

  // Feedback (user)
  submitFeedback(data: { category: string; rating: number; subject: string; message: string, isAnonymous: boolean }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/feedback`, data);
  }

  // Feedback (admin)
  getAdminFeedbacks(filter: { status?: string; search?: string; category?: string; page?: number; limit?: number } = {}): Observable<any> {
    const params: Record<string, string | number> = {};
    if (filter.status)   params['status']   = filter.status;
    if (filter.search)   params['search']   = filter.search;
    if (filter.category) params['category'] = filter.category;
    if (filter.page)     params['page']     = filter.page;
    if (filter.limit)    params['limit']    = filter.limit;
    return this.http.get(`${this.baseUrl}/v1/feedback`, { params });
  }

  approveAdminFeedback(id: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/feedback/${id}/approve`, {});
  }

  rejectAdminFeedback(id: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/feedback/${id}/reject`, {});
  }

  resolveAdminFeedback(id: string): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/feedback/${id}/resolve`, {});
  }

  deleteAdminFeedback(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/feedback/${id}`);
  }

  // Settings
  updateNotificationSettings(data: Partial<{
    emailMatches: boolean; emailMessages: boolean; emailInterests: boolean;
    emailMarketing: boolean; smsAlerts: boolean; pushMatches: boolean; pushMessages: boolean;
  }>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/settings/me/notifications`, data);
  }

  updatePrivacySettings(data: Partial<{
    showOnlineStatus: boolean; showReadReceipts: boolean;
    profileIndexed: boolean; allowMessageFrom: 'everyone' | 'matches' | 'none';
  }>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/settings/me/privacy`, data);
  }

  /** Appearance preferences (navigation theme + light/dark/system); defaults when never saved. */
  getUserPreferences(): Observable<UserPreferencesDto> {
    return this.http.get<UserPreferencesDto>(`${this.baseUrl}/v1/settings/me/preferences`);
  }

  /** Partial update; returns the persisted values. */
  updateUserPreferences(patch: UpdateUserPreferencesDto): Observable<UserPreferencesDto> {
    return this.http.patch<UserPreferencesDto>(`${this.baseUrl}/v1/settings/me/preferences`, patch);
  }

  deactivateAccount(): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/settings/me/deactivate`, {});
  }

  deleteAccount(): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/settings/me/delete`, {});
  }

   // For testing/demo purposes - not part of original API spec

  // Users
  getAllUsers(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/users`);
  }

  getUserById(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/users/${id}`);
  }

  // Match Fixed — profile-scoped (authenticated)
  createMatchFixed(dto: Record<string, unknown>): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profile/match-fixed`, dto);
  }

  getMyMatchFixed(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profile/match-fixed/me`);
  }

  getMatchFixedById(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profile/match-fixed/${id}`);
  }

  updateMatchFixed(id: string, dto: Record<string, unknown>): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/profile/match-fixed/${id}`, dto);
  }

  deleteMatchFixed(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/profile/match-fixed/${id}`);
  }

  // Match Fixed — public (no auth)
  getPublicSuccessStories(params?: Record<string, string | number>): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/match-fixed/public`, { params: params as any });
  }

  getFeaturedSuccessStories(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/match-fixed/public/featured`);
  }

  getSuccessStats(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/match-fixed/public/stats`);
  }

  getSuccessStoryById(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/match-fixed/public/${id}`);
  }

  // Match Fixed — admin
  getMatchFixedAdminDashboard(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/match-fixed/admin/dashboard`);
  }

  verifyMatchFixedPartner(id: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/match-fixed/admin/${id}/verify`, {});
  }

  uploadMatchFixedPhoto(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('context', 'match-fixed');
    //return this.http.post(`${this.baseUrl}/v1/profiles/profile/image`, formData);
    //return this.http.post(`${this.baseUrl}/v1/images/upload`, formData);
    return this.http.post(`${this.baseUrl}/v1/images/upload-variants`, formData);
  }

  deleteUser(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/users/${id}`);
  }

  //admin - profile management
  adminUpdateProfile(userId: string, data: Partial<UserProfile>): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/admin/users/${userId}/profile`, data);
  }

  getProfileByIdAdmx(id: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/profiles/admx/${id}`);
  }

  updateNewProfileAdmx(id: string, data: UserProfile): Observable<any> {
    return this.http.patch(`${this.baseUrl}/v1/profiles/admx/${id}`, data);
  }

  // Profile share
  shareProfile(data: {
    profileId?: string;
    profileCode?: string;
    receiverName: string;
    toEmail: string[];
    shareUrl: string;
    subject: string;
    body: string;
    posterImageUrl?: string;
    preview?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profiles/share`, data);
  }

  shareMediaProfile(data: {
    profileId?: string;
    profileCode?: string;
    receiverName: string;
    toEmail: string[];
    shareUrl: string;
    subject: string;
    body: string;
    posterImageUrl?: string;
    preview?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profiles/share-media`, data);
  }

  // Profile share by guest
  shareProfileByGuest(data: {
    profileId?: string;
    profileCode?: string;
    receiverName: string;
    toEmail: string[];
    shareUrl: string;
    subject: string;
    body: string;
    posterImageUrl?: string;
    preview?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profiles/gshare`, data);
  }

  shareMediaProfileByGuest(data: {
    profileId?: string;
    profileCode?: string;
    receiverName: string;
    toEmail: string[];
    shareUrl: string;
    subject: string;
    body: string;
    posterImageUrl?: string;
    preview?: boolean;
  }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/profiles/gshare-media`, data);
  }

  // Blog (public, no auth) — published articles only
  getPublicBlogPosts(page = 1, pageSize = 12): Observable<{ data: PublicBlogPost[] }> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<{ data: PublicBlogPost[] }>(`${this.baseUrl}/v1/public/blog/posts`, { params });
  }

  getPublicBlogPost(id: string): Observable<PublicBlogPost> {
    return this.http.get<PublicBlogPost>(`${this.baseUrl}/v1/public/blog/posts/${encodeURIComponent(id)}`);
  }

  // Contact
  createContact(data: { firstName: string; lastName: string; email: string; mobile?: string; message: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/contact`, data);
  }

  // Safety Tips — public
  getSafetyTips(): Observable<any> {
    // Paginated (default 20); 100 is the API's maximum, so one page holds all.
    return this.http.get(`${this.baseUrl}/v1/safety-tips`, { params: { limit: 100 } });
  }

  // Mobile Verification
  getMobileVerificationStatus(): Observable<MobileVerificationStatus> {
    return this.http.get<MobileVerificationStatus>(`${this.baseUrl}/v1/users/mobile/status`);
  }

  sendMobileVerification(mobileNumber: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/users/mobile/send-verification`, { mobileNumber });
  }

  verifyMobileOtp(mobileNumber: string, otpCode: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/users/mobile/verify`, { mobileNumber, otpCode });
  }

  resendMobileVerification(mobileNumber: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/users/mobile/resend-verification`, { mobileNumber });
  }

  // Voice Introduction
  uploadVoiceIntroduction(file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file, file.name);
    formData.append('context', 'voice');
    //return this.http.post<{ url: string }>(`${this.baseUrl}/v1/images/upload-variants`, formData);
    return this.http.post<{ url: string }>(`${this.baseUrl}/v1/profile/voice/upload`, formData);
  }

  // Profile Trust Indicator
  getProfileTrustIndicator(profileId: string): Observable<ProfileTrustIndicator> {
    return this.http.get<ProfileTrustIndicator>(`${this.baseUrl}/v1/audit-log/profile-indicator/${profileId}`);
  }

  // AI Search
  aiSearch(body: AiSearchRequest): Observable<AiSearchResponse> {
    return this.http.post<AiSearchResponse>(`${this.baseUrl}/v1/search/ai`, body);
  }

  getAiSearchSuggestions(q: string, limit = 8): Observable<SearchSuggestionsResponse> {
    const params = new HttpParams().set('q', q).set('limit', limit);
    return this.http.get<SearchSuggestionsResponse>(`${this.baseUrl}/v1/search/ai/suggestions`, { params });
  }

  // Search Analytics — admin
  adminGetFallbackRate(days: number): Observable<FallbackRate> {
    const params = new HttpParams().set('days', days);
    return this.http.get<FallbackRate>(`${this.baseUrl}/v1/admin/search-analytics/fallback-rate`, { params });
  }

  adminGetSearchTrends(facet: TrendFacet, limit: number, days: number): Observable<FacetCount[]> {
    const params = new HttpParams().set('facet', facet).set('limit', limit).set('days', days);
    return this.http.get<FacetCount[]>(`${this.baseUrl}/v1/admin/search-analytics/trends`, { params });
  }

  adminGetPopularTraits(limit: number, days: number): Observable<FacetCount[]> {
    const params = new HttpParams().set('limit', limit).set('days', days);
    return this.http.get<FacetCount[]>(`${this.baseUrl}/v1/admin/search-analytics/popular-traits`, { params });
  }

  adminGetFailedSearches(limit: number, days: number): Observable<FailedSearch[]> {
    const params = new HttpParams().set('limit', limit).set('days', days);
    return this.http.get<FailedSearch[]>(`${this.baseUrl}/v1/admin/search-analytics/failed-searches`, { params });
  }

  // Safety Tips — admin
  adminGetSafetyTips(): Observable<any> {
    return this.http.get(`${this.baseUrl}/v1/admin/safety-tips`);
  }
  adminCreateSafetyTip(dto: Record<string, unknown>): Observable<any> {
    return this.http.post(`${this.baseUrl}/v1/admin/safety-tips`, dto);
  }
  adminUpdateSafetyTip(id: string, dto: Record<string, unknown>): Observable<any> {
    return this.http.put(`${this.baseUrl}/v1/admin/safety-tips/${id}`, dto);
  }
  adminDeleteSafetyTip(id: string): Observable<any> {
    return this.http.delete(`${this.baseUrl}/v1/admin/safety-tips/${id}`);
  }

  // Profile Visits — "recently viewed" history
  getRecentProfileVisits(page = 1, limit = 20): Observable<PaginatedProfileVisits> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<PaginatedProfileVisits>(`${this.baseUrl}/v1/profile-visits/recent`, { params });
  }

  getFrequentProfileVisits(page = 1, limit = 20): Observable<PaginatedProfileVisits> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<PaginatedProfileVisits>(`${this.baseUrl}/v1/profile-visits/frequent`, { params });
  }

  getProfileVisitStats(): Observable<VisitStats> {
    return this.http.get<VisitStats>(`${this.baseUrl}/v1/profile-visits/stats`);
  }

  deleteProfileVisit(profileId: string): Observable<ProfileVisitMutationResult> {
    return this.http.delete<ProfileVisitMutationResult>(`${this.baseUrl}/v1/profile-visits/${profileId}`);
  }

  clearProfileVisitHistory(): Observable<ProfileVisitMutationResult> {
    return this.http.delete<ProfileVisitMutationResult>(`${this.baseUrl}/v1/profile-visits`);
  }

  // Personality Assessment
  getPersonalityQuestions(lang?: string): Observable<PersonalityQuestionsResponse> {
    const params = lang ? new HttpParams().set('lang', lang) : undefined;
    return this.http.get<PersonalityQuestionsResponse>(`${this.baseUrl}/v1/personality/questions`, { params });
  }

  startPersonalityAssessment(profileId?: string): Observable<StartAssessmentResponse> {
    return this.http.post<StartAssessmentResponse>(
      `${this.baseUrl}/v1/personality/assessment/start`,
      profileId ? { profileId } : {},
    );
  }

  submitPersonalityAssessment(dto: SubmitAssessmentRequest): Observable<AssessmentResult> {
    return this.http.post<AssessmentResult>(`${this.baseUrl}/v1/personality/assessment/submit`, dto);
  }

  getMyPersonalityResult(): Observable<AssessmentResult> {
    return this.http.get<AssessmentResult>(`${this.baseUrl}/v1/personality/profile/me`);
  }

  getPersonalityResult(profileId: string): Observable<AssessmentResult> {
    return this.http.get<AssessmentResult>(
      `${this.baseUrl}/v1/personality/profile/${encodeURIComponent(profileId)}`,
    );
  }

  getPersonalityCompatibility(profileIdA: string, profileIdB: string): Observable<PersonalityCompatibility> {
    return this.http.get<PersonalityCompatibility>(
      `${this.baseUrl}/v1/personality/match/${encodeURIComponent(profileIdA)}/${encodeURIComponent(profileIdB)}`,
    );
  }

  // Aurora Discover — member (all require a signed-in member)
  getDiscoverCategories(): Observable<DiscoverCategory[]> {
    return this.http.get<DiscoverCategory[]>(`${this.baseUrl}/v1/discovery/categories`);
  }

  /** Any active category (astrologer, marriage-hall, photography, …). */
  searchDiscoverProviders(category: string, query: DiscoverSearchQuery): Observable<ProviderSearchResponse> {
    return this.http.get<ProviderSearchResponse>(`${this.baseUrl}/v1/discovery/providers`, {
      params: discoverParams({ ...query, category }),
    });
  }

  /** Listing detail; `category` makes the API return that category's details and 404 if not listed there. */
  getDiscoverProvider(id: string, category: string, origin: DiscoverSearchQuery = {}): Observable<ProviderDetail> {
    return this.http.get<ProviderDetail>(`${this.baseUrl}/v1/discovery/providers/${encodeURIComponent(id)}`, {
      params: discoverParams({ ...origin, category }),
    });
  }

  getDiscoverProviderContact(id: string): Observable<ProviderContact> {
    return this.http.post<ProviderContact>(`${this.baseUrl}/v1/discovery/providers/${encodeURIComponent(id)}/contact`, {});
  }

  getDiscoverReviews(providerId: string, page = 1, limit = 10): Observable<DiscoverReviewList> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<DiscoverReviewList>(
      `${this.baseUrl}/v1/discovery/providers/${encodeURIComponent(providerId)}/reviews`, { params },
    );
  }

  createDiscoverReview(providerId: string, dto: CreateReviewRequest): Observable<DiscoverReview> {
    return this.http.post<DiscoverReview>(
      `${this.baseUrl}/v1/discovery/providers/${encodeURIComponent(providerId)}/reviews`, dto,
    );
  }

  getDiscoverFavorites(page = 1, limit = 20): Observable<Paged<ProviderCard>> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<Paged<ProviderCard>>(`${this.baseUrl}/v1/discovery/favorites`, { params });
  }

  addDiscoverFavorite(providerId: string): Observable<FavoriteResult> {
    return this.http.post<FavoriteResult>(`${this.baseUrl}/v1/discovery/favorites/${encodeURIComponent(providerId)}`, {});
  }

  removeDiscoverFavorite(providerId: string): Observable<FavoriteResult> {
    return this.http.delete<FavoriteResult>(`${this.baseUrl}/v1/discovery/favorites/${encodeURIComponent(providerId)}`);
  }

  // Aurora Discover — admin
  getAdminDiscoverCategories(): Observable<DiscoverCategory[]> {
    return this.http.get<DiscoverCategory[]>(`${this.baseUrl}/v1/admin/discovery/categories`);
  }

  updateAdminDiscoverCategory(id: number, dto: Partial<Pick<DiscoverCategory, 'name' | 'description' | 'isActive' | 'displayOrder'>>): Observable<DiscoverCategory> {
    return this.http.patch<DiscoverCategory>(`${this.baseUrl}/v1/admin/discovery/categories/${id}`, dto);
  }

  getAdminDiscoverProviders(query: AdminProviderQuery): Observable<Paged<AdminProviderSummary>> {
    return this.http.get<Paged<AdminProviderSummary>>(`${this.baseUrl}/v1/admin/discovery/providers`, {
      params: discoverParams(query as Record<string, unknown>),
    });
  }

  getAdminDiscoverProvider(id: string): Observable<AdminProvider> {
    return this.http.get<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}`);
  }

  createAdminDiscoverProvider(dto: ProviderInput): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers`, dto);
  }

  updateAdminDiscoverProvider(id: string, dto: Partial<ProviderInput>): Observable<AdminProvider> {
    return this.http.patch<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}`, dto);
  }

  deleteAdminDiscoverProvider(id: string): Observable<{ id: string; deleted: true }> {
    return this.http.delete<{ id: string; deleted: true }>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}`);
  }

  restoreAdminDiscoverProvider(id: string): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/restore`, {});
  }

  setAdminDiscoverVerification(id: string, status: VerificationStatus, notes?: string | null): Observable<AdminProvider> {
    return this.http.patch<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/verification`, { status, notes: notes ?? null },
    );
  }

  addAdminDiscoverLocation(id: string, dto: LocationInput): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/locations`, dto);
  }

  updateAdminDiscoverLocation(id: string, locationId: string, dto: LocationInput): Observable<AdminProvider> {
    return this.http.patch<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/locations/${encodeURIComponent(locationId)}`, dto,
    );
  }

  deleteAdminDiscoverLocation(id: string, locationId: string): Observable<AdminProvider> {
    return this.http.delete<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/locations/${encodeURIComponent(locationId)}`,
    );
  }

  uploadAdminDiscoverMedia(id: string, file: File, caption: string | null, setAsPhoto: boolean): Observable<AdminProvider> {
    const form = new FormData();
    form.append('file', file);
    if (caption) form.append('caption', caption);
    form.append('setAsPhoto', String(setAsPhoto));
    return this.http.post<AdminProvider>(`${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/media`, form);
  }

  deleteAdminDiscoverMedia(id: string, mediaId: string): Observable<AdminProvider> {
    return this.http.delete<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/media/${encodeURIComponent(mediaId)}`,
    );
  }

  getAdminDiscoverReviews(query: { status?: ReviewStatus; providerId?: string; page?: number; limit?: number }): Observable<Paged<AdminReview>> {
    return this.http.get<Paged<AdminReview>>(`${this.baseUrl}/v1/admin/discovery/reviews`, {
      params: discoverParams(query as Record<string, unknown>),
    });
  }

  moderateAdminDiscoverReview(id: string, status: ReviewStatus, note?: string | null): Observable<{ id: string; status: ReviewStatus }> {
    return this.http.patch<{ id: string; status: ReviewStatus }>(
      `${this.baseUrl}/v1/admin/discovery/reviews/${encodeURIComponent(id)}`, { status, note: note ?? null },
    );
  }

  // Aurora Discover — admin: provider submissions, claims, management
  reviewAdminDiscoverSubmission(id: string, decision: ReviewDecision, note?: string | null): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/review`, { decision, note: note ?? null },
    );
  }

  setAdminDiscoverManagement(id: string, managementType: ManagementType, ownerEmail?: string): Observable<AdminProvider> {
    return this.http.post<AdminProvider>(
      `${this.baseUrl}/v1/admin/discovery/providers/${encodeURIComponent(id)}/management`, { managementType, ownerEmail },
    );
  }

  getAdminDiscoverClaims(query: { status?: ClaimStatus; page?: number; limit?: number }): Observable<Paged<ListingClaim>> {
    return this.http.get<Paged<ListingClaim>>(`${this.baseUrl}/v1/admin/discovery/claims`, {
      params: discoverParams(query),
    });
  }

  decideAdminDiscoverClaim(id: string, status: 'APPROVED' | 'REJECTED', note?: string | null): Observable<ListingClaim> {
    return this.http.patch<ListingClaim>(
      `${this.baseUrl}/v1/admin/discovery/claims/${encodeURIComponent(id)}`, { status, note: note ?? null },
    );
  }

  // Aurora Discover — Provider Portal ("For Providers"); same login/JWT as members
  registerDiscoverProvider(dto: ProviderRegisterRequest): Observable<{ message: string; email: string }> {
    return this.http.post<{ message: string; email: string }>(`${this.baseUrl}/v1/provider-portal/register`, dto);
  }

  getProviderPortalCategories(): Observable<DiscoverCategory[]> {
    return this.http.get<DiscoverCategory[]>(`${this.baseUrl}/v1/provider-portal/categories`);
  }

  getProviderDashboard(): Observable<ProviderDashboard> {
    return this.http.get<ProviderDashboard>(`${this.baseUrl}/v1/provider-portal/me`);
  }

  createProviderListing(dto: ProviderInput): Observable<ProviderListing> {
    return this.http.post<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings`, dto);
  }

  getProviderListing(id: string): Observable<ProviderListing> {
    return this.http.get<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}`);
  }

  updateProviderListing(id: string, dto: Partial<ProviderInput>): Observable<ProviderListing> {
    return this.http.patch<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}`, dto);
  }

  submitProviderListing(id: string): Observable<ProviderListing> {
    return this.http.post<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/submit`, {});
  }

  addProviderLocation(id: string, dto: LocationInput): Observable<ProviderListing> {
    return this.http.post<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/locations`, dto);
  }

  updateProviderLocation(id: string, locationId: string, dto: LocationInput): Observable<ProviderListing> {
    return this.http.patch<ProviderListing>(
      `${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/locations/${encodeURIComponent(locationId)}`, dto,
    );
  }

  deleteProviderLocation(id: string, locationId: string): Observable<ProviderListing> {
    return this.http.delete<ProviderListing>(
      `${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/locations/${encodeURIComponent(locationId)}`,
    );
  }

  uploadProviderMedia(id: string, file: File, caption: string | null, setAsPhoto: boolean): Observable<ProviderListing> {
    const form = new FormData();
    form.append('file', file);
    if (caption) form.append('caption', caption);
    form.append('setAsPhoto', String(setAsPhoto));
    return this.http.post<ProviderListing>(`${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/media`, form);
  }

  deleteProviderMedia(id: string, mediaId: string): Observable<ProviderListing> {
    return this.http.delete<ProviderListing>(
      `${this.baseUrl}/v1/provider-portal/listings/${encodeURIComponent(id)}/media/${encodeURIComponent(mediaId)}`,
    );
  }

  geocodeProviderPortal(country: string, postalCode?: string, city?: string, state?: string): Observable<GeocodeResult> {
    return this.http.get<GeocodeResult>(`${this.baseUrl}/v1/provider-portal/geocode`, {
      params: discoverParams({ country, postalCode, city, state }),
    });
  }

  searchClaimableListings(q: string, category?: string): Observable<ClaimableListing[]> {
    return this.http.get<ClaimableListing[]>(`${this.baseUrl}/v1/provider-portal/claimable`, {
      params: discoverParams({ q, category }),
    });
  }

  createListingClaim(dto: CreateClaimRequest): Observable<ListingClaim> {
    return this.http.post<ListingClaim>(`${this.baseUrl}/v1/provider-portal/claims`, dto);
  }

  cancelListingClaim(id: string): Observable<ListingClaim> {
    return this.http.delete<ListingClaim>(`${this.baseUrl}/v1/provider-portal/claims/${encodeURIComponent(id)}`);
  }

  geocodeAdminDiscover(country: string, postalCode?: string, city?: string, state?: string): Observable<GeocodeResult> {
    return this.http.get<GeocodeResult>(`${this.baseUrl}/v1/admin/discovery/geocode`, {
      params: discoverParams({ country, postalCode, city, state }),
    });
  }

}
