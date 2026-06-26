import { create } from "zustand"

export type ModalType = "registration" | "check-in" | "check-out" | null

interface UIStore {
  modal: ModalType
  openModal: (modal: ModalType) => void
  closeModal: () => void
}

export const useUIStore = create<UIStore>((set) => ({
  modal: null,
  openModal: (modal) => set({ modal }),
  closeModal: () => set({ modal: null }),
}))
