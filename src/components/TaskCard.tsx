import React, { useEffect, useState } from 'react';
import { 
  CheckSquare, 
  Square, 
  Calendar, 
  Sparkles, 
  AlertCircle, 
  Clock, 
  RotateCw, 
  Trash2, 
  Check, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Loader2
} from 'lucide-react';
import { Task } from '../types';

interface TaskCardProps {
  task: Task;
  onToggleComplete: (id: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDelete: (id: string) => void | Promise<void>;
  onSyncToCalendar: (task: Task) => Promise<void>;
  onTriggerAIPlanner: (id: string) => Promise<void>;
  calendarToken: string | null;
  taskNumber: number;
}

export default function TaskCard({
  task,
  onToggleComplete,
  onToggleSubtask,
  onDelete,
  onSyncToCalendar,
  onTriggerAIPlanner,
  calendarToken,
  taskNumber,
}: TaskCardProps) {
  const [timeLeftStr, setTimeLeftStr] = useState('');
  const [isUrgent, setIsUrgent] = useState(false); // <= 2 hours remaining
  const [isOverdue, setIsOverdue] = useState(false);
  const [showAIPlan, setShowAIPlan] = useState(true);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Update time countdown
  useEffect(() => {
    const updateTime = () => {
      if (task.completed) {
        setTimeLeftStr('Completed');
        setIsUrgent(false);
        setIsOverdue(false);
        return;
      }

      const now = new Date().getTime();
      const due = new Date(task.dueDate).getTime();
      const diff = due - now;

      if (diff < 0) {
        setIsOverdue(true);
        setIsUrgent(false);
        setTimeLeftStr('Overdue');
        return;
      }

      setIsOverdue(false);
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

      // Trigger urgency if <= 2 hours remaining
      if (diff <= 2 * 60 * 60 * 1000) {
        setIsUrgent(true);
      } else {
        setIsUrgent(false);
      }

      if (hours > 24) {
        const days = Math.floor(hours / 24);
        setTimeLeftStr(`Due in ${days}d ${hours % 24}h`);
      } else if (hours > 0) {
        setTimeLeftStr(`Due in ${hours}h ${minutes}m`);
      } else {
        setTimeLeftStr(`Due in ${minutes}m`);
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000 * 30); // update every 30 seconds
    return () => clearInterval(interval);
  }, [task.dueDate, task.completed]);

  const handleAIPlanTrigger = async () => {
    setIsPlanning(true);
    try {
      await onTriggerAIPlanner(task.id);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPlanning(false);
    }
  };

  const handleSyncTrigger = async () => {
    setIsSyncing(true);
    try {
      await onSyncToCalendar(task);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSyncing(false);
    }
  };

  // Compute stats
  const totalSubtasks = task.subtasks.length;
  const completedSubtasks = task.subtasks.filter((s) => s.completed).length;
  const progressPercent = totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;

  // Priority color maps
  const priorityStyles = {
    low: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    medium: 'bg-amber-50 text-amber-700 border-amber-100',
    high: 'bg-rose-50 text-rose-700 border-rose-100',
  };

  // Pick a pre-determined motivational reminder slogan when remaining time is less than 2 hours
  const getMotivationalReminder = () => {
    const reminders = [
      "🌟 Quick check-in, champion! You've got only 2 hours remaining for this task. Focus up, take a deep breath, and let's get it completed together!",
      "✨ Hey there! Just a gentle nudge: you have only 2 hours to complete this task. We know you can make great things happen today!",
      "🚀 Incredible momentum! You have only 2 hours left on this. Tackle the next subtask right now—you've got this fully under control!",
      "💪 High five, focus partner! There are only 2 hours remaining. Every small effort adds up to magnificent success!",
    ];
    // deterministically pick based on task title length
    const index = task.title.length % reminders.length;
    return reminders[index];
  };

  return (
    <div
      className={`bg-white rounded-2xl border transition-all duration-300 p-5 ${
        task.completed 
          ? 'border-slate-100 opacity-75' 
          : isOverdue 
          ? 'border-rose-100 shadow-sm shadow-rose-50/40' 
          : isUrgent 
          ? 'border-amber-200 ring-2 ring-amber-400/10 shadow-md' 
          : 'border-slate-100 hover:border-slate-200 shadow-sm'
      }`}
      id={`task-card-${task.id}`}
    >
      {/* Top Details & Complete Action */}
      <div className="flex items-start gap-3.5 justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <button
            onClick={() => onToggleComplete(task.id)}
            className="text-slate-400 hover:text-indigo-600 transition-colors shrink-0 mt-0.5 cursor-pointer"
            id={`toggle-complete-btn-${task.id}`}
          >
            {task.completed ? (
              <CheckSquare className="w-5.5 h-5.5 text-indigo-600" />
            ) : (
              <Square className="w-5.5 h-5.5" />
            )}
          </button>

          <div className="min-w-0">
            <h3
              className={`text-base font-semibold leading-snug text-slate-800 flex items-center gap-2 ${
                task.completed ? 'line-through text-slate-400' : ''
              }`}
            >
              <span className="inline-flex items-center justify-center w-5 h-5 text-[10px] font-bold font-mono bg-indigo-50 text-indigo-600 rounded-md border border-indigo-100 shrink-0">
                {taskNumber}
              </span>
              <span className="truncate">{task.title}</span>
            </h3>
            {task.description && (
              <p className="text-xs text-slate-500 mt-1 leading-relaxed truncate-2-lines max-h-12 overflow-hidden">
                {task.description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Priority Tag */}
          <span className={`px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase rounded-md border ${priorityStyles[task.priority]}`}>
            {task.priority}
          </span>
          {/* Recurring Interval */}
          {task.recurring !== 'none' && (
            <span className="p-1 rounded bg-slate-50 text-slate-400 border border-slate-100" title={`Repeats ${task.recurring}`}>
              <RotateCw className="w-3.5 h-3.5" />
            </span>
          )}
        </div>
      </div>

      {/* Due Date & Live Countdown Timer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-50 text-xs">
        <div className="flex items-center gap-1.5 text-slate-500">
          <Calendar className="w-3.5 h-3.5" />
          <span>
            {new Date(task.dueDate).toLocaleDateString([], { month: 'short', day: 'numeric' })} at{' '}
            {new Date(task.dueDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>

        <div
          className={`font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 font-mono-accent ${
            task.completed
              ? 'bg-emerald-50 text-emerald-600'
              : isOverdue
              ? 'bg-rose-50 text-rose-600'
              : isUrgent
              ? 'bg-amber-100 text-amber-700 animate-pulse'
              : 'bg-slate-50 text-slate-600'
          }`}
        >
          <Clock className="w-3 h-3" />
          <span>{timeLeftStr}</span>
        </div>
      </div>

      {/* MANDATORY 2-HOUR MOTIVATIONAL REMINDER NOTIFICATION BANNER */}
      {isUrgent && !task.completed && (
        <div className="mt-4 p-3.5 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed flex gap-2.5 shadow-sm">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold block mb-0.5 text-amber-800">⚠️ Quick friendly reminder!</span>
            {getMotivationalReminder()}
          </div>
        </div>
      )}

      {/* Subtasks Progress & Checklist */}
      {totalSubtasks > 0 && (
        <div className="mt-4 pt-3.5 border-t border-slate-50">
          <div className="flex items-center justify-between text-xs font-semibold mb-2 text-slate-500">
            <span>Subtasks Breakdown</span>
            <span>{progressPercent}%</span>
          </div>
          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-3">
            <div
              className="h-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Checklist */}
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {task.subtasks.map((subtask) => (
              <label
                key={subtask.id}
                className="flex items-center gap-2.5 p-2 bg-slate-50 hover:bg-slate-100/70 border border-slate-100 rounded-lg cursor-pointer transition-colors text-xs text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={subtask.completed}
                  onChange={() => onToggleSubtask(task.id, subtask.id)}
                  className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer"
                />
                <span className={subtask.completed ? 'line-through text-slate-400' : ''}>
                  {subtask.title}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* AI Suggestions Planner Section */}
      <div className="mt-4 pt-3.5 border-t border-slate-50">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setShowAIPlan(!showAIPlan)}
            className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-900 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Execution Strategy</span>
            {showAIPlan ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>

          {!task.aiSuggestedPlan && !isPlanning && (
            <button
              onClick={handleAIPlanTrigger}
              className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[10px] font-bold border border-indigo-100 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Analyze Task
            </button>
          )}
        </div>

        {showAIPlan && (
          <div className="mt-3 space-y-3">
            {isPlanning ? (
              <div className="p-4 bg-indigo-50/30 rounded-xl border border-indigo-100/50 flex flex-col items-center justify-center text-center gap-2">
                <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                <p className="text-xs text-indigo-950 font-medium">Formulating optimal execution plan...</p>
              </div>
            ) : task.aiSuggestedPlan ? (
              <div className="space-y-3">
                {/* Tactical Strategy */}
                <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wide mb-1">
                    <span>Tactical Strategy</span>
                    {task.aiSuggestedDuration && (
                      <span className="text-indigo-600 font-mono">Est: {task.aiSuggestedDuration}</span>
                    )}
                  </div>
                  <p className="text-slate-600 leading-relaxed">{task.aiSuggestedPlan}</p>
                </div>

                {/* AI Motivational Tip */}
                {task.aiMotivationalTip && (
                  <div className="p-3 bg-indigo-50/50 border border-indigo-100/30 rounded-xl text-xs text-indigo-950 flex gap-2">
                    <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-0.5 text-[10px] uppercase tracking-wide text-indigo-800">
                        TaskEase AI Encouragement
                      </span>
                      <p className="italic leading-relaxed">{task.aiMotivationalTip}</p>
                    </div>
                  </div>
                )}

                {/* Re-plan Button */}
                <div className="flex justify-end">
                  <button
                    onClick={handleAIPlanTrigger}
                    className="text-[10px] font-semibold text-slate-400 hover:text-indigo-600 transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="w-2.5 h-2.5" />
                    <span>Optimize Strategy Again</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 italic">No plan loaded yet. Click &apos;Analyze Task&apos; to let AI suggest steps.</p>
            )}
          </div>
        )}
      </div>

      {/* Sync to Google Calendar & Trash Actions */}
      <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
        {calendarToken ? (
          task.calendarEventId ? (
            <div className="flex items-center gap-1 text-emerald-600 font-medium bg-emerald-50 border border-emerald-100/50 px-2 py-1 rounded-lg">
              <Check className="w-3.5 h-3.5" />
              <span>Synced with Google Calendar</span>
            </div>
          ) : (
            <button
              onClick={handleSyncTrigger}
              disabled={isSyncing}
              className={`px-3 py-1.5 border border-indigo-100 hover:border-indigo-200 bg-indigo-50/30 hover:bg-indigo-50 text-indigo-700 font-semibold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer ${
                isSyncing ? 'opacity-80 pointer-events-none' : ''
              }`}
            >
              {isSyncing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Syncing...</span>
                </>
              ) : (
                <>
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Sync to Google Calendar</span>
                </>
              )}
            </button>
          )
        ) : (
          <span className="text-slate-400 italic text-[11px]">Sign in to sync with Google Calendar</span>
        )}

        <button
          onClick={() => onDelete(task.id)}
          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
          title="Delete Task"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
