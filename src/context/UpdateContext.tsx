import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface UpdateContextType {
  needRefresh: boolean;
  hasUpdateWaiting: boolean;
  isUpdating: boolean;
  isChecking: boolean;
  updateApp: () => Promise<void>;
  checkForUpdates: () => Promise<boolean>;
  dismissPrompt: () => void;
  openPrompt: () => void;
}

const UpdateContext = createContext<UpdateContextType | null>(null);

export const UpdateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [dismissed, setDismissed] = useState<boolean>(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      if (r) {
        setRegistration(r);
        // Periodic check for new service worker every 60 seconds
        setInterval(() => {
          r.update().catch(() => {});
        }, 60 * 1000);
      }
    },
    onRegisterError(error) {
      console.warn('PWA registration error', error);
    },
  });

  // Check for updates when coming back to the app / focusing tab
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && registration) {
        registration.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [registration]);

  const updateApp = async () => {
    setIsUpdating(true);
    try {
      await updateServiceWorker(true);
    } catch (err) {
      console.error('Update service worker failed:', err);
      window.location.reload();
    }
  };

  const checkForUpdates = async (): Promise<boolean> => {
    if (!registration) {
      // In case registration hasn't captured yet, try getting from navigator
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            setRegistration(reg);
            setIsChecking(true);
            await reg.update();
            setIsChecking(false);
            setDismissed(false);
            return needRefresh;
          }
        } catch {
          // ignore
        }
      }
      return false;
    }

    setIsChecking(true);
    setDismissed(false);
    try {
      await registration.update();
      return needRefresh;
    } catch (err) {
      console.warn('Check for update failed:', err);
      return false;
    } finally {
      setIsChecking(false);
    }
  };

  const dismissPrompt = () => {
    setDismissed(true);
  };

  const openPrompt = () => {
    setDismissed(false);
  };

  return (
    <UpdateContext.Provider
      value={{
        needRefresh: needRefresh && !dismissed,
        hasUpdateWaiting: needRefresh,
        isUpdating,
        isChecking,
        updateApp,
        checkForUpdates,
        dismissPrompt,
        openPrompt,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
};

export const useUpdate = () => {
  const context = useContext(UpdateContext);
  if (!context) {
    throw new Error('useUpdate must be used within an UpdateProvider');
  }
  return context;
};
