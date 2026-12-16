import { Component, ChangeDetectionStrategy, inject, signal, computed, OnInit, DestroyRef, effect, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LowerCasePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { MaterialModule } from '../../shared/modules/material.module';
import { AuthService, ProfileVisitService, SearchService } from '../../services';
import { SearchFilters } from '../../services/search.service';
import { MatchService } from '../../services';
import { InterestService } from '../../services/interest.service';
import { UserProfile } from '../../models/user.model';
import { CommonService } from '../../services/common.service';
import { ImageViewerDialogComponent } from '../../features/match-fixed/image-viewer-dialog/image-viewer-dialog.component';
import {
  ShareProfileComponent,
  ShareProfileData,
} from '../../shared/components/share-profile/share-profile.component';
import { ShareToMediaComponent } from '../../shared/components/share-to-media/share-to-media.component';
import { AiSearchService } from '../../services/ai-search.service';
import {
  IntentChip, SearchIntent, SearchMode, SEARCH_MODE_LABELS,
} from '../../models/ai-search.model';
import { AiSearchBoxComponent } from './components/ai-search-box/ai-search-box.component';
import { AiIntentChipsComponent } from './components/ai-intent-chips/ai-intent-chips.component';
import { AiSuggestionsPanelComponent } from './components/ai-suggestions-panel/ai-suggestions-panel.component';
import { SearchWithinResultsComponent } from './components/search-within-results/search-within-results.component';
import {
  GuestPromptDialogComponent, GuestPromptData,
} from './components/guest-prompt-dialog/guest-prompt-dialog.component';
import { onSelectSearchKeydown } from '../../shared/utils/select-search.util';
import { SelectSearchDirective } from '../../shared/directives/select-search.directive';
import { RecentlyVisitedProfileComponent } from '../../shared/components/recently-visited-profile/recently-visited-profile';
import { VideoDialogComponent, VideoDialogData } from '../../shared/components/video-dialog/video-dialog.component';
import { PersonalityTypeChipComponent } from '../../features/personality/components/personality-type-chip/personality-type-chip.component';

/** How many AI results a guest sees before the registration prompt. */
const GUEST_AI_LIMIT = 6;

@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SelectSearchDirective,
    FormsModule, LowerCasePipe, RouterLink, MaterialModule, PersonalityTypeChipComponent,
    AiSearchBoxComponent, AiIntentChipsComponent,
    AiSuggestionsPanelComponent, SearchWithinResultsComponent,
    RecentlyVisitedProfileComponent,
  ],
  templateUrl: './search.html',
  styleUrl: './search.scss',
})
export class SearchComponent implements OnInit {
  private readonly matchService    = inject(MatchService);
  private readonly interestService = inject(InterestService);
  private readonly snackBar        = inject(MatSnackBar);
  private readonly dialog          = inject(MatDialog);
  protected readonly searchService   = inject(SearchService);
  protected readonly commonService   = inject(CommonService);
  private readonly authService     = inject(AuthService);
  private readonly profileVisitService = inject(ProfileVisitService);
  private readonly router          = inject(Router);
  private readonly route           = inject(ActivatedRoute);

  protected readonly filtersOpen    = signal(false);
  private readonly shortlistedIds  = signal<Set<string>>(new Set());
  protected readonly interestSentIds = signal<Set<string>>(new Set());

  /** Lets arrows/Enter reach mat-select while typing in a panel search box. */
  protected readonly onSelectSearchKeydown = onSelectSearchKeydown;

  // Per-dropdown inline search text
  protected readonly citySearch       = signal('');
  protected readonly occupationSearch = signal('');
  protected readonly educationSearch  = signal('');
  protected readonly religionSearch   = signal('');


  /**
   * RecentlyVisitedProfileComponent stays mounted unconditionally below (so it
   * still runs its own fetch/guest/empty-state logic exactly as it does
   * everywhere else) — this only controls whether the wrapping section is
   * visible, reading the same shared ProfileVisitService signal the component
   * itself populates. Guests never populate it (the component skips fetching
   * when signed out), so the section naturally stays hidden for them too.
   */
  protected readonly hasRecentlyVisited = computed(() => this.profileVisitService.profiles().length > 0);

  
  protected readonly filteredCities = computed(() => {
    const q = this.citySearch().toLowerCase().trim();
    const all = this.searchService.availableCities();
    return q ? all.filter(c => c.toLowerCase().includes(q)) : all;
  });
  protected readonly filteredOccupations = computed(() => {
    const q = this.occupationSearch().toLowerCase().trim();
    const all = this.searchService.availableOccupations();
    return q ? all.filter(o => o.toLowerCase().includes(q)) : all;
  });
  protected readonly filteredEducation = computed(() => {
    const q = this.educationSearch().toLowerCase().trim();
    const all = this.searchService.availableEducation();
    return q ? all.filter(e => e.toLowerCase().includes(q)) : all;
  });
  protected readonly filteredReligions = computed(() => {
    const q = this.religionSearch().toLowerCase().trim();
    const all = this.searchService.availableReligions;
    return q ? all.filter(r => r.toLowerCase().includes(q)) : all;
  });

