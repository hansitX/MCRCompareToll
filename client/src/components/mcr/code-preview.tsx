import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";

interface CodePreviewProps {
  content: string;
  filename?: string;
  title?: string;
  maxLines?: number;
}

export default function CodePreview({ 
  content, 
  filename, 
  title = "MCR Content Preview",
  maxLines = 20 
}: CodePreviewProps) {
  const lines = content.split('\n').slice(0, maxLines);
  const hasMoreLines = content.split('\n').length > maxLines;

  const formatLine = (line: string, index: number) => {
    const trimmed = line.trim();
    
    // Comments
    if (trimmed.startsWith(';') || trimmed.startsWith('(')) {
      return (
        <span key={index} className="text-green-400">
          {line}
        </span>
      );
    }
    
    // G-codes and M-codes
    const gCodeMatch = trimmed.match(/^([GM]\d+)/);
    if (gCodeMatch) {
      return (
        <span key={index}>
          <span className="text-blue-400">{gCodeMatch[1]}</span>
          <span className="text-muted-foreground">{line.replace(gCodeMatch[1], '')}</span>
        </span>
      );
    }
    
    // Numbers and coordinates
    if (trimmed.match(/[XYZ][+-]?\d+\.?\d*/)) {
      return (
        <span key={index} className="text-amber-400">
          {line}
        </span>
      );
    }
    
    return <span key={index} className="text-muted-foreground">{line}</span>;
  };

  return (
    <Card data-testid="code-preview">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
          {filename && (
            <Button variant="ghost" size="sm" className="text-xs text-primary hover:text-primary/80">
              <Eye className="w-3 h-3 mr-1" />
              View Full File
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="bg-background rounded border border-border p-4">
          <pre className="text-sm font-mono overflow-x-auto">
            {lines.map((line, index) => (
              <div key={index} className="leading-relaxed">
                {formatLine(line, index)}
              </div>
            ))}
            {hasMoreLines && (
              <div className="text-muted-foreground mt-2">...</div>
            )}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
