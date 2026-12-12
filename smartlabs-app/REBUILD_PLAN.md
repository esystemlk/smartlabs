# Smart Labs app: rebuild plan (draft, 2026-12-12)

> **Scope decision (user, 2026-12-12):** this app is **PTE practice + mock tests only**. Courses, classes, recordings and one-to-one stay on the website for now. Those rows below are kept only as reference for later.

A new Expo app with a new UI. It keeps the old app's features and talks to the same
backend as smartlabs.lk: Firebase project `smart-labs-ekk8j` and the `/api/*` routes.
Sample UI: the "Smart Labs app – sample UI" canvas (link in the hand-over).

## 1. What the current app does (`smartlabs-app/`)

| Area | Status today | Backend it uses |
|---|---|---|
| Sign in / sign up / forgot / verify email, Google sign-in | Working | Firebase Auth |
| Live credit balances | Working | Firestore listener on `users/{uid}` |
| PTE catalogue + question banks (cached offline) | Working | `GET /api/questions?catalog=1`, `?type=` |
| SWT, Write Essay, SST trainers | Working, AI scored | `/api/score-swt`, `/api/score-essay`, `/api/score-sst`, `/api/tts` |
| WFD | Working | `/api/score-wfd` (plus a local scorer) |
| 7 speaking tasks (RA, RS, DI, RL, ASQ, SGD, RTS) | Working, needs a dev build for the mic | `/api/score-speaking` |
| Reading + listening auto-scored tasks | Generic trainers | `/api/questions` |
| Attempt history, progress, weekly goal, streak | Working, **stored on the phone only** (AsyncStorage) | none |
| Study reminders | Working | expo-notifications |
| Mock tests | **Static catalogue only**, not wired | none |
| Credits purchase | **Not wired** (no payment API calls) | none |
| Courses, level test, recordings, one-to-one, IELTS | **Missing** | none |

## 2. What the website has that the app lacks

| Website feature | API / data to reuse |
|---|---|
| PTE mock tests (list, start, save, submit, results) | `/api/mock/list`, `start`, `play`, `save`, `submit`, `attempt/[id]`, `resolve`; `mock_tests`, `mock_attempts` |
| Level test | `levelTestResults` (client write, as the web does), `/api/level-test/audio` |
| Courses + batches + enrolment | `courses`, `courses/{id}/batches`, `enrollments`; `/api/pte-registration/create-payment` → PayHere `pte-course-notify` |
| My courses / purchases | `user_course_access`, `pte_course_enrollments`, `/api/account/payments` |
| Credit packs (speaking, SST, SWT, essay, mock, universal) | `/api/{speaking,sst,swt,essay,mock,universal}-credits/create-payment` → matching PayHere notify routes |
| Recorded learning packages + player | `GET /api/recorded-learning`, `?packageId=`, `/api/recorded-learning/media`, `/progress`; `/api/recorded-packages/create-payment` |
| Class recordings | `/api/recordings/create-payment`, `recordings` data |
| One-to-one booking | `/api/one-to-one/lecturers`, `slots`, `book`, `my`, `join` |
| Saved speaking recordings | `/api/speaking-recordings`, `[id]`, `[id]/score` |
| Results history (website dashboard) | `test_results`, `mock_attempts` |
| Certificates | `/api/certificates/request`, `my-requests`, `create-payment` |
| Support | `support_tickets`, `support_chats` |
| Notifications | `notifications` |
| Webinars, workshops, resources, blog | `events`/webinar, `workshops`, `resources`, `blog_posts` (read only) |
| AI tutor chat | `/api/essay-tutor-chat` |
| IELTS (all of it) | **Link out** to ielts.smartlabs.lk, do not rebuild |
| Delete account (Play Store needs it) | website `/delete-account` flow |

## 3. Navigation

Floating dark pill bottom bar, 4 tabs (the reference uses 4; fewer tabs read better in a pill):

| Tab | Root screen | Pushes to |
|---|---|---|
| **Home** | Greeting + avatar + bell, search, skill + mock tiles, exam-countdown date card, weekly goal, "Up next" mock card, continue practising | any screen below |
| **Practice** | Skill chips (Speaking · Writing · Reading · Listening) → task list | Trainer → Score result |
| **Tests** | PTE mocks, level test, results list | Mock runner (full screen, no tab bar) → Result detail |
| **Me** | Profile, progress, credits, settings | Credits & buy, purchases, certificates, support, settings, delete account |