  // ── AI search ───────────────────────────────────────────────────────────────
  protected readonly ai = inject(AiSearchService);
  protected readonly SearchMode = SearchMode;
  protected readonly modeLabels = SEARCH_MODE_LABELS;

  /** Client-side narrowing of whatever is already on screen. */
  protected readonly searchWithin = signal('');

  /** AI results take over the grid once an AI search has run. */
  protected readonly activeProfiles = computed<UserProfile[]>(() =>
    this.ai.aiActive() ? this.ai.profiles() : this.searchService.results());

  protected readonly visibleProfiles = computed<UserProfile[]>(() => {
    const q = this.searchWithin().trim().toLowerCase();
    const list = this.activeProfiles();
    if (!q) return list;
    return list.filter(p =>
      [
        p.firstName, p.lastName, p.location?.city,
        p.occupation?.title, p.religion, p.education?.level,
      ].some(field => (field ?? '').toLowerCase().includes(q)));
  });

  protected readonly isBusy = computed(() =>
    this.ai.isSearching() || this.searchService.isLoading());

  protected readonly hasMore = computed(() =>
    this.ai.aiActive() ? this.ai.hasMore() : this.searchService.hasMore());

  protected readonly resultCount = computed(() =>
    this.ai.aiActive() ? this.ai.totalResults() : this.searchService.results().length);

  /** Any traditional filter beyond the default gender counts as "in use". */
  private traditionalIsActive(): boolean {
    const f = this.searchService.filters();
    return !!(f.query || f.religions?.length || f.locations?.length ||
              f.education?.length || f.occupations?.length);
  }

  protected async runAiSearch(query: string): Promise<void> {
    // Guests get a capped preview; the AI panel shows the upsell alongside it.
    await this.ai.search(query, 1, this.isGuest() ? GUEST_AI_LIMIT : 20);
    const intent = this.ai.searchIntent();
    if (intent) this.applyIntentToFilters(intent);
    this.ai.setTraditionalActive(this.traditionalIsActive());
  }

  protected async onChipRemoved(chip: IntentChip): Promise<void> {
    // Clear the mirrored filter first, or the sidebar would still show the
    // facet the member just dismissed.
    this.clearFilterForChip(chip);
    await this.ai.removeChip(chip);
    const intent = this.ai.searchIntent();
    if (intent) this.applyIntentToFilters(intent);
    this.ai.setTraditionalActive(this.traditionalIsActive());
  }

  /** Only clears the one facet the chip owns — other filters are left alone. */
  private clearFilterForChip(chip: IntentChip): void {
    switch (chip.key) {
      case 'profession': this.searchService.setDefaultFilters({ occupations: [] }); break;
      case 'education':  this.searchService.setDefaultFilters({ education: [] });   break;
      case 'religion':   this.searchService.setDefaultFilters({ religions: [] });   break;
      case 'city':
      case 'state':
      case 'country':    this.searchService.setDefaultFilters({ locations: [] });   break;
      case 'gender':     this.searchService.setDefaultFilters({ gender: '' });      break;
      default: break;
    }
  }

  protected async onFollowUpSelected(text: string): Promise<void> {
    await this.runAiSearch(text);
  }

  protected onAiCleared(): void {
    this.searchWithin.set('');
    this.ai.setTraditionalActive(this.traditionalIsActive());
  }

  /**
   * Every traditional filter edit goes through here so the existing behaviour is
   * untouched, and an active AI search is re-run with the edited facets folded in.
   */
  protected onFilterChange<K extends keyof SearchFilters>(key: K, value: SearchFilters[K]): void {
    this.searchService.updateFilter(key, value);
    this.ai.setTraditionalActive(this.traditionalIsActive());

    if (!this.ai.aiActive()) return;
    const merged = this.mergeFiltersIntoIntent(this.ai.searchIntent() ?? {});
    void this.ai.applyIntent(merged);
  }

