import * as React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

// Mock historical confidence data for last 7 days
const mockHistoryData = [
  { day: "Mon", confidence: 0.81 },
  { day: "Tue", confidence: 0.84 },
  { day: "Wed", confidence: 0.82 },
  { day: "Thu", confidence: 0.86 },
  { day: "Fri", confidence: 0.83 },
  { day: "Sat", confidence: 0.88 },
  { day: "Sun", confidence: 0.87 },
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-bg-elevated border border-border-strong rounded-lg p-3 shadow-lg font-sans text-xs">
        <p className="text-text-secondary font-mono font-medium mb-1">{label}</p>
        <p className="text-text-primary font-semibold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-accent-primary" />
          Avg Confidence: <span className="font-mono text-accent-primary">{(payload[0].value * 100).toFixed(1)}%</span>
        </p>
      </div>
    );
  }
  return null;
};

function AccuracyChart() {
  return (
    <div className="bg-bg-secondary border border-border-default rounded-xl p-6 shadow-sm flex flex-col h-[380px]">
      <div className="mb-4 space-y-1">
        <h3 className="text-sm font-sans font-semibold text-text-primary">
          Coding Engine Accuracy
        </h3>
        <p className="text-xs text-text-secondary">
          7-day running average of ICD-10 recommendation confidence scores
        </p>
      </div>

      <div className="flex-1 w-full min-h-0 text-[10px] font-mono">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={mockHistoryData}
            margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorConfidence" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4F8EF7" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#4F8EF7" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-subtle)"
              vertical={false}
            />

            <XAxis
              dataKey="day"
              stroke="var(--text-tertiary)"
              tickLine={false}
              axisLine={false}
              dy={10}
            />

            <YAxis
              domain={[0.0, 1.0]}
              tickCount={6}
              stroke="var(--text-tertiary)"
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
              dx={-5}
            />

            <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }} />

            <Area
              type="monotone"
              dataKey="confidence"
              stroke="#4F8EF7"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#colorConfidence)"
              activeDot={{
                r: 4,
                stroke: "#0A0B0E",
                strokeWidth: 2,
                fill: "#4F8EF7",
              }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default React.memo(AccuracyChart);
