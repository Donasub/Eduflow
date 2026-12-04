// Types shared by the API server and the web client.

export type AccountRole = 'student' | 'lecturer';
/** A member's role inside one workspace. Lecturers review, students submit. */
export type MemberRole = 'reviewer' | 'student';
/** "class": created by a lecturer for many students. "project": created by a student who brings in assessors. */
export type WorkspaceKind = 'class' | 'project';
export type SubmissionStatus = 'submitted' | 'in_review' | 'changes_requested' | 'approved';
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export interface User {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  institution: string;
  department: string;
  matricNo: string;
  currency: string;
  costPerPage: number;
  bindingCost: number;
  createdAt: string;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: MemberRole;
  isOwner: boolean;
  matricNo: string;
  joinedAt: string;
}

export interface Milestone {
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  dueDate: string | null; // YYYY-MM-DD
  position: number;
}

export interface Invitation {
  id: string;
  workspaceId: string;
  workspaceName: string;
  workspaceKind: WorkspaceKind;
  email: string;
  invitedByName: string;
  status: InvitationStatus;
  createdAt: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  description: string;
  kind: WorkspaceKind;
  ownerId: string;
  ownerName: string;
  myRole: MemberRole;
  isOwner: boolean;
  canManage: boolean;
  studentCount: number;
  reviewerCount: number;
  awaitingReview: number;
  nextMilestone: { title: string; dueDate: string | null } | null;
  createdAt: string;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  inviteCode: string;
  members: Member[];
  milestones: Milestone[];
  invitations: Invitation[];
}

export interface Submission {
  id: string;
  workspaceId: string;
  workspaceName: string;
  milestoneId: string;
  milestoneTitle: string;
  milestoneDueDate: string | null;
  studentId: string;
  studentName: string;
  version: number;
  title: string;
  note: string;
  fileName: string;
  sizeBytes: number;
  pageCount: number;
  status: SubmissionStatus;
  score: number | null;
  feedback: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  createdAt: string;
  isLate: boolean;
  commentCount: number;
  voiceNoteCount: number;
}

export interface InkData {
  /** Points in page units: x in [0, 1000], y in [0, 1000 * pageHeight / pageWidth]. */
  points: [number, number][];
  color: string;
  width: number;
}

export interface Annotation {
  id: string;
  submissionId: string;
  authorId: string;
  page: number;
  kind: 'ink' | 'highlight';
  data: InkData;
  createdAt: string;
}

export interface Comment {
  id: string;
  submissionId: string;
  authorId: string;
  authorName: string;
  authorRole: MemberRole;
  parentId: string | null;
  page: number | null;
  x: number | null;
  y: number | null;
  body: string;
  resolved: boolean;
  createdAt: string;
}

export interface VoiceNote {
  id: string;
  submissionId: string;
  authorName: string;
  durationSec: number;
  createdAt: string;
}

export interface SubmissionDetail {
  submission: Submission;
  myRole: MemberRole;
  canReview: boolean;
  /** False for students while the review is still being written. */
  feedbackVisible: boolean;
  annotations: Annotation[];
  comments: Comment[];
  voiceNotes: VoiceNote[];
  versions: { id: string; version: number; status: SubmissionStatus; createdAt: string }[];
  /** Pinned comments from the previous version, so the reviewer can check what was fixed. */
  previousFeedback: { version: number; submissionId: string; comments: Comment[] } | null;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface ImpactStats {
  submissions: number;
  pages: number;
  /** Sheets that would have been printed: every version, every page. */
  sheetsSaved: number;
  moneySaved: number;
  currency: string;
  treesSaved: number;
  co2Kg: number;
  reviewsCompleted: number;
  avgTurnaroundHours: number | null;
  printShopTripsAvoided: number;
}

export interface ProgressMatrix {
  milestones: Milestone[];
  rows: {
    student: { id: string; name: string; matricNo: string };
    cells: Record<string, { status: SubmissionStatus; version: number; submissionId: string } | null>;
  }[];
}

export const SHEETS_PER_TREE = 8333;
export const CO2_KG_PER_SHEET = 0.0046;

export function computeSavings(pages: number, submissions: number, costPerPage: number, bindingCost: number) {
  return pages * costPerPage + submissions * bindingCost;
}
