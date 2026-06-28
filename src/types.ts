export type Priority = 'low' | 'medium' | 'high';
export type RecurringInterval = 'none' | 'daily' | 'weekly' | 'monthly';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string; // ISO string
  recurring: RecurringInterval;
  completed: boolean;
  calendarEventId?: string | null;
  subtasks: Subtask[];
  aiSuggestedPlan?: string | null;
  aiSuggestedDuration?: string | null;
  aiMotivationalTip?: string | null;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  taskId: string;
  taskTitle: string;
  message: string;
  type: 'info' | 'warning' | 'motivational';
  timestamp: string;
  read: boolean;
}