  /**
   * Mirrors the extracted intent into the traditional filters so the member can
   * see and adjust what the AI understood.
   *
   * Uses setDefaultFilters rather than updateFilter on purpose: updateFilter
   * would kick off a debounced traditional search and immediately overwrite the
   * AI results we just rendered.
   */
  private applyIntentToFilters(intent: SearchIntent): void {
    const patch: Partial<SearchFilters> = {};
    if (intent.gender === 'bride' || intent.gender === 'groom') patch.gender = intent.gender;
    if (intent.religion)  patch.religions   = [intent.religion];
    if (intent.education) patch.education   = [intent.education];
    if (intent.profession) patch.occupations = [intent.profession];

    const place = intent.city ?? intent.state ?? intent.country;
    if (place) patch.locations = [place];

    if (Object.keys(patch).length) this.searchService.setDefaultFilters(patch);
  }

  /**
   * Folds the traditional filters back into the intent. The filters are
   * multi-select while the intent holds one value per facet, so the first
   * selection wins.
   */
  private mergeFiltersIntoIntent(intent: SearchIntent): SearchIntent {
    const f = this.searchService.filters();
    return {
      ...intent,
      gender:     f.gender || intent.gender,
      religion:   f.religions?.[0]   ?? intent.religion,
      education:  f.education?.[0]   ?? intent.education,
      profession: f.occupations?.[0] ?? intent.profession,
      city:       f.locations?.[0]   ?? intent.city,
    };
  }

  // ── Guest mode ──────────────────────────────────────────────────────────────
  protected readonly isAuthenticated = computed(() => this.authService.authenticated());
  protected readonly isGuest = computed(() => !this.isAuthenticated());

  /** Heading copy differs so guests understand they are browsing, not matching. */
  protected readonly pageTitle = computed(() =>
    this.isGuest() ? 'Browse Brides & Grooms' : 'Find Your Match');

  protected readonly guestLimitReached = this.searchService.guestLimitReached;

  /** Insert a registration CTA after every Nth profile card. */
  protected readonly CTA_EVERY = 6;
  protected shouldShowCta(index: number): boolean {
    if (!this.isGuest()) return false;
    const position = index + 1;
    return position % this.CTA_EVERY === 0 && position < this.visibleProfiles().length;
  }

  isSelf(profile: UserProfile | null | undefined): boolean {
    const myId = this.authService.user()?.id;
    return !!myId && myId === profile?.user?.id;
  }

  /** Guests cannot act on a profile — buttons render disabled as a nudge. */
  protected canAct(profile: UserProfile | null | undefined): boolean {
    return this.isAuthenticated() && !this.isSelf(profile);
  }

  async ngOnInit(): Promise<void> {
    const authed = this.isAuthenticated();

    if (authed) {
      const userGender = this.authService.user()?.gender;
      const defaultGender: 'bride' | 'groom' | '' =
        userGender === 'groom' ? 'bride' :
        userGender === 'bride' ? 'groom' : '';
      if (defaultGender) {
        this.searchService.setDefaultFilters({ gender: defaultGender });
      }
    } else {
      // Guests have no gender to match against — show everyone.
      this.searchService.setDefaultFilters({ gender: '' });
    }

    // `/search?ai=<query>` (the home page banner search) runs that AI search straight away.
    const aiQuery = (this.route.snapshot.queryParamMap.get('ai') ?? '').trim().slice(0, 500);
    if (aiQuery) {
      this.ai.setQuery(aiQuery);
      void this.runAiSearch(aiQuery);
    }

    // Both of the calls below require a bearer token. Firing them as a guest
    // returns 401s and shows nothing useful, so they are skipped entirely.
    if (!authed) {
      await this.searchService.initialLoad(false);
      return;
    }

    await Promise.all([
      this.searchService.initialLoad(true),
      this.matchService.loadMatchesFromApi(),
      this.interestService.loadInterests(),
    ]);

    const alreadyShortlisted = this.matchService.matches()
      .filter(m => m.status === 'shortlisted')
      .map(m => m.matchedUserId)
      .filter((id): id is string => !!id);

    if (alreadyShortlisted.length) {
      this.shortlistedIds.set(new Set(alreadyShortlisted));
    }

    const alreadySent = this.interestService.sent()
      .filter(i => i.status === 'pending' || i.status === 'accepted')
      .map(i => i.toUserId)
      .filter((id): id is string => !!id);

    if (alreadySent.length) {
      this.interestSentIds.set(new Set(alreadySent));
    }
  }

  /**
   * Carries the current page as `returnUrl` so login sends the guest straight
   * back here. Matches the convention authGuard and LoginComponent already use.
   */
  protected loginParams(): { returnUrl: string } {
    return { returnUrl: this.router.url };
  }

