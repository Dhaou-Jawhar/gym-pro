# CactusFit V1 — screen spec (static interfaces)

Each screen lists: route · design file · screenshot(s) · what must be on it · interactions
(all local state, nothing persisted) · data it reads from `lib/data`.

"Design" paths are in `design/screens/`, screenshots in `design/screenshots/`
(`*_full.png` = whole scrolling page; other suffixes = a specific state).

---

## 0. Global

- `app/layout.tsx`: `lang="ar" dir="rtl"`, IBM Plex Sans Arabic, `bg-[--bg] text-[--ink]`,
  `<link rel="manifest">`, `theme-color #0D0F11`, viewport-fit=cover.
- `public/manifest.webmanifest`: name "CactusFit", short_name "CactusFit", lang "ar",
  dir "rtl", display "standalone", start_url "/app", background/theme "#0D0F11",
  icons 192/512 + maskable (generate from `public/brand/mascot-avatar.png`).
- A minimal `public/sw.js` (install + activate, no caching yet) registered on the client,
  so Chrome can offer installation.
- 404 page in Arabic with the small mascot and a button back to `/`.

## 1. Entry & joining

### 1.1 Landing `/`
Design `Landing.dc.html` (mobile), `LandingDesktop.dc.html` (≥1024).
- Mobile: header (logo + «تسجيل الدخول» outline → `/coach/login`), hero art 400px tall
  (mascot-hero-crop, rounded 20, 3 lime slash accents), «جاهز؟», one-line description,
  two big role buttons: «أنا رياضي / اختر مدربك وابدأ» (primary → `/coaches`) and
  «أنا مدرب / أدِر رياضييك وبرامجهم» (secondary → `/coach/login`), footnote about the
  browser + home-screen install.
- Desktop: nav (كيف يعمل، المدربون، للمدربين, تسجيل الدخول, ابدأ الآن), hero 2 columns,
  «كيف يعمل» 3 steps, «ماذا تجد داخله» 4 features, demo coaches (3 cards, labelled
  demo), coach CTA band → `/coach`, «بدون متجر تطبيقات» band (Android/iPhone), footer.
  CTAs: «ابدأ الآن» → `/coaches`, «افتح التطبيق» → `/app`.

### 1.2 Coach list `/coaches`
Design `Coaches.dc.html`.
- Back → `/`. Title «اختر مدربك» + subtitle. Search input (filters by name/city as you type).
- Filter chips: الكل، تضخيم، تنشيف، للنساء، تحضير مسابقات، كبار السن (single select).
- Count «N مدربين متاحين» + «بيانات تجريبية».
- Horizontal coach cards: photo placeholder with initial, name, «N رياضياً» badge,
  specialty + city, 2-line description, price «د.ت / شهرياً», «انضم» → `/join/[id]`.
- Empty state (e.g. «كبار السن»): small mascot, «لا يوجد مدرب بهذا التصنيف حالياً»,
  «اعرض كل المدربين» resets filters.

### 1.3 Join + account `/join/[coachId]`
Design `Main.dc.html`; states `Main.png`, `Main_errors.png`, `Main_success.png`.
- Back → `/coaches`. Title «انضم إلى الكوتش {name}». Coach summary card with price.
- 3-step list (1 active): أنشئ حسابك وأرسل الطلب → يقبلك ثم تدفع → يُفتح برنامجك.
- Form: الاسم الكامل, البريد الإلكتروني (ltr), كلمة المرور with show/hide button and a
  4-level strength bar (0 grey, 1 red, 2 amber, 3 green) + helper text, terms checkbox
  with links.
- Submit with errors → red toast at the top + per-field red border and message.
  Valid email, strength ≥2 and terms checked → success card (small mascot, green toast
  «تم إنشاء حسابك وإرسال طلبك إلى {name}.», «أكمل بياناتك» → `/onboarding`).
- «عندك حساب؟ سجّل الدخول» → `/app`.

### 1.4 Onboarding `/onboarding`
Design `Onboarding.dc.html` (long page, see `Onboarding.png`).
- Header: back, «الخطوة 2 من 3: بياناتك» + progress bar 66%.
- Sections in this order: الجنس (segmented ذكر/أنثى); العمر/الطول/الوزن (3 numeric inputs);
  الهدف (3 option tiles تضخيم/تنشيف/ثبات); المستوى (segmented مبتدئ/متوسط/متقدم);
  النشاط خارج الصالة (4 tiles); أيام التمرين (round buttons 2–6); أين تتمرّن (multi-select
  chips: صالة رياضية كاملة، دمبلز فقط، التمرين في المنزل، أجهزة كارديو); الإصابات
  (textarea + helper); InBody card (optional badge, muscle kg, fat %, «صوّر ورقة InBody»);
  صور البداية (3 dashed upload tiles أمامية/جانبية/خلفية, privacy note).
