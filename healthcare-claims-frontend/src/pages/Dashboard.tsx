import * as React from "react";
import PageWrapper from "../components/layout/PageWrapper";
import StatsBar from "../components/dashboard/StatsBar";
import AccuracyChart from "../components/dashboard/AccuracyChart";
import RecentActivity from "../components/dashboard/RecentActivity";
import { useSystemHealth } from "../hooks/useSystemHealth";
import { AlertTriangle, RefreshCw } from "lucide-react";
import Button from "../components/ui/Button";

export default function Dashboard() {
  const { healthData, error: healthError, refetch } = useSystemHealth();
  const isOffline = healthData?.status === "unhealthy" || !!healthError;

  return (
    <PageWrapper>
      <div className="space-y-6 flex flex-col h-full">
        {/* Page Header */}
        <div className="shrink-0 space-y-1">
          <h2 className="font-display text-3xl text-text-primary tracking-tight">
            Dashboard Overview
          </h2>
          <p className="font-sans text-text-secondary text-sm">
            Real-time throughput, system health, and coding performance metrics
          </p>
        </div>

        {/* Offline Error Card */}
        {isOffline && (
          <div className="w-full border border-danger/30 bg-danger-subtle/10 rounded-xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 shadow-[0_4px_30px_rgba(240,82,82,0.05)] animate-fade-in shrink-0">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-danger/10 text-danger rounded-xl shrink-0">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1 text-left">
                <h3 className="text-base font-sans font-semibold text-text-primary">
                  Gateway Connection Failure
                </h3>
                <p className="text-xs font-sans text-text-secondary max-w-2xl leading-relaxed">
                  Unable to establish a connection with the ClaimIQ backend engine. Please check if the uvicorn server is running locally on port 8000.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={refetch}
              className="w-full md:w-auto flex items-center justify-center gap-2 py-2 px-5 text-xs font-sans"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Connection
            </Button>
          </div>
        )}

        {/* Top Analytics Stats Bar */}
        <div className="shrink-0">
          <StatsBar />
        </div>

        {/* Main Dashboard Visualizations */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3 min-w-0">
            <AccuracyChart />
          </div>
          <div className="lg:col-span-2 min-w-0">
            <RecentActivity />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
