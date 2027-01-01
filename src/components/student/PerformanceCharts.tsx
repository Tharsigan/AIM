"use client";

import React from "react";
import { useTheme } from "next-themes";
import { useI18n } from "@/i18n/provider";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

function useChartTheme() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return {
    isDark,
    gridColor: isDark ? "#293140" : "#e2e8f0",
    tickColor: isDark ? "#A1AAB8" : "#64748b",
    tooltipStyle: {
      borderRadius: "10px",
      border: isDark ? "1px solid #293140" : "1px solid #e2e8f0",
      backgroundColor: isDark ? "#171B24" : "#ffffff",
      color: isDark ? "#F1F5F9" : "#0B1F3A",
      fontSize: "12px",
    },
    areaStroke: isDark ? "#5C91D4" : "#0B1F3A",
    monthlyFill: isDark ? "#5C91D4" : "#1B3F70",
    subjectFill: isDark ? "#3570BD" : "#3570BD",
  };
}

export function WeeklyPerformanceChart({
  data,
}: {
  data: { day: string; score: number; quizzes: number }[];
}) {
  const t = useChartTheme();
  const { dict } = useI18n();
  return (
    <div className="h-56 sm:h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="navyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={t.areaStroke} stopOpacity={0.3} />
              <stop offset="95%" stopColor={t.areaStroke} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} />
          <XAxis dataKey="day" tick={{ fontSize: 12, fill: t.tickColor }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: t.tickColor }} />
          <Tooltip contentStyle={t.tooltipStyle} />
          <Area
            type="monotone"
            dataKey="score"
            name={dict.studentDashboard.chartScorePercent}
            stroke={t.areaStroke}
            strokeWidth={2.5}
            fill="url(#navyGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyPerformanceChart({
  data,
}: {
  data: { month: string; score: number; quizzes: number }[];
}) {
  const t = useChartTheme();
  const { dict } = useI18n();
  return (
    <div className="h-56 sm:h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} />
          <XAxis dataKey="month" tick={{ fontSize: 12, fill: t.tickColor }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: t.tickColor }} />
          <Tooltip contentStyle={t.tooltipStyle} />
          <Bar
            dataKey="score"
            name={dict.studentDashboard.chartAvgScorePercent}
            fill={t.monthlyFill}
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubjectComparisonChart({
  data,
}: {
  data: { name: string; averageScore: number; attempted: number }[];
}) {
  const t = useChartTheme();
  const { dict } = useI18n();
  return (
    <div className="h-56 sm:h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={t.gridColor} />
          <XAxis dataKey="name" tick={{ fontSize: 12, fill: t.tickColor }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: t.tickColor }} />
          <Tooltip contentStyle={t.tooltipStyle} />
          <Bar
            dataKey="averageScore"
            name={dict.studentDashboard.chartAverageScorePercent}
            fill={t.subjectFill}
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
