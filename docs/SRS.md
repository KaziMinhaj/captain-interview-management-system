# Interview Management System: Software Requirements Specification

Last updated: 2026-12-19

## 1. Introduction

The Interview Management System (IMS) gives one company’s HR team a single place to track candidates through hiring stages, schedule interviews with calendar sync, and collect structured interviewer feedback.

### Problem to solve

CVs reach the company by email, WhatsApp and hard copy. Some candidates join, some wait, some are rejected, and later nobody can find who was waiting or what was said to them. The IMS is the one record of every CV and candidate, entered by hand, so HR can open the older waiting list and call people back when a position opens. Tracking the status, apply date, interview date, documents and remarks of each candidate is the core of version 1. The rest of this document builds on it.

### 1.1 Purpose

This document defines what the IMS must do, who uses it, and how success is judged. It is the basis for design, development, testing and acceptance.

### 1.2 Scope

**In scope**

- Manual entry of CVs received by email, WhatsApp and hard copy, with a candidate list, profile, documents and dated remarks, plus a waiting list that can be searched and called back later
- A configurable hiring pipeline (applied to hired or rejected)
- Interview records entered by hand (date, time, interviewers, format) with conflict warnings and email reminders. Calendar sync with Google and Outlook is a later phase
- Simple interviewer scorecards (one rating, a recommendation and a comment) and hiring decisions
- Email notifications, basic reports, user and role administration

**Out of scope for version 1**

- Hosting video calls (the system stores a meeting link from Zoom, Meet or Teams)
- Collecting CVs online (career site, job boards, email or WhatsApp import). All CVs are entered by hand
- AI resume screening or automated rejection
- Payroll, onboarding and background checks
- Multiple companies in one installation (single-tenant only)

### 1.3 Goals

| Goal | Measure |
| --- | --- |
| Cut time spent scheduling interviews | Scheduling an interview takes under 3 minutes for a recruiter |
| Make evaluations consistent | 100% of completed interviews have a scorecard from every assigned interviewer |
| Give hiring managers visibility | Pipeline status of any job viewable in under 10 seconds |
| Remove double-booking | Zero overlapping interviews for the same interviewer or candidate |

### 1.4 Definitions

| Term | Meaning |
| --- | --- |
| Candidate | A person being considered for one or more jobs |
| Application | A candidate’s candidacy for one specific job |
| Stage | A step in the pipeline, such as Screening or Technical Interview |
| Interview round | One scheduled interview within a stage, with one or more interviewers |
| Scorecard | A set of rated criteria an interviewer fills in after an interview |
| Panel | Two or more interviewers conducting one interview round together |
| SRS | Software Requirements Specification, this document |

### 1.5 Scale assumptions

About 50 or fewer users, a few hundred candidates per year, and under 20 open jobs at a time. One region and one time zone by default, with per-user time zone display.

## 2. Users and roles

Four roles cover the hiring process. A user holds exactly one role, and an Admin assigns it.

| Role | Who | Main needs |
| --- | --- | --- |
| Admin | IT or HR lead | Manage users, roles, pipeline templates, scorecard templates, system settings |
| Recruiter | HR team member | Manage jobs and candidates, move stages, schedule interviews, send communications |
| Hiring manager | Owner of an open job | See their jobs’ pipelines, approve candidates, make final decisions |
| Interviewer | Any employee asked to interview | See assigned interviews, view candidate details, submit scorecards |

### 2.1 Permission matrix

Y = allowed, own = only for records they own or are assigned to, - = not allowed.

| Capability | Admin | Recruiter | Hiring manager | Interviewer |
| --- | --- | --- | --- | --- |
| Manage users and roles | Y | - | - | - |
| Configure pipeline and scorecard templates | Y | - | - | - |
| Create and edit jobs | Y | Y | own | - |
| Create and edit candidates | Y | Y | - | - |
| View candidate profile and resume | Y | Y | own | own |
| Move candidate between stages | Y | Y | own | - |
| Schedule and reschedule interviews | Y | Y | own | - |
| Submit scorecard | - | - | own | own |
| View other interviewers’ scorecards | Y | Y | own | after own submission |
| Record hiring decision | Y | - | own | - |
| View reports | Y | Y | own | - |
| View audit log | Y | - | - | - |