  protected openGuestPrompt(icon: string, title: string, message: string): void {
    this.dialog.open(GuestPromptDialogComponent, {
      data: { icon, title, message } satisfies GuestPromptData,
      maxWidth: '92vw',
      autoFocus: false,
    });
  }

  /** Registration nudge shown wherever a guest tries a members-only action. */
  protected promptRegister(message = 'Create a free account to use this feature.'): void {
    this.snackBar.open(message, 'Register Free', { duration: 6000 })
      .onAction().subscribe(() => this.router.navigate(['/register']));
  }

  async sendInterestFromCard(profile: UserProfile): Promise<void> {
    if (this.isGuest()) {
      this.promptRegister('Create a free account to send interest.');
      return;
    }
    const userId = profile.user?.id;
    if (!userId || this.isSelf(profile)) return;
    if (this.interestSentIds().has(userId)) return;

    this.interestSentIds.update(s => new Set([...s, userId])); // optimistic
    try {
      const message = this.interestService.buildDefaultMessage(profile);
      await this.interestService.sendInterest(userId, message, 'PROFILE_SEARCH');
      this.snackBar.open(`Interest sent to ${profile.firstName}! 💌`, 'Dismiss', {
        duration: 3000,
        panelClass: ['af-snack', 'af-snack--success'],
      });
    } catch {
      this.interestSentIds.update(s => { const n = new Set(s); n.delete(userId); return n; });
      this.snackBar.open('Could not send interest. Please try again.', 'OK', { duration: 3000 });
    }
  }

  toggleFilters(): void {
    this.filtersOpen.update(v => !v);
  }

  onGenderChange(value: string): void {
    this.onFilterChange('gender', (value === 'all' ? '' : value) as 'bride' | 'groom' | '');
  }

  onSearchInput(event: Event): void {
    this.searchService.setQuery((event.target as HTMLInputElement).value);
    this.ai.setTraditionalActive(this.traditionalIsActive());
  }

  navigateToProfile(profileId: string): void {
    if(this.isAuthenticated()) {
    window.location.href = `/profile-view/${profileId}`;
    } else {
      this.promptRegister('Create a free account to view profiles.');
    }
  }

  // ── Voice & video introductions on result cards ─────────────────────────────
  /** userId of the card whose voice intro is playing, or null. */
  protected readonly playingVoiceId = signal<string | null>(null);
  /** userId of the card whose voice intro is loading. */
  protected readonly loadingVoiceId = signal<string | null>(null);
  /** One shared player, so only one card can ever play at a time. */
  private voicePlayer: HTMLAudioElement | null = null;
  private readonly destroyRef = inject(DestroyRef);
  private readonly stopVoiceOnDestroy = this.destroyRef.onDestroy(() => this.stopVoice());
  /** A new search can remove the playing card; don't leave its voice playing. */
  private readonly stopVoiceWhenCardGone = effect(() => {
    const id = this.playingVoiceId() ?? this.loadingVoiceId();
    if (id && !this.visibleProfiles().some(p => p.userId === id)) untracked(() => this.stopVoice());
  });

  /** Intros are member-only, like the full profile they come from. */
  protected hasVoiceIntro(p: UserProfile): boolean {
    return !this.isGuest() && !!p.voiceIntroductionUrl;
  }
  protected hasVideoIntro(p: UserProfile): boolean {
    return !this.isGuest() && !!p.videoIntroUrl?.trim();
  }

  toggleVoice(profile: UserProfile, event: MouseEvent): void {
    event.stopPropagation();
    const url = profile.voiceIntroductionUrl;
    if (!url || typeof Audio === 'undefined') return;
    if (this.playingVoiceId() === profile.userId || this.loadingVoiceId() === profile.userId) {
      this.stopVoice();
      return;
    }
    this.stopVoice();
    const audio = new Audio(url);
    this.voicePlayer = audio;
    this.loadingVoiceId.set(profile.userId);
    const done = () => {
      if (this.voicePlayer !== audio) return;
      this.voicePlayer = null;
      this.playingVoiceId.set(null);
      this.loadingVoiceId.set(null);
    };
    audio.onended = done;
    audio.onerror = () => {
      if (this.voicePlayer !== audio) return;
      done();
      this.snackBar.open('This voice introduction could not be played.', 'OK', { duration: 3000 });
    };
    audio.play().then(() => {
      if (this.voicePlayer !== audio) return;
      this.loadingVoiceId.set(null);
      this.playingVoiceId.set(profile.userId);
    }).catch(() => {
      if (this.voicePlayer !== audio) return;
      done();
      this.snackBar.open('This voice introduction could not be played.', 'OK', { duration: 3000 });
    });
  }

