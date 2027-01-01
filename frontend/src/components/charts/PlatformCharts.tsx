"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PALETTE = ["#ea580c", "#fb923c", "#52525b", "#f59e0b", "#9ca3af", "#c2410c"];

const TOOLTIP_STYLE = {
  backgroundColor: "var(--card)",
  borderColor: "var(--border-strong)",
  borderRadius: "12px",
  fontSize: "12px",
  boxShadow: "var(--shadow-md)",
  color: "var(--foreground)",
};

export interface TopicRadarDatum {
  topic: string;
  user: number;
  benchmark: number;
}

export function TopicRadarChart({ data }: { data: TopicRadarDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-[var(--muted-foreground)]">
        Sync at least one DSA platform to view topic proficiency.
      </div>
    );
  }

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="var(--border-strong)" />
          <PolarAngleAxis
            dataKey="topic"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Radar
            name="Target Benchmark"
            dataKey="benchmark"
            stroke="#71717a"
            fill="#71717a"
            fillOpacity={0.12}
            isAnimationActive
            animationDuration={700}
          />
          <Radar
            name="Your Proficiency"
            dataKey="user"
            stroke="var(--primary)"
            fill="var(--primary)"
            fillOpacity={0.3}
            isAnimationActive
            animationDuration={850}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface RatingTrendDatum {
  label: string;
  rating: number;
}

export function RatingTrendChart({
  data,
  color = "var(--primary)",
}: {
  data: RatingTrendDatum[];
  color?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[var(--muted-foreground)]">
        No rating history recorded yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            stroke="var(--border)"
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            stroke="var(--border)"
            domain={["auto", "auto"]}
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Line
            type="monotone"
            dataKey="rating"
            stroke={color}
            strokeWidth={2.5}
            dot={{ r: 3.5, fill: color }}
            activeDot={{ r: 6 }}
            isAnimationActive
            animationDuration={750}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface BarDatum {
  label: string;
  value: number;
}

export function DifficultyBarChart({
  data,
  color = "var(--primary)",
}: {
  data: BarDatum[];
  color?: string;
}) {
  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[var(--muted-foreground)]">
        No data recorded yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            stroke="var(--border)"
          />
          <YAxis
            tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
            stroke="var(--border)"
          />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar
            dataKey="value"
            fill={color}
            radius={[6, 6, 0, 0]}
            isAnimationActive
            animationDuration={750}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface LanguageDatum {
  name: string;
  value: number;
}

export function LanguageDonutChart({ data }: { data: LanguageDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[var(--muted-foreground)]">
        No language breakdown synced yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={84}
            paddingAngle={3}
            isAnimationActive
            animationDuration={750}
          >
            {data.map((entry, idx) => (
              <Cell key={entry.name} fill={PALETTE[idx % PALETTE.length]} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
