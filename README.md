# STAY IN CONTROL 4.0 — Final

**Product principle:** Every day, the user should know what needs to be done, what has been achieved, where they are falling behind, and what to improve next — without spending the day maintaining the app.

STAY IN CONTROL is an offline-first Android personal-management app built with Capacitor 9. It retains the Android application ID (`com.pradeep.stayincontrol`) and local-storage key (`sic_v2`) to preserve upgrade continuity. Existing tracker, finance, goal, journal and reminder records are normalised additively.

## Core features

### 1. Zero-friction quick capture
- Floating quick-capture action available from the app.
- Android home-screen widget includes a dedicated Quick capture deep link.
- `Ctrl/⌘ + Shift + N` opens quick capture on a hardware keyboard.
- On-device natural-language parsing recognises examples such as `Call plumber tomorrow at 10am`, `Review draft every Friday`, `today`, `tomorrow`, weekdays, `next week`, 12-hour time and 24-hour time.
- Voice dictation is offered when the Android WebView supports SpeechRecognition; otherwise the Android keyboard microphone remains available.
- Captured items are stored in the Tasks area; the user can optionally add a same-day item to today's focus list.

### 2. Today focus with intention limits
- Daily focus defaults to three priorities and can be adjusted to three, four or five.
- The full task backlog stays out of the daily execution view.
- Daily progress counts habits due today, tasks due/completed today and selected focus priorities — not every task in the backlog.
- Quick capture can optionally add a same-day task to the focus list.

### 3. Graceful rescheduling and rollover
- One-tap `Tomorrow` and `Next week` actions on active tasks.
- On app launch/resume, unfinished tasks with past due dates roll forward to today and retain their previous due date and rollover count.
- Rollover uses a quiet `moved forward` note rather than an aggressive overdue badge.
- Recurring daily, weekday and weekly tasks create their next occurrence when completed.

### 4. Read-only calendar overlay
- The Calendar area combines in-app events, task deadlines and (on the installed Android APK) device calendar instances for the next 30 days.
- The native `CalendarReader` Capacitor plugin requests `READ_CALENDAR` only when the user taps Connect phone calendar.
- External calendar events are read-only; the app does not create, edit or delete external events.
- Device calendar data is held in memory for the current app session and is not copied into the app's persistent task database.
- GitHub Pages/browser mode shows app tasks and in-app events; native Android calendar-provider access is available only in the APK.

### 5. Instant search and local-first offline operation
- `Ctrl/⌘ + K` opens search on a hardware keyboard.
- Search button is available in the home header.
- Searches tasks, trackers, goals, journal entries, app events and quick notes.
- The app continues to store user data locally and works without a network connection after installation/cache population.
- Cross-device cloud synchronisation is not included: it requires a separately designed account, encryption, conflict-resolution and backend service. Backup/restore remains the supported device-migration method in this release.

## Screens

- **Today** — progress in dots, top priorities (3–5), needs attention, coming up, one next step.
- **Review** — 7-day life score, consistency and per-tracker summary.
- **Areas** — six editable boxes per page (move, resize, edit, delete, add items): trackers/timers, task lists, finance, journal.
- **Plan** — Goals & milestones, Agenda (with read-only phone calendar), Money (income, savings).
- **Settings** — alerts, theme, text size, priority slots, backup/restore, read-aloud.

## Android platform and build

- Capacitor 9 / Android target API 37, using the current Capacitor Android target-SDK matrix.
- Node.js 24 and Java 21 in GitHub Actions.
- Android local notifications continue to use `@capacitor/local-notifications` and the bundled `sic_alert.wav` sound.
- Android launcher widget has a Quick capture deep link.
- Native read-only calendar access is implemented through `android-calendar/` and registered in the generated `MainActivity` by the workflow.

### Build APK with GitHub Actions

1. Extract this ZIP.
2. Upload the contents of this folder to the root of the existing GitHub repository, including hidden `.github` files.
3. Keep `capacitor.config.json` unchanged so the application ID remains `com.pradeep.stayincontrol`.
4. Open **GitHub → Actions → Build Android APK → Run workflow**.
5. Download the `stay-in-control-4.0.0-android-apk` artifact.
6. Extract and install `app-debug.apk`.

The workflow validates the JavaScript and migration logic, installs Capacitor 9, generates the Android project, inserts Android permissions, registers the native calendar reader, adds notification/widget resources, syncs plugins and builds a debug APK.

### Upgrade and signing

The workflow creates a debug APK. Android permits an in-place update only when the signing key matches the installed app. Export an app backup before replacing the installed build. A public Play Store release needs a protected signing key, signed AAB, privacy policy, target-SDK review and Play Console testing.

## Data and privacy

- App records remain in local WebView storage on the device.
- No account, cloud sync, advertising SDK, analytics SDK or bank connection is included.
- The device calendar permission is requested only when the user explicitly connects the calendar overlay. External event details are not persisted by the app.
- Voice recognition may use the Android system speech service and can require network access depending on the device and speech engine.
- Export a backup before uninstalling, clearing app data or moving to another device.

## Validation and release status

Run `npm run validate` to check JavaScript syntax, app configuration, notification WAV, migration, natural-language parsing, recurring-task parsing, rollover/deferral, focus limits, dashboard rendering and mocked native notification flows.

This is a **4.0.0 source release candidate**, not a certified production release. Dependency installation timed out in this environment, so no Android Gradle APK build or physical-device test is claimed. GitHub Actions must complete the Android build, followed by tests for widget deep links, Android calendar permission/read access, notification delivery, upgrade signing, offline behaviour, backup/restore and accessibility on real devices.
