import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface AppSettings {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

export const useAppSettingsStore = create<AppSettings>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (theme: 'light' | 'dark') => set({ theme }),
    }),
    {
      // The old key stays, so a saved theme is not lost.
      name: 'sidebar-storage',
    }
  )
);
