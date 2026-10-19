import { create } from 'zustand';

export type Role = 'student' | 'lecturer';
export type SubmissionStatus = 'Pending Review' | 'Needs Revision' | 'Approved';

export interface StudentProfile {
  id: string;
  name: string;
  matric: string;
  groupId: string;
}

export interface Submission {
  id: string;
  studentId: string;
  studentName: string;
  groupId: string;
  topic: string;
  chapter: string;
  status: SubmissionStatus;
  fileUrl: string;
  submittedAt: string;
  size: string;
  unreadFeedback?: boolean;
  reviewData?: {
    canvasImage?: string;
    hasAudio?: boolean;
    feedbackText?: string;
  };
}

interface AppState {
  role: Role;
  isOffline: boolean;
  liteMode: boolean;
  setRole: (role: Role) => void;
  toggleOffline: () => void;
  toggleLiteMode: () => void;

  // Lecturer Flow
  lecturerGroup: { name: string; code: string; deadlines: Record<string, string> } | null;
  createLecturerGroup: (name: string) => void;
  updateDeadline: (chapter: string, date: string) => void;

  // Student Flow
  currentStudent: StudentProfile | null;
  joinGroup: (code: string, name: string, matric: string) => boolean | string;

  students: StudentProfile[];
  submissions: Submission[];
  updateSubmissionStatus: (id: string, status: SubmissionStatus, reviewData?: any) => void;
  addSubmission: (sub: Omit<Submission, 'id' | 'submittedAt'>) => void;
  
  resetDemo: () => void;
}

// Pre-hydrate the system so the lecturer has a lively dashboard upon creation
const initialMockStudents = [
  { id: 'st2', name: 'Fatimah Bello', matric: 'CSC/20/012', groupId: 'MOCK' },
  { id: 'st3', name: 'Samuel Adeyemi', matric: 'CSC/20/088', groupId: 'MOCK' },
];

const initialMockSubmissions: Omit<Submission, 'id' | 'submittedAt'>[] = [
  {
    studentId: 'st2', studentName: 'Fatimah Bello', groupId: 'MOCK',
    topic: 'Solar Power Efficiency in Rural Areas', chapter: 'Chapter 2', status: 'Needs Revision',
    fileUrl: 'fatimah_ch2.pdf', size: '1.8MB', unreadFeedback: true, reviewData: { hasAudio: true, feedbackText: "Please review citations." }
  },
  {
    studentId: 'st3', studentName: 'Samuel Adeyemi', groupId: 'MOCK',
    topic: 'Fintech Adoption Metrics', chapter: 'Final Draft', status: 'Approved',
    fileUrl: 'sam_final.pdf', size: '2.5MB'
  }
];

export const MILESTONES = ["Proposal", "Chapter 1", "Chapter 2", "Chapter 3", "Chapter 4", "Final"];

export const useAppStore = create<AppState>((set, get) => ({
  role: 'lecturer', // Start as lecturer to show the onboarding flow first
  isOffline: false,
  liteMode: false,
  setRole: (role) => set({ role }),
  toggleOffline: () => set((state) => ({ isOffline: !state.isOffline })),
  toggleLiteMode: () => set((state) => ({ liteMode: !state.liteMode })),

  lecturerGroup: null,
  createLecturerGroup: (name) => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    const defaultDeadlines: Record<string, string> = {
      "Proposal": "Oct 15",
      "Chapter 1": "Nov 01",
      "Chapter 2": "Nov 15",
      "Chapter 3": "Dec 01",
      "Chapter 4": "Dec 15",
      "Final": "Jan 10"
    };

    // Inject mock students into this new group's isolated space
    const newStudents = initialMockStudents.map(s => ({ ...s, groupId: code }));
    const newSubmissions = initialMockSubmissions.map((s, idx) => ({ 
      ...s, 
      id: `sub_mock_${idx}`,
      groupId: code,
      submittedAt: new Date(Date.now() - idx * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    }));

    set({ 
      lecturerGroup: { name, code, deadlines: defaultDeadlines },
      students: newStudents,
      submissions: newSubmissions
    });
  },

  updateDeadline: (chapter, date) => set(state => {
    if (!state.lecturerGroup) return state;
    return {
      lecturerGroup: {
        ...state.lecturerGroup,
        deadlines: {
          ...state.lecturerGroup.deadlines,
          [chapter]: date
        }
      }
    };
  }),

  currentStudent: null,
  students: [],
  submissions: [],

  joinGroup: (code, name, matric) => {
    const state = get();
    // Validate connection
    if (!state.lecturerGroup) return "No groups exist yet. Please create a group as a Lecturer first to get a code.";
    if (state.lecturerGroup.code !== code.toUpperCase()) return "Invalid Join Code. The active prototype code is: " + state.lecturerGroup.code;
    
    const newStudent = { id: `st_${Date.now()}`, name, matric, groupId: code.toUpperCase() };
    set(state => ({
      students: [...state.students, newStudent],
      currentStudent: newStudent,
    }));
    return true;
  },

  updateSubmissionStatus: (id, status, reviewData) => set(state => ({
     submissions: state.submissions.map(s => s.id === id ? { ...s, status, reviewData } : s)
  })),
  
  addSubmission: (sub) => set(state => ({
     submissions: [{
         ...sub, 
         id: `sub_${Date.now()}`, 
         submittedAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
     }, ...state.submissions]
  })),

  resetDemo: () => set({
     lecturerGroup: null,
     currentStudent: null,
     students: [],
     submissions: [],
     role: 'lecturer'
  })
}));
