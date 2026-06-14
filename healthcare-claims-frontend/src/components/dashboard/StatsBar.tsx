import * as React from "react";
import { motion } from "framer-motion";
import { FileText, Award, AlertCircle, Clock } from "lucide-react";
import { useClaimStore } from "../../store/claimStore";
import { cn } from "../../utils/cn";

interface StatCardProps {
  title: string;
  value: string;
  trend: {
    value: string;
    isPositive: boolean;
    label: string;
  };
  icon: React.ComponentType<{ className?: string }>;
  index: number;
}

function StatCard({ title, value, trend, icon: Icon, index }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut", delay: index * 0.08 }}
      whileHover={{ y: -2, transition: { duration: 0.15 } }}
      className="bg-bg-secondary border border-border-default hover:border-border-strong rounded-xl p-6 shadow-sm flex flex-col justify-between gap-4 transition-colors duration-200 select-none group"
    >
      <div className="flex justify-between items-start gap-4">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
          {title}
        </span>
        <div className="p-2 bg-bg-tertiary border border-border-subtle rounded-lg text-text-secondary group-hover:text-accent-primary transition-colors duration-200">
          <Icon className="w-4 h-4" />
        </div>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-3xl font-display font-bold text-text-primary tracking-tight">
          {value}
        </h3>
        
        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={cn(
              "font-mono font-semibold",
              trend.isPositive ? "text-success" : "text-danger"
            )}
          >
            {trend.isPositive ? "↑" : "↓"} {trend.value}
          </span>
          <span className="text-text-tertiary font-sans">{trend.label}</span>
        </div>
      </div>
    </motion.div>
  );
}

function StatsBar() {
  const claimHistory = useClaimStore((state) => state.claimHistory);

  // Derive metrics using baseline statistics + user-processed local history
  const totalClaims = 1428 + claimHistory.length;

  const historyConfSum = claimHistory.reduce((sum, c) => sum + c.confidence_score, 0);
  const avgConfidence =
    claimHistory.length > 0
      ? (0.845 * 1428 + historyConfSum) / totalClaims
      : 0.845;

  const historyReviews = claimHistory.filter((c) => c.human_review_required).length;
  const reviewRate =
    claimHistory.length > 0
      ? (0.182 * 1428 + historyReviews) / totalClaims
      : 0.182;

  // Render stats configurations
  const stats = [
    {
      title: "Total Claims Processed",
      value: totalClaims.toLocaleString(),
      trend: {
        value: "+12.4%",
        isPositive: true,
        label: "vs last week",
      },
      icon: FileText,
    },
    {
      title: "Average Confidence Score",
      value: `${(avgConfidence * 100).toFixed(1)}%`,
      trend: {
        value: "+1.8%",
        isPositive: true,
        label: "vs last week",
      },
      icon: Award,
    },
    {
      title: "Human Review Rate",
      value: `${(reviewRate * 100).toFixed(1)}%`,
      trend: {
        value: "-2.3%",
        // Lower review rate is positive
        isPositive: true,
        label: "fewer overrides needed",
      },
      icon: AlertCircle,
    },
    {
      title: "Avg Response Time",
      value: "2.4s",
      trend: {
        value: "-0.3s",
        isPositive: true,
        label: "faster LLM queries",
      },
      icon: Clock,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((stat, index) => (
        <StatCard
          key={stat.title}
          title={stat.title}
          value={stat.value}
          trend={stat.trend}
          icon={stat.icon}
          index={index}
        />
      ))}
    </div>
  );
}

export default React.memo(StatsBar);
