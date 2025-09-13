import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface TimeseriesData {
  date: string;
  filesProcessed: number;
  patternsFound: number;
  optimizations: number;
}

interface AnalysisChartProps {
  timeRange?: string;
}

function formatChartData(data: TimeseriesData[]) {
  return data.map(item => {
    const date = new Date(item.date);
    const shortDate = date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
    
    return {
      date: shortDate,
      filesProcessed: item.filesProcessed,
      patternsFound: item.patternsFound,
      optimizations: item.optimizations,
    };
  });
}

export default function AnalysisChart({ timeRange = "7d" }: AnalysisChartProps) {
  const { data, isLoading, error } = useQuery<TimeseriesData[]>({
    queryKey: ["/api/analytics/timeseries", timeRange],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/timeseries?range=${timeRange}`);
      if (!response.ok) {
        throw new Error("Failed to fetch timeseries data");
      }
      return response.json();
    },
  });

  if (isLoading) {
    return (
      <div className="h-64 space-y-2" data-testid="analysis-chart-loading">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-64 flex items-center justify-center text-muted-foreground" data-testid="analysis-chart-error">
        <p>Failed to load analytics data. Please try again later.</p>
      </div>
    );
  }

  const chartData = data ? formatChartData(data) : [];
  return (
    <div className="h-64" data-testid="analysis-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(215 28% 17%)" />
          <XAxis 
            dataKey="date" 
            stroke="hsl(217 10% 65%)" 
            fontSize={12}
          />
          <YAxis 
            stroke="hsl(217 10% 65%)" 
            fontSize={12}
          />
          <Tooltip 
            contentStyle={{
              backgroundColor: "hsl(220 13% 9%)",
              border: "1px solid hsl(215 28% 17%)",
              borderRadius: "6px",
              color: "hsl(210 40% 98%)"
            }}
          />
          <Legend />
          <Bar 
            dataKey="filesProcessed" 
            fill="hsl(217 91% 60%)" 
            name="Files Processed"
            radius={[2, 2, 0, 0]}
          />
          <Bar 
            dataKey="patternsFound" 
            fill="hsl(42.0290 92.8251% 56.2745%)" 
            name="Patterns Found"
            radius={[2, 2, 0, 0]}
          />
          <Bar 
            dataKey="optimizations" 
            fill="hsl(147.1429 78.5047% 41.9608%)" 
            name="Optimizations"
            radius={[2, 2, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
