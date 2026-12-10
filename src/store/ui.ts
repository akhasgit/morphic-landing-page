import { create } from "zustand";

export type Toast = { id: number; text: string; tone?: "default" | "success" };

interface UiState {
  emailOpen: boolean;
  emailSource: string;
  /** Waitlist dialog: open, which button opened it, and whether it opens straight to the success screen. */
  waitlistOpen: boolean;
  waitlistSource: string;
  waitlistSuccess: boolean;
  /** Where focus goes when the waitlist dialog closes (the button or form that opened it). */
  waitlistReturnFocus: HTMLElement | null;
  videoOpen: boolean;
  toasts: Toast[];
  openEmail: (source: string) => void;
  setEmailOpen: (open: boolean) => void;
  openWaitlist: (source: string, returnFocus?: HTMLElement | null) => void;
  /** Opens the dialog on its success screen (the hero form already saved the email). */
  showWaitlistSuccess: (returnFocus?: HTMLElement | null) => void;
  setWaitlistOpen: (open: boolean) => void;
  setVideoOpen: (open: boolean) => void;
  toast: (text: string, tone?: Toast["tone"]) => void;
  dismiss: (id: number) => void;
}

let toastId = 0;

export const useUi = create<UiState>()((set, get) => ({
  emailOpen: false,
  emailSource: "",
  waitlistOpen: false,
  waitlistSource: "",
  waitlistSuccess: false,
  waitlistReturnFocus: null,
  videoOpen: false,
  toasts: [],
  openEmail: (emailSource) => set({ emailOpen: true, emailSource }),
  setEmailOpen: (emailOpen) => set({ emailOpen }),
  openWaitlist: (waitlistSource, waitlistReturnFocus = null) =>
    set({ waitlistOpen: true, waitlistSource, waitlistSuccess: false, waitlistReturnFocus }),
  showWaitlistSuccess: (waitlistReturnFocus = null) => set({ waitlistOpen: true, waitlistSuccess: true, waitlistReturnFocus }),
  setWaitlistOpen: (waitlistOpen) => set({ waitlistOpen }),
  setVideoOpen: (videoOpen) => set({ videoOpen }),
  toast: (text, tone = "default") => {
    const id = ++toastId;
    set({ toasts: [...get().toasts.slice(-2), { id, text, tone }] });
    window.setTimeout(() => get().dismiss(id), 3200);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
