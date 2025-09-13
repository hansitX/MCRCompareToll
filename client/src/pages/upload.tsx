import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useProjects } from "@/hooks/use-projects";
import FileDropzone from "@/components/upload/file-dropzone";
import { FileText, Check, X, Eye } from "lucide-react";

interface UploadedFile {
  id: string;
  filename: string;
  size: number;
  status: 'uploading' | 'completed' | 'error';
  progress: number;
}

export default function Upload() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: projects = [] } = useProjects();
  
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [autoAnalysis, setAutoAnalysis] = useState(true);

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/mcr-files/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Upload failed");
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mcr-files"] });
      queryClient.invalidateQueries({ queryKey: ["/api/analytics"] });
      toast({
        title: "Upload successful",
        description: "Files have been uploaded and analysis started.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFilesSelected = async (files: File[]) => {
    // Add files to upload queue
    const newFiles: UploadedFile[] = files.map((file, index) => ({
      id: `upload_${Date.now()}_${index}`,
      filename: file.name,
      size: file.size,
      status: 'uploading',
      progress: 0,
    }));

    setUploadedFiles(prev => [...prev, ...newFiles]);

    // Create FormData
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });
    
    if (selectedProject) {
      formData.append('projectId', selectedProject);
    }
    formData.append('autoAnalysis', autoAnalysis.toString());

    // Simulate progress updates
    const progressInterval = setInterval(() => {
      setUploadedFiles(prev => prev.map(file => {
        if (newFiles.some(nf => nf.id === file.id) && file.status === 'uploading') {
          const newProgress = Math.min(file.progress + Math.random() * 20, 95);
          return { ...file, progress: newProgress };
        }
        return file;
      }));
    }, 500);

    try {
      await uploadMutation.mutateAsync(formData);
      
      // Complete progress
      setUploadedFiles(prev => prev.map(file => {
        if (newFiles.some(nf => nf.id === file.id)) {
          return { ...file, status: 'completed', progress: 100 };
        }
        return file;
      }));
    } catch (error) {
      // Mark as error
      setUploadedFiles(prev => prev.map(file => {
        if (newFiles.some(nf => nf.id === file.id)) {
          return { ...file, status: 'error', progress: 0 };
        }
        return file;
      }));
    } finally {
      clearInterval(progressInterval);
    }
  };

  const removeFile = (id: string) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== id));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="space-y-6" data-testid="upload-page">
      <Card data-testid="upload-card">
        <CardHeader>
          <CardTitle>Upload MCR Files</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* File Drop Zone */}
          <FileDropzone onFilesSelected={handleFilesSelected} />

          {/* File Queue */}
          {uploadedFiles.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-medium text-foreground">Upload Queue</h4>
              
              {uploadedFiles.map((file) => (
                <div 
                  key={file.id} 
                  className="flex items-center space-x-4 p-3 bg-background rounded-lg border border-border"
                  data-testid={`file-item-${file.id}`}
                >
                  <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    {file.status === 'completed' ? (
                      <Check className="w-4 h-4 text-emerald-500" />
                    ) : file.status === 'error' ? (
                      <X className="w-4 h-4 text-red-500" />
                    ) : (
                      <FileText className="w-4 h-4 text-primary" />
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">
                      {file.filename}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatFileSize(file.size)} • {
                        file.status === 'completed' ? 'Completed' :
                        file.status === 'error' ? 'Error' :
                        'Uploading...'
                      }
                    </p>
                  </div>
                  
                  {file.status === 'uploading' && (
                    <div className="flex items-center space-x-2">
                      <div className="w-32">
                        <Progress value={file.progress} />
                      </div>
                      <span className="text-xs text-muted-foreground w-8">
                        {Math.round(file.progress)}%
                      </span>
                    </div>
                  )}
                  
                  <div className="flex items-center space-x-1">
                    {file.status === 'completed' && (
                      <Button 
                        variant="ghost" 
                        size="sm"
                        data-testid={`view-file-${file.id}`}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    )}
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => removeFile(file.id)}
                      data-testid={`remove-file-${file.id}`}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Upload Settings */}
          <div className="pt-6 border-t border-border">
            <h4 className="text-sm font-medium text-foreground mb-4">Processing Options</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-muted-foreground mb-2">Project Assignment</Label>
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                  <SelectTrigger data-testid="select-project">
                    <SelectValue placeholder="Select Project..." />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm text-muted-foreground mb-2">Auto-Analysis</Label>
                <div className="flex items-center space-x-2">
                  <Checkbox 
                    id="auto-analysis" 
                    checked={autoAnalysis}
                    onCheckedChange={(checked) => setAutoAnalysis(checked as boolean)}
                    data-testid="checkbox-auto-analysis"
                  />
                  <Label htmlFor="auto-analysis" className="text-sm text-foreground">
                    Start analysis automatically
                  </Label>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