  private stopVoice(): void {
    const audio = this.voicePlayer;
    this.voicePlayer = null;
    if (audio) {
      audio.onended = audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    this.playingVoiceId.set(null);
    this.loadingVoiceId.set(null);
  }

  openVideoIntro(profile: UserProfile, event: MouseEvent): void {
    event.stopPropagation();
    const url = profile.videoIntroUrl?.trim();
    if (!url) return;
    this.stopVoice();
    this.dialog.open(VideoDialogComponent, {
      data: { title: `${profile.firstName}'s video introduction`, url } satisfies VideoDialogData,
      width: '760px',
      maxWidth: '94vw',
      autoFocus: false,
      panelClass: 'video-dialog-panel',
    });
  }

  openImageViewer(profile: UserProfile, event: MouseEvent): void {
    event.stopPropagation();

    // Guests see the primary photo on the card but not the full gallery.
    if (this.isGuest()) {
      this.openGuestPrompt(
        'photo_library',
        'View all photos',
        'Create a free account to view all photos on this profile.');
      return;
    }

    const urls = (profile.photos ?? [])
      .filter(p => !!p.url)
      .sort((a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0))
      .map(p => p.variants?.originalUrl ?? p.variants?.displayUrl ?? p.variants?.thumbnailUrl ?? p.url as string);
    if (!urls.length) return;
    this.dialog.open(ImageViewerDialogComponent, {
      data:       { urls, index: 0 },
      panelClass: 'image-viewer-panel',
      maxWidth:   '100vw',
      maxHeight:  '100vh',
    });
  }

  shareProfile(profile: UserProfile, event: MouseEvent): void {
    event.stopPropagation();
    if (!profile.profileCode) return;
    this.dialog.open(ShareProfileComponent, {
      data: {
        profileId: profile.userId,
        profileCode: profile.profileCode,
        profileName: `${profile.firstName} ${profile.lastName}`.trim(),
        profile: profile,
      } satisfies ShareProfileData,
      position:               { right: '0', top: '0' },
      height:                 '100vh',
      maxHeight:              '100vh',
      width:                  '700px',
      maxWidth:               '100vw',
      panelClass:             'share-profile-drawer',
      disableClose:           false,
      autoFocus:              false,
      enterAnimationDuration: '0ms',
      exitAnimationDuration:  '0ms',
    });
  }

  /** Opens the poster/social-media share drawer for a profile card. Members only — the upload endpoint is authenticated. */
  shareToMedia(profile: UserProfile, event: MouseEvent): void {
    event.stopPropagation();
    if (!profile.profileCode) return;
    this.dialog.open(ShareToMediaComponent, {
      data: {
        profileId: profile.userId,
        profileCode: profile.profileCode,
        profileName: `${profile.firstName} ${profile.lastName}`.trim(),
        profile,
      } satisfies ShareProfileData,
      position:               { right: '0', top: '0' },
      height:                 '100vh',
      maxHeight:              '100vh',
      width:                  '700px',
      maxWidth:               '100vw',
      panelClass:             'share-profile-drawer',
      disableClose:           false,
      autoFocus:              false,
      enterAnimationDuration: '0ms',
      exitAnimationDuration:  '0ms',
    });
  }

  isShortlisted(userId: string): boolean {
    return this.shortlistedIds().has(userId);
  }

  async loadMore(): Promise<void> {
    if (this.ai.aiActive()) {
      await this.ai.loadMore();
      return;
    }
    await this.searchService.loadMore();
  }

  async toggleShortlist(profile: UserProfile): Promise<void> {
    if (this.isGuest()) {
      this.promptRegister('Create a free account to shortlist profiles.');
      return;
    }
    const userId = profile.user?.id;
    if (!userId) return;

    const adding = !this.isShortlisted(userId);

    this.shortlistedIds.update(set => {
      const next = new Set(set);
      adding ? next.add(userId) : next.delete(userId);
      return next;
    });

    try {
      if (adding) {
        await this.matchService.shortlistUser(userId);
        this.snackBar.open(`${profile.firstName} added to shortlist ✨`, 'Dismiss', { duration: 2500 });
      } else {
        await this.matchService.removeShortlistUser(userId);
        this.snackBar.open(`Removed from shortlist`, 'Dismiss', { duration: 2500 });
      }
    } catch {
      this.shortlistedIds.update(set => {
        const next = new Set(set);
        adding ? next.delete(userId) : next.add(userId);
        return next;
      });
      this.snackBar.open('Could not update shortlist. Please try again.', 'OK', { duration: 3000 });
    }
  }

}