### 2.2 Candidates

Candidates are not system users in version 1. They receive emails with interview details and a reschedule request link, and never log in.

## 3. Hiring workflow overview

```mermaid
flowchart LR
  A[Applied] --> S[Screening] --> I[Interviews] --> D[Decision] --> O[Offer] --> H[Hired]
  S --> X[Rejected, withdrawn or waiting list, with a reason]
  I --> X
  D --> X
  O --> X
```

The default pipeline has six stages. A candidate can leave after Applied as rejected, withdrawn or put on the waiting list, and every exit records a reason. A waiting-list candidate can be brought back into the pipeline later (FR-WAI-5). Admins can rename, add or reorder stages (requirement FR-PIP-1).

| Stage | Entered when | Left when |
| --- | --- | --- |
| Applied | Recruiter adds the candidate or imports an application | Recruiter starts review |
| Screening | Recruiter begins resume review or phone screen | Recruiter approves or rejects |
| Interviews | First interview round is scheduled | All required scorecards for the final round are submitted |
| Decision | Interview feedback is complete | Hiring manager records hire, hold or reject |
| Offer | Hiring manager decides to hire | Candidate accepts or declines the offer |
| Hired | Candidate accepts the offer | End of pipeline |

## 4. Functional requirements: jobs, candidates, pipeline

Priority uses MoSCoW: Must is needed for the first release, Should is expected but can follow, Could is optional.

### 4.1 Job openings

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-JOB-1 | A recruiter or admin can create a job with title, department, location, employment type, description, number of openings and a hiring manager. | Must |
| FR-JOB-2 | A job has a status: Draft, Open, On hold, Closed. Only Open jobs accept new applications. | Must |
| FR-JOB-3 | Each job is linked to a pipeline template and a scorecard template, which can be overridden per job. | Must |
| FR-JOB-4 | Users can list and filter jobs by status, department and hiring manager. | Must |
| FR-JOB-5 | Closing a job asks whether to reject or keep its remaining active applications. | Should |
| FR-JOB-6 | A job can be duplicated as a starting point for a similar opening. | Could |

### 4.2 Candidates and applications

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CAN-1 | A recruiter can create a candidate with name, email, phone, current employer, source and links (LinkedIn, portfolio). | Must |
| FR-CAN-2 | A recruiter can upload resumes and other documents (PDF, DOC, DOCX, JPG, PNG, up to 10 MB each, so scanned and phone-photographed hard copies work) to a candidate profile. | Must |
| FR-CAN-3 | A candidate can have applications for several jobs, each with its own stage and history. | Must |
| FR-CAN-4 | The system warns about a possible duplicate when a new candidate matches an existing email or phone number. | Must |
| FR-CAN-5 | Users can search candidates by name, email, phone, skill tag and job, and filter by stage, source and date applied. | Must |
| FR-CAN-6 | Users with access can add internal notes and tags to a candidate. Notes show author and time. | Must |
| FR-CAN-7 | Recruiters can import candidates from a CSV file, with a preview and row-level error report before saving. | Should |
| FR-CAN-8 | A recruiter can merge two duplicate candidate profiles, keeping all history. | Should |
| FR-CAN-9 | A candidate’s personal data can be exported or erased on request by an admin (see NFR-SEC-6). | Should |

### 4.3 Pipeline

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-PIP-1 | An admin can define pipeline templates: named, ordered stages, with one or more terminal stages (Hired, Rejected, Withdrawn). | Must |
| FR-PIP-2 | A recruiter can move an application to another stage. Each move stores who, when and an optional comment. | Must |
| FR-PIP-3 | Rejecting or withdrawing an application requires a reason from a configurable list. | Must |
| FR-PIP-4 | Each job shows a Kanban board of its applications by stage, with drag-and-drop and a list view alternative. | Must |
| FR-PIP-5 | An application’s full stage history and activity timeline is visible on its profile. | Must |
| FR-PIP-6 | Moving an application into the Interviews stage prompts the recruiter to schedule an interview. | Should |
| FR-PIP-7 | Recruiters can move several applications at once (bulk move or bulk reject). | Should |