No Learn tab: courses, recordings and one-to-one are out of scope for this rebuild.

## 4. Screen list

**Start (no tab bar):** Splash · Welcome (3 slides) · Log in (email + Google) · Sign up (exam goal, target score) · Verify email · Forgot password

**Home:** Home · Search · Notifications

**Practice:** Practice hub · Task list per skill · Trainer (one shell, 4 answer modes: mic, text, choice, order/blank) · Score result (ring + breakdown + AI feedback + model answer) · Attempt history

**Tests:** Tests hub · Mock detail (stat chips, sections tab, rules tab, big dark Start button) · Mock runner · Results list · Result detail · Level test intro → runner → result

**Me:** Profile + edit · Progress (trend per skill, streak) · My results · Practice history · Credits (pool balances) → buy pack · Purchases / receipts · Support · Settings (reminders, password, delete account) · Policies · IELTS Studio link

**Out of scope for now:** courses, enrolment, class recordings, recorded packages, one-to-one, webinars, workshops, certificates, AI tutor chat.

**System:** Payment success / cancelled · Offline · Maintenance (site-status) · Force update · empty / loading / error states

Later (ask first): Lecturer mode, Partner screen, dark mode, tablet layout.

## 5. Same backend, no conflicts with the website's data

- **Auth and identity:** same Firebase Auth; every API call sends the Firebase ID token, as the old `src/api/client.ts` already does. Keep that client.
- **Credits:** read only from `users/{uid}`; the app never writes credit fields. Deduction stays server-side in `/api/score-*` and `/api/mock/*`.
- **Payments:** only through the existing `create-payment` routes and PayHere notify webhooks, so orders land in `payment_orders` exactly like web orders. **Decided (2026-12-12): web checkout in an in-app browser** (`expo-web-browser`, already installed): the app calls the `create-payment` route, opens the PayHere checkout page, and on return re-reads credits from the live `users/{uid}` listener. No PayHere SDK, works in any build.
- **Writes the app makes directly:** only those the web client already makes under the same Firestore rules (`enrollments`, `levelTestResults`, `support_tickets`, profile fields on `users/{uid}`), using the **same field shapes** as the web code (copy the types from `src/app/enroll/[courseId]/page.tsx`, `src/app/level-test/page.tsx`).
- **New app-only data** (practice attempts, streak, push token): put it under `users/{uid}/app_attempts` and `users/{uid}.appMeta`, a namespace the website never reads, so nothing on the site changes. Needs one small Firestore rules addition (owner read/write); publish rules separately from code.
- **No new API routes needed for phase 1–3.** Possible later: `/api/push/register` for push notifications.
- Mark app traffic with an `X-Client: smartlabs-app/<version>` header so AI usage logs can tell app from web (server ignores it until someone uses it).

## 6. Reused vs new

| Reuse from old app (logic only, no UI) | New |
|---|---|
| `src/api/client.ts`, `questions.ts`, `score.ts`, `tts.ts` | All screens, navigation, theme, components |
| `src/firebase.ts`, `src/config.ts`, `AuthContext`, `CreditsContext` | Mock runner + results (wired to `/api/mock/*`) |
| `src/audio/recorder.ts`, `player.ts` | Courses, enrolment, PayHere flow |
| `src/scoring/wfd.ts`, `src/lib/notifications.ts` | Recordings + secure player, one-to-one, level test |
| Trainer logic in `src/trainers/*` (state, timers, submit) | Results synced to Firestore (`app_attempts`) |
| expo-router, EAS config, package id `lk.smartlabs.app` (keeps Play Store listing) | 3D icon set from `public/icons/3d` bundled as assets |

Rebuild in place on a branch (`app-rebuild`), replacing `app/` and `src/ui/` while keeping the
logic files, so the Play Store package, signing and EAS project stay the same.

## 7. Design system

