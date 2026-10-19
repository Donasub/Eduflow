/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Navigation } from "./components/Navigation";
import { useAppStore } from "./lib/store";
import { StudentDashboard } from "./components/StudentDashboard";
import { LecturerDashboard } from "./components/LecturerDashboard";

export default function App() {
  const { role, isOffline } = useAppStore();

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col overflow-hidden">
      <Navigation />
      
      {isOffline && (
        <div className="bg-red-50 text-red-700 px-4 py-2 text-xs font-bold uppercase tracking-wider text-center border-b border-red-100">
          You are currently offline. Changes will be saved locally.
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 overflow-y-auto w-full">
        {role === "student" && <StudentDashboard />}
        {role === "lecturer" && <LecturerDashboard />}
      </main>
    </div>
  );
}