### 4.4 CV intake and candidate list

All CVs are entered by a person. Nothing is collected online or imported from email or WhatsApp automatically.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CVI-1 | A recruiter or admin adds a candidate from one short form: name, phone, email, position applied for, source, apply date (default today) and status. Only the name and one of phone or email are required. | Must |
| FR-CVI-2 | Source is chosen from an admin-managed list, starting with Email, WhatsApp, Hard copy, Referral, Walk-in and Other. | Must |
| FR-CVI-3 | The CV is attached at entry. It can be a PDF or Word file from an email, a file saved from WhatsApp, or a scan or phone photo of a paper CV. | Must |
| FR-CVI-4 | The system compares phone number (ignoring spaces, dashes and country code) and email with existing candidates. On a match it shows the existing profile and offers to add the new CV, apply date and source to it, so one person keeps one profile. | Must |
| FR-CVI-5 | For a hard copy, the form has a field for where the paper CV is kept (file or box number). | Should |
| FR-CVI-6 | The entry form works well on a phone screen, so a CV received on WhatsApp can be entered at once. | Should |
| FR-CVI-7 | For old backlogs, the form has Save and add another, and a CSV import covers candidates already kept in a spreadsheet (see FR-CAN-7). | Should |

### 4.5 Candidate list

The candidate list is the home screen.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-LST-1 | The list shows for each candidate: name, phone, position applied for, status, source, apply date, interview date (next one, else the latest) and last updated. | Must |
| FR-LST-2 | The list sorts by any column. The default is newest apply date first. | Must |
| FR-LST-3 | The list filters by status, position, source, apply date range, interview date range and tag, and searches name, phone and email. | Must |
| FR-LST-4 | Clicking a row opens the candidate profile. Going back returns to the list with the same filters and place. | Must |
| FR-LST-5 | A status bar above the list shows the number of candidates per status. Clicking a status filters the list. | Should |
| FR-LST-6 | Search also looks inside uploaded CVs (text PDFs and Word files), so a skill or a company name finds the person. | Should |
| FR-LST-7 | Search reads text in scanned and photographed CVs (OCR). | Could |
| FR-LST-8 | The current list view can be exported to CSV or Excel. | Should |

### 4.6 Candidate profile

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-PRO-1 | The profile shows all details: contact, current employer, years of experience, education, skills tags, expected salary, notice period, position applied for, source, apply date, status, interview history (date, round, interviewers, outcome) and joining date if hired. | Must |
| FR-PRO-2 | A Documents section holds many files per candidate. Each has a type (CV, certificate, ID copy, offer letter, other), the date added and who added it. Files preview in the page when PDF or image, and can be downloaded. | Must |
| FR-PRO-3 | A newer CV is added without deleting the older one. All versions stay listed with their dates. | Must |
| FR-PRO-4 | A user adds a remark at any time. Each remark stores date, time and author and has a type: Note, Call or Interview. Remarks cannot be edited or deleted. A correction is a new remark. An admin can hide a remark. | Must |
| FR-PRO-5 | A user changes the status from the profile and must give a comment for Rejected or Waiting list. | Must |
| FR-PRO-6 | A timeline on the profile lists every status change, remark, document added and interview, newest first. | Must |
| FR-PRO-7 | A candidate who applied more than once shows each application with its own apply date, position and outcome. | Must |

### 4.7 Waiting list and call-back

This section addresses the main problem: finding older CVs again.

