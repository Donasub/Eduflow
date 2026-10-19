import React, { useRef, useState, useEffect } from 'react';
import { ReactSketchCanvas, ReactSketchCanvasRef } from 'react-sketch-canvas';
import { useAppStore, Submission } from '../lib/store';
import { ArrowLeft, Pen, Eraser, Undo, RotateCcw, AlertTriangle, Mic, Send, CheckCircle, FileWarning } from 'lucide-react';

export function ReviewStudio({ submission, onBack, readOnly = false }: { submission: Submission, onBack: () => void, readOnly?: boolean }) {
  const { updateSubmissionStatus, isOffline } = useAppStore();
  const canvasRef = useRef<ReactSketchCanvasRef>(null);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [isRecording, setIsRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);

  // Set tool depending on state
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.eraseMode(tool === 'eraser');
    }
  }, [tool]);

  const handleApprove = async () => {
    let canvasImage = '';
    if (canvasRef.current) {
      canvasImage = await canvasRef.current.exportImage('png');
    }
    updateSubmissionStatus(submission.id, 'Approved', {
      canvasImage,
      hasAudio: !!audioUrl
    });
    onBack();
  };

  const handleRevise = async () => {
    let canvasImage = '';
    if (canvasRef.current) {
      canvasImage = await canvasRef.current.exportImage('png');
    }
    updateSubmissionStatus(submission.id, 'Needs Revision', {
      canvasImage,
      hasAudio: !!audioUrl
    });
    onBack();
  };
  
  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
      setAudioUrl("audio_feedback.m4a");
    } else {
      setIsRecording(true);
      setAudioUrl(null);
    }
  };

  const strokeColor = tool === 'highlighter' ? 'rgba(255, 255, 0, 0.4)' : '#EF4444';
  const strokeWidth = tool === 'highlighter' ? 20 : 3;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Top Banner */}
      <div className="flex items-center justify-between mb-4 bg-white/80 backdrop-blur p-4 rounded-xl border border-slate-300 shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full transition text-slate-600"><ArrowLeft size={20}/></button>
          <div>
             <h2 className="font-bold text-slate-800 leading-tight">{submission.studentName} — {submission.chapter}</h2>
            <p className="text-xs text-slate-500 font-medium mt-0.5">Submitted: {submission.submittedAt}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex bg-orange-100 border border-orange-200 text-orange-700 px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider items-center gap-1.5 shadow-sm">
             <AlertTriangle size={14} strokeWidth={2.5} /> 40% Similarity Detected
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row flex-1 gap-6 min-h-0 overflow-y-auto lg:overflow-hidden pb-10 lg:pb-0">
        {/* Left Side: The Canvas/Document */}
        <div className="flex-1 rounded-2xl border border-slate-200 shadow-inner relative overflow-hidden bg-slate-300 flex justify-center items-start p-2 lg:p-8 overflow-x-auto lg:overflow-y-auto">
           {/* Document Mockup Layer (Bottom) */}
           <div className="bg-white w-[800px] max-w-none shrink-0 min-h-[1056px] shadow-2xl font-serif relative origin-top-left flex flex-col">
              {/* Document Header */}
              <div className="bg-slate-800 text-slate-300 text-xs px-4 py-3 flex justify-between items-center font-sans select-none rounded-t-sm">
                <div className="flex items-center gap-2">
                   <div className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded leading-none">PDF</div>
                   <span className="font-medium text-white">{submission.fileUrl || `${submission.chapter}.pdf`}</span>
                </div>
                <span>1 / 15</span>
              </div>
              
              <div className="p-8 lg:p-16 flex-1">
                <h1 className="text-2xl lg:text-3xl font-bold text-center mb-8 lg:mb-12 text-black">{submission.topic}</h1>


              
              <div className="space-y-6 text-justify leading-relaxed text-slate-800">
                <p>
                  The architecture of the EduFlow platform leverages a microservices-oriented approach to handle asynchronous file uploads. For the Nigerian context, we prioritize intermittent connectivity through the use of localized Service Workers and IndexedDB caches.
                </p>
                <div className="relative">
                  <p className="bg-yellow-100 rounded p-1">
                    The data layer is constructed using a normalized PostgreSQL schema that interacts with a high-performance Redis cache for real-time notifications and session management.
                  </p>
                  <FileWarning size={14} className="absolute -top-2 -right-2 text-orange-500 bg-white rounded-full z-20" />
                </div>
                <p>
                  To ensure low-bandwidth compatibility, we implement a custom GZIP compression algorithm on the client-side for all PDF submissions, effectively reducing student data costs by up to 85% per megabyte submitted.
                </p>
                <p>
                  Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. 
                  Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.
                </p>
              </div>
              </div>

              {/* Interactive Canvas Layer (Top) */}
              <div className="absolute inset-0 z-10 mix-blend-multiply pointer-events-none">
                 {!readOnly ? (
                   <div className="w-full h-full pointer-events-auto">
                     <ReactSketchCanvas
                        ref={canvasRef}
                        strokeWidth={strokeWidth}
                        strokeColor={strokeColor}
                        canvasColor="transparent"
                        className="w-full h-full border-none"
                     />
                   </div>
                 ) : (
                   submission.reviewData?.canvasImage && (
                     <img src={submission.reviewData.canvasImage} className="w-full h-full object-contain" alt="Annotations" />
                   )
                 )}
              </div>
           </div>
        </div>         {/* Right Side: Toolbar & Actions */}
        <div className="w-full lg:w-80 flex flex-col gap-5 shrink-0">
           {/* Toolbar */}
           {!readOnly && (
             <div className="bg-white border border-slate-200 rounded-2xl shadow-xl p-5 text-slate-700">
                <h3 className="text-[10px] uppercase tracking-widest font-bold text-slate-400 mb-4">Digital Red Pen</h3>
                <div className="grid grid-cols-3 gap-2">
                   <button 
                     onClick={() => setTool('pen')} 
                     className={`py-3 px-2 rounded-xl flex flex-col items-center gap-1.5 transition-colors ${tool === 'pen' ? 'bg-red-50 text-red-600 border border-red-200 shadow-sm' : 'hover:bg-slate-50 text-slate-500 border border-transparent'}`}
                   >
                     <Pen size={18} /> <span className="text-[10px] font-bold">Pen</span>
                   </button>
                   <button 
                     onClick={() => setTool('highlighter')} 
                     className={`py-3 px-2 rounded-xl flex flex-col items-center gap-1.5 transition-colors ${tool === 'highlighter' ? 'bg-yellow-50 text-yellow-600 border border-yellow-200 shadow-sm' : 'hover:bg-slate-50 text-slate-500 border border-transparent'}`}
                   >
                     <Pen size={18} /> <span className="text-[10px] font-bold">Highlight</span>
                   </button>
                   <button 
                     onClick={() => setTool('eraser')} 
                     className={`py-3 px-2 rounded-xl flex flex-col items-center gap-1.5 transition-colors ${tool === 'eraser' ? 'bg-slate-100 text-slate-800 border border-slate-300 shadow-sm' : 'hover:bg-slate-50 text-slate-500 border border-transparent'}`}
                   >
                     <Eraser size={18} /> <span className="text-[10px] font-bold">Eraser</span>
                   </button>
                </div>
                <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
                  <button onClick={() => canvasRef.current?.undo()} className="flex-1 py-2 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex justify-center text-slate-500 hover:text-slate-700 transition-colors"><Undo size={16} /></button>
                  <button onClick={() => canvasRef.current?.clearCanvas()} className="flex-1 py-2 px-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex justify-center text-slate-500 hover:text-slate-700 transition-colors"><RotateCcw size={16} /></button>
                </div>
             </div>
           )}

           {/* Audio Feedback */}
           {(!readOnly || submission.reviewData?.hasAudio) && (
             <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-5">
                <h3 className="text-[10px] uppercase tracking-widest font-bold text-slate-400 mb-4">Voice Note</h3>
                {(!audioUrl && !readOnly) ? (
                  <button 
                    onClick={toggleRecording}
                    className={`w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${isRecording ? 'bg-red-600 text-white shadow-lg shadow-red-600/30 ring-4 ring-red-50 animate-pulse' : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'}`}
                  >
                     {isRecording ? (
                       <>
                          <span className="w-2 h-2 rounded-full bg-white"></span> Recording... (Tap to Stop)
                       </>
                     ) : (
                       <><Mic size={18} /> Record Voice Feedback</>
                     )}
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 p-3 bg-emerald-50 border border-emerald-100 rounded-xl">
                      <div className="flex-1 border-r border-emerald-200 pr-3">
                        <div className="h-6 flex items-center gap-1 justify-center opacity-80">
                           {[...Array(16)].map((_, i) => (
                             <div key={i} className={`w-1 bg-emerald-600 rounded-full transition-all ${isPlaying ? 'animate-pulse' : ''}`} style={{ height: Math.random() * 100 + '%', animationDelay: `${i * 0.1}s` }}></div>
                           ))}
                        </div>
                      </div>
                      {!readOnly && (
                        <button onClick={() => setAudioUrl(null)} className="text-xs text-emerald-700 font-bold uppercase tracking-wider px-2">Clear</button>
                      )}
                    </div>
                    {readOnly && (
                      <button 
                         onClick={() => {
                           setIsPlaying(!isPlaying);
                           if (!isPlaying) {
                             setTimeout(() => setIsPlaying(false), 8000);
                           }
                         }}
                         className={`w-full py-2 ${isPlaying ? 'bg-orange-100 text-orange-700' : 'bg-emerald-600 text-white hover:bg-emerald-700'} font-bold rounded-lg transition-colors flex items-center justify-center gap-2`}
                      >
                        {isPlaying ? 'Stop Playback' : 'Play Audio'}
                      </button>
                    )}
                  </div>
                )}
             </div>
           )}

           {/* Action Buttons */}
           {!readOnly && (
             <div className="mt-auto space-y-3 pt-4">
                <div className="text-[10px] text-center text-slate-400 font-bold uppercase tracking-widest">
                   {isOffline ? "Syncs Automatically When Online" : "Updates Master Record Instantly"}
                </div>
                <button onClick={handleRevise} className="w-full flex items-center justify-center gap-2 bg-white text-orange-700 border-2 border-orange-200 hover:bg-orange-50 hover:border-orange-300 py-3 rounded-xl font-bold transition-colors">
                   <Send size={18} /> Request Revision
                </button>
                <button onClick={handleApprove} className="w-full flex items-center justify-center gap-2 bg-emerald-700 text-white hover:bg-emerald-800 py-3 rounded-xl font-bold shadow-lg shadow-emerald-700/20 transition-all active:scale-[0.98]">
                   <CheckCircle size={18} /> Approve Submission
                </button>
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