- Live card «احتياجك اليومي المقترح»: kcal from Mifflin-St Jeor × activity × goal,
  protein = 2 g × weight. Recalculates when inputs change (use `lib/nutrition.ts`).
- «احفظ وتابع» → `/app`.

### 1.5 Coach login `/coach/login`
Design `CoachLogin.dc.html`; `CoachLogin_error.png`.
- Logo, «أهلاً بعودتك يا كوتش», email + password (show/hide), «نسيت كلمة المرور؟».
- Demo behaviour: 1st submit → red toast + red password field + button «حاول مرة أخرى»;
  2nd submit → green toast + «افتح لوحة رياضييك» → `/coach`. Keep the small note that
  explains this demo behaviour.
- Card «مدرب جديد؟» (invite-only during the pilot).

## 2. Athlete area `/app/*` (bottom AthleteTabs)

AthleteTabs (RTL order, right → left): الرئيسية `/app`, التمارين `/app/program`,
التغذية `/app/nutrition`, التقدم `/app/progress`, المزيد `/app/account`.
Active tab: white label + lime icon + 3px lime bar on top. `aria-current="page"`.
Workout, exercises and chat are sub-pages: workout & chat hide the tab bar.

### 2.1 Home `/app` — `Home.dc.html`, `Home_full.png`
Avatar + «مرحباً يوسف» + date; bell (dot) → `/app/chat`. Week strip (7 days: done
green, rest grey, today lime). Today's workout card (badge, big «سحب», details, mascot
flex still image, primary «ابدأ التمرين» → `/app/workout/pull`). Program ring 33% card
(«الأسبوع 4 من 12», link → `/app/program`). «أكلك اليوم» card (kcal bar + 3 macro
mini-bars) → `/app/nutrition`. «اختصارات» 2×2: تقييم الأسبوع (badge مطلوب اليوم) →
progress, راسل مدربك → chat, كتاب التمارين → exercises, سجّل وزنك → progress.

### 2.2 Program `/app/program` — `AthleteProgram.dc.html`, `_progression.png`
Program card (name, week badge, bar, 3 stats). Segmented «هذا الأسبوع / تطوّر الأوزان».
Week view: 4 day rows with number disc + status badge (تم الإثنين / اليوم / upcoming),
each → `/app/workout/[dayId]`; tip text. Progression view: best set per main lift with
green delta. Card «تمرين لا يناسبك؟» → chat. Book icon in header → exercises.

### 2.3 Workout player `/app/workout/[dayId]` — `Workout.dc.html`, `_finished.png`
No tab bar. Header: back → program, day name, «N دقيقة، أنهيت x من y مجموعات»,
«أنهِ التمرين». Rest timer card (mm:ss, −15, +15, تخطَّ) — make it actually count down
with `setInterval`, reset to 90s when a set is checked. Exercise card: thumb («الطريقة»
→ exercises), name + English name (ltr) + superset badge + target, coach note toast,
set table (# / المرة السابقة / كغ / تكرار / تم) using `SetRow` (states done/current/
upcoming), «أضف مجموعة», «اكتب لسامي عنه». «بعده» list + «تخطَّ هذا التمرين».
Finish → bottom sheet: animated mascot GIF, «أنهيت تمرين السحب», 3 stats, green PR toast,
optional note input, «احفظ وارجع للرئيسية» → `/app`, «ارجع للتمرين» closes sheet.

### 2.4 Exercise library `/app/exercises` — `ExerciseLibrary.dc.html`, `_detail.png`
Search, muscle chips (الكل، الصدر، الظهر، الأرجل، الأكتاف، الذراعان، البطن), count,
note «الصور التوضيحية تحتاج مكتبة وسائط حقيقية». Rows with a small body-silhouette SVG
thumbnail where a lime ellipse marks the muscle (positions in `lib/data/exercises.ts`),
Arabic + English name, muscle badge. Tap → bottom sheet: media placeholder, name,
3 numbered steps, amber safety toast, «إغلاق».