> **Scope change (2026-12-21):** the waiting list module was removed at the product owner's request. FR-WAI-1 to FR-WAI-5 and FR-WAI-7 are no longer built: there is no waiting-list screen, follow-up date or reactivate action. FR-WAI-6 (rejected candidates searchable, Do not rehire) still applies. Admins can still create any status on the Statuses screen.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-WAI-1 | Waiting list is a status next to Hired and Rejected. Moving a candidate there requires a reason and allows an optional follow-up date. | Must |
| FR-WAI-2 | A Waiting list view shows each waiting candidate with waiting since, position, skills, last remark, last contacted date and follow-up date. | Must |
| FR-WAI-3 | The Waiting list view filters by position, skill tag, years of experience, expected salary and source, so HR can find a fit when a position opens. | Must |
| FR-WAI-4 | Candidates whose follow-up date has passed appear in a Due for follow-up list, shown on the dashboard. | Should |
| FR-WAI-5 | Reactivate moves a waiting candidate back into the pipeline as a new application dated today, with the old history and documents kept. | Must |
| FR-WAI-6 | Rejected candidates remain searchable with their reason. A Do not rehire mark can be set and shows clearly on the profile and in the list. | Should |
| FR-WAI-7 | When a job is opened or edited, the system suggests waiting-list candidates whose position or skill tags match. | Could |

## 5. Functional requirements: scheduling and calendar sync

An interview is one round for one application, with a time, a duration, a format (on-site, phone or video link), one or more interviewers and a status: Scheduled, Completed, Cancelled, No-show.

### 5.1 Scheduling

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-SCH-1 | A recruiter can schedule an interview by choosing application, round name, interviewers, date, time, duration, format and location or meeting link. | Must |
| FR-SCH-2 | With calendar sync, the system shows each selected interviewer’s free and busy time and suggests slots common to all interviewers. | Later |
| FR-SCH-3 | The system blocks or warns on double-booking of an interviewer, a room or a candidate for overlapping times. | Must |
| FR-SCH-4 | Interviewers can set weekly working hours and block out dates. Slots outside them are not suggested. | Should |
| FR-SCH-5 | A recruiter can reschedule or cancel an interview. All participants are notified by email, and the old time stays in the interview history. | Must |
| FR-SCH-6 | An interview can have a panel of several interviewers, each with a role (lead or shadow). | Must |
| FR-SCH-7 | A recruiter can send a candidate a self-scheduling link with 3 or more proposed slots. The candidate picks one without logging in. | Should |
| FR-SCH-8 | A candidate can request a different time through a link in the invitation email. The recruiter is notified. | Should |
| FR-SCH-9 | Times are stored in UTC and shown in the viewer’s time zone, with the zone named in every email and invite. | Must |
| FR-SCH-10 | Meeting rooms can be defined and booked as resources. | Could |

### 5.2 Calendar sync

Calendar sync is planned for Phase 4. Version 1 records interviews by hand and does not read or write any calendar. The requirements below stay as the later design.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-CAL-1 | A user can connect a Google Calendar or Microsoft Outlook calendar with OAuth 2.0, and disconnect it at any time. | Later |
| FR-CAL-2 | Scheduling an interview creates an event on each interviewer’s calendar and sends an invitation to the candidate’s email. | Later |
| FR-CAL-3 | Changes and cancellations in the IMS update the calendar event within 1 minute. | Later |
| FR-CAL-4 | If an interviewer moves or declines the event in their calendar, the IMS reflects the change and notifies the recruiter. | Later |
| FR-CAL-5 | The IMS reads only free or busy status from calendars, not event titles or details of other meetings. | Later |
| FR-CAL-6 | If a calendar connection fails or its token expires, the user and the admin are alerted, and scheduling continues without that user’s availability. | Later |
| FR-CAL-7 | Where a Google Meet, Zoom or Teams link is provided by the calendar event or typed in, it is stored on the interview and included in invitations. | Later |

### 5.3 Interview day

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-INT-1 | Each interviewer has a My interviews view listing upcoming and past interviews with candidate summary and resume. | Must |
| FR-INT-2 | Reminders go to interviewers and the candidate 24 hours and 1 hour before the interview (configurable). | Must |
| FR-INT-3 | A recruiter can mark an interview Completed or No-show. A no-show prompts to reschedule or reject. | Must |
| FR-INT-4 | An interviewer can see a question guide linked to the round, defined in the scorecard template. | Should |

## 6. Functional requirements: feedback and scorecards

