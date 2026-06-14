import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import Sidebar from "./components/layout/Sidebar";
import Header from "./components/layout/Header";

// Lazy load pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const ProcessClaim = lazy(() => import("./pages/ProcessClaim"));
const History = lazy(() => import("./pages/History"));
const ClaimDetail = lazy(() => import("./pages/ClaimDetail"));
const Settings = lazy(() => import("./pages/Settings"));

function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] w-full bg-bg-primary text-text-primary select-none animate-fade-in">
      <div className="relative flex flex-col items-center justify-center animate-pulse-slow">
        {/* Glow backdrop */}
        <div className="absolute w-32 h-32 rounded-full bg-accent-primary/10 blur-2xl" />
        <h2 className="font-display text-4xl text-accent-primary tracking-tight leading-none relative z-10">
          ClaimIQ
        </h2>
        <p className="text-[10px] uppercase tracking-wider text-text-secondary mt-2 font-sans font-medium relative z-10">
          ICD-10 Intelligence
        </p>
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <div className="flex h-screen bg-bg-primary overflow-hidden">
        {/* Sidebar */}
        <Sidebar />

        {/* Main Content Area */}
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          {/* Header */}
          <Header />

          {/* Scrollable page content */}
          <div className="flex-1 overflow-y-auto bg-bg-primary">
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/process" element={<ProcessClaim />} />
                <Route path="/history" element={<History />} />
                <Route path="/claims/:id" element={<ClaimDetail />} />
                <Route path="/settings" element={<Settings />} />
                {/* Fallback route */}
                <Route path="*" element={<Dashboard />} />
              </Routes>
            </Suspense>
          </div>
        </div>
      </div>
      
      {/* Toast Notification Container */}
      <Toaster
        position="top-right"
        toastOptions={{
          className: 'bg-bg-elevated text-text-primary border border-border-default font-sans text-sm',
          duration: 4000,
        }}
      />
    </BrowserRouter>
  );
}

export default App;
