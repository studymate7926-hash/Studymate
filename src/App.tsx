/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BookOpen } from 'lucide-react';
import { StudyMateProvider, useStudyMate } from './context/StudyMateContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { LayoutShell } from './components/LayoutShell.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { DashboardView } from './components/views/DashboardView.tsx';
import { TimetableView } from './components/views/TimetableView.tsx';
import { CalendarView } from './components/views/CalendarView.tsx';
import { TasksView } from './components/views/TasksView.tsx';
import { RemindersView } from './components/views/RemindersView.tsx';
import { ExamPlannerView } from './components/views/ExamPlannerView.tsx';
import { StudyPlannerView } from './components/views/StudyPlannerView.tsx';
import { StudyTechniquesView } from './components/views/StudyTechniquesView.tsx';
import { LearningResourcesView } from './components/views/LearningResourcesView.tsx';
import { NotesView } from './components/views/NotesView.tsx';
import { HabitTrackerView } from './components/views/HabitTrackerView.tsx';
import { AttendanceView } from './components/views/AttendanceView.tsx';
import { ProductivityView } from './components/views/ProductivityView.tsx';
import { SettingsView } from './components/views/SettingsView.tsx';

const StudyMateAppShell: React.FC = () => {
  const { authReady, user, activeSection } = useStudyMate();

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#0B1120] gap-3">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#1E3A8A] to-[#6D28D9] text-white flex items-center justify-center animate-pulse">
          <BookOpen className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading StudyMate...
        </p>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    return <AuthScreen />;
  }

  const renderSection = () => {
    switch (activeSection) {
      case 'dashboard':
        return <DashboardView />;
      case 'timetable':
        return <TimetableView />;
      case 'calendar':
        return <CalendarView />;
      case 'tasks':
        return <TasksView />;
      case 'reminders':
        return <RemindersView />;
      case 'exams':
        return <ExamPlannerView />;
      case 'study-planner':
        return <StudyPlannerView />;
      case 'techniques':
        return <StudyTechniquesView />;
      case 'resources':
        return <LearningResourcesView />;
      case 'notes':
        return <NotesView />;
      case 'habits':
        return <HabitTrackerView />;
      case 'attendance':
        return <AttendanceView />;
      case 'productivity':
        return <ProductivityView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  };

  return <LayoutShell>{renderSection()}</LayoutShell>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <StudyMateProvider>
        <StudyMateAppShell />
        <OfflineIndicator />
      </StudyMateProvider>
    </ErrorBoundary>
  );
}