Every interviewer rates the candidate against the same criteria, writes their own feedback before seeing others’, and the hiring manager records one decision.

### Version 1 scorecard

The first release uses one simple form per interviewer. Scorecard templates with weighted criteria (6.1) come later.

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-SCL-1 | After an interview, each assigned interviewer fills in one scorecard: an overall rating from 1 to 5, a recommendation (Strong yes, Yes, No, Strong no) and a written comment. | Must |
| FR-SCL-2 | The scorecard stores interviewer, interview round, date and time. | Must |
| FR-SCL-3 | A recruiter can enter a scorecard on behalf of an interviewer who gave feedback on paper or by phone. The entry shows who entered it. | Should |
| FR-SCL-4 | Submitted scorecards appear on the candidate profile and the timeline, and stay visible when the candidate is on the waiting list or rejected. | Must |

### 6.1 Scorecard templates, full version (later phase)

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-SCO-1 | An admin can create scorecard templates with named criteria (for example Problem solving, Communication, Role skills), each with a description and weight. | Later |
| FR-SCO-2 | Each criterion uses a 1 to 5 rating scale with a label for every level, and an optional comment. | Later |
| FR-SCO-3 | A template also has an overall recommendation: Strong yes, Yes, No, Strong no. | Later |
| FR-SCO-4 | A template can include suggested questions, free-text sections and mandatory-field settings. | Later |
| FR-SCO-5 | Editing a template does not change scorecards already submitted. Submitted scorecards keep the template version they used. | Later |

### 6.2 Submitting feedback

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-FBK-1 | After an interview, each assigned interviewer sees a pending scorecard task and can fill, save as draft and submit it. | Must |
| FR-FBK-2 | A submitted scorecard cannot be edited by the interviewer after 24 hours. Later changes need an admin, are logged and show an edited mark. | Must |
| FR-FBK-3 | An interviewer cannot see other interviewers’ scorecards for the same candidate until they submit their own. | Must |
| FR-FBK-4 | Interviewers who have not submitted within 24 hours of the interview get a reminder, then again every 24 hours up to 3 times. | Must |
| FR-FBK-5 | The recruiter sees a status board of pending and submitted scorecards per interview round. | Must |
| FR-FBK-6 | Interviewers can attach files or links, such as a code sample or a notes document. | Could |

### 6.3 Review and decision

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-DEC-1 | The application page shows all submitted scorecards side by side, with the average rating and the count of each recommendation. | Must |
| FR-DEC-2 | The hiring manager records a decision (Hire, Hold, Reject) with a written rationale. The decision is stored with time and author. | Must |
| FR-DEC-3 | The decision cannot be recorded until all required scorecards for the final round are in, unless a recruiter or admin overrides with a reason. | Should |
| FR-DEC-4 | Hire decisions move the application to Offer and reject decisions to Rejected with a reason, after confirmation. | Must |
| FR-DEC-5 | The recruiter can log offer details (salary, start date, date sent, outcome) as structured fields on the application. | Should |
| FR-DEC-6 | A candidate comparison view lists scorecard results for the finalists of one job. | Could |

## 7. Notifications, reporting, administration

### 7.1 Notifications

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-NOT-1 | The system sends email for: interview scheduled, rescheduled and cancelled; reminders; scorecard due; stage change on a followed application; decision recorded. | Must |
| FR-NOT-2 | Each user sees an in-app notification list with read and unread state. | Should |
| FR-NOT-3 | Admins can edit the text of candidate-facing email templates, using placeholders such as candidate name, job title, date and time. | Must |
| FR-NOT-4 | Users can choose which internal notifications they receive by email. | Should |
| FR-NOT-5 | Every email sent to a candidate is logged on their profile. | Must |
| FR-NOT-6 | Failed email sends are retried up to 3 times and then flagged to the recruiter. | Must |

### 7.2 Reporting

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-REP-1 | A dashboard shows open jobs, applications per stage, interviews this week and scorecards overdue. | Must |
| FR-REP-2 | Reports show time in each stage, time to hire, offer acceptance rate, and applications by source. | Should |
| FR-REP-3 | Interviewer reports show interviews held and scorecard on-time rate per person. | Should |
| FR-REP-4 | Report tables can be filtered by date range, job and department, and exported to CSV. | Must |
| FR-REP-5 | Hiring managers see reports only for their own jobs. | Must |

