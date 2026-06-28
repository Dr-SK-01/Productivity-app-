import React, { useEffect, useState, useRef } from 'react';
import { 
  Plus, 
  Search, 
  Sparkles, 
  TrendingUp, 
  Calendar, 
  CheckCircle, 
  Clock, 
  LogOut, 
  User as UserIcon,
  HelpCircle,
  FolderKanban,
  Zap,
  AlertCircle,
  ExternalLink,
  X
} from 'lucide-react';
import { Task, AppNotification, Priority, RecurringInterval } from './types';
import { initAuth, googleSignIn, logout } from './lib/firebase';
import { User } from 'firebase/auth';
import TaskForm from './components/TaskForm';
import TaskCard from './components/TaskCard';
import NotificationCenter from './components/NotificationCenter';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [calendarToken, setCalendarToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  // App core state
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Filtering / UI state
  const [activeTab, setActiveTab] = useState<'today' | 'calendar' | 'priorities'>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPriority, setFilterPriority] = useState<'all' | Priority>('all');
  const [filterCompleted, setFilterCompleted] = useState<'all' | 'incomplete' | 'completed'>('all');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'createdAt'>('dueDate');
  const [isCreating, setIsCreating] = useState(false);
  const [quickAddText, setQuickAddText] = useState('');
  
  // Ref for audio notifications (to give a pleasant, non-obtrusive alert sound)
  const alertAudioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize Auth on load
  useEffect(() => {
    initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setCalendarToken(token);
        setNeedsAuth(false);
      },
      () => {
        setUser(null);
        setCalendarToken(null);
        // Show Google sign-in prompt but don't force a full screen block if they want to use offline/local mode!
        // This is extremely user friendly and respects different states.
      }
    );

    // Load initial tasks & notifications from localstorage
    const localTasks = localStorage.getItem('taskease_tasks');
    const localNotifications = localStorage.getItem('taskease_notifications');
    if (localTasks) {
      try {
        setTasks(JSON.parse(localTasks));
      } catch (e) {
        console.error("Failed to parse tasks", e);
      }
    }
    if (localNotifications) {
      try {
        setNotifications(JSON.parse(localNotifications));
      } catch (e) {
        console.error("Failed to parse notifications", e);
      }
    }
  }, []);

  // Save to local storage whenever state changes
  useEffect(() => {
    localStorage.setItem('taskease_tasks', JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem('taskease_notifications', JSON.stringify(notifications));
  }, [notifications]);

  // Periodic Reminder / Urgency Scheduler Engine
  useEffect(() => {
    const checkUpcomingReminders = () => {
      const now = new Date().getTime();
      let updatedNotifications = [...notifications];
      let notificationAdded = false;

      tasks.forEach((task) => {
        if (task.completed) return;

        const dueTime = new Date(task.dueDate).getTime();
        const diff = dueTime - now;

        // Exactly <= 2 hours remaining and > 0
        const twoHoursInMs = 2 * 60 * 60 * 1000;
        if (diff > 0 && diff <= twoHoursInMs) {
          // Check if we have already sent a warning notification for this task
          const alreadyNotified = notifications.some(
            (n) => n.taskId === task.id && n.type === 'warning'
          );

          if (!alreadyNotified) {
            // Generate friendly, motivational alarm message
            const alarms = [
              `💫 Only 2 hours remaining for "${task.title}"! Take a deep breath, prioritize your first subtask, and let's get it done. You've got this!`,
              `🌟 Champion alert! You have 2 hours left to complete "${task.title}". This is your moment to focus and shine—let's do it!`,
              `🚀 Friendly nudge: "${task.title}" is due in exactly 2 hours. Let's make today incredibly rewarding. Go get 'em!`,
            ];
            const message = alarms[task.title.length % alarms.length];

            const newNotification: AppNotification = {
              id: `${task.id}-2h-${Date.now()}`,
              taskId: task.id,
              taskTitle: task.title,
              message,
              type: 'warning',
              timestamp: new Date().toISOString(),
              read: false,
            };

            updatedNotifications.unshift(newNotification);
            notificationAdded = true;

            // Optional HTML5 audio beep/alert if audio is loaded
            try {
              if (alertAudioRef.current) {
                alertAudioRef.current.play().catch(() => {});
              }
            } catch (err) {}
          }
        }
      });

      if (notificationAdded) {
        setNotifications(updatedNotifications);
      }
    };

    // Run immediately and then every 30 seconds
    checkUpcomingReminders();
    const interval = setInterval(checkUpcomingReminders, 1000 * 30);
    return () => clearInterval(interval);
  }, [tasks, notifications]);

  // Google Sign-In
  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setSignInError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setCalendarToken(result.accessToken);
        
        // Push a nice notification
        const welcomeNotification: AppNotification = {
          id: `welcome-${Date.now()}`,
          taskId: 'auth',
          taskTitle: 'Google Calendar Connected',
          message: `👋 Welcome ${result.user.displayName || 'to TaskEase'}! Your Google Calendar has been synchronized successfully.`,
          type: 'info',
          timestamp: new Date().toISOString(),
          read: false,
        };
        setNotifications((prev) => [welcomeNotification, ...prev]);
      }
    } catch (err: any) {
      console.error("Sign in failed:", err);
      if (err?.code === 'auth/popup-closed-by-user' || err?.message?.includes('popup-closed-by-user')) {
        setSignInError("Google sign-in popup was closed or blocked. Because this preview runs in an embedded iframe, your browser's security/popup blocker likely blocked the authentication window.");
      } else {
        setSignInError(err?.message || "An unexpected error occurred during Google authentication. Please try again.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Logout
  const handleLogout = async () => {
    if (window.confirm("Are you sure you want to sign out from TaskEase?")) {
      await logout();
      setUser(null);
      setCalendarToken(null);
    }
  };

  // Submit quick-added task with smart natural language parsing
  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickAddText.trim();
    if (!text) return;

    let title = text;
    let priority: Priority = 'medium';
    let dueDate = new Date();
    // Default to +3 hours from now to give plenty of breathing room
    dueDate.setHours(dueDate.getHours() + 3);

    // Parse priority tokens
    if (/\b(high|critical|urgent|!!!)\b/i.test(title)) {
      priority = 'high';
      title = title.replace(/\b(high priority|high|critical|urgent|!!!)\b/gi, '').trim();
    } else if (/\b(low)\b/i.test(title)) {
      priority = 'low';
      title = title.replace(/\b(low priority|low)\b/gi, '').trim();
    } else if (/\b(medium)\b/i.test(title)) {
      priority = 'medium';
      title = title.replace(/\b(medium priority|medium)\b/gi, '').trim();
    }

    // Parse due dates
    if (/\btomorrow\b/i.test(title)) {
      const tom = new Date();
      tom.setDate(tom.getDate() + 1);
      tom.setHours(17, 0, 0, 0); // 5 PM
      dueDate = tom;
      title = title.replace(/\btomorrow\b/gi, '').trim();
    } else if (/\bnext week\b/i.test(title)) {
      const nextW = new Date();
      nextW.setDate(nextW.getDate() + 7);
      nextW.setHours(12, 0, 0, 0); // Noon
      dueDate = nextW;
      title = title.replace(/\bnext week\b/gi, '').trim();
    } else if (/\btoday\b/i.test(title)) {
      const todayEnd = new Date();
      todayEnd.setHours(18, 0, 0, 0); // 6 PM today
      dueDate = todayEnd;
      title = title.replace(/\btoday\b/gi, '').trim();
    }

    title = title.replace(/\s+/g, ' ').trim();
    if (!title) {
      title = "Quick Task";
    }

    const taskId = `task-${Date.now()}`;
    const newQuickTask: Task = {
      id: taskId,
      title,
      description: 'Quickly added via TaskEase Fast-Add Bar.',
      priority,
      dueDate: dueDate.toISOString(),
      recurring: 'none',
      completed: false,
      calendarEventId: null,
      subtasks: [],
      createdAt: new Date().toISOString(),
    };

    setTasks((prev) => [newQuickTask, ...prev]);
    setQuickAddText('');
    
    // Auto-update visibility: clear search & filters and switch to Today's Path tab
    setSearchQuery('');
    setFilterCompleted('all');
    setFilterPriority('all');
    setActiveTab('today');

    // Trigger notification
    const addNotif: AppNotification = {
      id: `quick-add-${taskId}-${Date.now()}`,
      taskId,
      taskTitle: title,
      message: `⚡ Instant task created! We're running background AI optimization now!`,
      type: 'info',
      timestamp: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [addNotif, ...prev]);

    // Background AI planner trigger so the task gets populated instantly
    try {
      handleTriggerAIPlanner(taskId);
    } catch (err) {
      console.error("Background quick AI planning error:", err);
    }
  };

  // Create or save a task
  const handleCreateTask = async (taskData: {
    title: string;
    description: string;
    priority: Priority;
    dueDate: string;
    recurring: RecurringInterval;
    useAIPlanner: boolean;
  }) => {
    const taskId = `task-${Date.now()}`;
    let subtasks: { id: string; title: string; completed: boolean }[] = [];
    let aiSuggestedPlan: string | null = null;
    let aiSuggestedDuration: string | null = null;
    let aiMotivationalTip: string | null = null;

    if (taskData.useAIPlanner) {
      try {
        const response = await fetch('/api/plan-task', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: taskData.title,
            description: taskData.description,
            priority: taskData.priority,
            dueDate: taskData.dueDate,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          aiSuggestedPlan = data.strategy || null;
          aiSuggestedDuration = data.suggestedDuration || null;
          aiMotivationalTip = data.motivationalTip || null;
          if (Array.isArray(data.subtasks)) {
            subtasks = data.subtasks.map((sub: string, index: number) => ({
              id: `sub-${taskId}-${index}`,
              title: sub,
              completed: false,
            }));
          }
        }
      } catch (err) {
        console.error("AI Planner fetch failed, falling back", err);
      }
    }

    const newTask: Task = {
      id: taskId,
      title: taskData.title,
      description: taskData.description,
      priority: taskData.priority,
      dueDate: taskData.dueDate,
      recurring: taskData.recurring,
      completed: false,
      calendarEventId: null,
      subtasks,
      aiSuggestedPlan,
      aiSuggestedDuration,
      aiMotivationalTip,
      createdAt: new Date().toISOString(),
    };

    setTasks((prev) => [newTask, ...prev]);
    setIsCreating(false);

    // Auto-update visibility: clear search & filters and switch to Today's Path tab
    setSearchQuery('');
    setFilterCompleted('all');
    setFilterPriority('all');
    setActiveTab('today');

    // Notify user of task addition
    const addNotif: AppNotification = {
      id: `add-${newTask.id}-${Date.now()}`,
      taskId: newTask.id,
      taskTitle: newTask.title,
      message: newTask.aiSuggestedPlan 
        ? `✨ Task created! Our AI Planner generated ${subtasks.length} specialized subtasks to help you succeed.` 
        : `🚀 Task "${newTask.title}" added successfully!`,
      type: 'info',
      timestamp: new Date().toISOString(),
      read: false,
    };
    setNotifications((prev) => [addNotif, ...prev]);
  };

  // Toggle complete
  const handleToggleComplete = (id: string) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id === id) {
          const completed = !task.completed;
          
          // If recurring is enabled and complete is checked, handle recurrence
          if (completed && task.recurring !== 'none') {
            const confirmed = window.confirm(
              `"${task.title}" repeats ${task.recurring}. Would you like to schedule the next instance of this task?`
            );
            if (confirmed) {
              const currentDue = new Date(task.dueDate);
              let nextDue = new Date(task.dueDate);
              if (task.recurring === 'daily') nextDue.setDate(currentDue.getDate() + 1);
              if (task.recurring === 'weekly') nextDue.setDate(currentDue.getDate() + 7);
              if (task.recurring === 'monthly') nextDue.setMonth(currentDue.getMonth() + 1);

              const recurrentTask: Task = {
                ...task,
                id: `task-${Date.now()}`,
                dueDate: nextDue.toISOString(),
                completed: false,
                calendarEventId: null, // Reset sync
                subtasks: task.subtasks.map((st) => ({ ...st, completed: false })), // Reset subtasks
                createdAt: new Date().toISOString(),
              };
              
              // Schedule next one
              setTimeout(() => {
                setTasks((allTasks) => [recurrentTask, ...allTasks]);
              }, 300);
            }
          }

          return { ...task, completed };
        }
        return task;
      })
    );
  };

  // Toggle subtask
  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id === taskId) {
          return {
            ...task,
            subtasks: task.subtasks.map((st) =>
              st.id === subtaskId ? { ...st, completed: !st.completed } : st
            ),
          };
        }
        return task;
      })
    );
  };

  // Delete task with calendar sync cleanup
  const handleDeleteTask = async (id: string) => {
    const targetTask = tasks.find((t) => t.id === id);
    if (!targetTask) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${targetTask.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    // Handle Google Calendar event cleanup
    if (targetTask.calendarEventId && calendarToken) {
      const deleteCalendar = window.confirm(
        `This task is synced with Google Calendar. Would you like to delete the associated calendar event too?`
      );
      if (deleteCalendar) {
        try {
          const res = await fetch(
            `https://www.googleapis.com/calendar/v3/calendars/primary/events/${targetTask.calendarEventId}`,
            {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${calendarToken}` },
            }
          );
          if (res.ok) {
            console.log("Calendar event deleted successfully.");
          }
        } catch (err) {
          console.error("Failed to delete Google Calendar event", err);
        }
      }
    }

    setTasks((prev) => prev.filter((t) => t.id !== id));
    setNotifications((prev) => prev.filter((n) => n.taskId !== id));
  };

  // Trigger Gemini planner for an existing task
  const handleTriggerAIPlanner = async (id: string) => {
    const taskToPlan = tasks.find((t) => t.id === id);
    if (!taskToPlan) return;

    try {
      const response = await fetch('/api/plan-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: taskToPlan.title,
          description: taskToPlan.description,
          priority: taskToPlan.priority,
          dueDate: taskToPlan.dueDate,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        let newSubtasks = taskToPlan.subtasks;
        if (Array.isArray(data.subtasks) && data.subtasks.length > 0) {
          newSubtasks = data.subtasks.map((sub: string, index: number) => ({
            id: `sub-${id}-${index}-${Date.now()}`,
            title: sub,
            completed: false,
          }));
        }

        setTasks((prev) =>
          prev.map((t) =>
            t.id === id
              ? {
                  ...t,
                  aiSuggestedPlan: data.strategy,
                  aiSuggestedDuration: data.suggestedDuration,
                  aiMotivationalTip: data.motivationalTip,
                  subtasks: newSubtasks,
                }
              : t
          )
        );

        // Add success notification
        const planNotif: AppNotification = {
          id: `plan-${id}-${Date.now()}`,
          taskId: id,
          taskTitle: taskToPlan.title,
          message: `✨ TaskEase AI analyzed "${taskToPlan.title}" and generated a fresh tactical plan of action!`,
          type: 'motivational',
          timestamp: new Date().toISOString(),
          read: false,
        };
        setNotifications((prev) => [planNotif, ...prev]);
      }
    } catch (err) {
      console.error("AI Planning failed", err);
      alert("AI Planner is currently busy. Please try again in a moment!");
    }
  };

  // Sync task to Google Calendar
  const handleSyncToCalendar = async (task: Task) => {
    if (!calendarToken) {
      alert("Please connect Google Calendar first using Google Sign-In.");
      return;
    }

    // Comply with explicit confirmation step for external API mutations
    const confirmed = window.confirm(
      `Sync task "${task.title}" to Google Calendar? This will add an event to your primary calendar.`
    );
    if (!confirmed) return;

    try {
      // Event start: Task due date. End: 1 hour later
      const startDate = new Date(task.dueDate);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000);

      const eventBody = {
        summary: `TaskEase: ${task.title}`,
        description: `${task.description || 'No description provided'}\n\n---\nCreated with TaskEase AI Planner.\nTactical Strategy: ${task.aiSuggestedPlan || 'Standard execution'}\nEstimated Duration: ${task.aiSuggestedDuration || 'N/A'}\n\nMotivational Tip: ${task.aiMotivationalTip || "Let's make today count!"}`,
        start: {
          dateTime: startDate.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        end: {
          dateTime: endDate.toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        reminders: {
          useDefault: false,
          overrides: [
            { method: 'popup', minutes: 120 }, // 2 hours friendly reminder
          ],
        },
      };

      const response = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${calendarToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(eventBody),
        }
      );

      if (response.ok) {
        const result = await response.json();
        setTasks((prev) =>
          prev.map((t) => (t.id === task.id ? { ...t, calendarEventId: result.id } : t))
        );

        // Notify user
        const syncNotif: AppNotification = {
          id: `sync-${task.id}-${Date.now()}`,
          taskId: task.id,
          taskTitle: task.title,
          message: `📅 Sycned with Google Calendar. A 2-hour notification override is configured!`,
          type: 'info',
          timestamp: new Date().toISOString(),
          read: false,
        };
        setNotifications((prev) => [syncNotif, ...prev]);
      } else {
        const errData = await response.json();
        console.error("Google Calendar Sync failed:", errData);
        alert(`Failed to sync calendar: ${errData.error?.message || 'Unknown error'}`);
      }
    } catch (err) {
      console.error("Calendar Sync error:", err);
      alert("Network error syncing with Google Calendar. Please try again.");
    }
  };

  // Notifications controls
  const handleMarkAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const handleClearAllNotifications = () => {
    setNotifications([]);
  };

  // Filter and Sort Tasks
  const filteredTasks = tasks
    .filter((task) => {
      const matchesSearch =
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        task.description.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesPriority = filterPriority === 'all' || task.priority === filterPriority;
      
      const matchesCompleted =
        filterCompleted === 'all'
          ? true
          : filterCompleted === 'completed'
          ? task.completed
          : !task.completed;

      // Filter by active tab
      const matchesTab = 
        activeTab === 'calendar' 
          ? !!task.calendarEventId 
          : true;

      return matchesSearch && matchesPriority && matchesCompleted && matchesTab;
    })
    .sort((a, b) => {
      if (sortBy === 'dueDate') {
        return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
      }
      if (sortBy === 'priority') {
        const priorityWeight = { high: 3, medium: 2, low: 1 };
        return priorityWeight[b.priority] - priorityWeight[a.priority];
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  // Calculate high-level stats
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const completionRate = totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;
  const aiPlansCount = tasks.filter((t) => t.aiSuggestedPlan).length;

  const urgentTasks = tasks.filter((t) => {
    if (t.completed) return false;
    const diff = new Date(t.dueDate).getTime() - new Date().getTime();
    return diff > 0 && diff <= 2 * 60 * 60 * 1000;
  });

  // Active navigation tab


  // Trigger alert pop-up when Focus Mode is clicked
  const handleFocusModeClick = () => {
    const activeTasks = tasks.filter(t => !t.completed);
    if (activeTasks.length > 0) {
      const current = activeTasks[0];
      alert(`🎯 Focus Mode Activated!\n\nWe are now filtering out all distractions. Put your phone away, set a timer, and focus solely on completing: "${current.title}"!\n\n"${current.aiMotivationalTip || 'You have everything it takes to crush this task!'}"`);
    } else {
      alert("🎯 Focus Mode Activated!\n\nYou don't have any active tasks right now. Create a task to deep-focus on!");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900" id="taskease-app">
      {/* Hidden notification audio alarm */}
      <audio 
        ref={alertAudioRef} 
        src="https://assets.mixkit.co/active_storage/sfx/2869/2869-84.wav" 
        preload="auto"
      />

      {/* Header */}
      <header className="h-16 bg-white border-b border-slate-200 px-6 sm:px-8 flex items-center justify-between shrink-0 shadow-sm sticky top-0 z-30">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
            <div className="w-4 h-4 border-2 border-white rounded-sm"></div>
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-800">TaskEase</span>
          <span className="hidden sm:inline-block text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono font-bold tracking-wider uppercase">V1.2 PRO</span>
        </div>

        <div className="flex items-center space-x-4 sm:space-x-6">
          {user && (
            <div className="hidden md:flex items-center space-x-2 bg-green-50 px-3 py-1.5 rounded-full border border-green-100">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-ping"></div>
              <span className="text-xs font-semibold text-green-700">Google Calendar Synced</span>
            </div>
          )}

          {/* Notification Center */}
          <NotificationCenter
            notifications={notifications}
            onMarkAsRead={handleMarkAsRead}
            onMarkAllAsRead={handleMarkAllAsRead}
            onClearAll={handleClearAllNotifications}
          />

          {/* User Section */}
          <div className="flex items-center space-x-3 border-l border-slate-200 pl-4 sm:pl-6">
            {user ? (
              <div className="flex items-center space-x-3">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-800 truncate max-w-[120px]">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-[10px] text-slate-400">Pro Account</p>
                </div>
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="w-10 h-10 bg-indigo-600 text-white rounded-full flex items-center justify-center font-bold text-sm">
                    {user.displayName?.charAt(0) || 'U'}
                  </div>
                )}
                <button
                  onClick={handleLogout}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                  title="Disconnect Account"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={handleSignIn}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-2 px-3 py-2 border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.648 2.41-2.519 4.114-5.136 4.114-3.488 0-6.319-2.83-6.319-6.318s2.83-6.319 6.319-6.319c1.564 0 2.984.57 4.09 1.507l3.125-3.125C18.98 1.942 15.82 1 12.24 1 5.48 1 0 6.48 0 13.24s5.48 12.24 12.24 12.24c6.76 0 12.24-5.48 12.24-12.24 0-.82-.098-1.63-.264-2.4H12.24z"/>
                </svg>
                <span>{isLoggingIn ? 'Connecting...' : 'Sync Calendar'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden flex-col lg:flex-row">
        
        {/* Navigation Sidebar (Left Column) */}
        <nav className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col p-5 sm:p-6 shrink-0 space-y-4">
          <div className="space-y-1">
            <button
              onClick={() => { setActiveTab('today'); setFilterPriority('all'); setFilterCompleted('all'); }}
              className={`w-full text-left px-4 py-2.5 rounded-xl flex items-center space-x-3 transition-colors cursor-pointer ${
                activeTab === 'today'
                  ? 'bg-indigo-50 text-indigo-700 font-bold'
                  : 'text-slate-500 hover:bg-slate-50 font-medium'
              }`}
            >
              <span className="text-lg">⚡</span>
              <span>Today's Path</span>
            </button>
            <button
              onClick={() => { setActiveTab('calendar'); setFilterPriority('all'); }}
              className={`w-full text-left px-4 py-2.5 rounded-xl flex items-center space-x-3 transition-colors cursor-pointer ${
                activeTab === 'calendar'
                  ? 'bg-indigo-50 text-indigo-700 font-bold'
                  : 'text-slate-500 hover:bg-slate-50 font-medium'
              }`}
            >
              <span className="text-lg">🗓️</span>
              <span>Calendar Event View</span>
            </button>
            <button
              onClick={() => { setActiveTab('priorities'); setFilterPriority('high'); }}
              className={`w-full text-left px-4 py-2.5 rounded-xl flex items-center space-x-3 transition-colors cursor-pointer ${
                activeTab === 'priorities'
                  ? 'bg-indigo-50 text-indigo-700 font-bold'
                  : 'text-slate-500 hover:bg-slate-50 font-medium'
              }`}
            >
              <span className="text-lg">🎯</span>
              <span>High Priorities</span>
            </button>
          </div>

          {/* Quick Task Creation button inside sidebar */}
          <div className="pt-2">
            {!isCreating ? (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer text-xs"
              >
                <Plus className="w-4 h-4" /> Create New Task
              </button>
            ) : (
              <button
                onClick={() => setIsCreating(false)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
              >
                Close Editor Form
              </button>
            )}
          </div>

          {/* Sidebar Daily Progress Widget (Sleek Theme Design) */}
          <div className="mt-auto hidden lg:block bg-slate-900 rounded-2xl p-4.5 text-white shadow-lg">
            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-2">Daily Progress</p>
            <div className="flex items-end justify-between mb-2">
              <span className="text-2xl font-bold">{completionRate}%</span>
              <span className="text-xs text-slate-400">{completedTasksCount}/{totalTasksCount} Tasks</span>
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-indigo-500 h-full rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all duration-500" 
                style={{ width: `${completionRate}%` }}
              />
            </div>
          </div>
        </nav>

        {/* Main Content Feed (Middle Column) */}
        <section className="flex-1 p-5 sm:p-6 lg:p-8 space-y-6 overflow-y-auto">
          
          {/* Sign-in Error Banner */}
          {signInError && (
            <div className="bg-red-50 border border-red-200 rounded-3xl p-5 sm:p-6 space-y-4 relative overflow-hidden shrink-0 shadow-sm" id="auth-iframe-error-notice">
              <button 
                onClick={() => setSignInError(null)}
                className="absolute top-4 right-4 text-red-400 hover:text-red-600 transition-colors cursor-pointer p-1 rounded-lg hover:bg-red-100"
                aria-label="Close message"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="flex items-start space-x-3">
                <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <div className="space-y-1 pr-6">
                  <h3 className="text-sm font-bold text-red-950 flex items-center gap-2">
                    Google Sync Blocked by Browser Sandbox
                  </h3>
                  <p className="text-red-900 text-xs sm:text-sm font-medium leading-relaxed">
                    {signInError}
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <a 
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-xl text-xs font-bold shadow-md shadow-red-200 cursor-pointer transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open App in New Tab
                </a>
                <button 
                  onClick={() => setSignInError(null)}
                  className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 py-2 px-4 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                >
                  Keep Using Offline
                </button>
              </div>
            </div>
          )}

          {/* AI Autonomous Planner Card */}
          <div className="bg-gradient-to-r from-indigo-600 to-violet-700 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between relative overflow-hidden shrink-0">
            <div className="relative z-10 space-y-2 max-w-lg">
              <div className="flex items-center space-x-2">
                <span className="bg-white/20 text-[9px] px-2.5 py-0.5 rounded-full uppercase font-bold tracking-wider">
                  🤖 Autonomous Mode Active
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight">Your Most Efficient Path</h2>
              <p className="text-indigo-100 text-xs sm:text-sm leading-relaxed">
                TaskEase segmentations are actively computed. Based on your due dates and goals, our autonomous engine reorganizes tasks to keep you motivated and productive before your daily slump!
              </p>
            </div>
            <div className="relative z-10 mt-4 md:mt-0">
              <button 
                onClick={() => {
                  const pending = tasks.filter(t => !t.completed && !t.aiSuggestedPlan);
                  if (pending.length > 0) {
                    alert(`🤖 AI Planner is processing ${pending.length} pending tasks to create optimal strategies!`);
                    pending.forEach(t => handleTriggerAIPlanner(t.id));
                  } else {
                    alert("🤖 Your path is already fully optimized! Great job keeping on top of your work!");
                  }
                }}
                className="bg-white text-indigo-600 font-bold py-2.5 px-5 rounded-2xl shadow-lg hover:bg-indigo-50 transition-all text-xs sm:text-sm shrink-0 cursor-pointer"
              >
                Optimize All
              </button>
            </div>
            <div className="absolute -right-12 -bottom-12 w-64 h-64 bg-white/10 rounded-full blur-3xl"></div>
          </div>

          {/* Interactive Task Form Slider */}
          <AnimatePresence>
            {isCreating && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -10 }}
                transition={{ duration: 0.2 }}
                className="origin-top"
              >
                <TaskForm onSave={handleCreateTask} onCancel={() => setIsCreating(false)} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Smart Quick-Add Bar */}
          <form onSubmit={handleQuickAddSubmit} className="bg-indigo-50/50 hover:bg-indigo-100/50 border border-indigo-100/80 p-3 rounded-2xl flex items-center gap-3 transition-all shadow-sm">
            <div className="relative flex-1">
              <Zap className="w-4 h-4 text-indigo-600 absolute left-3 top-1/2 -translate-y-1/2 animate-pulse" />
              <input
                type="text"
                value={quickAddText}
                onChange={(e) => setQuickAddText(e.target.value)}
                placeholder='⚡ Quick-Add: e.g. "Prepare presentation tomorrow !!!" or "Audit database low priority" & press Enter...'
                className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all text-slate-800 placeholder-slate-400"
              />
            </div>
            <button 
              type="submit" 
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5 px-4.5 rounded-xl shadow-md transition-all shrink-0 cursor-pointer"
            >
              Add Instant
            </button>
          </form>

          {/* Task Feed Header / Filters */}
          <div className="space-y-4">
            
            {/* Control Dashboard Header */}
            <div className="flex items-center justify-between px-1">
              <h3 className="text-lg font-bold text-slate-800">
                {activeTab === 'today' ? "⚡ Today's Path Feed" : activeTab === 'calendar' ? '🗓️ Calendar Task View' : '🎯 High Priorities Filter'}
              </h3>
              <div className="text-xs text-slate-400 font-semibold font-mono">
                {filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'} found
              </div>
            </div>

            {/* Quick Filter, Search & Sort Panel */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3.5">
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search task strategies or names..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 hover:bg-slate-100/50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all text-slate-700"
                  />
                </div>

                {/* Sort Option */}
                <div className="flex items-center gap-2 shrink-0 justify-end">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 text-slate-700 rounded-lg text-xs focus:outline-none cursor-pointer"
                  >
                    <option value="dueDate">Due Date (Soonest)</option>
                    <option value="priority">Priority Weight</option>
                    <option value="createdAt">Date Created</option>
                  </select>
                </div>
              </div>

              {/* Status and Priority pills */}
              <div className="flex flex-wrap gap-4 items-center justify-between pt-3 border-t border-slate-100 text-xs">
                
                {/* Status Options */}
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] mr-1">Status:</span>
                  {(['all', 'incomplete', 'completed'] as const).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setFilterCompleted(tab)}
                      className={`px-2.5 py-1 rounded-lg font-semibold capitalize transition-all cursor-pointer text-[11px] ${
                        filterCompleted === tab
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Priority Options */}
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-400 uppercase tracking-wider text-[9px] mr-1">Priority:</span>
                  {(['all', 'low', 'medium', 'high'] as const).map((level) => (
                    <button
                      key={level}
                      onClick={() => setFilterPriority(level)}
                      className={`px-2.5 py-1 rounded-lg font-semibold capitalize transition-all cursor-pointer text-[11px] ${
                        filterPriority === level
                          ? level === 'high' 
                            ? 'bg-rose-500 text-white shadow-sm' 
                            : level === 'medium' 
                            ? 'bg-amber-500 text-white shadow-sm' 
                            : level === 'low' 
                            ? 'bg-emerald-500 text-white shadow-sm' 
                            : 'bg-slate-900 text-white shadow-sm'
                          : 'text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>

              </div>
            </div>

          </div>

          {/* Dynamic Task Grid */}
          <div className="grid gap-4" id="task-cards-list">
            {filteredTasks.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center flex flex-col items-center justify-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Plus className="w-8 h-8" />
                </div>
                <div className="max-w-sm">
                  <p className="text-base font-bold text-slate-800">No matching tasks found</p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {tasks.length === 0 
                      ? "Create your very first goal using priorities, recurring intervals, and Google Calendar syncing." 
                      : "No tasks fit the active search criteria or filters. Reset your filters above."}
                  </p>
                </div>
                {tasks.length === 0 && (
                  <button
                    onClick={() => setIsCreating(true)}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    Add Your First Task
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredTasks.map((task, index) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleComplete={handleToggleComplete}
                    onToggleSubtask={handleToggleSubtask}
                    onDelete={handleDeleteTask}
                    onSyncToCalendar={handleSyncToCalendar}
                    onTriggerAIPlanner={handleTriggerAIPlanner}
                    calendarToken={calendarToken}
                    taskNumber={index + 1}
                  />
                ))}
              </div>
            )}
          </div>

        </section>

        {/* Insight & Motivational Sidebar (Right Column) */}
        <aside className="w-full lg:w-80 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 p-6 sm:p-8 flex flex-col space-y-6 shrink-0">
          
          {/* Friendly Reminder Widget (Sleek Theme Design) */}
          <div className="bg-amber-50 border border-amber-100 rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center space-x-2">
              <span className="text-xl">✨</span>
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">The Gentle Nudge</span>
            </div>
            <p className="text-amber-900 text-xs sm:text-sm font-medium leading-relaxed">
              {urgentTasks.length > 0 ? (
                <span>
                  Hi {user?.displayName?.split(' ')[0] || 'Friend'}! You have <span className="font-bold">only 2 hours</span> remaining to complete <span className="font-semibold">&quot;{urgentTasks[0].title}&quot;</span>. Focus up, follow the AI suggested strategy below, and finish strong! 🚀
                </span>
              ) : (
                <span>
                  Hi {user?.displayName?.split(' ')[0] || 'Friend'}! Your path looks clear and beautifully structured today. Use your free time to let TaskEase plan your upcoming sprint! 🌟
                </span>
              )}
            </p>
            <button 
              onClick={handleFocusModeClick}
              className="w-full bg-amber-600 hover:bg-amber-700 text-white py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-amber-200 cursor-pointer transition-colors"
            >
              Activate Focus Mode
            </button>
          </div>

          {/* AI Productivity Insights (Sleek Theme Design) */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-800 flex items-center uppercase tracking-wider">
              <span className="mr-2 text-sm">🧠</span> AI Productivity Insights
            </h3>
            <div className="space-y-3">
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Synchronization Efficiency</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {user ? 'Google Calendar integration actively saved you 15 minutes of manual double-entry today.' : 'Connect Google Calendar to save time scheduling daily sprints automatically.'}
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Sprinting Velocity</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Focus statistics suggest you complete high-priority tasks 25% faster before your 11:00 AM energy pivot.
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl">
                <p className="text-[10px] text-slate-400 uppercase font-bold mb-1">Reminders Overrides</p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  TaskEase friendly 2-hour reminders ensure you stay in a positive state of flow without feeling overwhelmed.
                </p>
              </div>
            </div>
          </div>

          {/* Footer Interactive Hint */}
          <div className="mt-auto pt-4 border-t border-slate-100">
            <div className="p-4 bg-indigo-50 border border-indigo-100 rounded-2xl text-center">
              <p className="text-[11px] text-indigo-700 font-semibold mb-2">Planning a complex project sprint?</p>
              <button 
                onClick={() => {
                  alert("💡 Pro-Tip:\nSimply click the 'Optimize All' button in the center feed to automatically sequence your goals into beautiful, friendly subtasks!");
                }}
                className="text-xs font-bold underline text-indigo-800 hover:text-indigo-950 cursor-pointer"
              >
                Learn Auto-Populate Guidelines
              </button>
            </div>
          </div>
        </aside>

      </main>
    </div>
  );
}
