import React, { useState } from 'react';
import { useAppStore, MILESTONES } from '../lib/store';
import { Upload, FileText, CheckCircle, Clock, AlertCircle, Calculator, Quote, Zap, Users, GraduationCap, ArrowRight, Play, Copy } from 'lucide-react';
import { ReviewStudio } from './ReviewStudio';

export function StudentDashboard() {
  const { currentStudent, joinGroup, submissions, isOffline, lecturerGroup } = useAppStore();
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedReview, setSelectedReview] = useState<any>(null);

  if (!currentStudent) {
    return <StudentOnboarding onJoin={joinGroup} />;
  }

  if (selectedReview) {
    return <ReviewStudio submission={selectedReview} onBack={() => setSelectedReview(null)} readOnly />;
  }

  const mySubmissions = submissions.filter(s => s.studentId === currentStudent.id);
  const mySubmission = mySubmissions[0]; 

  let activeMilestoneIdx = 0;
  let canSubmit = true;
  let submitButtonText = `Submit ${MILESTONES[0]}`;
  let chapterToSubmit = MILESTONES[0];

  if (mySubmission) {
    const latestIdx = MILESTONES.indexOf(mySubmission.chapter);
    if (mySubmission.status === 'Approved') {
      activeMilestoneIdx = latestIdx + 1;
      if (activeMilestoneIdx < MILESTONES.length) {
        chapterToSubmit = MILESTONES[activeMilestoneIdx];
        submitButtonText = `Submit ${chapterToSubmit}`;
      } else {
        activeMilestoneIdx = MILESTONES.length - 1;
        canSubmit = false;
        submitButtonText = "Coursework Complete";
      }
    } else if (mySubmission.status === 'Needs Revision') {
      activeMilestoneIdx = latestIdx;
      chapterToSubmit = mySubmission.chapter;
      submitButtonText = `Resubmit ${chapterToSubmit}`;
    } else if (mySubmission.status === 'Pending Review') {
      activeMilestoneIdx = latestIdx;
      chapterToSubmit = mySubmission.chapter;
      canSubmit = false;
      submitButtonText = "Review Pending...";
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">EduFlow Workspace</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Logged in as: <span className="text-slate-800">{currentStudent.name}</span> • <span className="font-mono text-xs">{currentStudent.groupId}</span></p>
        </div>
        <button 
          onClick={() => setShowSubmitModal(true)}
          disabled={!canSubmit}
          className={`inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl transition font-bold shadow-md w-full sm:w-auto ${
            canSubmit 
              ? 'bg-emerald-700 text-white hover:bg-emerald-800 shadow-emerald-700/20' 
              : 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
          }`}
        >
          {canSubmit ? <Upload size={18} /> : <Clock size={18} />}
          {submitButtonText}
        </button>
      </div>

      {/* Progress Stepper */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-6">Timeline Progress (Simulated)</h2>
        <div className="flex items-center min-w-[600px]">
          {MILESTONES.map((step, idx) => {
            const isCompleted = idx < activeMilestoneIdx; 
            const isActive = idx === activeMilestoneIdx;
            
            return (
              <div key={step} className="flex-1 relative">
                <div className="flex items-center">
                  <div className={`z-10 flex items-center justify-center w-8 h-8 rounded-full border-2 transition-colors ${
                    isCompleted ? 'bg-emerald-600 border-emerald-600 text-white' : 
                    isActive ? 'bg-white border-emerald-600 text-emerald-600 shadow-sm' : 'bg-white border-slate-200 text-slate-300'
                  }`}>
                    {isCompleted ? <CheckCircle size={16} /> : <span className="text-xs font-bold">{idx + 1}</span>}
                  </div>
                  {idx < MILESTONES.length - 1 && (
                    <div className={`flex-1 h-0.5 ${isCompleted ? 'bg-emerald-600' : 'bg-slate-200'}`} />
                  )}
                </div>
                <div className="mt-2">
                  <span className={`text-[11px] font-bold tracking-wide ${isActive || isCompleted ? 'text-slate-900' : 'text-slate-400'}`}>
                    {step}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-h-min">
             <h2 className="text-sm font-bold text-slate-700 mb-4 tracking-wider uppercase">Submission History</h2>
             {mySubmission ? (
               <div className="space-y-4">
                 {mySubmissions.map(sub => (
                   <div key={sub.id} className="flex items-start gap-4 p-5 border border-slate-200 rounded-2xl bg-slate-50 transition-colors hover:bg-slate-100 cursor-pointer group">
                     <div className="p-3 bg-white rounded-xl shadow-sm border border-slate-100 group-hover:scale-105 transition-transform">
                       <FileText className="h-6 w-6 text-emerald-600" />
                     </div>
                     <div className="flex-1">
                       <div className="flex items-center justify-between mb-1">
                         <h3 className="font-bold text-sm text-slate-900">{sub.topic || sub.chapter}</h3>
                         <StatusBadge status={sub.status} />
                       </div>
                       <p className="text-xs text-slate-500 font-medium">Submitted {sub.submittedAt} • {sub.size}</p>
                       
                       {(sub.status === 'Needs Revision' || sub.status === 'Approved') && sub.reviewData && (
                         <div className="mt-4 p-4 bg-slate-200/50 border border-slate-200 rounded-xl flex items-center justify-between shadow-inner">
                            <div className="flex items-center gap-3">
                               <div className="bg-white p-2 border border-slate-200 rounded-lg text-emerald-600 shadow-sm">
                                   <Play size={16} />
                               </div>
                               <div>
                                 <span className="font-bold text-slate-700 block text-sm mb-0.5">Review Available</span>
                                 <p className="text-[10px] uppercase tracking-wider font-bold text-slate-500">
                                   {sub.reviewData.hasAudio ? 'Voice Note' : ''} {(sub.reviewData.hasAudio && sub.reviewData.canvasImage) ? ' • ' : ''} {sub.reviewData.canvasImage ? 'Annotated Document' : ''}
                                 </p>
                               </div>
                            </div>
                            <button 
                               onClick={() => setSelectedReview(sub)}
                               className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 transition shadow-sm text-white font-bold rounded-lg text-xs"
                            >
                               View Feedback
                            </button>
                         </div>
                       )}
                       {sub.status === 'Needs Revision' && !sub.reviewData && (
                         <div className="mt-4 p-4 bg-orange-50 border border-orange-100 rounded-xl text-sm text-orange-800 flex items-start gap-3 shadow-inner">
                            <AlertCircle size={18} className="mt-0.5 flex-shrink-0 text-orange-600" />
                            <div>
                              <span className="font-bold block mb-1">Supervisor Feedback:</span>
                              Please review annotations. Citation formatting needs adjustment.
                            </div>
                         </div>
                       )}
                     </div>
                   </div>
                 ))}
               </div>
             ) : (
               <div className="p-12 text-center text-slate-500 text-sm bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <div className="w-16 h-16 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <FileText size={24} className="text-slate-300" />
                  </div>
                  <p className="font-bold text-slate-700 mb-1">No Submissions Yet</p>
                  <p className="mb-4">Upload your first draft for review.</p>
                  <button onClick={() => setShowSubmitModal(true)} disabled={!canSubmit} className="text-emerald-700 font-bold uppercase tracking-wider text-[11px] bg-emerald-50 px-4 py-2 rounded-lg hover:bg-emerald-100 transition-colors">Start {MILESTONES[0]}</button>
               </div>
             )}
          </div>
        </div>

        <div className="space-y-6">
           <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
              <h3 className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center mb-4 uppercase"><Calculator size={14} className="mr-2 text-slate-400"/> Deadline Tracker</h3>
              <div className="space-y-4">
                 <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-600 space-y-3">
                    {MILESTONES.slice(Math.max(0, activeMilestoneIdx - 1), activeMilestoneIdx + 2).map((m, idx, arr) => {
                      const isPast = MILESTONES.indexOf(m) < activeMilestoneIdx;
                      const isCurrent = MILESTONES.indexOf(m) === activeMilestoneIdx;
                      const date = lecturerGroup?.deadlines?.[m] || "TBD";
                      
                      let dateColor = "text-slate-400";
                      if (isCurrent) dateColor = "text-emerald-700 font-bold";
                      else if (isPast) dateColor = "text-slate-400 line-through";

                      return (
                        <div key={m} className={`flex justify-between items-center ${isCurrent ? 'bg-white p-2 -mx-2 rounded-lg border border-slate-200 shadow-sm' : ''}`}>
                          <span className={`${isCurrent ? 'font-bold text-emerald-900' : 'font-medium'}`}>
                            {m} {isCurrent && <span className="ml-2 text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider">Active</span>}
                          </span>
                          <span className={dateColor}>{date}</span>
                        </div>
                      );
                    })}
                 </div>
              </div>
           </div>

           <CitationGenerator />
        </div>
      </div>

      {showSubmitModal && <SubmitModal onClose={() => setShowSubmitModal(false)} chapter={chapterToSubmit} />}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  let color = "bg-slate-100 text-slate-600 border-slate-200";
  if (status === 'Pending Review') color = "bg-yellow-100 text-yellow-700 border-yellow-200";
  if (status === 'Approved') color = "bg-emerald-100 text-emerald-700 border-emerald-200";
  if (status === 'Needs Revision') color = "bg-orange-100 text-orange-700 border-orange-200";
  
  return (
    <span className={`px-2 py-0.5 border rounded text-[10px] font-bold uppercase tracking-wider ${color}`}>
      {status}
    </span>
  );
}

function SubmitModal({ onClose, chapter }: { onClose: () => void, chapter: string }) {
  const [step, setStep] = useState(1);
  const [progress, setProgress] = useState(0);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { isOffline, addSubmission, currentStudent } = useAppStore();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const simulateUpload = () => {
    if (!selectedFile) return;
    
    let p = 0;
    const interval = setInterval(() => {
      p += 10;
      setProgress(p);
      if (p >= 100) {
        clearInterval(interval);
        addSubmission({
           studentId: currentStudent!.id,
           studentName: currentStudent!.name,
           groupId: currentStudent!.groupId,
           topic: 'EduFlow Implementation Final Draft',
           chapter: chapter,
           status: 'Pending Review',
           fileUrl: selectedFile.name,
           size: (selectedFile.size / (1024 * 1024)).toFixed(1) + 'MB'
        });
        setTimeout(() => setStep(2), 300);
      }
    }, 150);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[2rem] shadow-2xl max-w-md w-full p-8 border border-slate-100 relative overflow-hidden">
        <div className="flex justify-between items-center mb-6 relative z-10">
          <h2 className="text-xl font-bold text-slate-900">New Submission</h2>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 bg-slate-50 hover:bg-slate-100 hover:text-slate-600 transition-colors">&times;</button>
        </div>

        {step === 1 ? (
          <div className="space-y-6 relative z-10">
            <label className="border-2 border-dashed border-slate-300 rounded-2xl p-10 text-center bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors group block relative">
               <input 
                 type="file" 
                 accept=".pdf,.doc,.docx" 
                 onChange={handleFileChange} 
                 className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                 disabled={progress > 0}
               />
               {selectedFile ? (
                 <div className="flex flex-col items-center gap-2">
                   <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2">
                     <FileText size={24} />
                   </div>
                   <p className="text-sm font-bold text-slate-900 truncate w-full px-4">{selectedFile.name}</p>
                   <p className="text-xs text-slate-500 font-medium">{(selectedFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                 </div>
               ) : (
                 <>
                   <Upload className="mx-auto h-12 w-12 text-slate-400 group-hover:-translate-y-1 group-hover:text-emerald-500 transition-all mb-4" />
                   <p className="text-sm font-bold text-slate-900">Select Document</p>
                   <p className="text-xs text-slate-500 mt-1 font-medium">DOCX or PDF up to 50MB</p>
                 </>
               )}
            </label>
            
            {progress > 0 && (
              <div className="space-y-3 p-5 bg-slate-50 rounded-2xl border border-slate-100">
                <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                  <span className="text-emerald-600 flex items-center gap-1.5"><Zap size={12}/> Optimizing & Compressing</span>
                  <span className="text-slate-500">{(selectedFile!.size / (1024 * 1024)).toFixed(1)}MB → {((selectedFile!.size / (1024 * 1024)) * 0.1).toFixed(1)}MB</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div className="bg-emerald-600 h-2 rounded-full transition-all duration-150" style={{ width: `${progress}%` }}></div>
                </div>
              </div>
            )}

            {progress === 0 && (
              <button onClick={simulateUpload} disabled={!selectedFile} className="w-full disabled:opacity-50 disabled:cursor-not-allowed bg-emerald-700 shadow-md shadow-emerald-700/20 text-white rounded-xl py-3.5 text-sm font-bold hover:bg-emerald-800 transition-colors">
                 Upload Document
              </button>
            )}
          </div>
        ) : (
          <div className="text-center py-8 space-y-5 relative z-10">
            <div className="mx-auto w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-2 ring-8 ring-emerald-50">
              <CheckCircle size={32} />
            </div>
            <h3 className="text-xl font-bold text-slate-900">
               Submission Successful
            </h3>
            <p className="text-sm text-slate-500 font-medium pb-2">
               Your supervisor has been notified of your submission via real-time alerts.
            </p>
            
            <button onClick={onClose} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-xl transition-colors">
               Return to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function StudentOnboarding({ onJoin }: { onJoin: (code: string, name: string, matric: string) => boolean | string }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [matric, setMatric] = useState('');
  const [error, setError] = useState('');
  
  const handleJoin = () => {
    setError('');
    if (!code || !name) {
       return setError("Please fill in code and name");
    }
    const result = onJoin(code.trim(), name.trim(), matric.trim());
    if (typeof result === 'string') {
       setError(result);
    }
  }

  return (
    <div className="max-w-md mx-auto mt-12 sm:mt-20 bg-white p-8 sm:p-10 rounded-[2rem] shadow-xl shadow-slate-200 border border-slate-200 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-emerald-600 to-teal-500"></div>

      <div className="w-16 h-16 bg-slate-50 text-slate-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-100 mt-2">
         <GraduationCap size={32} />
      </div>
      <h2 className="text-2xl font-bold text-slate-900 mb-2 text-center">Student Onboarding</h2>
      <p className="text-sm text-slate-500 mb-8 font-medium leading-relaxed text-center">Join your supervisor's project group using the invitation code.</p>
      
      {error && (
        <div className="p-3 mb-6 bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold rounded-xl flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-5">
         <div>
            <label className="block text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-2">Lecturer Invite Code</label>
            <input 
              type="text" 
              placeholder="e.g. A1B2C3"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full border border-slate-300 rounded-xl px-4 py-3 placeholder:text-slate-400 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-shadow bg-slate-50"
            />
         </div>
         <div>
            <label className="block text-[10px] uppercase tracking-widest font-bold text-slate-500 mb-2">Your Full Name</label>
            <input 
              type="text" 
              placeholder="e.g. Chinedu Eze"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-4 py-3 placeholder:text-slate-400 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-shadow bg-slate-50"
            />
         </div>
         <button 
           onClick={handleJoin}
           disabled={!code || !name}
           className="w-full mt-2 bg-slate-900 disabled:opacity-50 hover:bg-slate-800 text-white font-bold py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2"
         >
            Join Project Group <ArrowRight size={16} />
         </button>
      </div>
    </div>
  )
}

function CitationGenerator() {
  const [format, setFormat] = useState<'APA' | 'MLA' | 'Chicago' | 'IEEE' | 'Harvard'>('APA');
  const [author, setAuthor] = useState('');
  const [year, setYear] = useState('');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState('');
  const [result, setResult] = useState('');
  const [presets, setPresets] = useState<{author: string, source: string}[]>(() => {
    try {
      const stored = localStorage.getItem('citationPresets');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });

  const savePreset = () => {
    if (!author && !source) return;
    const newPresets = [...presets, { author, source }];
    if (newPresets.length > 5) newPresets.shift(); // keep last 5
    setPresets(newPresets);
    localStorage.setItem('citationPresets', JSON.stringify(newPresets));
  };

  const loadPreset = (preset: {author: string, source: string}) => {
    setAuthor(preset.author || '');
    setSource(preset.source || '');
  };

  const clearPresets = () => {
    setPresets([]);
    localStorage.removeItem('citationPresets');
  };

  const generate = () => {
    if (!author || !year || !title) return;
    
    if (format === 'APA') {
      setResult(`${author} (${year}). ${title}. ${source ? source + '.' : ''}`);
    } else if (format === 'MLA') {
      setResult(`${author}. "${title}." ${source ? source + ', ' : ''}${year}.`);
    } else if (format === 'Chicago') {
      setResult(`${author}. "${title}." ${source ? source + ', ' : ''}${year}.`);
    } else if (format === 'IEEE') {
      setResult(`[1] ${author}, "${title}," ${source ? source + ', ' : ''}${year}.`);
    } else if (format === 'Harvard') {
      setResult(`${author}, ${year}. ${title}. ${source ? source + '.' : ''}`);
    }
  };

  const copyToClipboard = () => {
     if (result) {
        navigator.clipboard.writeText(result);
     }
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm transition-all focus-within:ring-2 focus-within:ring-emerald-500/20 focus-within:border-emerald-300">
       <div className="flex justify-between items-center mb-4 gap-2">
         <h3 className="text-[10px] font-bold text-slate-400 tracking-widest flex items-center uppercase shrink-0"><Quote size={14} className="mr-2 text-slate-400"/> Citation Gen</h3>
         <div className="flex bg-slate-100 rounded-lg p-0.5 max-w-[180px] overflow-x-auto no-scrollbar">
            {['APA', 'MLA', 'Chicago', 'IEEE', 'Harvard'].map(f => (
               <button key={f} onClick={() => setFormat(f as any)} className={`text-[10px] uppercase tracking-wider font-bold px-2 py-1.5 rounded transition-colors whitespace-nowrap ${format === f ? 'bg-white shadow-sm text-slate-800' : 'text-slate-500'}`}>{f}</button>
            ))}
         </div>
       </div>
       <div className="space-y-3 text-sm">
          <input type="text" value={author} onChange={e => setAuthor(e.target.value)} placeholder="Author (e.g. Smith, J.)" className="block w-full text-sm rounded-xl border-slate-200 border px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500 bg-slate-50 transition-colors" />
          <input type="text" value={year} onChange={e => setYear(e.target.value)} placeholder="Year (e.g. 2024)" className="block w-full text-sm rounded-xl border-slate-200 border px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500 bg-slate-50 transition-colors" />
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Title (e.g. The impact of AI)" className="block w-full text-sm rounded-xl border-slate-200 border px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500 bg-slate-50 transition-colors" />
          <input type="text" value={source} onChange={e => setSource(e.target.value)} placeholder="Journal/Source (Optional)" className="block w-full text-sm rounded-xl border-slate-200 border px-3 py-2 text-slate-800 focus:outline-none focus:border-emerald-500 bg-slate-50 transition-colors" />
          
          <div className="flex items-center justify-between mt-1 pt-1">
             <button onClick={savePreset} disabled={!author && !source} className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider hover:text-emerald-700 disabled:opacity-50 transition-colors">Save Details (Preset)</button>
             {presets.length > 0 && <button onClick={clearPresets} className="text-[10px] text-red-500 hover:text-red-600 font-medium transition-colors">Clear</button>}
          </div>

          {presets.length > 0 && (
             <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {presets.map((p, i) => (
                   <button key={i} onClick={() => loadPreset(p)} className="shrink-0 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-700 px-2 py-1.5 rounded-lg text-[10px] transition-colors max-w-[120px] truncate font-medium" title={`${p.author} - ${p.source}`}>
                      {p.author || p.source || `Preset ${i+1}`}
                   </button>
                ))}
             </div>
          )}

          {result ? (
            <div className="mt-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl relative group">
               <p className="text-xs text-slate-800 font-serif leading-relaxed pr-8">{result}</p>
               <button onClick={copyToClipboard} className="absolute top-2 right-2 p-1.5 bg-white text-emerald-600 rounded-lg shadow-sm opacity-0 group-hover:opacity-100 transition-opacity" title="Copy to clipboard">
                 <Copy size={14} />
               </button>
            </div>
          ) : (
            <button onClick={generate} disabled={!author || !year || !title} className="w-full bg-slate-100 disabled:opacity-50 border border-slate-200 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-bold transition-colors">Generate Citation</button>
          )}
          {result && (
             <div className="flex gap-2">
               <button onClick={() => setResult('')} className="flex-1 bg-white border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 font-bold py-2 rounded-xl transition-colors">Edit Fields</button>
               <button onClick={() => { setAuthor(''); setYear(''); setTitle(''); setSource(''); setResult(''); }} className="flex-1 bg-slate-100 border border-slate-200 text-xs text-slate-600 hover:bg-slate-200 font-bold py-2 rounded-xl transition-colors">Clear All</button>
             </div>
          )}
       </div>
    </div>
  )
}
