import { useState, useEffect } from 'react';
import { useMemories } from './useMemories';
import { useAuth } from './useAuth';
import { toast } from '@/hooks/use-toast';
import { enableNotifications, notifyState, showNotice } from '@/lib/pushClient';

const permissionOf = (): NotificationPermission => {
  const s = notifyState();
  return s === 'granted' || s === 'denied' ? s : 'default';
};

export const useNotifications = () => {
  const { memories } = useMemories();
  const { user } = useAuth();
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    setPermission(permissionOf());
  }, []);

  /** asks the browser (and, once allowed, subscribes this device to push); true when notifications are now allowed */
  const requestPermission = async () => {
    if (!user) {
      if (!('Notification' in window)) return false;
      const result = await Notification.requestPermission();
      setPermission(result);
      return result === 'granted';
    }
    const { state } = await enableNotifications(user.id);
    setPermission(permissionOf());
    return state === 'granted';
  };

  const scheduleAnniversaryReminders = () => {
    if (!memories.length || permission !== 'granted') return;

    memories.forEach(memory => {
      const memoryDate = new Date(memory.memory_date);
      const today = new Date();
      const thisYear = today.getFullYear();

      // Check if anniversary is coming up (within next 7 days)
      const thisYearAnniversary = new Date(thisYear, memoryDate.getMonth(), memoryDate.getDate());
      const daysUntilAnniversary = Math.ceil((thisYearAnniversary.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

      if (daysUntilAnniversary >= 0 && daysUntilAnniversary <= 7) {
        const message = daysUntilAnniversary === 0
          ? `Today is the anniversary of "${memory.title}"! 🎉`
          : `"${memory.title}" anniversary is in ${daysUntilAnniversary} days! 🎉`;

        toast({
          title: "Anniversary Reminder",
          description: message,
        });
      }
    });
  };

  /** a notification in the phone's notification panel (through the service worker; a plain `new Notification` does not work on Android) */
  const sendInstantNotification = (title: string, body: string) => {
    if (permission === 'granted') void showNotice(title, { body });
  };

  useEffect(() => {
    if (memories.length > 0) {
      scheduleAnniversaryReminders();
    }
  }, [memories, permission]);

  return {
    permission,
    requestPermission,
    sendInstantNotification,
    scheduleAnniversaryReminders
  };
};
