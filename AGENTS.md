## AI Coding Agent Instructions for Burbank LMS

This plugin is a modern WordPress plugin with strict conventions and automated workflows. Follow these guidelines.

Plugin identity: slug and text domain `burbank-lms`, PHP namespace `Burbank_LMS`, license GPL-3.0-or-later.

### Requirements

- **Runtime:** PHP 8.2+ (`composer.json` platform and the plugin header), WordPress 7.1.3+, Composer 2, Node.js 24, and Docker for `@wordpress/env`.
- **Bootstrap only:** `burbank-lms.php` loads the plugin. Business logic belongs in `src/`.
- **Registration:** Register hooks, filters, shortcodes, CLI commands, and abilities through `Loader`. Do not register hooks in constructors.
- **Versions stay in lockstep.** `Burbank_LMS::PLUGIN_VERSION` is the single version constant. The `Version:` header in `burbank-lms.php` must match it. Do not introduce a second version source.
- **Every release uses Semantic Versioning 2.0.0.** See [Releases](#releases).

### Layout

```text
burbank-lms.php          WordPress plugin header and bootstrap
constants.php            Path and URL constants visible to PHPStan
src/                     All plugin logic (PSR-4: Burbank_LMS\)
  Burbank_LMS.php        Plugin class and PLUGIN_VERSION
  Loader.php             Hook, shortcode, CLI, and ability registration
  Activator.php          Activation
  Deactivator.php        Deactivation
  Uninstallor.php        Uninstall
  Courses/               Course catalog schema, identity, approval, picks, editor sidebar, admin
  Access/                Invites, registration, learner gate, legal name, admin
  Enrollment/            Course enrollment table, service, admin
  Progress/              Quiz pass stamp and certificate completion
  Learner/               Catalog queries, block context, FSE templates, Soft_Gate, Shell, Portal_Headings
  Mail/                  Verification, welcome, enroll, completion emails
  Branding/              Shared Site identity + optional PressPrimer plugin_name / logo overrides
  REST/                  Learner + course-editor admin routes (burbank-lms/v1)
  Integrations/          PressPrimer mapping + Quiz/Certificate adapters
  Abilities/             Abilities API interfaces
  Blocks/                Learner Gutenberg blocks (npm run create-block)
resources/admin/         Admin JS and SCSS source
resources/frontend/      Front-end JS and SCSS source
languages/               Text domain burbank-lms
tests/php/               PHPUnit application tests
docs/                    Implementation guides
scripts/validate-release.py
release-please-config.json
.release-please-manifest.json
.github/workflows/release.yml
```

Built assets land in `build/`. Do not edit `build/` by hand. Dependencies are prefixed into `vendor-prefixed/` by Strauss; do not vendor them into `src/`.

### Releases

Releases are **Semantic Versioning** only: `MAJOR.MINOR.PATCH`. [Release Please](https://github.com/googleapis/release-please) computes the next version from Conventional Commits on `main`, opens a release pull request, and publishes `burbank-lms-vMAJOR.MINOR.PATCH` when that pull request merges. `.github/workflows/release.yml` then packages `burbank-lms-MAJOR.MINOR.PATCH.zip` and rejects any other tag shape.

| Commit | Version bump |
| --- | --- |
| `feat:` backward-compatible feature | MINOR (`1.1.0` → `1.2.0`) |
| `fix:` backward-compatible fix | PATCH (`1.1.0` → `1.1.1`) |
| `feat!:` or a `BREAKING CHANGE:` footer | MAJOR (`1.1.0` → `2.0.0`) |
| `chore:`, `docs:`, `refactor:`, `test:`, `ci:`, `style:` | No release |

Rules:

- Write Conventional Commits. The type and the breaking-change marker are how SemVer is chosen. A vague subject such as `update courses` does not produce a correct release.
- Reset MINOR and PATCH to `0` when MAJOR increments. Reset PATCH to `0` when MINOR increments. Release Please does this; do not calculate a custom scheme.
- Do not hand-edit `Burbank_LMS::PLUGIN_VERSION`, the plugin header `Version:`, `.release-please-manifest.json`, or `CHANGELOG.md` to force a version. Release Please owns those, using the `x-release-please-version` comment and the `x-release-please-start-version` / `x-release-please-end` markers. Leave the markers in place.
- Do not push `burbank-lms-v*` tags by hand. The package job accepts only `burbank-lms-vMAJOR.MINOR.PATCH` (no `v` prefix on the version itself, and no `-alpha`, `-beta`, or `-rc` suffix).
- Do not use dates, branch names, or commit SHAs as versions.
- `scripts/validate-release.py` checks that the header version and `PLUGIN_VERSION` are the same `MAJOR.MINOR.PATCH` as the tag. A release that drifts between those files fails packaging.

Current released version is tracked in `.release-please-manifest.json`.

### Asset Management

- **Assets:** Place source in `resources/admin/` and `resources/frontend/`.
- **Build:** `@wordpress/scripts` compiles them. Entry points are in `webpack.config.js`.
- **Scripts:** `npm run start` (watch), `npm run build` (production).

### Quality Assurance

- **PHP:** PHPStan (`phpstan.neon`), PHPCS (`phpcs.xml`)
- **JS:** ESLint (`eslint.config.cjs`)
- **CI:** GitHub Actions in `.github/workflows/`
- **Security:** `.github/workflows/security.yml` runs gitleaks, Semgrep Cloud (`SEMGREP_APP_TOKEN`), and a scheduled composer/npm advisory audit. Ignore generated trees via `.semgrepignore`.
- **Dependencies:** Self-hosted Renovate (`.github/workflows/renovate.yml`, `renovate.json`) opens Conventional Commit PRs under `renovate-gha/` using `RENOVATE_APP_ID` / `RENOVATE_APP_PRIVATE_KEY`.

### Key Primitives

**Loader methods:**

- `add_action()`, `add_filter()` — WordPress hooks
- `add_shortcode()` — Shortcode registration
- `add_cli()` — WP-CLI commands
- `add_ability()` — Abilities API (WP 6.9+)

**Composer scripts:** `phpstan`, `phpcs`, `phpcbf`, `i18n:extract`, `i18n:compile`

**NPM scripts:** `start`, `build`, `lint:js`, `lint:style`, `format`, `create-block`, `env:*`

### Feature Quick Reference

- **Course catalog:** `src/Courses/` owns the Pods-provisioned `bfc_course` type (Pods is required), permanent BFC registry, write-path validation, approval snapshots, material revisions, archive and publication gates, Pods picks for quiz/template/`bc_requirement`, and matrix slug soft-check on publish when `bc_requirement` exists; `src/Courses/Editor.php` enqueues the `burbank-lms-course-editor` Gutenberg Course sidebar (Details meta via `useEntityProp`, Approval / Invites / Enrollments panels), hides Pods field UI, and is block-editor-only; `src/Integrations/PressPrimer.php` checks minimum PressPrimer Quiz 3.1.3+ / Certificate 2.0.2+ releases and their inspected contracts. Every write path (Pods, REST, classic, metadata APIs) must stay guarded, and published codes and snapshots are never mutated. See `docs/course-authoring.md` and `docs/pressprimer-compatibility.md`; tests are `tests/php/Course*Test.php`.
- **Email verification:** `Access\Email_Verification` owns email-bound hashed one-time tokens (24 hours), resend throttling, authenticated resend/change-email REST routes, and the public link landing. New invite registrations require verification for self-enroll and mapped quizzes; existing accounts without a flag retain access. Unverified learner block bodies show the shared resend/change-email panel inside the shell. `Learner\Course_Content` guards course `core/post-content` before materials render for blocked audiences, including fallback FSE templates.
- **Access:** `src/Access/` owns site/course invite tables, hashed invite CRUD, shareable invite URLs (`/register/?invite=` and course `?invite=`), site-invite registration onto the `burbank_lms_learner` role (alternate WP register path closed; first/last compose certificate name), branded `wp-login.php` (`Access\Login`), training access (`burbank_lms_access` on that role; administrators receive the capability from Capabilities and keep the administrator role), suspend/reactivate, legal-name guards (learner self-service + admin correction, both audited), front-end admin-bar hiding for subscriber/learner/duty-officer roles, and React Training admin screens for Site invites and Training Access (searched/paged learner management, audited name correction, verification resend). Course invites are edited in the Course sidebar via `REST\Admin_Controller`; `REST\Training_Controller` owns capability-protected site-invite and learner management routes. See `docs/learner-access.md`; tests are `Access*Test`, `LearnerRestTest`, `MailerTest`, `LoginBrandingTest`.
- **Enrollment:** `src/Enrollment/` owns `{prefix}bfc_enrollments`, open vs restricted self-enroll (course invites), admin enroll, and withdraw. Completed credentials lock learner enroll/withdraw until live `course_revision` differs from `course_revision_snapshot` (`retake_available`). Course enrollment list/admin-enroll UI lives in the Course sidebar (admin REST + existing `POST /enrollments/admin`). See `docs/learner-access.md`; tests are `Enrollment*Test`.
- **Progress / PressPrimer learner adapters:** `src/Progress/Service.php` stamps `quiz_passed_at` once and completes enrollments with a credential (`burbank_lms_course_completed`). `PressPrimer_Quiz` gates mapped `pressprimer_quiz_can_start` / `before_submit` on `Learner::can_learn` + active enrollment, records passes, and prints mapped-quiz course chrome + H1→H2 title demotion; `PressPrimer_Certificate` supplies merge fields (legal name, never email), validates issuance, and completes on `ppcert_certificate_issued`. Unmapped quizzes stay ungated. Front-end PressPrimer skin CSS: `src/Integrations/PressPrimer_Assets.php` → `build/burbank-lms-pressprimer.css`. Optional labels: `src/Branding/PressPrimer.php`. Mail: `src/Mail/Mailer.php` uses `Mail\Template` for branded HTML and a scoped PHPMailer plain-text alternative; unrelated WordPress mail remains unchanged. See `docs/pressprimer-compatibility.md` and `docs/learner-access.md`; tests include `ProgressPipelineTest`, `PressPrimerGateTest`, `PressPrimerChromeTest`, `PressPrimerAssetsTest`, `MailerTest`.
- **REST:** `src/REST/Controller.php` registers learner `burbank-lms/v1` routes for invite registration (`POST /register`), list/self-enroll (`GET|POST /enrollments`), withdraw (`DELETE /enrollments/{course_id}`), and admin enroll (`POST /enrollments/admin`). `src/REST/Admin_Controller.php` registers course-editor admin routes for editorial hydrate/approve/revision/archive, course invites, and course enrollments list. `src/REST/Training_Controller.php` registers capability-protected site-invite and learner management routes for the React Training admin. Maps service `WP_Error` codes to REST responses; does not proxy PressPrimer attempt APIs. Tests: `LearnerRestTest`, `CourseEditorRestTest`, `TrainingAdminRestTest`.
- **Blocks:** Learner blocks under `src/Blocks/` (`register`, `profile`, `catalog`, `course`, `enroll`, `my-courses`, `shell`) plus `Learner/Templates` plugin fallback FSE templates (`archive-bfc_course`, `single-bfc_course` with post content + course block). CPT archive slug `courses`. Theme shells/patterns are optional composition only. Run `npm run create-block` for new blocks. Registration is automatic; `tests/php/BlockRegistrationTest.php` guards that every built block is loaded (via `/wp/v2/block-types`) and its assets exist. Use the `wp-plugin-bp` skill for block guidance. Course and standalone enroll blocks share portal tile states; course Withdraw uses enrollment REST, invite mini-cards link to course redemption, and public `[ppcert_verify]` pages explicitly load the PressPrimer skin outside the shell.
- **Learner shell / portal:** `Learner\Soft_Gate` replaces catalog/course/profile/my-courses content with guest vs logged-in-no-access panels (Training caption + H1) when `! Learner::can_learn` (no subnav, no list leakage). `Learner\Shell` prints once-per-request flush `.bfc-portal` chrome matching the Duty Officer portal order: top always-expanded underline tab nav (`.bfc-shell`), followed by the horizontal Crisp Emergency Operations header (Training Portal kicker / display-name H1 or course `<p>` title / lede on the left, contextual course Enroll/Continue/Withdraw actions + manager Administration link on the right) for `can_learn` users; optional `burbank-lms/shell` block composes the same chrome with InnerBlocks. `Learner\Menu` and `burbank_lms_portal_menu()` own Catalog, My Courses, Profile, and Log out. On the member portal Catalog and My Courses collapse to one Training link to My Courses, Profile stays, and the first Duty Officer item is separated with `bfc-shell__item--seam`. Duty Officer appends its links through the `burbank_lms_portal_menu` filter. `Integrations\Duty_Officer_Portal` still adds catalog links for logged-out and unlinked portal visitors through `duty_officer_member_portal_companion`, and sends training-only accounts from the member portal to My Courses. `Learner\Portal_Headings` suppresses competing page H1s on profile/my-courses and `core/query-title` on the course archive. Register and public verify flows stay outside the shell. Shared Crisp EO tokens (`8px` fields, `10px` panels, dark-mode `--bfc-accent-text: #7fd1a2` parity with Duty Officer) live in `resources/frontend/scss/_bfc-tokens.scss`, and portal/control/shell/gate SCSS lives in `resources/frontend/scss/app.scss` → `build/burbank-lms-frontend.css`. Training admin uses the matching flush EO admin shell (per-screen H1 header card with staging pill, site-timezone clock, and segmented `Courses | Site Invites | Training Access` switcher — no duplicate tab bar — plus KPI summary strip, status badges, and modal certificate-name correction). See `docs/learner-access.md`; tests include `LearnerSoftGateTest`, `LearnerShellTest`, `DutyOfficerPortalTest`, `ProfileMyCoursesSoftGateTest`, `LearnerPortalHeadingsTest`.
- **Abilities API:** Implement interfaces in `src/Abilities/`, register via Loader. `tests/php/AbilityRegistrationTest.php` guards that every `Ability_Interface` implementation (and its category) is registered. Use the `wp-plugin-bp` skill for ability guidance.
- **i18n:** Extract with `composer run i18n:extract`, compile with `composer run i18n:compile`. Use the `wp-plugin-bp` skill for translation work.
- **wp-env:** Run `composer install` and `npm run build` before `npm run env:start`. The lifecycle only activates Burbank LMS. Use the `wp-plugin-bp` skill when tests are involved.
- **Testing:** Run application tests with `npm run test:php`. It starts the isolated test environment automatically. Stop it with `npm run env:test:stop`. Use the `wp-plugin-bp` skill for testing guidance.
- **Plugin upgrades:** Use the `wp-plugin-bp` skill or ask naturally to sync with upstream project conventions.
- **Official WordPress skills:** `.agents/skills/wp-*/` contains focused skills for block development, Interactivity API, PHPStan, project triage, and REST API work. Use the `wp-plugin-bp` skill `wp-skills` workflow to refresh or add official WordPress skills.
- **Composer setup:** `.agents/` ships in the initial Composer package so setup can run `wp-plugin-bp/scripts/plugin-replace.php`. Replacement cleanup removes `.agents/`, then setup asks whether to install agent skills for ongoing work.
- **Missing skills:** If `wp-plugin-bp` is unavailable in an initialized plugin, install it with `npx skills add https://github.com/JUVOJustin/wordpress-plugin-boilerplate --skill=*`.

### Maintaining the plugin

When adding new primitives, patterns, or documentation to this plugin:

1. Update `docs/` with detailed implementation guides
2. Update `AGENTS.md` with a high-level reference
