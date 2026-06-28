import React from 'react';
import { Bell, BellOff, CheckCheck, Sparkles, AlertCircle, Calendar } from 'lucide-react';
import { AppNotification } from '../types';
import { motion, AnimatePresence } from 'motion/react';

interface NotificationCenterProps {
  notifications: AppNotification[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onClearAll: () => void;
}

export default function NotificationCenter({
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onClearAll,
}: NotificationCenterProps) {
  const unreadCount = notifications.filter((n) => !n.read).length;
  const [isOpen, setIsOpen] = React.useState(false);

  return (
    <div className="relative" id="notification-center-container">
      <button
        id="notification-bell-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-xl bg-white border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-all text-slate-600 shadow-sm flex items-center justify-center cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className={`w-5 h-5 ${unreadCount > 0 ? 'animate-bounce text-indigo-600' : ''}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-40 bg-transparent"
              onClick={() => setIsOpen(false)}
            />

            {/* Notification Dropdown */}
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 mt-2.5 w-96 max-w-[calc(100vw-2rem)] bg-white rounded-2xl border border-slate-100 shadow-xl z-50 overflow-hidden"
              id="notification-dropdown"
            >
              {/* Header */}
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-800">Reminders & Alerts</h3>
                  <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-indigo-100 text-indigo-700">
                    {unreadCount} new
                  </span>
                </div>
                {notifications.length > 0 && (
                  <div className="flex gap-3 text-xs">
                    <button
                      onClick={onMarkAllAsRead}
                      className="text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                    >
                      Mark read
                    </button>
                    <button
                      onClick={onClearAll}
                      className="text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                )}
              </div>

              {/* List */}
              <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
                    <BellOff className="w-8 h-8 text-slate-300" />
                    <p className="text-sm">All caught up! No reminders right now.</p>
                  </div>
                ) : (
                  notifications.map((notification) => {
                    const iconColor =
                      notification.type === 'warning'
                        ? 'bg-amber-50 text-amber-600 border-amber-100'
                        : notification.type === 'motivational'
                        ? 'bg-indigo-50 text-indigo-600 border-indigo-100'
                        : 'bg-emerald-50 text-emerald-600 border-emerald-100';

                    return (
                      <div
                        key={notification.id}
                        className={`p-4 flex gap-3.5 items-start hover:bg-slate-50 transition-colors relative ${
                          !notification.read ? 'bg-indigo-50/10' : ''
                        }`}
                      >
                        <div className={`p-1.5 rounded-lg border ${iconColor} shrink-0`}>
                          {notification.type === 'motivational' ? (
                            <Sparkles className="w-4 h-4" />
                          ) : notification.type === 'warning' ? (
                            <AlertCircle className="w-4 h-4" />
                          ) : (
                            <Calendar className="w-4 h-4" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="text-xs font-semibold text-slate-700 truncate">
                              {notification.taskTitle}
                            </span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                              {new Date(notification.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 leading-relaxed pr-4">
                            {notification.message}
                          </p>
                        </div>

                        {!notification.read && (
                          <button
                            onClick={() => onMarkAsRead(notification.id)}
                            className="absolute right-3 top-4 text-slate-300 hover:text-indigo-600 transition-colors p-0.5 cursor-pointer"
                            title="Mark as read"
                          >
                            <CheckCheck className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Footer info */}
              <div className="p-3 bg-slate-50/50 border-t border-slate-100 text-center">
                <p className="text-[10px] text-slate-400 font-mono">
                  TaskEase Smart Notification System
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
