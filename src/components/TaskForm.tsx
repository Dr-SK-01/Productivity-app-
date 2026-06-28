import React, { useState } from 'react';
import { Sparkles, Calendar, Tag, RotateCw, Loader2, Plus, Check } from 'lucide-react';
import { Priority, RecurringInterval, Task } from '../types';

interface TaskFormProps {
  onSave: (taskData: {
    title: string;
    description: string;
    priority: Priority;
    dueDate: string;
    recurring: RecurringInterval;
    useAIPlanner: boolean;
  }) => Promise<void>;
  initialTask?: Task | null;
  onCancel?: () => void;
}

export default function TaskForm({ onSave, initialTask, onCancel }: TaskFormProps) {
  const [title, setTitle] = useState(initialTask?.title || '');
  const [description, setDescription] = useState(initialTask?.description || '');
  const [priority, setPriority] = useState<Priority>(initialTask?.priority || 'medium');
  
  // Default to today + 3 hours
  const getDefaultDueDate = () => {
    if (initialTask?.dueDate) {
      // Format to datetime-local expected string "YYYY-MM-DDThh:mm"
      const d = new Date(initialTask.dueDate);
      const tzoffset = d.getTimezoneOffset() * 60000; //offset in milliseconds
      const localISOTime = (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16);
      return localISOTime;
    }
    const d = new Date();
    d.setHours(d.getHours() + 3);
    const tzoffset = d.getTimezoneOffset() * 60000;
    return (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16);
  };

  const [dueDate, setDueDate] = useState(getDefaultDueDate());
  const [recurring, setRecurring] = useState<RecurringInterval>(initialTask?.recurring || 'none');
  const [useAIPlanner, setUseAIPlanner] = useState(!initialTask); // Default true for new tasks
  const [isSaving, setIsSaving] = useState(false);

  const setPresetDate = (hoursToAdd: number, specificHour?: number, daysToAdd: number = 0) => {
    const d = new Date();
    if (daysToAdd > 0) {
      d.setDate(d.getDate() + daysToAdd);
    }
    if (specificHour !== undefined) {
      d.setHours(specificHour, 0, 0, 0);
    } else {
      d.setHours(d.getHours() + hoursToAdd);
    }
    const tzoffset = d.getTimezoneOffset() * 60000;
    setDueDate((new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSaving(true);
    try {
      // Convert local input datetime to ISO string
      const isoDueDate = new Date(dueDate).toISOString();
      await onSave({
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate: isoDueDate,
        recurring,
        useAIPlanner: !initialTask && useAIPlanner, // Only run planner for new tasks by default unless requested
      });
      if (!initialTask) {
        setTitle('');
        setDescription('');
        setPriority('medium');
        setRecurring('none');
      }
    } catch (err) {
      console.error("Save error:", err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm" id="task-creation-form">
      <h2 className="text-xl font-semibold text-slate-800 mb-5 flex items-center gap-2">
        {initialTask ? '✏️ Edit Your Task' : '🚀 Create New Task'}
      </h2>

      <div className="space-y-4">
        {/* Title */}
        <div>
          <label htmlFor="task-title-input" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
            Task Name *
          </label>
          <input
            id="task-title-input"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Draft marketing proposal"
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="task-desc-input" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
            Brief Description / Details
          </label>
          <textarea
            id="task-desc-input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What needs to be done? Add relevant links or details..."
            rows={3}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm resize-none"
          />
        </div>

        {/* Priority & Recurring */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Priority */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Tag className="w-3 h-3" /> Priority Level
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as Priority[]).map((level) => {
                const isSelected = priority === level;
                const colors = {
                  low: isSelected ? 'bg-emerald-500 text-white border-emerald-500' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-emerald-50/55',
                  medium: isSelected ? 'bg-amber-500 text-white border-amber-500' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-amber-50/55',
                  high: isSelected ? 'bg-rose-500 text-white border-rose-500' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-rose-50/55',
                };
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriority(level)}
                    className={`py-2 text-xs font-medium rounded-xl border text-center transition-all capitalize cursor-pointer ${colors[level]}`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recurring interval */}
          <div>
            <label htmlFor="recurring-select" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <RotateCw className="w-3 h-3" /> Recurring Reminder
            </label>
            <select
              id="recurring-select"
              value={recurring}
              onChange={(e) => setRecurring(e.target.value as RecurringInterval)}
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm cursor-pointer"
            >
              <option value="none">No Repeat</option>
              <option value="daily">Every Day</option>
              <option value="weekly">Every Week</option>
              <option value="monthly">Every Month</option>
            </select>
          </div>
        </div>

        {/* Due Date */}
        <div>
          <label htmlFor="due-date-input" className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1">
            <Calendar className="w-3 h-3" /> Due Date & Time
          </label>
          <input
            id="due-date-input"
            type="datetime-local"
            required
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-sm cursor-pointer"
          />
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => setPresetDate(3)}
              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 rounded-lg transition-all cursor-pointer"
            >
              🚀 +3 Hours
            </button>
            <button
              type="button"
              onClick={() => setPresetDate(0, 17)}
              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 rounded-lg transition-all cursor-pointer"
            >
              ⏰ Today (5 PM)
            </button>
            <button
              type="button"
              onClick={() => setPresetDate(0, 17, 1)}
              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 rounded-lg transition-all cursor-pointer"
            >
              🌅 Tomorrow
            </button>
            <button
              type="button"
              onClick={() => setPresetDate(0, 12, 7)}
              className="px-2.5 py-1 text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-600 rounded-lg transition-all cursor-pointer"
            >
              📅 Next Week
            </button>
          </div>
        </div>

        {/* AI Planner Toggle (only for creation) */}
        {!initialTask && (
          <div className="p-3.5 bg-indigo-50/40 rounded-2xl border border-indigo-100/40 flex items-center justify-between gap-3">
            <div className="flex-1">
              <span className="text-xs font-semibold text-indigo-950 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 animate-pulse" /> TaskEase AI Smart Planner
              </span>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                Automatically generate a tailored, ultra-efficient strategy, breakdown subtasks, and custom motivational advice.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUseAIPlanner(!useAIPlanner)}
              className={`w-11 h-6 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                useAIPlanner ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <div
                className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform ${
                  useAIPlanner ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="pt-2 flex items-center gap-3">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium text-sm rounded-xl transition-all cursor-pointer text-center"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving}
            className={`flex-1 py-2.5 text-white bg-slate-900 hover:bg-slate-800 font-semibold text-sm rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
              isSaving ? 'opacity-85 pointer-events-none' : ''
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {useAIPlanner ? 'Optimizing Plan with AI...' : 'Saving Task...'}
              </>
            ) : initialTask ? (
              <>
                <Check className="w-4 h-4" /> Save Changes
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" /> Add Task
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}
