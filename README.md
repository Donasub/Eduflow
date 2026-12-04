# EduFlow: the red pen, without the paper

**Every correction costs a student another full printout. EduFlow ends that.**

A final year project goes through a proposal, five chapters and a final draft, and most chapters come back at least once. Each round usually means printing, binding, a trip to the lecturer's office, waiting, picking up the marked copy, and then printing the whole thing again to fix one paragraph.

With EduFlow, students submit a PDF, or photos of handwritten pages taken on their phone. Lecturers mark it on screen with the tools they already know: a red pen, highlights, numbered comments pinned to the page, and voice notes. Students fix only what was flagged, tick off each comment as they address it, and resubmit that one chapter. Nothing gets printed until the final bound copy, if it is printed at all.

![EduFlow landing page](docs/screenshots/landing.png)

## Either side can start it

| Lecturer-led (a class) | Student-led (a project) |
| --- | --- |
| A lecturer creates a **class** from a template (final year project, coursework, paper or thesis draft, or empty) with milestones and due dates already set. | A student creates a **project** workspace for their own work, alone or with teammates. |
| The lecturer invites students by email, a 6-character join code, a link, or a WhatsApp share. | The student invites their supervisor or assessor by email or with the code. |
| Students join, see the milestones, and submit each chapter as it is ready. | The lecturer joins as the reviewer and gets the same marking tools and review queue. |

Both flows end in the same place: work is submitted, marked on the page, returned, fixed and approved, all without paper.

## What's in the box

**For lecturers**
- **Review queue**, oldest first, with a warning once anything has waited more than three days so nobody slips through.
- **Marking studio**: pen in several colours, highlighter, pinned numbered comments, eraser, undo and keyboard shortcuts. Opening a submission marks it "In review" automatically.
- **Voice notes**: record up to five minutes of spoken feedback, often faster than writing.
- **Decision**: approve or request changes, with a summary and an optional score out of 100.
- **Changes since last version**: on a resubmission, see which of your earlier comments the student says they fixed, with a link back to the old version.
- **Progress grid**: every student against every milestone, with submitted, in review, returned, approved and overdue at a glance.
- **Marked PDF download**: your strokes and comments burned into a PDF, with a feedback summary page, for records or external examiners.
- **Works offline**: marks made with no signal are saved on the device and sync when the connection returns.

**For students**
- Submit a **PDF** or **phone photos** of pages (converted to a compressed PDF on the device). Page count is read from the file.
- Feedback stays private until the lecturer returns it, so there are no half-finished marks.
- **Reply** to any comment, then **resubmit** just that milestone with a checklist of what you fixed. Every version is kept.
- **Savings meter**: money, sheets, trees and CO₂ saved, worked out from real page counts and your local print prices (₦, GH₵, KSh, R or $).
- **Reference helper**: APA, Harvard, MLA, IEEE and Chicago, with a saved reference list.
- Notifications for new milestones, returned feedback, replies and invitations.

**For departments**
- Installable as an app (PWA) and built for phones and patchy connections.
- A landing page with a savings calculator, a pilot-request form (stored as leads), pricing and an FAQ.

| | |
| --- | --- |
| ![Marking studio](docs/screenshots/review-studio.png) | ![Progress grid](docs/screenshots/progress-grid.png) |
| ![Student home](docs/screenshots/student-home.png) | ![Mobile](docs/screenshots/mobile.png) |

## Run it

Requires **Node.js 22.5 or newer** (it uses the built-in `node:sqlite`, so there is no database server to install).

```bash
npm install
npm run dev          # http://localhost:3000, with hot reload
```

The first start seeds a demo university. Use the **Lecturer demo** and **Student demo** buttons on the landing page, or sign in directly:

| Role | Email | Password |
| --- | --- | --- |
| Lecturer | `lecturer@demo.eduflow.africa` | `demo1234` |
| Student | `student@demo.eduflow.africa` | `demo1234` |

The demo includes a class with five students and two lecturers, marked-up chapters, a resubmission waiting for review, a student-led project, and pending invitations for both flows.

```bash
npm run seed         # wipe the database and re-seed the demo
npm test             # API tests for both flows and the permission rules
npm run lint         # type-check
npm run build && npm start   # production build and server
```

### Configuration

All settings are optional. See [`.env.example`](.env.example).

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | HTTP port |
| `DATA_DIR` | `./data` | SQLite database and uploaded files. **Use a persistent disk in production.** |
| `DEMO_MODE` | `true` | Seed demo data into an empty database and show the demo buttons. Set to `false` for real use. |
| `MAX_UPLOAD_MB` | `50` | Largest PDF upload |
| `INSECURE_COOKIES` | `false` | Allow session cookies over plain HTTP in production |
| `DISABLE_HMR` | `false` | Turn off hot reload in development |

### Deploying

EduFlow is a single Node process that serves both the API and the built app.

1. `npm ci && npm run build`
2. `DEMO_MODE=false DATA_DIR=/var/lib/eduflow npm start`
3. Put it behind HTTPS (cookies are `Secure` in production) and back up `DATA_DIR`.

Any host that runs Node 22.5+ with a persistent volume works, for example a small VPS, Render, Railway or Fly.io.

## How it's built

```
server/            Express 5 API
  app.ts           app factory (used by the server and the tests)
  db.ts            SQLite schema (node:sqlite) and query helpers
  auth.ts          scrypt passwords, httpOnly session cookies, rate limiting
  access.ts        membership, roles and feedback-visibility rules
  routes/          accounts, workspaces and invitations, submissions and review
  seed.ts          demo university with generated PDFs
shared/types.ts    types shared by the client and the server
src/               React 19 + React Router 7 + Tailwind CSS 4
  pages/           Landing, Auth, Join, Home, ReviewQueue, Workspace, Submission (studio), Inbox, Settings
  components/review/  PDF.js viewer, SVG annotation layer, comment threads, voice notes
  lib/outbox.ts    offline queue for marks and comments (idempotent client-side IDs)
  lib/annotatedPdf.ts  burns marks into a downloadable PDF (pdf-lib)
public/sw.js       service worker: offline app shell
tests/             API tests (node:test)
```

**Permission rules, in short**
- A lecturer joins any workspace as a **reviewer**; a student joins as a **student**.
- The owner and the reviewers manage milestones, people and invitations.
- In a class, students see only their own submissions. In a project, teammates can see each other's.
- Students see marks, comments and voice notes only once the work is returned (changes requested or approved).
- Annotation and comment IDs come from the client, so a retry after a dropped connection never creates duplicates.

## Known limits

- **No outgoing email yet.** Invitations appear in the invitee's EduFlow inbox when they sign up or sign in with that address, and can also be shared as a link, a code or a WhatsApp message. Hooking up an email provider is the natural next step.
- **PDF and images only.** Word files need to be exported to PDF first (File → Save As → PDF). The upload screen says so.
- Print prices (₦50 per page, ₦300 binding) are editable defaults in Settings. The pricing tiers on the landing page are placeholders to adjust before launch.