### 7.3 Administration

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-ADM-1 | An admin can invite users by email, assign or change a role, and deactivate a user. Deactivated users keep their history. | Must |
| FR-ADM-2 | Users sign in with email and password or with the company’s single sign-on (Google or Microsoft). | Must |
| FR-ADM-3 | An admin can configure rejection reasons, candidate sources, tags and pipeline templates. | Must |
| FR-ADM-4 | An audit log records sign-ins, permission changes, stage changes, decisions, scorecard edits and data exports, with user and time. | Must |
| FR-ADM-5 | Admins can set data retention: candidate records are flagged for deletion after a configurable period (default 24 months) after the last activity. | Should |

## 8. Non-functional requirements

Targets are sized for about 50 users and 20 open jobs (section 1.5).

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-PER-1 | Performance | Pages load in under 2 seconds and searches return in under 1 second for 10,000 candidate records, at the 95th percentile. |
| NFR-PER-2 | Performance | The system supports 50 concurrent users without slower responses than NFR-PER-1. |
| NFR-AVL-1 | Availability | 99.5% monthly uptime, excluding planned maintenance announced 48 hours ahead. |
| NFR-AVL-2 | Recovery | Daily database backups kept 30 days. Recovery point 24 hours at most, recovery time 8 hours at most. |
| NFR-SEC-1 | Security | All traffic uses HTTPS (TLS 1.2 or later). Data is encrypted at rest. |
| NFR-SEC-2 | Security | Passwords are stored with a salted slow hash (bcrypt or Argon2). Sessions expire after 8 hours of inactivity at most. |
| NFR-SEC-3 | Security | Role checks are enforced on the server for every request, not only hidden in the interface. |
| NFR-SEC-4 | Security | Removed by the owner's decision (2026-12-19): the system does not use two-factor authentication. Sign-in is protected by strong passwords (12+ characters), lockout after 5 failed attempts, and forced change of the seeded admin password. |
| NFR-SEC-5 | Security | Uploaded files are scanned for malware and limited to allowed types and sizes. |
| NFR-SEC-6 | Privacy | Candidate data can be exported and erased on request, and the system supports the data-protection law that applies to the company (for example GDPR). Interview feedback is visible only to roles in section 2.1. |
| NFR-USA-1 | Usability | A recruiter completes the core tasks (add candidate, schedule interview, move stage) without training, tested with 5 users. |
| NFR-USA-2 | Usability | The interface works on current Chrome, Edge, Safari and Firefox, and is usable on a phone for interviewers (view interviews, submit scorecards). |
| NFR-ACC-1 | Accessibility | Meets WCAG 2.1 level AA for the main screens. |
| NFR-MNT-1 | Maintainability | Automated tests cover business rules for scheduling conflicts, permissions and stage changes. Deployments use a repeatable pipeline. |
| NFR-AUD-1 | Auditability | Audit log entries cannot be edited or deleted by any user, and are kept for at least 12 months. |
| NFR-I18N-1 | Localization | The interface is in English. Dates, times and time zones follow the user’s locale. Text is stored in a way that allows adding languages later. |

## 9. Data model and integrations

### 9.1 Main entities

| Entity | Key fields | Relationships |
| --- | --- | --- |
| User | name, email, role, status, time zone, calendar connection | Interviewer on many interviews |
| Job | title, department, location, status, openings, pipeline template, scorecard template | Has one hiring manager (User), many applications |
| Candidate | name, email, phone, source, tags, consent record | Has many applications, documents and notes |
| Application | stage, status, rejection reason, date applied | Belongs to one candidate and one job. Has many interviews and stage changes |
| Stage change | from stage, to stage, user, time, comment | Belongs to one application |
| Interview | round name, start, end, format, location or link, status | Belongs to one application. Has many interviewers |
| Interviewer assignment | role (lead or shadow), calendar event id | Joins User and Interview |
| Scorecard template | name, version, criteria, weights | Used by jobs and scorecards |
| Scorecard | ratings, comments, recommendation, status, submitted time, template version | One per interviewer assignment |
| Decision | outcome, rationale, author, time | One per application |
| Offer | salary, start date, sent date, outcome | One per application |
| Notification and email log | type, recipient, time, delivery status | Linked to user or candidate |
| Audit log entry | actor, action, target, time | Append-only |

