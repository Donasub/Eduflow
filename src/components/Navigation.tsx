import { FileText, Wifi, WifiOff, Zap, Settings, UserCircle2, BookOpen, RotateCcw } from "lucide-react";
import { useAppStore, Role } from "../lib/store";

export function Navigation() {
  const { role, setRole, isOffline, toggleOffline, liteMode, toggleLiteMode, resetDemo } = useAppStore();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 shadow-sm z-10 sticky top-0">
        <div className="flex items-center gap-4">
          <div className="bg-emerald-700 p-1.5 rounded-lg">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-emerald-900">EduFlow <span className="text-emerald-600">Africa</span></span>
        </div>

        <div className="hidden md:flex bg-slate-100 p-1 rounded-full border border-slate-200 items-center">
            <button
              onClick={() => setRole('student')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${role === 'student' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >Student</button>
            <button
               onClick={() => setRole('lecturer')}
               className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${role === 'lecturer' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >Lecturer</button>
            
            <button
              onClick={resetDemo}
               className="px-4 py-1.5 rounded-full text-[10px] uppercase tracking-wider font-bold text-orange-600 hover:bg-orange-50 ml-2 transition-colors flex items-center gap-1.5"
            >
              <RotateCcw size={12}/> Reset Role Flow
            </button>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 pr-4 border-r border-slate-200">
            <button
              onClick={toggleLiteMode}
              className={`flex items-center gap-1 opacity-50 transition-colors ${liteMode ? "opacity-100 text-amber-600" : ""}`}
              title="Lite Mode (Save Data)"
            >
              <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
                <Zap size={16} />
              </div>
            </button>
            <button
              onClick={toggleOffline}
              className={`flex items-center gap-2`}
            >
              <div className={`w-10 h-5 rounded-full relative transition-colors ${isOffline ? "bg-slate-300" : "bg-emerald-600"}`}>
                <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${isOffline ? 'left-1' : 'right-1'}`}></div>
              </div>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${isOffline ? "text-slate-500" : "text-emerald-700"}`}>
                {isOffline ? "Offline" : "Online"}
              </span>
            </button>
          </div>
          <div className="flex items-center gap-3">
             <div className="text-right hidden sm:block">
              <p className="text-xs font-bold leading-none text-slate-900">{role === 'lecturer' ? 'Dr. Amina Okon' : 'Student Worker'}</p>
              <p className="text-[10px] text-slate-500 font-medium">{role === 'lecturer' ? 'Supervisor' : 'Dashboard'}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-slate-200 border-2 border-emerald-100 flex items-center justify-center font-bold text-emerald-700 text-sm">
               {role === 'lecturer' ? 'AO' : 'ST'}
            </div>
          </div>
        </div>
    </header>
  );
}
