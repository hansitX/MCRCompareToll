import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useMcrFiles } from "@/hooks/use-mcr-files";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import { 
  Zap, 
  Clock, 
  Gavel, 
  TrendingUp, 
  Check, 
  Download, 
  Eye,
  Shuffle,
  Settings
} from "lucide-react";
import type { McrFile } from "@shared/schema";

interface OptimizationOptions {
  minimizeTime: boolean;
  reduceToolChanges: boolean;
  optimizePaths: boolean;
  improveMaterialUsage: boolean;
  machineType: string;
  material: string;
  maxSpindleSpeed: number;
  maxFeedRate: number;
  safetyFactor: 'conservative' | 'standard' | 'aggressive';
}

interface OptimizationResult {
  optimizedContent: string;
  improvements: {
    type: string;
    description: string;
    timeSaving: number;
  }[];
  metrics: {
    originalRuntime: number;
    optimizedRuntime: number;
    timeSaved: number;
    efficiencyGain: number;
  };
}

export default function Optimization() {
  const { toast } = useToast();
  const { data: files = [] } = useMcrFiles();
  
  const [selectedFileId, setSelectedFileId] = useState<string>("");
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [options, setOptions] = useState<OptimizationOptions>({
    minimizeTime: true,
    reduceToolChanges: true,
    optimizePaths: true,
    improveMaterialUsage: false,
    machineType: 'CNC Mill',
    material: 'Aluminum',
    maxSpindleSpeed: 2000,
    maxFeedRate: 500,
    safetyFactor: 'standard'
  });

  const { data: selectedFile } = useQuery<McrFile>({
    queryKey: ["/api/mcr-files", selectedFileId],
    enabled: !!selectedFileId,
  });

  const optimizeMutation = useMutation({
    mutationFn: async (data: { fileId: string; options: OptimizationOptions }) => {
      const response = await apiRequest("POST", `/api/mcr-files/${data.fileId}/optimize`, data.options);
      return response.json();
    },
    onSuccess: (data: OptimizationResult) => {
      setOptimizationResult(data);
      toast({
        title: "Optimization completed",
        description: `Saved ${data.metrics.timeSaved} minutes processing time.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Optimization failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleStartOptimization = () => {
    if (!selectedFileId) {
      toast({
        title: "Selection required",
        description: "Please select a file to optimize.",
        variant: "destructive",
      });
      return;
    }

    optimizeMutation.mutate({ fileId: selectedFileId, options });
  };

  const updateOption = (key: keyof OptimizationOptions, value: any) => {
    setOptions(prev => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6" data-testid="optimization-page">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Optimization Settings */}
        <div className="lg:col-span-2 space-y-6">
          <Card data-testid="optimization-settings-card">
            <CardHeader>
              <CardTitle>MCR Optimization Engine</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* File Selection */}
              <div>
                <Label className="text-sm font-medium mb-2">Select MCR File for Optimization</Label>
                <Select value={selectedFileId} onValueChange={setSelectedFileId}>
                  <SelectTrigger data-testid="select-file">
                    <SelectValue placeholder="Choose file..." />
                  </SelectTrigger>
                  <SelectContent>
                    {files.map((file) => (
                      <SelectItem key={file.id} value={file.id}>
                        {file.filename}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Optimization Parameters */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <Label className="text-sm font-medium mb-2">Optimization Goals</Label>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="minimize-time"
                        checked={options.minimizeTime}
                        onCheckedChange={(checked) => updateOption('minimizeTime', checked)}
                        data-testid="checkbox-minimize-time"
                      />
                      <Label htmlFor="minimize-time" className="text-sm">
                        Minimize processing time
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="reduce-tool-changes"
                        checked={options.reduceToolChanges}
                        onCheckedChange={(checked) => updateOption('reduceToolChanges', checked)}
                        data-testid="checkbox-reduce-tool-changes"
                      />
                      <Label htmlFor="reduce-tool-changes" className="text-sm">
                        Reduce tool changes
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="optimize-paths"
                        checked={options.optimizePaths}
                        onCheckedChange={(checked) => updateOption('optimizePaths', checked)}
                        data-testid="checkbox-optimize-paths"
                      />
                      <Label htmlFor="optimize-paths" className="text-sm">
                        Improve path efficiency
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox 
                        id="improve-material"
                        checked={options.improveMaterialUsage}
                        onCheckedChange={(checked) => updateOption('improveMaterialUsage', checked)}
                        data-testid="checkbox-improve-material"
                      />
                      <Label htmlFor="improve-material" className="text-sm">
                        Optimize material usage
                      </Label>
                    </div>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium mb-2">Machine Type</Label>
                  <Select value={options.machineType} onValueChange={(value) => updateOption('machineType', value)}>
                    <SelectTrigger className="mb-4" data-testid="select-machine-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CNC Mill">CNC Mill</SelectItem>
                      <SelectItem value="CNC Lathe">CNC Lathe</SelectItem>
                      <SelectItem value="Drilling Machine">Drilling Machine</SelectItem>
                      <SelectItem value="Multi-axis CNC">Multi-axis CNC</SelectItem>
                    </SelectContent>
                  </Select>
                  
                  <Label className="text-sm font-medium mb-2">Material</Label>
                  <Select value={options.material} onValueChange={(value) => updateOption('material', value)}>
                    <SelectTrigger data-testid="select-material">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Aluminum">Aluminum</SelectItem>
                      <SelectItem value="Steel">Steel</SelectItem>
                      <SelectItem value="Stainless Steel">Stainless Steel</SelectItem>
                      <SelectItem value="Plastic">Plastic</SelectItem>
                      <SelectItem value="Titanium">Titanium</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Advanced Settings */}
              <div className="border-t border-border pt-6">
                <h4 className="text-sm font-medium mb-4">Advanced Parameters</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-sm text-muted-foreground mb-1">Max Spindle Speed (RPM)</Label>
                    <Input 
                      type="number" 
                      value={options.maxSpindleSpeed}
                      onChange={(e) => updateOption('maxSpindleSpeed', parseInt(e.target.value))}
                      data-testid="input-max-spindle-speed"
                    />
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground mb-1">Max Feed Rate (mm/min)</Label>
                    <Input 
                      type="number" 
                      value={options.maxFeedRate}
                      onChange={(e) => updateOption('maxFeedRate', parseInt(e.target.value))}
                      data-testid="input-max-feed-rate"
                    />
                  </div>
                  <div>
                    <Label className="text-sm text-muted-foreground mb-1">Safety Factor</Label>
                    <Select 
                      value={options.safetyFactor} 
                      onValueChange={(value: any) => updateOption('safetyFactor', value)}
                    >
                      <SelectTrigger data-testid="select-safety-factor">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="conservative">Conservative</SelectItem>
                        <SelectItem value="standard">Standard</SelectItem>
                        <SelectItem value="aggressive">Aggressive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <Button 
                className="w-full"
                onClick={handleStartOptimization}
                disabled={!selectedFileId || optimizeMutation.isPending}
                data-testid="button-start-optimization"
              >
                <Zap className="w-5 h-5 mr-2" />
                {optimizeMutation.isPending ? "Optimizing..." : "Start Optimization"}
              </Button>
            </CardContent>
          </Card>

          {/* Optimization Results */}
          {optimizationResult && (
            <Card data-testid="optimization-results-card">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Optimization Results</CardTitle>
                  <Badge className="bg-emerald-500/10 text-emerald-500">
                    <Check className="w-4 h-4 mr-2" />
                    Completed
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Performance Improvements */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="p-4" data-testid="metric-time-saved">
                    <div className="flex items-center space-x-2 mb-2">
                      <Clock className="w-4 h-4 text-emerald-500" />
                      <span className="text-sm font-medium">Time Saved</span>
                    </div>
                    <p className="text-2xl font-bold text-emerald-500">
                      {optimizationResult.metrics.timeSaved.toFixed(1)} min
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {((optimizationResult.metrics.timeSaved / optimizationResult.metrics.originalRuntime) * 100).toFixed(1)}% improvement
                    </p>
                  </Card>
                  <Card className="p-4" data-testid="metric-tool-changes">
                    <div className="flex items-center space-x-2 mb-2">
                      <Gavel className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-medium">Gavel Changes</span>
                    </div>
                    <p className="text-2xl font-bold text-blue-500">
                      -{optimizationResult.improvements.find(i => i.type === 'tool_change_optimization')?.timeSaving || 0}
                    </p>
                    <p className="text-xs text-muted-foreground">Reduced</p>
                  </Card>
                  <Card className="p-4" data-testid="metric-efficiency">
                    <div className="flex items-center space-x-2 mb-2">
                      <TrendingUp className="w-4 h-4 text-amber-500" />
                      <span className="text-sm font-medium">Efficiency</span>
                    </div>
                    <p className="text-2xl font-bold text-amber-500">
                      {optimizationResult.metrics.efficiencyGain.toFixed(1)}%
                    </p>
                    <p className="text-xs text-muted-foreground">Increase</p>
                  </Card>
                </div>

                {/* Applied Optimizations */}
                <div>
                  <h4 className="text-sm font-medium mb-4">Applied Optimizations</h4>
                  <div className="space-y-3">
                    {optimizationResult.improvements.map((improvement, index) => (
                      <div 
                        key={index} 
                        className="flex items-center space-x-3 p-3 bg-background rounded-lg border border-border"
                        data-testid={`improvement-${index}`}
                      >
                        <div className="w-8 h-8 bg-emerald-500/10 rounded-lg flex items-center justify-center">
                          {improvement.type === 'path_optimization' && <Shuffle className="w-4 h-4 text-emerald-500" />}
                          {improvement.type === 'speed_feed_optimization' && <Settings className="w-4 h-4 text-blue-500" />}
                          {improvement.type === 'tool_change_optimization' && <Gavel className="w-4 h-4 text-amber-500" />}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{improvement.description}</p>
                        </div>
                        <span className="text-sm text-emerald-500 font-medium">
                          -{improvement.timeSaving.toFixed(1)} min
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex space-x-3">
                  <Button className="flex-1" data-testid="button-download-optimized">
                    <Download className="w-4 h-4 mr-2" />
                    Download Optimized MCR
                  </Button>
                  <Button variant="outline" data-testid="button-preview-changes">
                    <Eye className="w-4 h-4 mr-2" />
                    Preview Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Optimization Sidebar */}
        <div className="space-y-6">
          {/* Process Status */}
          <Card data-testid="process-status-card">
            <CardHeader>
              <CardTitle>Process Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-emerald-500/10 rounded-full flex items-center justify-center">
                  <Check className="w-4 h-4 text-emerald-500" />
                </div>
                <div>
                  <p className="text-sm font-medium">File Analysis</p>
                  <p className="text-xs text-muted-foreground">Ready for optimization</p>
                </div>
              </div>
              {optimizationResult && (
                <>
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-emerald-500/10 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Pattern Detection</p>
                      <p className="text-xs text-muted-foreground">
                        Found {optimizationResult.improvements.length} patterns
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-emerald-500/10 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Optimization</p>
                      <p className="text-xs text-muted-foreground">
                        Applied {optimizationResult.improvements.length} improvements
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-emerald-500/10 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">Validation</p>
                      <p className="text-xs text-muted-foreground">All checks passed</p>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Recent Optimizations */}
          <Card data-testid="recent-optimizations-card">
            <CardHeader>
              <CardTitle>Recent Optimizations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="p-3 bg-background rounded-lg border border-border">
                <p className="text-sm font-medium">drill_pattern_v3.mcr</p>
                <p className="text-xs text-muted-foreground">Saved 15.2 minutes</p>
                <p className="text-xs text-muted-foreground">2 hours ago</p>
              </div>
              <div className="p-3 bg-background rounded-lg border border-border">
                <p className="text-sm font-medium">milling_complex.mcr</p>
                <p className="text-xs text-muted-foreground">Saved 8.7 minutes</p>
                <p className="text-xs text-muted-foreground">1 day ago</p>
              </div>
              <div className="p-3 bg-background rounded-lg border border-border">
                <p className="text-sm font-medium">cutting_operations.mcr</p>
                <p className="text-xs text-muted-foreground">Saved 22.1 minutes</p>
                <p className="text-xs text-muted-foreground">3 days ago</p>
              </div>
            </CardContent>
          </Card>

          {/* Statistics */}
          <Card data-testid="optimization-stats-card">
            <CardHeader>
              <CardTitle>Optimization Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-muted-foreground">Success Rate</span>
                  <span className="text-sm font-medium">96%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-emerald-500 h-2 rounded-full" style={{ width: '96%' }}></div>
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Avg. Time Saved</span>
                  <span className="text-sm font-medium">14.3 min</span>
                </div>
              </div>
              <div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Total Files</span>
                  <span className="text-sm font-medium">247</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
