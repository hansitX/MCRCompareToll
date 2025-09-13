import { useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud } from "lucide-react";
import { cn } from "@/lib/utils";

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  className?: string;
}

export default function FileDropzone({ onFilesSelected, className }: FileDropzoneProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    onFilesSelected(acceptedFiles);
  }, [onFilesSelected]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept: {
      'text/plain': ['.mcr', '.gcode', '.nc', '.txt'],
      'application/octet-stream': ['.mcr']
    },
    maxSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 10
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
        isDragActive && !isDragReject && "border-primary/50 bg-primary/5",
        isDragReject && "border-destructive/50 bg-destructive/5",
        !isDragActive && "border-border hover:border-primary/50",
        className
      )}
      data-testid="file-dropzone"
    >
      <input {...getInputProps()} data-testid="file-input" />
      <UploadCloud className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
      <h4 className="text-lg font-medium text-foreground mb-2">
        {isDragActive ? "Drop MCR files here" : "Drop MCR files here"}
      </h4>
      <p className="text-muted-foreground mb-4">or click to browse your computer</p>
      <div className="flex justify-center space-x-4 mb-4">
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-primary/10 text-primary">
          .mcr
        </span>
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-primary/10 text-primary">
          .gcode
        </span>
        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-primary/10 text-primary">
          .nc
        </span>
      </div>
      <p className="text-sm text-muted-foreground">Maximum file size: 50MB</p>
    </div>
  );
}
