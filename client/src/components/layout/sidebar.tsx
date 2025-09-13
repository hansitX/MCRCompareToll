import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  Upload, 
  Search, 
  GitCompare, 
  Zap, 
  Folder,
  FolderOpen,
  Cpu,
  User,
  Settings
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProjects } from "@/hooks/use-projects";

export default function Sidebar() {
  const [location] = useLocation();
  const { data: projects = [] } = useProjects();

  const navigation = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard },
    { name: "File Upload", href: "/upload", icon: Upload },
    { name: "Analysis", href: "/analysis", icon: Search },
    { name: "Comparison", href: "/comparison", icon: GitCompare },
    { name: "Optimization", href: "/optimization", icon: Zap },
    { name: "Projects", href: "/projects", icon: Folder },
  ];

  const recentProjects = projects.slice(0, 3);

  return (
    <div className="w-64 bg-card border-r border-border flex flex-col" data-testid="sidebar">
      {/* Logo and Header */}
      <div className="p-6 border-b border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Cpu className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground">MCR Analyzer</h1>
            <p className="text-xs text-muted-foreground">v2.0.0</p>
          </div>
        </div>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 p-4 space-y-2">
        <div className="space-y-1">
          {navigation.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            
            return (
              <Link key={item.name} href={item.href}>
                <Button
                  variant={isActive ? "default" : "ghost"}
                  className={cn(
                    "w-full justify-start",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                  data-testid={`nav-${item.name.toLowerCase().replace(' ', '-')}`}
                >
                  <Icon className="w-4 h-4 mr-3" />
                  {item.name}
                </Button>
              </Link>
            );
          })}
        </div>

        <div className="pt-4 border-t border-border">
          <p className="px-3 text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
            Recent Projects
          </p>
          <div className="space-y-1">
            {recentProjects.map((project) => (
              <Button
                key={project.id}
                variant="ghost"
                className="w-full justify-start text-muted-foreground hover:text-foreground hover:bg-muted"
                data-testid={`recent-project-${project.id}`}
              >
                <FolderOpen className="w-4 h-4 mr-3" />
                <span className="truncate">{project.name}</span>
              </Button>
            ))}
          </div>
        </div>
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-secondary rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-secondary-foreground" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">Demo User</p>
            <p className="text-xs text-muted-foreground truncate">Engineer</p>
          </div>
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
            <Settings className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
