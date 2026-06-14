import * as React from "react";
import { NavLink } from "react-router-dom";
import { useClaimStore } from "../../store/claimStore";
import { useSystemHealth } from "../../hooks/useSystemHealth";
import { cn } from "../../utils/cn";
import {
  LayoutDashboard,
  Cpu,
  History,
  Settings as SettingsIcon,
  Activity,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export default function Sidebar() {
  const isMobileMenuOpen = useClaimStore((state) => state.isMobileMenuOpen);
  const setMobileMenuOpen = useClaimStore((state) => state.setMobileMenuOpen);
  const { healthData } = useSystemHealth();

  const navItems = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/history", label: "History", icon: History },
    { to: "/process", label: "Process Claim", icon: Cpu },
    { to: "/settings", label: "Settings", icon: SettingsIcon },
  ];

  // Helper to render health dot
  const renderHealthDot = (status: "healthy" | "unhealthy" | undefined) => {
    const isHealthy = status === "healthy";
    return (
      <div className="relative flex h-2 w-2">
        {isHealthy ? (
          <>
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
          </>
        ) : (
          <span className="relative inline-flex rounded-full h-2 w-2 bg-danger"></span>
        )}
      </div>
    );
  };

  const getSystemLabel = (status: "healthy" | "unhealthy" | undefined) => {
    return status === "healthy" ? "Online" : "Offline";
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-bg-secondary text-text-primary">
      {/* Logo Area */}
      <div className="px-6 py-6 border-b border-border-subtle flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl text-accent-primary tracking-tight leading-none">
            ClaimIQ
          </h2>
          <p className="text-[10px] uppercase tracking-wider text-text-secondary mt-1 font-sans font-medium">
            ICD-10 Intelligence
          </p>
        </div>
        {/* Mobile Close Button */}
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden text-text-secondary hover:text-text-primary p-1 rounded-md hover:bg-bg-tertiary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans font-medium transition-all group border-l-[3px] border-transparent outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary",
                  isActive
                    ? "bg-accent-subtle text-accent-primary border-accent-primary"
                    : "text-text-secondary hover:text-text-primary hover:bg-bg-tertiary"
                )
              }
            >
              <Icon className="w-4 h-4 transition-colors group-hover:text-accent-primary" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* System Status Indicators */}
      <div className="p-4 border-t border-border-subtle bg-bg-primary/40 select-none">
        <div className="flex items-center gap-2 text-xs font-mono font-semibold text-text-secondary mb-3">
          <Activity className="w-3.5 h-3.5 text-accent-primary animate-pulse-slow" />
          <span className="uppercase tracking-wider">SYSTEM STATUS</span>
        </div>
        <div className="space-y-2">
          {/* Pinecone Health */}
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-text-secondary">Pinecone</span>
            <div className="flex items-center gap-1.5">
              {renderHealthDot(healthData?.services.pinecone.status)}
              <span className="text-[11px] text-text-secondary">
                {getSystemLabel(healthData?.services.pinecone.status)}
              </span>
            </div>
          </div>
          {/* Groq Health */}
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-text-secondary">Groq API</span>
            <div className="flex items-center gap-1.5">
              {renderHealthDot(healthData?.services.groq.status)}
              <span className="text-[11px] text-text-secondary">
                {getSystemLabel(healthData?.services.groq.status)}
              </span>
            </div>
          </div>
          {/* Kafka Health */}
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-text-secondary">Kafka Broker</span>
            <div className="flex items-center gap-1.5">
              {renderHealthDot(healthData?.services.kafka.status)}
              <span className="text-[11px] text-text-secondary">
                {getSystemLabel(healthData?.services.kafka.status)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-[240px] flex-col border-r border-border-default h-screen sticky top-0 shrink-0">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer (Bottom Sheet) */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end">
            {/* Backdrop overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            />

            {/* Bottom Sheet Content */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 220 }}
              className="relative w-full max-h-[85vh] bg-bg-secondary border-t border-border-default rounded-t-2xl overflow-hidden z-10 flex flex-col shadow-[0_-10px_30px_rgba(0,0,0,0.5)]"
            >
              {/* Drag handle decoration */}
              <div className="w-12 h-1 bg-border-strong rounded-full mx-auto my-2 shrink-0" />
              <div className="flex-1 overflow-y-auto">
                <SidebarContent />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