### 2.5 Nutrition `/app/nutrition` — `MealBook.dc.html`, `MealBook_full.png`
Header «كتاب الوجبات» + day nav (اليوم; next disabled). Summary card: kcal ring +
kcal bar + protein bar (targets 2,450 kcal / 168 g). Toasts: «تبقّى لك …» (info) or
«تجاوزت هدفك بأكثر من 10%…» (danger, ring and bar turn red). Meal-time tabs
(الفطور، خفيفة، الغداء، العشاء; default العشاء), filter chips (multi: أقل من 15 دقيقة،
سهلة، بدون فرن). Meal cards: photo placeholder, name, «معتمدة» badge when approved,
kcal + protein, tags line, ingredients, toggle button «أضفها إلى يومك» / «في يومك، اضغط
للإزالة» (selected card gets a lime-tinted border). Empty state with «أزل الفلاتر».
Default selection: b2 + l2 (= 1,180 kcal, 82 g) so Home and Nutrition agree.

### 2.6 Progress `/app/progress` — `Progress.dc.html`, `Progress_full.png`
Title «تقدّمك في 8 أسابيع» + date range. 3 metric tiles (الوزن، العضلات، الدهون) select
the chart. SVG line chart: 3 y-gridlines with values, unit label, dated x-axis
(2 سبتمبر، 30 سبتمبر، 21 أكتوبر), dots per weekly check-in, aria-label summary.
Chart direction stays LTR (time left → right). Before/after photo placeholders with dates
and privacy note. «التقييمات السابقة» list with status badges. Primary «أرسل تقييم هذا
الأسبوع» (V1: → chat).

### 2.7 Chat `/app/chat` — `Chat.dc.html`, `Chat_full.png`
No tab bar. Header back → `/app`, coach avatar, «يرد عادةً خلال ساعات». Date separators,
own bubbles (start side) vs coach bubbles (end side), a message with an attached set
chip, a system card «عدّل سامي برنامجك» → program, a photo message, timestamps.
Composer: camera button, input, lime send button. Sending appends the text as a new
own bubble (local state only).

### 2.8 Account `/app/account` — `AthleteProfile.dc.html`, `_ios.png`
Profile header. Subscription card (coach, 120 د.ت monthly, «نشط حتى 30 نوفمبر», manual
payment note, «راسل سامي بخصوص الدفع»). Install card (`components/pwa/InstallCard.tsx`):
segmented Android/Chrome | iPhone/Safari, default chosen from the user agent. Android tab:
«ثبّت التطبيق» only if a `beforeinstallprompt` event was captured, calls `prompt()`,
success toast after `appinstalled`; fallback text about the ⋮ menu. iPhone tab: 3 steps
with the share icon. Hide the whole card when running standalone
(`display-mode: standalone`). Settings list: بياناتي → onboarding, notifications switch
(role="switch"), اللغة العربية, الوحدات كغ/سم, الخصوصية والصور, الرسائل (badge) → chat,
تسجيل الخروج (red) → `/`.

## 3. Coach area `/coach/*`

Mobile: CoachTabs (right → left): الرياضيون `/coach`, البرامج `/coach/programs/yousef`,
كتاب الوجبات `/coach/meals/new`, التقييمات `/coach/reviews`.
Desktop ≥1024: `CoachSidebar` (logo, same 4 items, reviews count badge, coach footer
with logout) instead of tabs — see `CoachDashboardDesktop.dc.html`.

### 3.1 Athletes `/coach` — `CoachClients.dc.html` (mobile), `CoachDashboardDesktop.dc.html` (desktop)
Mobile: 3 stats (نشط، طلبات، رسوم الشهر = active × 20 د.ت) + note. Join requests:
new → «ارفض / اقبل»; accepted → amber «ينتظر الدفع» + «استلمت الدفع، فعّل الاشتراك»,
which removes the request and adds the athlete to the list (active count +1). «يحتاجون
انتباهك» list. «كل الرياضيين» with status chips (الكل، نشط، ينتهي قريباً، منتهي) and rows →
`/coach/athletes/[id]`. Invite link card with «انسخ» (copies, label → «نُسخ»).
Desktop: greeting header, 4 stat tiles, athletes table (athlete, program, last workout,
this-week bar coloured by adherence, status), requests panel, reviews panel.

