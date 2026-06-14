import * as React from "react";
import { useLocation } from "react-router-dom";
import { Menu, Cpu, LayoutDashboard, History, Settings } from "lucide-react";
import { useClaimStore } from "../../store/claimStore";

export default function Header() {
  const setMobileMenuOpen = useClaimStore((state) => state.setMobileMenuOpen);
  const location = useLocation();

  // Map route paths to page titles
  const getPageInfo = (path: string) => {
    switch (path) {
      case "/":
        return { title: "Dashboard", subtitle: "Diagnostic coding analytics & throughput metrics", icon: LayoutDashboard };
      case "/process":
        return { title: "Process Claim", subtitle: "AI-powered ICD-10 coding suggestions & retrieval", icon: Cpu };
      case "/history":
        return { title: "Claim History", subtitle: "Audited patient claims and system suggestions", icon: History };
      case "/settings":
        return { title: "System Settings", subtitle: "Configuration defaults, API endpoints, and safety thresholds", icon: Settings };
      default:
        if (path.startsWith("/claims/")) {
          return { title: "Claim Investigation", subtitle: "Factual verification & guideline retrieval trace", icon: Cpu };
        }
        return { title: "ClaimIQ", subtitle: "ICD-10 Intelligence Platform", icon: Cpu };
    }
  };

  const pageInfo = getPageInfo(location.pathname);
  const PageIcon = pageInfo.icon;

  return (
    <header className="h-16 border-b border-border-default bg-bg-secondary/40 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-40">
      <div className="flex items-center gap-4">
        {/* Mobile Hamburger menu */}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden text-text-secondary hover:text-text-primary p-1.5 rounded-lg hover:bg-bg-tertiary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg-secondary"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Title area */}
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-bg-tertiary border border-border-subtle rounded-lg text-accent-primary hidden sm:block">
            <PageIcon className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-sm font-sans font-semibold text-text-primary leading-tight">
              {pageInfo.title}
            </h1>
            <p className="text-[10px] text-text-secondary leading-none mt-0.5 hidden md:block">
              {pageInfo.subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Quick context info */}
      <div className="flex items-center gap-4 text-xs font-mono font-semibold text-text-tertiary select-none">
        <span className="hidden sm:inline border border-border-subtle px-2 py-0.5 rounded bg-bg-primary/20">
          PROD MODE
        </span>
        <span className="text-accent-primary">v1.0.0</span>
      </div>
    </header>
  );
}
