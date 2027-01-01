"use client";

import React from "react";
import { useTheme } from "next-themes";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

export function AdminAnalyticsChart({
  data,
}: {
  data: { name: string; count: number }[];
}) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <div className="h-56 sm:h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={isDark ? "#293140" : "#e2e8f0"}
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: isDark ? "#A1AAB8" : "#64748b" }}
          />
          <YAxis tick={{ fontSize: 12, fill: isDark ? "#A1AAB8" : "#64748b" }} />
          <Tooltip
            contentStyle={{
              borderRadius: "10px",
              border: isDark ? "1px solid #293140" : "1px solid #e2e8f0",
              backgroundColor: isDark ? "#171B24" : "#ffffff",
              color: isDark ? "#F1F5F9" : "#0B1F3A",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="count"
            fill={isDark ? "#5C91D4" : "#0B1F3A"}
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