- White ground `#FFFFFF`, screen tint `#F4F7FB`, cards white, radius 24, shadow `0 8px 24px rgba(15,23,42,.06)`
- Accent light blue `#3B9CF0` (fills) / `#E8F3FE` (tints), text-safe blue `#1D6FD1`
- Secondary black `#0F1115` (primary buttons, bottom pill, headings), grey text `#5B6472`
- Extra colours (user asked for a brighter app): green `#2BB673` / text `#12805C`, yellow `#FFC93C` / text `#8A6100`, red `#F2555A` / text `#C2282E`, each with a light tint. Skills: Speaking blue, Reading green, Writing yellow, Listening red; also success / warning / error states
- Font: Plus Jakarta Sans (or Inter); 28 / 20 / 16 / 13
- Icons: website 3D set for tiles, Lucide line icons elsewhere

## 7b. Both stores: Google Play and the App Store

The app is one Expo codebase for Android and iOS (`bundleIdentifier` and `package` are both `lk.smartlabs.app`). iOS builds run in EAS cloud (no Mac needed). Before the first App Store submission:

| Item | Why | Status |
|---|---|---|
| Apple Developer account + App Store Connect app record | Required to build/sign/submit | **User to do** |
| **Sign in with Apple** (`expo-apple-authentication` + Firebase Apple provider) | App Store rule 4.8: apps that offer Google sign-in must also offer Apple sign-in | Phase 4 |
| iOS Google sign-in: add an iOS app in Firebase, set `googleIosClientId` and the plugin's `iosUrlScheme` | Native Google sign-in on iPhone | Phase 4; until then the Google button is hidden on iOS (done) |
| **iOS payments:** App Store rule 3.1.1 does not allow web checkout for digital credits inside the app | Rejection risk | Plan: on iOS show balances only, no "Buy credits" button or link (students buy on smartlabs.lk); Android keeps the in-app web checkout |
| In-app account deletion | Required by both stores | Phase 4 (Me → Settings) |
| `ITSAppUsesNonExemptEncryption: false` | Skips the export-compliance question on each upload | Done |
| `supportsTablet: true` means iPad screenshots and iPad review | Extra review surface | Decide: keep or set false until a tablet layout exists |
| `eas.json` `submit.production.ios` (Apple ID, ascAppId) | `eas submit` for iOS | When the account exists |

## 8. Phases

| Phase | Scope | Done when |
|---|---|---|
| 0 | Branch, theme, components, navigation shell, auth screens | **Done 2026-12-12** on branch `app-rebuild` (not committed): new colourful theme, pill tab bar, re-skinned auth |
| 1 | Home, Practice hub, all 21 PTE trainers re-skinned, score result, Me + credits view | **Built 2026-12-12** on `app-rebuild`; still to check signed in: every trainer scores via the live API and deducts the same credits as the web |
| 2 | Mock tests (list, runner, results) on `/api/mock/*`, level test | **Built 2026-12-12.** Writing mocks native; full PTE mock + level test open smartlabs.lk. Still to check: one real mock end to end |
| 3 | Results + progress synced to Firestore, credits purchase (PayHere), purchases | **Built 2026-12-12.** Practice syncs via `users/{uid}/activities` + `test_results` (live rules, no change). Payments: owner chose **balance only** on both stores (2026-12-12) — Play's payments policy forbids selling or linking to buy digital credits outside Play Billing; students buy on smartlabs.lk |
| 4 | Notifications, support, settings/delete account, Sign in with Apple, iOS Google sign-in, IELTS link, polish, Play Store + App Store release | **Partly built 2026-12-12:** in-app delete account, Sign in with Apple (needs Apple provider on in Firebase + Apple developer setup), phones + tablets + rotation. Left: iOS Google client ID, store listings, release builds |

## 9. Questions that change the plan

1. ~~4 or 5 tabs~~ Settled: 4 tabs (Home, Practice, Tests, Me); courses/recordings removed.
2. ~~Payments~~ Settled: web checkout in an in-app browser. Still to check: Google Play may require Play Billing for digital credits; course fees for live classes are usually exempt.
3. ~~Play Store listing~~ Settled: replace the existing app. Same package `lk.smartlabs.app`, same signing key and EAS project, higher `versionCode`; existing installs update in place.
4. Is it OK to add the `users/{uid}/app_attempts` rule so app practice history syncs across devices (and later shows on the website)?
5. ~~Lecturer mode / Partner~~ Out of scope with courses.
6. Dark mode and tablet layout in v1, or later?
