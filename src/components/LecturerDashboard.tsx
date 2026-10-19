import React, { useState } from 'react';
import { useAppStore, Submission, MILESTONES } from '../lib/store';
import { ReviewStudio } from './ReviewStudio';
import { Users, TrendingUp, AlertCircle, CheckCircle, Clock, Copy, PlusCircle, Check, Calendar, Save } from 'lucide-react';

export function LecturerDashboard() {
  const { lecturerGroup, submissions, createLecturerGroup, updateDeadline } = useAppStore();
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);

  if (!lecturerGroup) {
     return <LecturerOnboarding onCreate={createLecturerGroup} />;
  }

  if (selectedSubmission) {
    return <ReviewStudio submission={selectedSubmission} onBack={() => setSelectedSubmission(null)} />;
  }

  const groupSubmissions = submissions.filter(s => s.groupId === lecturerGroup.code);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-900">Lecturer Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Supervising: <span className="text-slate-800 font-bold">{lecturerGroup.name}</span></p>
        </div>
      </div>
      
      <InviteCodeBar code={lecturerGroup.code} name={lecturerGroup.name} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main List */}
        <div className="md:col-span-2 bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h2 className="font-bold text-sm text-slate-700 flex items-center gap-2 tracking-wider"><Users size={16} className="text-slate-400" /> Student Submissions</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {groupSubmissions.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-sm">
                 <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Clock size={24} className="text-slate-400" />
                 </div>
                 <p className="font-bold text-slate-700 mb-1">No submissions yet</p>
                 <p className="text-slate-500">Share your join code so students can enroll and submit work.</p>
              </div>
            ) : (
              groupSubmissions.map(sub => (
                <div 
                  key={sub.id} 
                  className="p-5 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between group"
                  onClick={() => setSelectedSubmission(sub)}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm border border-emerald-200 shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                      {sub.studentName.split(' ').map(n => n[0]).join('').substring(0,2)}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 leading-tight">{sub.studentName}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 max-w-[200px] sm:max-w-sm truncate">{sub.topic}</p>
                      <div className="flex items-center gap-2 mt-2.5">
                        <span className="text-[10px] font-bold tracking-wider bg-slate-100 text-slate-600 px-2 py-0.5 rounded uppercase border border-slate-200">{sub.chapter}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <StatusBadge status={sub.status} />
                    <span className="text-[10px] font-bold text-slate-400">{sub.submittedAt}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
           <div className="bg-emerald-50 rounded-2xl border border-emerald-100 p-6 relative overflow-hidden h-40">
              <div className="relative z-10">
                <p className="text-[10px] uppercase tracking-widest text-emerald-700 font-bold mb-1 flex items-center gap-2">
                  <TrendingUp size={14} /> Cost Savings Score
                </p>
                <p className="text-3xl font-bold text-emerald-900">₦128,450</p>
                <p className="text-[11px] font-medium text-emerald-600 mt-2 flex items-center gap-1 leading-tight">
                  Saved in paper costs this semester.
                </p>
              </div>
              <div className="absolute -right-6 -bottom-6 opacity-[0.03] text-emerald-900 pointer-events-none">
                <TrendingUp size={140} />
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
               <div className="p-5 border-b border-slate-200 bg-slate-50">
                 <h2 className="font-bold text-sm text-slate-700 flex items-center gap-2 tracking-wider uppercase"><Calendar size={14} className="text-slate-400" /> Set Deadlines</h2>
               </div>
               <div className="p-5 space-y-3">
                 {MILESTONES.map(m => (
                   <div key={m} className="flex flex-col gap-1.5">
                     <label className="text-[10px] uppercase tracking-widest font-bold text-slate-500">{m}</label>
                     <input 
                       type="text" 
                       value={lecturerGroup.deadlines?.[m] || ''}
                       onChange={(e) => updateDeadline(m, e.target.value)}
                       placeholder="e.g. Oct 15"
                       className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50"
                     />
                   </div>
                 ))}
               </div>
            </div>
        </div>
      </div>
    </div>
  );
}

function InviteCodeBar({ code, name }: { code: string, name: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-emerald-700 rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between text-white shadow-lg shadow-emerald-700/20 gap-4 overflow-hidden relative">
       <div className="relative z-10 max-w-full">
         <p className="text-[10px] text-emerald-200 font-bold uppercase tracking-widest mb-1.5 flex items-center gap-1.5"><Users size={12}/> Invite Students</p>
         <p className="text-sm font-medium leading-relaxed">Students need this code to join <strong className="text-white bg-emerald-800/50 px-2 py-0.5 rounded ml-1 border border-emerald-600/30 truncate max-w-[200px] inline-block align-bottom">{name}</strong>.</p>
       </div>
       <div className="flex items-center gap-2 sm:gap-3 bg-emerald-900/40 p-2 rounded-2xl backdrop-blur-sm border border-emerald-500/30 relative z-10 shrink-0 w-full sm:w-auto">
         <div className="px-4 py-2 font-mono text-xl sm:text-2xl tracking-[0.2em] font-bold text-emerald-50 w-full sm:w-auto text-center flex-1">
           {code}
         </div>
         <button onClick={handleCopy} className="p-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl transition-colors text-white shadow-sm flex items-center justify-center gap-2 shrink-0 border border-emerald-500/50" title="Copy Link">
            {copied ? <Check size={18} /> : <Copy size={18} />}
            <span className="text-xs font-bold uppercase tracking-wider hidden sm:block">{copied ? 'Copied' : 'Copy'}</span>
         </button>
       </div>
       
    </div>
  )
}

function LecturerOnboarding({ onCreate }: { onCreate: (name: string) => void }) {
  const [name, setName] = useState('');
  
  return (
    <div className="max-w-md mx-auto mt-12 sm:mt-20 bg-white p-8 sm:p-10 rounded-[2rem] shadow-xl shadow-slate-200 border border-slate-200 text-center relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-emerald-400 to-emerald-600"></div>
      
      <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-emerald-100 mt-2">
         <Users size={32} />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome, Dr. Amina</h2>
      <p className="text-sm text-slate-500 mb-8 font-medium leading-relaxed">Create a supervision group to start receiving and grading digital submissions from your assignees.</p>
      
      <div className="space-y-5 text-left bg-slate-50 p-5 rounded-2xl border border-slate-100">
         <div>
            <label className="block text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-2">Project Group Name</label>
            <input 
              autoFocus
              type="text" 
              placeholder="e.g. Computer Sci 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-4 py-3 placeholder:text-slate-400 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-shadow bg-white shadow-sm"
              onKeyDown={(e) => {
                 if (e.key === 'Enter' && name.trim()) {
                    onCreate(name.trim());
                 }
              }}
            />
         </div>
         <button 
           onClick={() => name.trim() && onCreate(name.trim())}
           disabled={!name.trim()}
           className="w-full bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-800 text-white font-bold py-3.5 rounded-xl transition-all shadow-md shadow-emerald-700/20 active:scale-[0.98] flex items-center justify-center gap-2"
         >
            <PlusCircle size={18} />
            Create & Generate Link
         </button>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  let icon = <Clock size={12} className="mr-1" />;
  let color = "bg-yellow-100 text-yellow-700 border border-yellow-200";
  
  if (status === 'Approved') {
    icon = <CheckCircle size={12} className="mr-1" />;
    color = "bg-emerald-100 text-emerald-700 border border-emerald-200";
  }
  if (status === 'Needs Revision') {
    icon = <AlertCircle size={12} className="mr-1" />;
    color = "bg-orange-100 text-orange-700 border border-orange-200";
  }
  
  return (
    <span className={`inline-flex items-center px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${color}`}>
      {icon} {status}
    </span>
  );
}
