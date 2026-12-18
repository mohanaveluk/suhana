# Grand Launch Welcome Offer — popup copy and UX

Status: **live in the website and the mobile app** while the launch runs (website
`features/launch-offer/launch-offer.config.ts`, app `lib/features/launch_offer/launch_offer_config.dart`).

**The offer as the system actually runs it** (check before changing any copy):

- Every member who registers while the API's `DEFAULT_MEMBERSHIP_TIER` is `signature` (the default)
  gets Signature Membership **automatically** when the profile is created. No payment details,
  no code, nothing to "activate".
- The launch Signature subscription currently has **no end date**. Do not state a duration
  until the business decides one; fill `[MEMBERSHIP DURATION]` then.
- No offer end date has been set. The popup only shows a date when `endDate` is set in the
  config files above (`[OFFER END DATE]`).
- Eligibility today: new members registering during the launch, subject to the Terms of
  Service (`[ELIGIBILITY CONDITIONS]` if the business narrows it).
- When the launch ends: set API `DEFAULT_MEMBERSHIP_TIER=essential`, web `LAUNCH_FREE_TIER = null`
  (web) / `launchFreeTier = null` (app). The popup, the banner and the register notes stop at once.

Campaign tagline:

> **Every Great Relationship Begins with a Connection.**
> Celebrate Our Grand Launch with Complimentary Signature Membership.
> *Bringing Hearts, Families and Cultures Together.*

---

## 1. Primary popup (the version that ships)

| Part | Copy |
|---|---|
| Eyebrow | Grand Launch Welcome |
| Main headline | **Every Great Relationship Begins with a Connection** |
| Supporting headline | Celebrate our Grand Launch with complimentary Signature Membership. |
| Description | We are delighted to welcome individuals and families from every country, culture and community to Aurora Matrimony. To celebrate our launch, Signature Membership is our gift to eligible new members — applied automatically when you create your profile, with no payment details required. |
| Benefits | • **Enhanced profile visibility** — stand out to members who share your values. <br>• **Communication privileges** — express interest and start meaningful conversations. <br>• **Discover compatible profiles** across our international community, subject to our community guidelines. <br>• **AI-assisted insights**, including compatibility and horoscope matching. |
| Limited-time line | A special introductory welcome, available for a limited period. *(with a date: "…available until [OFFER END DATE].")* |
| Primary CTA | **Claim Your Signature Membership** |
| Secondary | Maybe Later |
| Trust line | Private and secure · Genuine profiles · Family values at heart |
| Footnote | Eligibility and Terms of Service apply. *(add [ELIGIBILITY CONDITIONS] / [MEMBERSHIP DURATION] when decided)* |

## 1b. Launch banner (always on while the offer runs)

> **Grand Launch Welcome:** Signature Membership is applied to your profile automatically — no payment details required.

Signed-in members see: *"your complimentary Signature Membership is active — no payment details required."*

- **Website:** a slim gold bar under the header on every page except admin, providers and `/register` (which has the same note). Guests get a **Register free** link, members **View plans**. ✕ hides it for the rest of the browser session.
- **App:** a gold ribbon on the sign-in screen and at the top of Home. ✕ hides it until the app is next opened.
- **To remove it:** website `LAUNCH_OFFER.showBanner = false` (`features/launch-offer/launch-offer.config.ts`); app `LaunchOfferConfig.showBanner = false` (`lib/features/launch_offer/launch_offer.dart`). Ending the launch (`LAUNCH_FREE_TIER = null` / `launchFreeTier = null`) also removes it, along with the popup.

## 2. Five alternative headlines

1. A Warm Welcome to Aurora Matrimony
2. Begin Your Journey with Signature Membership — Our Gift to You
3. Celebrating Our Grand Launch: Bringing Hearts, Families and Cultures Together
4. You're Invited: Experience Signature Membership, Compliments of Aurora
5. Where Traditions Meet Timeless Connections — Now Welcoming the World

## 3. Three content variations

### A. Elegant and premium

**Headline:** An Invitation to Something Timeless
**Supporting:** Signature Membership, with our compliments.
**Body:** As we open our doors to discerning individuals and families around the world, we
invite you to experience Aurora at its finest. Eligible new members receive Signature
Membership — enhanced visibility and communication privileges — as our welcome gift.
**Limited time:** Offered for a limited period to celebrate our launch.
**CTA:** Accept Your Invitation · *Not now*

### B. Emotional and family-oriented

**Headline:** Every Family Has a Story. Let Yours Begin Here.
**Supporting:** Celebrate our launch with complimentary Signature Membership.
**Body:** Finding a life partner is a journey shared by the whole family. Aurora brings
together people who value trust, respect and lasting commitment — wherever in the world they
call home. Create your profile today and Signature Membership is applied for you, so you and
your family can connect with confidence.
**Limited time:** Our welcome gift is available for a limited time.
**CTA:** Start Our Family's Journey · *Maybe Later*

### C. Modern and international

**Headline:** Meet Someone Who Shares Your World
**Supporting:** Join our global launch — Signature Membership is on us.
**Body:** Aurora connects individuals and families across countries, cultures and communities.
Join now and enjoy Signature Membership: get seen by compatible members, start conversations,
and use AI-assisted matching to discover people who share your values.
**Limited time:** Introductory offer for a limited period.
**CTA:** Join and Get Signature · *Explore First*

## 4. CTA labels

1. Claim Your Signature Membership *(primary — used)*
2. Create My Profile — It's Complimentary
3. Begin My Journey
4. Accept Your Welcome Gift
5. Join Aurora with Signature

For members who are already signed in, the button reads **View My Membership** (they already have
Signature) — the website shows them nothing at all; see §5.

## 5. Timing and UX (as implemented)

| Setting | Behaviour |
|---|---|
| Delay | 10 seconds after the first page loads (website); 10 seconds on the app's sign-in screen. |
| Audience | **Guests only.** Signed-in members already hold the offer, so they never see it. |
| Frequency | **Once per visitor while the offer runs.** Any close (CTA, Maybe Later, ✕, Esc, backdrop tap) stores a flag (`aurora_launch_offer_v1` in web `localStorage`; app secure storage). Changing the version key in the config shows it once more for a new campaign. |
| Where it never opens (web) | Register, login, forgot-password, checkout, verify-email, accept-interest, legal pages, admin, providers, `service-unavailable`, and while the cookie-consent banner is still up — so two overlays never stack. |
| Desktop | Centered modal, ~560 px, maroon/gold header band, Signature crown-gem badge. |
| Mobile | Fills the width with 16 px margins, scrolls inside if the screen is short; CTA full width. App: bottom sheet. |
| Closing | ✕ in the corner, "Maybe Later", Esc and backdrop all close it. Focus moves into the dialog and returns afterwards. |
| Reduced motion | No entrance animation under `prefers-reduced-motion`. |
| Countdown timers | None. A real end date is shown only when one is set. |
| Analytics | Not tracked today. If added, send only `launch_offer_shown / claim / dismiss` with no ids. |

## 6. Trust-building lines

- **Privacy:** Your details stay private — you decide who sees your photos and contact information.
- **Genuine intent:** A community for people seeking serious, lifelong commitment.
- **International community:** Welcoming individuals and families from every country, culture and community.
- **Family values:** Built around the values families care about — respect, trust and tradition.
- **Meaningful relationships:** Thoughtful matchmaking that helps you find someone who truly fits.
