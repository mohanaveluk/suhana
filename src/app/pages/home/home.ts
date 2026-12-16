import { Component, ChangeDetectionStrategy, computed, signal, OnInit, OnDestroy, PLATFORM_ID, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TitleCasePipe, isPlatformBrowser } from '@angular/common';
import { DomSanitizer, SafeStyle } from '@angular/platform-browser';
import { MaterialModule } from '../../shared/modules/material.module';
import { BannerSlide, UserProfile } from '../../models/user.model';
import { AuthService, ProfileService, ProfileVisitService } from '../../services';
import { FeaturedSuccessStoriesComponent } from "../../features/match-fixed/featured-success-stories/featured-success-stories.component";
import { SuccessStatsComponent } from "../../features/match-fixed/success-stats/success-stats.component";
import { SuccessStoriesWallComponent } from "../../features/match-fixed/success-stories-wall/success-stories-wall.component";
import { FeaturedTestimonialsComponent } from "../../features/testimonials/components/featured-testimonials/featured-testimonials.component";
import { RecentlyVisitedProfileComponent } from '../../shared/components/recently-visited-profile/recently-visited-profile';
import { AI_SEARCH_EXAMPLES } from '../search/components/ai-search-box/ai-search-examples';
import { PersonalityTypeChipComponent } from '../../features/personality/components/personality-type-chip/personality-type-chip.component';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink, TitleCasePipe, MaterialModule,
    FeaturedSuccessStoriesComponent,
    SuccessStatsComponent,
    SuccessStoriesWallComponent,
    FeaturedTestimonialsComponent,
    RecentlyVisitedProfileComponent,
    PersonalityTypeChipComponent
],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class HomeComponent implements OnInit, OnDestroy {
  private readonly profileService = inject(ProfileService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly authService = inject(AuthService);
  private readonly profileVisitService = inject(ProfileVisitService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly router = inject(Router);
  private bannerInterval: ReturnType<typeof setInterval> | null = null;

  protected readonly currentSlide = signal(0);

  // ── Banner AI Match Search ── hands the query to /search?ai=…, which runs it.
  protected readonly aiExamples = AI_SEARCH_EXAMPLES;
  protected readonly bannerQuery = signal('');

  protected submitBannerSearch(event: Event): void {
    event.preventDefault();
    this.searchFor(this.bannerQuery());
  }

  protected searchFor(text: string): void {
    const q = text.trim().slice(0, 500);
    if (!q) return;
    this.bannerQuery.set(q);
    void this.router.navigate(['/search'], { queryParams: { ai: q } });
  }
  protected readonly hoveredCard = signal<string | null>(null);

  /**
   * RecentlyVisitedProfileComponent stays mounted unconditionally below (so it
   * still runs its own fetch/guest/empty-state logic exactly as it does
   * everywhere else) — this only controls whether the wrapping section is
   * visible, reading the same shared ProfileVisitService signal the component
   * itself populates. Guests never populate it (the component skips fetching
   * when signed out), so the section naturally stays hidden for them too.
   */
  protected readonly hasRecentlyVisited = computed(() => this.profileVisitService.profiles().length > 0);

  protected readonly bannerSlides: BannerSlide[] = [
    {
      id: 1,
      //imageUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1600&h=600&fit=crop',
      imageUrl: '/banners/banner4.webp',
      title: 'Find Your Perfect Match',
      subtitle: 'AI-powered matchmaking that understands your heart\'s desires',
      ctaText: 'Start Your Journey',
      ctaLink: '/register',
    },
    {
      id: 2,
      //imageUrl: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?w=1600&h=600&fit=crop',
      imageUrl: '/banners/banner5.webp',
      title: 'Where Traditions Meet Modern Love',
      subtitle: 'Trusted by thousands of families since 2024',
      ctaText: 'Browse Profiles',
      ctaLink: '/search',
    },
    {
      id: 3,
      //imageUrl: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=1600&h=600&fit=crop',
      imageUrl: '/banners/banner6.webp',
      title: '92% Compatibility Match',
      subtitle: 'Smart insights powered by AI tell you exactly why you\'re meant to be',
      ctaText: 'See Your Matches',
      ctaLink: '/matchmaking',
    },
    {
      id: 4,
      //imageUrl: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?w=1600&h=600&fit=crop',
      imageUrl: '/banners/banner7.webp',
      title: 'AI powered horoscope match',
      subtitle: 'Get Kundli matching, compatibility scores, and dosha analysis based on Vedic astrology.',
      ctaText: 'See Your compatibility',
      ctaLink: '/matchmaking',
    },
    { id: 5, imageUrl: '/banners/banner9.webp', title: '16 Personality Match', midTitle: 'ENTJ ♥ INFJ', subtitle: 'Discover how your personalities connect. AI-powered insights reveal your strengths, communication styles, and relationship dynamics.', ctaText: 'Discover Your Type', ctaLink: '/personality' },
    {
      id: 6,
      //imageUrl: '',
      imageUrl: '/banners/banner8.webp',
      title: '', //'Voice & Video introduction',
      subtitle: '', //'Upload a 30-60 second video or voice introduction to showcase your personality and build trust before meeting.',
      ctaText: '',
      ctaLink: '',
    },    
  ];

  protected readonly featuredProfiles = signal<UserProfile[]>([]);

  protected readonly features = [
    { icon: 'psychology', title: 'AI-Powered Matching', desc: 'Smart algorithms analyze 50+ parameters to find your ideal partner with detailed compatibility scores.' },
    { icon: 'verified_user', title: 'Verified Profiles', desc: 'Every profile undergoes thorough verification for authenticity, giving you peace of mind.' },
    { icon: 'lock', title: 'Privacy Controls', desc: 'You control who sees your photos. Choose from mutual matches, premium members, or approval-based access.' },
    { icon: 'auto_awesome', title: 'Personality & Horoscope Matching', desc: 'Discover personality compatibility by comparing 16 personality types, such as ENTJ and INFJ, alongside optional Vedic horoscope matching with Kundli Milan for a more meaningful connection.' },
    { icon: 'videocam', title: 'Voice & Video Introductions', desc: 'Upload 30-60 second videos to showcase your personality and build trust before meeting.' },
    { icon: 'chat_bubble', title: 'Smart Chat', desc: 'Chat unlocks on mutual interest with AI-suggested icebreakers to kick off great conversations.' },
  ];

  protected readonly stats = [
    { value: '2M+', label: 'Verified Profiles' },
    { value: '50K+', label: 'Successful Matches' },
    { value: '92%', label: 'Avg. Compatibility' },
    { value: '4.8', label: 'User Rating' },
  ];

  async ngOnInit(): Promise<void> {
    // Member profiles are never fetched while the page is prerendered at build time, so no member
    // names or photos end up in the static HTML; they load in the browser instead.
    if (!this.isBrowser) return;
    try {
      await this.profileService.loadProfiles();
      const allProfiles = this.profileService.allProfiles();
      const brides = allProfiles.filter((p: UserProfile) => p.gender === 'bride').slice(0, 4);
      const grooms = allProfiles.filter((p: UserProfile) => p.gender === 'groom').slice(0, 4);
      this.featuredProfiles.set([...brides, ...grooms].slice(0, 8));
    } catch {
      // Featured profiles are optional on the home page — keep the rest of the page working.
    }

    this.bannerInterval = setInterval(() => {
      this.currentSlide.update(i => (i + 1) % this.bannerSlides.length);
    }, 15000);
  }

  ngOnDestroy(): void {
    if (this.bannerInterval) clearInterval(this.bannerInterval);
  }

  goToSlide(index: number): void {
    this.currentSlide.set(index);
  }

  setHoveredCard(id: string | null): void {
    this.hoveredCard.set(id);
  }

  //navigateToProfile(profile: UserProfile): void {
  //  window.location.href = `/profile-view/${profile.userId}`;
  //}
  // Navigate to the profile view page using Angular RouterLink. if user is authticated, redirect to profile-view, else redirect to view page with profileCode. This is to prevent unauthorized access to profile-view page.
  navigateToProfile(profile: UserProfile): void {
    if (this.authService.isAuthenticated() && profile.userId) {
      window.location.href = `/profile-view/${profile.userId}`;
    } else {
      window.location.href = `/view/${profile.profileCode}`;
    } 
  }

  protected cardBg(url: string | undefined): SafeStyle {
    return this.sanitizer.bypassSecurityTrustStyle(`url('${url || '/avatar-default.svg'}')`);
  }
}
