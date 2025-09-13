import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useState } from "react";
import { 
  FileText, 
  Zap, 
  Folder, 
  Clock,
  FilePlus,
  Check,
  GitCompare,
  Upload,
  Search,
  Download,
  AlertTriangle,
  BarChart3
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api";
import AnalysisChart from "@/components/charts/analysis-chart";

interface Analytics {
  totalFiles: number;
  totalPatterns: number;
  activeProjects: number;
  totalTimeSaved: number;
  operationMix: {
    drilling: number;
    milling: number;
    cutting: number;
    other: number;
  };
  validationPassRate: number;
  avgEstimatedRuntime: number;
  topPatternImpacts: Array<{
    type: string;
    count: number;
    avgTimeSaving: number;
  }>;
}

interface SystemLog {
  id: string;
  action: string;
  resource: string;
  details: any;
  createdAt: string;
}

export default function Dashboard() {
  const [timeRange, setTimeRange] = useState("7d");
  
  const { data: analytics, isLoading: analyticsLoading } = useQuery<Analytics>({
    queryKey: ["/api/analytics"],
  });

  const { data: logs = [], isLoading: logsLoading } = useQuery<SystemLog[]>({
    queryKey: ["/api/system-logs"],
  });

  const quickActions = [
    {
      title: "Upload MCR Files",
      description: "Start new analysis",
      icon: Upload,
      bgColor: "bg-primary/10",
      iconColor: "text-primary",
      href: "/upload"
    },
    {
      title: "Pattern Detection",
      description: "Find optimizations",
      icon: Search,
      bgColor: "bg-amber-500/10",
      iconColor: "text-amber-500",
      href: "/analysis"
    },
    {
      title: "Compare Files",
      description: "Analyze differences",
      icon: GitCompare,
      bgColor: "bg-emerald-500/10",
      iconColor: "text-emerald-500",
      href: "/comparison"
    },
    {
      title: "Generate MCR",
      description: "Create optimized files",
      icon: Download,
      bgColor: "bg-blue-500/10",
      iconColor: "text-blue-500",
      href: "/optimization"
    }
  ];

  return (
    <div className="space-y-6" data-testid="dashboard">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card data-testid="stat-total-files">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Files Analyzed</p>
                <p className="text-2xl font-bold text-foreground">
                  {analyticsLoading ? "..." : analytics?.totalFiles || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center">
                <FileText className="w-6 h-6 text-primary" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-xs text-green-500">+12.5%</span>
              <span className="text-xs text-muted-foreground ml-2">from last month</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-patterns-detected">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Patterns Detected</p>
                <p className="text-2xl font-bold text-foreground">
                  {analyticsLoading ? "..." : analytics?.totalPatterns || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-amber-500/10 rounded-lg flex items-center justify-center">
                <Zap className="w-6 h-6 text-amber-500" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-xs text-green-500">+8.2%</span>
              <span className="text-xs text-muted-foreground ml-2">optimization rate</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-active-projects">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Projects</p>
                <p className="text-2xl font-bold text-foreground">
                  {analyticsLoading ? "..." : analytics?.activeProjects || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-500/10 rounded-lg flex items-center justify-center">
                <Folder className="w-6 h-6 text-emerald-500" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-xs text-green-500">+3 new</span>
              <span className="text-xs text-muted-foreground ml-2">this week</span>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="stat-time-saved">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Processing Time Saved</p>
                <p className="text-2xl font-bold text-foreground">
                  {analyticsLoading ? "..." : `${analytics?.totalTimeSaved || 0}h`}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-500/10 rounded-lg flex items-center justify-center">
                <Clock className="w-6 h-6 text-blue-500" />
              </div>
            </div>
            <div className="mt-4 flex items-center">
              <span className="text-xs text-green-500">+15.3%</span>
              <span className="text-xs text-muted-foreground ml-2">efficiency gain</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Analysis Overview and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Analysis Chart */}
        <div className="lg:col-span-2">
          <Card data-testid="analysis-chart-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Analysis Activity</CardTitle>
                <select 
                  value={timeRange}
                  onChange={(e) => setTimeRange(e.target.value)}
                  className="bg-background border border-border rounded-md px-3 py-1 text-sm"
                  data-testid="time-range-selector"
                >
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 3 months</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <AnalysisChart timeRange={timeRange} />
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card data-testid="recent-activity-card">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {logsLoading ? (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">Loading activity...</p>
                </div>
              ) : logs.length === 0 ? (
                <div className="text-center py-4">
                  <p className="text-sm text-muted-foreground">No recent activity</p>
                </div>
              ) : (
                logs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-start space-x-3" data-testid={`activity-${log.id}`}>
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      {log.action === 'upload' && <FilePlus className="w-4 h-4 text-primary" />}
                      {log.action === 'analyze' && <Search className="w-4 h-4 text-primary" />}
                      {log.action === 'optimize' && <Check className="w-4 h-4 text-emerald-500" />}
                      {log.action === 'compare' && <GitCompare className="w-4 h-4 text-amber-500" />}
                      {log.action === 'create' && <FilePlus className="w-4 h-4 text-blue-500" />}
                      {!['upload', 'analyze', 'optimize', 'compare', 'create'].includes(log.action) && 
                        <AlertTriangle className="w-4 h-4 text-red-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {formatLogMessage(log)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatTimeAgo(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <Button variant="outline" className="w-full mt-4" data-testid="button-view-all-activity">
              View All Activity
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card data-testid="quick-actions-card">
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.title}
                  href={action.href}
                  className="flex items-center space-x-3 p-4 h-auto justify-start border border-border rounded-md hover:bg-accent hover:text-accent-foreground transition-colors"
                  data-testid={`quick-action-${action.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <div className={`w-10 h-10 ${action.bgColor} rounded-lg flex items-center justify-center`}>
                    <Icon className={`w-5 h-5 ${action.iconColor}`} />
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-medium text-foreground">{action.title}</p>
                    <p className="text-xs text-muted-foreground">{action.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function formatLogMessage(log: SystemLog): string {
  switch (log.action) {
    case 'upload':
      return `File uploaded: ${log.details?.filename || 'Unknown file'}`;
    case 'analyze':
      return `Analysis completed with ${log.details?.patternsFound || 0} patterns found`;
    case 'optimize':
      return `Optimization saved ${log.details?.timeSaved || 0} minutes`;
    case 'compare':
      return `Compared files with ${log.details?.similarity || 0}% similarity`;
    case 'create':
      return `Project created: ${log.details?.name || 'Unknown project'}`;
    default:
      return `${log.action} performed on ${log.resource}`;
  }
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));

  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)} hours ago`;
  return `${Math.floor(diffInMinutes / 1440)} days ago`;
}
