import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";

const mockData = [
  { date: "Mon", filesProcessed: 12, patternsFound: 8, optimizations: 5 },
  { date: "Tue", filesProcessed: 19, patternsFound: 15, optimizations: 9 },
  { date: "Wed", filesProcessed: 8, patternsFound: 6, optimizations: 3 },
  { date: "Thu", filesProcessed: 15, patternsFound: 12, optimizations: 8 },
  { date: "Fri", filesProcessed: 22, patternsFound: 18, optimizations: 12 },
  { date: "Sat", filesProcessed: 7, patternsFound: 5, optimizations: 2 },
  { date: "Sun", filesProcessed: 4, patternsFound: 3, optimizations: 1 },
];

export default function AnalysisChart() {
  return (
    <div className="h-64" data-testid="analysis-chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={mockData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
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
