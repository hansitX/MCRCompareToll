import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface DiffLine {
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  originalLine?: string;
  modifiedLine?: string;
  lineNumber: number;
  context?: string;
}

interface DiffViewerProps {
  originalContent: string;
  modifiedContent: string;
  originalFilename: string;
  modifiedFilename: string;
  differences?: DiffLine[];
}

export default function DiffViewer({
  originalContent,
  modifiedContent,
  originalFilename,
  modifiedFilename,
  differences = []
}: DiffViewerProps) {
  const originalLines = originalContent.split('\n');
  const modifiedLines = modifiedContent.split('\n');

  const formatLine = (line: string) => {
    const trimmed = line.trim();
    
    // Comments
    if (trimmed.startsWith(';') || trimmed.startsWith('(')) {
      return <span className="text-green-400">{line}</span>;
    }
    
    // G-codes and M-codes
    const gCodeMatch = trimmed.match(/^([GM]\d+)/);
    if (gCodeMatch) {
      return (
        <>
          <span className="text-blue-400">{gCodeMatch[1]}</span>
          <span className="text-muted-foreground">{line.replace(gCodeMatch[1], '')}</span>
        </>
      );
    }
    
    // Numbers and coordinates
    if (trimmed.match(/[XYZ][+-]?\d+\.?\d*/)) {
      return <span className="text-amber-400">{line}</span>;
    }
    
    return <span className="text-muted-foreground">{line}</span>;
  };

  const renderLineWithHighlight = (line: string, type: 'added' | 'removed' | 'modified' | 'unchanged') => {
    const bgClass = {
      added: 'bg-green-500/20 text-green-300',
      removed: 'bg-red-500/20 text-red-300',
      modified: 'bg-amber-500/20 text-amber-300',
      unchanged: ''
    }[type];

    return (
      <span className={cn(bgClass)}>
        {formatLine(line)}
      </span>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-4" data-testid="diff-viewer">
      {/* Original File */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Original File</CardTitle>
            <span className="text-xs text-muted-foreground">{originalFilename}</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-background rounded-lg p-4 border border-border h-96 overflow-y-auto">
            <pre className="text-sm font-mono">
              {originalLines.slice(0, 30).map((line, index) => {
                const diff = differences.find(d => d.lineNumber === index + 1);
                const type = diff?.type || 'unchanged';
                
                return (
                  <div key={index} className="leading-relaxed">
                    {diff?.type === 'removed' ? renderLineWithHighlight(line, 'removed') : 
                     diff?.type === 'modified' ? renderLineWithHighlight(line, 'modified') :
                     formatLine(line)}
                  </div>
                );
              })}
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* Modified File */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">Modified File</CardTitle>
            <span className="text-xs text-muted-foreground">{modifiedFilename}</span>
          </div>
        </CardHeader>
        <CardContent>
          <div className="bg-background rounded-lg p-4 border border-border h-96 overflow-y-auto">
            <pre className="text-sm font-mono">
              {modifiedLines.slice(0, 30).map((line, index) => {
                const diff = differences.find(d => d.lineNumber === index + 1);
                const type = diff?.type || 'unchanged';
                
                return (
                  <div key={index} className="leading-relaxed">
                    {diff?.type === 'added' ? renderLineWithHighlight(line, 'added') : 
                     diff?.type === 'modified' ? renderLineWithHighlight(line, 'modified') :
                     formatLine(line)}
                  </div>
                );
              })}
            </pre>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
