import { Plus, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

const pageTitles: Record<string, { title: string; description: string }> = {
  "/": {
    title: "Manufacturing Control Resource Dashboard",
    description: "Analyze, optimize, and generate MCR files for manufacturing processes"
  },
  "/upload": {
    title: "File Upload",
    description: "Upload MCR files for analysis and optimization"
  },
  "/analysis": {
    title: "MCR Analysis",
    description: "View detailed analysis results and detected patterns"
  },
  "/comparison": {
    title: "File Comparison",
    description: "Compare different versions of MCR files"
  },
  "/optimization": {
    title: "Optimization Engine",
    description: "Optimize MCR files for better performance"
  },
  "/projects": {
    title: "Project Management",
    description: "Organize and manage your MCR analysis projects"
  }
};

export default function Header() {
  const [location] = useLocation();
  const pageInfo = pageTitles[location] || pageTitles["/"];

  return (
    <header className="bg-card border-b border-border px-6 py-4" data-testid="header">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-foreground" data-testid="page-title">
            {pageInfo.title}
          </h2>
          <p className="text-sm text-muted-foreground" data-testid="page-description">
            {pageInfo.description}
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <Button 
            className="flex items-center space-x-2" 
            data-testid="button-new-analysis"
          >
            <Plus className="w-4 h-4" />
            <span>New Analysis</span>
          </Button>
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-muted-foreground hover:text-foreground"
            data-testid="button-notifications"
          >
            <Bell className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </header>
  );
}
