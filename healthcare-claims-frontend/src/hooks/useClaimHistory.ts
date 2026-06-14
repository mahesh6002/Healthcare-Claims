import { useClaimStore } from "../store/claimStore";

export function useClaimHistory() {
  const claimHistory = useClaimStore((state) => state.claimHistory);
  const clearHistory = useClaimStore((state) => state.clearHistory);

  return {
    claimHistory,
    clearHistory,
  };
}
