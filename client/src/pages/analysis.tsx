import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMcrFiles } from "@/hooks/use-mcr-files";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/api";
import CodePreview from "@/components/mcr/code-preview";
import { 
  Layers, 
  Clock, 
  Zap, 
  ArrowRight, 
  Settings, 
  Check, 
  Download, 
  GitCompare, 
  Share 
} from "lucide-react";
import type { McrFile, Pattern } from "@shared/schema";

export default function Analysis() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: files = [] } = useMcrFiles();
  const [selectedFileId, setSelectedFileId] = useState<string>("");

  const { data: selectedFile } = useQuery<McrFile>({
    queryKey: ["/api/mcr-files", selectedFileId],
    enabled: !!selectedFileId,
  });

  const { data: patterns = [] } = useQuery<Pattern[]>({
    queryKey: ["/api/mcr-files", selectedFileId, "patterns"],
    enabled: !!selectedFileId,
  });

  const analyzeMutation = useMutation({
    mutationFn: async (fileId: string) => {
      const response = await apiRequest("POST", `/api/mcr-files/${fileId}/analyze`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mcr-files"] });
      toast({
        title: "Analysis completed",
        description: "File analysis has been completed successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const applyPatternFix = useMutation({
    mutationFn: async (patternId: string) => {
      const response = await apiRequest("PATCH", `/api/patterns/${patternId}`, {
        applied: true
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mcr-files", selectedFileId, "patterns"] });
      toast({
        title: "Pattern fix applied",
        description: "Optimization has been applied successfully.",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-emerald-500/10 text-emerald-500"><Check className="w-3 h-3 mr-1" />Complete</Badge>;
      case 'analyzing':
        return <Badge className="bg-blue-500/10 text-blue-500">Analyzing</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="secondary">Pending</Badge>;
    }
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high':
        return 'bg-emerald-500/10 text-emerald-500';
      case 'medium':
        return 'bg-amber-500/10 text-amber-500';
      case 'low':
        return 'bg-blue-500/10 text-blue-500';
      default:
        return 'bg-gray-500/10 text-gray-500';
    }
  };

  const getPatternIcon = (type: string) => {
    switch (type) {
      case 'redundant_tool_changes':
        return <Zap className="w-4 h-4 text-emerald-500" />;
      case 'inefficient_path_sequence':
        return <ArrowRight className="w-4 h-4 text-amber-500" />;
      case 'suboptimal_speed_feeds':
        return <Settings className="w-4 h-4 text-blue-500" />;
      default:
        return <Zap className="w-4 h-4 text-primary" />;
    }
  };

  return (
    <div className="space-y-6" data-testid="analysis-page">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* File Analysis Panel */}
        <div className="lg:col-span-2 space-y-6">
          <Card data-testid="file-analysis-card">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>MCR File Analysis</CardTitle>
                <Select value={selectedFileId} onValueChange={setSelectedFileId}>
                  <SelectTrigger className="w-64" data-testid="select-file">
                    <SelectValue placeholder="Select file..." />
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
            </CardHeader>
            <CardContent className="space-y-6">
              {selectedFile ? (
                <>
                  {/* Analysis Overview */}
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="p-4">
                      <div className="flex items-center space-x-2 mb-2">
                        <Layers className="w-5 h-5 text-primary" />
                        <span className="text-sm font-medium">Operations</span>
                      </div>
                      <p className="text-2xl font-bold">
                        {selectedFile.operations ? 
                          (selectedFile.operations as any[]).length : 
                          'N/A'
                        }
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Analysis: {selectedFile.analysisStatus}
                      </p>
                    </Card>
                    <Card className="p-4">
                      <div className="flex items-center space-x-2 mb-2">
                        <Clock className="w-5 h-5 text-amber-500" />
                        <span className="text-sm font-medium">Est. Runtime</span>
                      </div>
                      <p className="text-2xl font-bold">
                        {selectedFile.estimatedRuntime ? `${selectedFile.estimatedRuntime}m` : 'N/A'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Estimated processing time
                      </p>
                    </Card>
                  </div>

                  {/* Code Preview */}
                  <CodePreview 
                    content={selectedFile.content} 
                    filename={selectedFile.filename}
                  />

                  {/* Analyze Button */}
                  {selectedFile.analysisStatus === 'pending' && (
                    <Button 
                      onClick={() => analyzeMutation.mutate(selectedFile.id)}
                      disabled={analyzeMutation.isPending}
                      data-testid="button-analyze"
                    >
                      {analyzeMutation.isPending ? "Analyzing..." : "Start Analysis"}
                    </Button>
                  )}
                </>
              ) : (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Select a file to view analysis results</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Pattern Detection Results */}
          {patterns.length > 0 && (
            <Card data-testid="patterns-card">
              <CardHeader>
                <CardTitle>Detected Patterns</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {patterns.map((pattern) => (
                    <div 
                      key={pattern.id} 
                      className="flex items-start space-x-4 p-4 bg-background rounded-lg border border-border"
                      data-testid={`pattern-${pattern.id}`}
                    >
                      <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0 mt-1">
                        {getPatternIcon(pattern.type)}
                      </div>
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-foreground">
                          {pattern.description}
                        </h4>
                        <p className="text-sm text-muted-foreground mt-1">
                          {pattern.suggestion}
                        </p>
                        <div className="flex items-center space-x-4 mt-2">
                          <Badge className={getImpactColor(pattern.impact)}>
                            {pattern.impact} Impact
                          </Badge>
                          {pattern.estimatedTimeSaving && (
                            <span className="text-xs text-muted-foreground">
                              Est. time saved: {pattern.estimatedTimeSaving} minutes
                            </span>
                          )}
                        </div>
                      </div>
                      {!pattern.applied && (
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => applyPatternFix.mutate(pattern.id)}
                          disabled={applyPatternFix.isPending}
                          data-testid={`apply-fix-${pattern.id}`}
                        >
                          Apply Fix
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Analysis Sidebar */}
        <div className="space-y-6">
          {/* File Info */}
          {selectedFile && (
            <Card data-testid="file-info-card">
              <CardHeader>
                <CardTitle>File Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">File Name</p>
                  <p className="text-sm font-medium">{selectedFile.filename}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">File Size</p>
                  <p className="text-sm font-medium">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Format</p>
                  <p className="text-sm font-medium">{selectedFile.format}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Last Modified</p>
                  <p className="text-sm font-medium">
                    {new Date(selectedFile.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Analysis Status</p>
                  {getStatusBadge(selectedFile.analysisStatus)}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Quick Stats */}
          {selectedFile && patterns.length > 0 && (
            <Card data-testid="analysis-summary-card">
              <CardHeader>
                <CardTitle>Analysis Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Validation</span>
                  <Badge className="bg-emerald-500/10 text-emerald-500">
                    <Check className="w-3 h-3 mr-1" />
                    {selectedFile.validationStatus === 'passed' ? 'Passed' : 'Failed'}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Patterns Found</span>
                  <span className="text-sm font-medium">{patterns.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Optimizations</span>
                  <span className="text-sm font-medium">
                    {patterns.filter(p => p.applied).length}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Potential Savings</span>
                  <span className="text-sm font-medium text-emerald-500">
                    {patterns.reduce((sum, p) => sum + (p.estimatedTimeSaving || 0), 0)} minutes
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Actions */}
          {selectedFile && (
            <Card data-testid="actions-card">
              <CardHeader>
                <CardTitle>Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full" data-testid="button-export-optimized">
                  <Download className="w-4 h-4 mr-2" />
                  Export Optimized
                </Button>
                <Button variant="outline" className="w-full" data-testid="button-compare-files">
                  <GitCompare className="w-4 h-4 mr-2" />
                  Compare Files
                </Button>
                <Button variant="outline" className="w-full" data-testid="button-share-analysis">
                  <Share className="w-4 h-4 mr-2" />
                  Share Analysis
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
