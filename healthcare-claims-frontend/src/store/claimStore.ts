import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProcessClaimResponse } from "../api/types";

interface ClaimStore {
  // Mobile sidebar state
  isMobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;

  // Settings
  apiBaseUrl: string;
  setApiBaseUrl: (url: string) => void;
  confidenceThreshold: number;
  setConfidenceThreshold: (val: number) => void;
  autoGenerateClaimId: boolean;
  setAutoGenerateClaimId: (val: boolean) => void;

  // Claim processing states
  currentClaim: ProcessClaimResponse | null;
  setCurrentClaim: (claim: ProcessClaimResponse | null) => void;

  // History list
  claimHistory: ProcessClaimResponse[];
  addClaimToHistory: (claim: ProcessClaimResponse) => void;
  clearHistory: () => void;
}

export const useClaimStore = create<ClaimStore>()(
  persist(
    (set) => ({
      isMobileMenuOpen: false,
      setMobileMenuOpen: (open) => set({ isMobileMenuOpen: open }),

      apiBaseUrl: import.meta.env.VITE_API_BASE_URL || "http://localhost:8000",
      setApiBaseUrl: (url) => set({ apiBaseUrl: url }),

      confidenceThreshold: 0.8,
      setConfidenceThreshold: (val) => set({ confidenceThreshold: val }),

      autoGenerateClaimId: true,
      setAutoGenerateClaimId: (val) => set({ autoGenerateClaimId: val }),

      currentClaim: null,
      setCurrentClaim: (claim) => set({ currentClaim: claim }),

      claimHistory: [],
      addClaimToHistory: (claim) =>
        set((state) => {
          const claimWithTimestamp = {
            ...claim,
            timestamp: claim.timestamp || new Date().toISOString(),
          };
          // Prevent duplicates in history list by filtering out matching claim_ids
          const filtered = state.claimHistory.filter(
            (c) => c.claim_id !== claim.claim_id
          );
          return {
            claimHistory: [claimWithTimestamp, ...filtered].slice(0, 50), // Cap at 50 recent items
          };
        }),
      clearHistory: () => set({ claimHistory: [] }),
    }),
    {
      name: "claimiq-storage",
      // Persist only settings and history, do not persist UI/running claims states
      partialize: (state) => ({
        apiBaseUrl: state.apiBaseUrl,
        confidenceThreshold: state.confidenceThreshold,
        autoGenerateClaimId: state.autoGenerateClaimId,
        claimHistory: state.claimHistory,
      }),
    }
  )
);