### 9.2 Integrations

| Integration | Purpose | Priority |
| --- | --- | --- |
| Google Calendar API | Availability, event create, update, cancel | Later |
| Microsoft Graph (Outlook calendar) | Same as above for Outlook users | Later |
| SMTP or transactional email service | Candidate and internal email | Must |
| Google and Microsoft sign-in (OIDC) | Single sign-on | Must |
| File storage (object storage) | Resumes and attachments | Must |
| Zoom, Google Meet, Teams | Store meeting links, optionally create them | Should |
| Slack or Teams chat | Notify interviewers and recruiters | Could |
| Public REST API with API keys | Let a career site or other tool create candidates | Could |

## 10. Acceptance criteria, release phases, open questions

### 10.1 Acceptance criteria for key flows

| Flow | Accepted when |
| --- | --- |
| Schedule an interview | Given an application and two interviewers, the recruiter records date, time, format and interviewers. Within 1 minute both interviewers and the candidate receive an email with the details, and the interview shows in My interviews. |
| Prevent double-booking | Scheduling a second interview that overlaps an interviewer’s existing one is blocked or shows a warning that must be confirmed. |
| Reschedule | Moving an interview sends one change email to each participant. The old time stays in the interview history. |
| Submit a scorecard | An interviewer who has not submitted cannot see colleagues’ scorecards. After submitting, they can. |
| Final decision | The hiring manager cannot record Hire until required scorecards are in, unless a recruiter or admin overrides with a reason. The override is in the audit log. |
| Permissions | An interviewer cannot open candidates they are not assigned to, by link or by search. |
| Rejection | Rejecting an application without a reason is not possible. The reason appears in reports. |
| Audit | Every stage change and decision is listed in the audit log with user and time. |

### 10.2 Release phases

1. **Phase 1, core tracking.** Users and roles, CV intake, candidate list and profile, documents, remarks, waiting list, search, audit log.
2. **Phase 2, scheduling.** Interview records entered by hand (date, time, interviewers, format), conflict warnings, email reminders, My interviews view.
3. **Phase 3, feedback.** Simple scorecards (rating, recommendation, comment), submission rules, decision and offer records.
4. **Phase 4, insight and polish.** Calendar sync for Google and Outlook, scorecard templates with weighted criteria, reports, CSV import, self-scheduling links, bulk actions, data retention tools.

A phase is accepted when all Must requirements in it pass their acceptance criteria and no high-severity defect is open.

### 10.3 Assumptions

- The company uses Google Workspace or Microsoft 365 for staff email and calendars.
- Candidates interact only by email links, with no account.
- One pipeline template per job type is enough, with per-job override.
- Offer letters are produced outside the system. Only offer details are logged.

### 10.4 Open questions

- [ ] Which calendar does the company use, Google, Outlook or both? This sets the integration priority.
- [ ] Which data-protection law applies (GDPR or another)? It affects consent, retention and erasure.
- [ ] Should candidates see feedback or their own status? Version 1 assumes no.
- [ ] Is a public career page or application form needed soon? It is out of scope in version 1.
- [ ] Who hosts the system, on the company’s cloud account, or a managed service?
- [ ] Are interview panels often larger than 3 people? It affects slot-finding and scorecard views.
- [ ] Do you need to import existing candidates from a spreadsheet or another tool at launch?

* [ ] How many old CVs, roughly, must be entered at the start, and are they in paper, email folders, WhatsApp, or a mix?
* [ ] Which details must be on every profile? The list in FR-PRO-1 is a proposal.
* [ ] Calendar sync is planned for Phase 4 and scorecard templates for later. Is any of it needed sooner?
