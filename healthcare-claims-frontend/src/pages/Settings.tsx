import * as React from "react";
import { useState, useEffect } from "react";
import { Link2, ShieldAlert, Info, Check, X, Loader2, CheckCircle2, AlertTriangle, Activity } from "lucide-react";
import PageWrapper from "../components/layout/PageWrapper";
import Button from "../components/ui/Button";
import { useClaimStore } from "../store/claimStore";
import apiClient from "../api/client";
import type { HealthResponse } from "../api/types";
import { useSystemHealth } from "../hooks/useSystemHealth";
import { toast } from "react-hot-toast";

export default function Settings() {
  const {
    apiBaseUrl,
    setApiBaseUrl,
    confidenceThreshold,
    setConfidenceThreshold,
    autoGenerateClaimId,
    setAutoGenerateClaimId,
  } = useClaimStore();

  const [inputUrl, setInputUrl] = useState<string>(apiBaseUrl);
  const [testStatus, setTestStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
  const [healthInfo, setHealthInfo] = useState<HealthResponse | null>(null);

  const { healthData, error: healthError } = useSystemHealth();
  const isOffline = healthData?.status === "unhealthy" || !!healthError;

  // Sync Axios baseURL when store updates or on mount
  useEffect(() => {
    apiClient.defaults.baseURL = apiBaseUrl;
  }, [apiBaseUrl]);

  const handleUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputUrl(value);
    setApiBaseUrl(value);
    apiClient.defaults.baseURL = value;
  };

  const handleTestConnection = async () => {
    setTestStatus("testing");
    setHealthInfo(null);
    try {
      const response = await apiClient.get<HealthResponse>("/api/v1/health", {
        headers: { "X-Mute-Errors": "true" } as any,
        timeout: 5000, // 5s connection test timeout
      });
      setHealthInfo(response.data);
      if (response.data) {
        setTestStatus("success");
        toast.success("Successfully connected to the backend API.", {
          id: "settings-conn-success",
        });
      } else {
        setTestStatus("error");
        toast.error("Connection failed: Invalid response format.", {
          id: "settings-conn-error",
          style: {
            border: "1px solid var(--danger)",
            background: "var(--danger-subtle)",
            color: "var(--danger)",
          },
        });
      }
    } catch (err: any) {
      setTestStatus("error");
      const errorMsg = err.message === "timeout of 5000ms exceeded" || err.code === "ECONNABORTED"
        ? "Connection failed: Request timed out after 5 seconds."
        : "Connection failed: Backend is unreachable.";
        
      toast.error(errorMsg, {
        id: "settings-conn-error",
        style: {
          border: "1px solid var(--danger)",
          background: "var(--danger-subtle)",
          color: "var(--danger)",
        },
      });
      setHealthInfo({
        status: "unhealthy",
        services: {
          pinecone: { status: "unhealthy", error: "Connection failed" },
          groq: { status: "unhealthy", error: "Connection failed" },
          kafka: { status: "unhealthy", error: "Connection failed" },
        },
      });
    }
  };

  // Helper to render health status dot
  const renderStatusDot = (status: "healthy" | "unhealthy" | undefined) => {
    const isHealthy = status === "healthy";
    return (
      <span
        className={`w-2.5 h-2.5 rounded-full ${
          isHealthy
            ? "bg-success shadow-[0_0_8px_rgba(52,201,123,0.4)] animate-pulse-slow"
            : "bg-danger shadow-[0_0_8px_rgba(240,82,82,0.4)]"
        }`}
      />
    );
  };

  return (
    <PageWrapper>
      <div className="space-y-6 flex flex-col h-full max-w-4xl">
        {/* Page Header */}
        <div className="shrink-0 space-y-1">
          <h2 className="font-display text-3xl text-text-primary tracking-tight">
            System Settings
          </h2>
          <p className="font-sans text-text-secondary text-sm">
            Configure backend connection URLs, default confidence thresholds, and review system specifications
          </p>
        </div>

        {/* Offline Warning Banner */}
        {isOffline && (
          <div className="w-full border border-danger/30 bg-danger-subtle/10 rounded-xl p-4 flex items-center gap-3 shadow-[0_4px_20px_rgba(240,82,82,0.05)] animate-fade-in shrink-0">
            <div className="p-2 bg-danger/10 text-danger rounded-lg shrink-0">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div className="space-y-0.5 text-left">
              <h4 className="text-xs font-sans font-semibold text-text-primary">
                Backend Unreachable
              </h4>
              <p className="text-[11px] font-sans text-text-secondary">
                The configured API endpoint is currently offline or unreachable. Please test and adjust the Gateway URL.
              </p>
            </div>
          </div>
        )}

        {/* Section 1: API Configuration */}
        <div className="bg-bg-secondary border border-border-default rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
            <Link2 className="w-4.5 h-4.5 text-accent-primary" />
            <h3 className="text-sm font-sans font-semibold text-text-primary">
              API Configuration
            </h3>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
                API Base Gateway URL
              </label>
              <input
                type="url"
                value={inputUrl}
                onChange={handleUrlChange}
                placeholder="http://localhost:8000"
                className="bg-bg-primary border border-border-subtle rounded-lg px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-1 focus:ring-accent-primary focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary focus-visible:border-accent-primary outline-none transition-all font-mono"
              />
              <p className="text-[10px] text-text-tertiary">
                Enter the HTTP gateway URL of the claim coding engine service API. Default is VITE_API_BASE_URL.
              </p>
            </div>

            {/* Test Connection Button & Status Row */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Button
                variant="secondary"
                onClick={handleTestConnection}
                disabled={testStatus === "testing"}
                className="text-xs py-2 px-4 flex items-center gap-2"
              >
                {testStatus === "testing" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Test Connection
              </Button>

              {/* Status Output */}
              {testStatus === "success" && (
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-success bg-success/10 border border-success/20 px-3 py-1.5 rounded-lg">
                  <Check className="w-4 h-4" />
                  <span>Connected</span>
                </div>
              )}
              {testStatus === "error" && (
                <div className="flex items-center gap-1.5 text-xs font-mono font-semibold text-danger bg-danger/10 border border-danger/20 px-3 py-1.5 rounded-lg">
                  <X className="w-4 h-4" />
                  <span>Failed</span>
                </div>
              )}
            </div>

            {/* Component Indicators */}
            {healthInfo && (
              <div className="bg-bg-primary/50 border border-border-subtle rounded-lg p-4 mt-4 space-y-3">
                <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-text-secondary flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-accent-primary" />
                  Gateway Components Status
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  {/* Pinecone */}
                  <div className="flex items-center justify-between p-2.5 bg-bg-secondary/40 border border-border-subtle rounded-md">
                    <span className="text-xs text-text-secondary font-mono">Pinecone</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-primary capitalize font-medium">
                        {healthInfo.services.pinecone.status === "healthy" ? "Online" : "Offline"}
                      </span>
                      {renderStatusDot(healthInfo.services.pinecone.status)}
                    </div>
                  </div>

                  {/* Groq */}
                  <div className="flex items-center justify-between p-2.5 bg-bg-secondary/40 border border-border-subtle rounded-md">
                    <span className="text-xs text-text-secondary font-mono">Groq API</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-primary capitalize font-medium">
                        {healthInfo.services.groq.status === "healthy" ? "Online" : "Offline"}
                      </span>
                      {renderStatusDot(healthInfo.services.groq.status)}
                    </div>
                  </div>

                  {/* Kafka */}
                  <div className="flex items-center justify-between p-2.5 bg-bg-secondary/40 border border-border-subtle rounded-md">
                    <span className="text-xs text-text-secondary font-mono">Kafka Broker</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-text-primary capitalize font-medium">
                        {healthInfo.services.kafka.status === "healthy" ? "Online" : "Offline"}
                      </span>
                      {renderStatusDot(healthInfo.services.kafka.status)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: Processing Defaults */}
        <div className="bg-bg-secondary border border-border-default rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
            <ShieldAlert className="w-4.5 h-4.5 text-accent-primary" />
            <h3 className="text-sm font-sans font-semibold text-text-primary">
              Processing Defaults
            </h3>
          </div>

          <div className="space-y-6">
            {/* Slider */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
                  Default Confidence Threshold
                </label>
                <span className="text-xs font-mono font-bold bg-accent-subtle/50 text-accent-primary px-2 py-0.5 rounded border border-accent-primary/20">
                  {confidenceThreshold.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="1.0"
                step="0.05"
                value={confidenceThreshold}
                onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-bg-primary rounded-lg appearance-none cursor-pointer accent-accent-primary border border-border-subtle focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary focus-visible:outline-none"
              />
              <p className="text-[10px] text-text-tertiary">
                ICD-10 suggestion confidence scores below this value will flag the claim as requiring human review.
              </p>
            </div>

            {/* Toggle */}
            <div className="flex items-center justify-between p-4 bg-bg-primary/30 border border-border-subtle rounded-lg">
              <div className="space-y-1 pr-4">
                <span className="text-xs font-sans font-semibold text-text-primary">
                  Auto-generate Claim ID
                </span>
                <p className="text-[10px] text-text-tertiary">
                  Generate a secure, random UUIDv4 identifier for new claims on mount.
                </p>
              </div>

              {/* Styled Switch Toggle */}
              <button
                type="button"
                onClick={() => setAutoGenerateClaimId(!autoGenerateClaimId)}
                className={`w-11 h-6 rounded-full transition-colors duration-200 ease-in-out flex items-center p-0.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary focus-visible:outline-none ${
                  autoGenerateClaimId ? "bg-accent-primary" : "bg-bg-elevated border border-border-default"
                }`}
                aria-label="Toggle auto-generate Claim ID"
              >
                <div
                  className={`w-5 h-5 bg-text-primary rounded-full shadow transform transition-transform duration-200 ease-in-out ${
                    autoGenerateClaimId ? "translate-x-5 bg-bg-primary" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Section 3: About */}
        <div className="bg-bg-secondary border border-border-default rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-2 border-b border-border-subtle pb-3">
            <Info className="w-4.5 h-4.5 text-accent-primary" />
            <h3 className="text-sm font-sans font-semibold text-text-primary">
              About ClaimIQ
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
            <div className="flex justify-between items-center p-3 bg-bg-primary/40 border border-border-subtle rounded-lg">
              <span className="text-text-secondary">App Name</span>
              <span className="text-text-primary font-semibold">ClaimIQ</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-bg-primary/40 border border-border-subtle rounded-lg">
              <span className="text-text-secondary">Software Version</span>
              <span className="text-text-primary font-semibold">1.0.0</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-bg-primary/40 border border-border-subtle rounded-lg">
              <span className="text-text-secondary">Backend model</span>
              <span className="text-text-primary font-semibold">Groq Llama 3.3-70B</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-bg-primary/40 border border-border-subtle rounded-lg">
              <span className="text-text-secondary">Embeddings</span>
              <span className="text-text-primary font-semibold">all-MiniLM-L6-v2</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-bg-primary/40 border border-border-subtle rounded-lg md:col-span-2">
              <span className="text-text-secondary">Vector Store DB</span>
              <span className="text-text-primary font-semibold">Pinecone Serverless</span>
            </div>
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