### 3.2 Athlete profile `/coach/athletes/[id]` — `CoachProfile.dc.html`, `_progress.png`
Back, «مدّد الاشتراك», avatar/name/goal/status, message button → chat.
Tabs: نظرة عامة (amber review alert with «راجع التقييم» → switches to التقدم tab;
3 stats; daily target with «عدّل»; last-workout table required vs done, red when below),
التمرين (4 day rows → program builder; primary «افتح البرنامج وعدّله»),
الوجبات (weekly average vs target bars, typical day rows, «أضف وجبة إلى كتابك»),
التقدم (3 stats, week 1 vs week 8 photos, privacy note, reply textarea, «أرسل الرد وعلّمه
كمُراجَع» → turns secondary «تمت المراجعة وأُرسل ردّك»).

### 3.3 Program builder `/coach/programs/[athleteId]` — `ProgramBuilder.dc.html`, `_edit.png`, `_add.png`
Header: back → athlete, «برنامج يوسف م.، اليوم N من 4», day title, «عدّل/تم» toggle.
Day chips 1–4. Exercise cards: GIF thumb, names, superset badge (card gets a lime
inline-start border), editable kg / reps inputs per set, note + rest. Edit mode shows
up / down / delete per exercise. Empty day → empty state. «أضف تمريناً» opens a sheet
with search, «استخدمتها مؤخراً» and «المفضلة»; tapping one appends it with 3 empty sets.
Keep the move / remove / setSet / addEx logic from the design script.

### 3.4 Add meal `/coach/meals/new` — `CoachMealAdd.dc.html`, `CoachMealAdd_full.png`
Dashed photo upload tile (required note), meal name, meal-time segmented (4),
ingredients list (name, live macro line, grams input, remove), «أضف مكوّناً» (adds the
next of بيض/شوفان/تونة), live totals card (kcal + protein, computed from per-100 g
values), preparation steps, tag chips, visibility note («معتمدة»), save → green toast.

### 3.5 Reviews `/coach/reviews`
No dedicated mobile design: build it from existing components — a list like the desktop
«تقييمات تنتظر مراجعتك» panel (3 items, amber «راجع» badges) → athlete profile, plus a
«تمت مراجعتها» section. Match the style of the other coach screens.

## 4. Style guide `/style-guide` — `StyleGuide.dc.html`
Render every `components/ui` component in all states (as in the design). This page is
the visual regression check for the kit.

## 5. Data (`lib/data`, typed in `lib/types.ts`)

All values come from the design scripts — copy them, do not invent new ones.

| File | Contents (source design) |
|---|---|
| `coaches.ts` | sami, reem, mehdi: initial, name, specialty, city, price, athletes, tags, description (Coaches) |
| `athlete.ts` | يوسف م.: age 26, 178 cm, 84→82.4 kg, goal bulk, 4 days, subscription until 30 Nov, targets 2,450 kcal / 168 g (Onboarding, Home, Account) |
| `program.ts` | 4 days دفع/سحب/أرجل/علوي with exercises, sets, rest, notes, supersets (ProgramBuilder ROUTINE), week statuses (AthleteProgram), lift progression |
| `workout.ts` | today's pull session: sets with previous values, next exercises (Workout) |
| `exercises.ts` | 8 exercises: muscle key, ar/en names, 3 steps, warning, silhouette spot (ExerciseLibrary) |
| `meals.ts` | MEALS by time with kcal, protein, tags, ingredients, approved flag (MealBook) |
| `foods.ts` | per-100 g kcal/protein (CoachMealAdd FOODS) |
| `progress.ts` | 8 weekly points for weight/muscle/fat, dates 2 Sep → 21 Oct, check-in history (Progress) |
| `chat.ts` | messages (Chat) |
| `clients.ts` | athletes list, statuses, join requests, attention list, reviews (CoachClients, CoachDashboardDesktop) |

Expose getters (`getCoaches()`, `getCoach(id)`, `getProgram(athleteId)`, …) so pages never
import raw arrays; later these become DB queries.

## 6. Definition of done for V1

- Every route above renders at 390px with no horizontal scroll and matches its screenshot.
- Every link/button listed works; every listed state is reachable by clicking.
- `pnpm build` + `pnpm lint` clean; no `any`.
- Lighthouse (mobile): Accessibility ≥ 95, PWA installable on Android Chrome.
- Keyboard: all controls reachable, visible focus, sheets trap focus and close on Esc.
- No store badges, no invented stats, demo labels present.
