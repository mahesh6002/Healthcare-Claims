import { useState, useEffect, useRef } from "react";
import apiClient from "../api/client";
import type { HealthResponse } from "../api/types";

export function useSystemHealth() {
  const [healthData, setHealthData] = useState<HealthResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchHealth = async () => {
    try {
      // Direct health fetch bypassing global error toast if it fails (it has local handling)
      const response = await apiClient.get<HealthResponse>("/api/v1/health", {
        // Disable interceptor toasts for background health polling to prevent annoying overlays
        headers: { "X-Mute-Errors": "true" } as any,
      });
      setHealthData(response.data);
      setError(null);
    } catch (err: any) {
      setError(err.message || "Failed to fetch health status.");
      // Fallback state: mark everything offline
      setHealthData({
        status: "unhealthy",
        services: {
          pinecone: { status: "unhealthy", error: "Connection failed" },
          groq: { status: "unhealthy", error: "Connection failed" },
          kafka: { status: "unhealthy", error: "Connection failed" },
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchHealth();

    // Poll every 30 seconds
    intervalRef.current = setInterval(fetchHealth, 30000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  return {
    healthData,
    isLoading,
    error,
    refetch: fetchHealth,
  };
}
