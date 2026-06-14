import axios from "axios";
import { toast } from "react-hot-toast";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds (generations can take time)
  headers: {
    "Content-Type": "application/json",
  },
});

// Request Interceptor: Attach X-Request-ID
apiClient.interceptors.request.use(
  (config) => {
    // Generate UUIDv4 for tracing
    const requestId = crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).substring(2, 15);
    config.headers["X-Request-ID"] = requestId;
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Global Error Toasting
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Check if error alerts should be muted for this request (e.g. background polling)
    if (error.config?.headers?.["X-Mute-Errors"] === "true") {
      return Promise.reject(error);
    }

    let message = "An unexpected error occurred.";

    if (error.response) {
      // Backend returned error status code
      message = error.response.data?.detail || error.response.data?.message || message;
    } else if (error.request) {
      // No response was received (network failure)
      message = "Network error: Unable to connect to the backend server.";
    } else {
      // Request configuration issue
      message = error.message;
    }

    // Direct toast notification
    toast.error(message, {
      id: "api-global-error", // Prevents stacking duplicates
      style: {
        background: "var(--bg-elevated)",
        color: "var(--text-primary)",
        border: "1px border var(--border-default)",
      },
    });

    return Promise.reject(error);
  }
);

export default apiClient;
