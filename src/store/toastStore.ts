import { create } from "zustand";

/** Short news that nothing else on screen shows, such as an import that ended or a service that failed. */
export interface Toast {
  id: number;
  message: string;
}
interface ToastState {
  toast: Toast | null;
  show: (message: string) => void;
  dismiss: () => void;
}

let next = 1;
export const useToast = create<ToastState>()((set) => ({
  toast: null,
  show: (message) => set({ toast: { id: next++, message } }),
  dismiss: () => set({ toast: null }),
}));
export const notify = (message: string): void => useToast.getState().show(message);
