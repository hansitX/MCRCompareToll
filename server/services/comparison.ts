interface DiffLine {
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  originalLine?: string;
  modifiedLine?: string;
  lineNumber: number;
  context?: string;
}

interface ComparisonResult {
  addedLines: number;
  removedLines: number;
  modifiedLines: number;
  similarity: number;
  differences: DiffLine[];
  summary: string;
}

export class ComparisonEngine {
  static compare(originalContent: string, modifiedContent: string): ComparisonResult {
    const originalLines = originalContent.split('\n');
    const modifiedLines = modifiedContent.split('\n');
    
    const differences = this.generateDiff(originalLines, modifiedLines);
    
    const addedLines = differences.filter(d => d.type === 'added').length;
    const removedLines = differences.filter(d => d.type === 'removed').length;
    const modifiedLinesCount = differences.filter(d => d.type === 'modified').length;
    const unchangedLines = differences.filter(d => d.type === 'unchanged').length;
    
    const totalLines = Math.max(originalLines.length, modifiedLines.length);
    const similarity = totalLines > 0 ? (unchangedLines / totalLines) * 100 : 0;
    
    const summary = this.generateSummary(differences, addedLines, removedLines, modifiedLinesCount);

    return {
      addedLines,
      removedLines,
      modifiedLines: modifiedLinesCount,
      similarity: Math.round(similarity * 100) / 100,
      differences,
      summary,
    };
  }

  private static generateDiff(originalLines: string[], modifiedLines: string[]): DiffLine[] {
    const differences: DiffLine[] = [];
    
    // Simple line-by-line comparison with some context awareness
    const maxLength = Math.max(originalLines.length, modifiedLines.length);
    
    let originalIndex = 0;
    let modifiedIndex = 0;
    
    while (originalIndex < originalLines.length || modifiedIndex < modifiedLines.length) {
      const originalLine = originalIndex < originalLines.length ? originalLines[originalIndex] : undefined;
      const modifiedLine = modifiedIndex < modifiedLines.length ? modifiedLines[modifiedIndex] : undefined;
      
      if (originalLine === undefined) {
        // Line added in modified version
        differences.push({
          type: 'added',
          modifiedLine,
          lineNumber: modifiedIndex + 1,
          context: this.getContext(modifiedLine),
        });
        modifiedIndex++;
      } else if (modifiedLine === undefined) {
        // Line removed from original version
        differences.push({
          type: 'removed',
          originalLine,
          lineNumber: originalIndex + 1,
          context: this.getContext(originalLine),
        });
        originalIndex++;
      } else if (originalLine.trim() === modifiedLine.trim()) {
        // Lines are the same
        differences.push({
          type: 'unchanged',
          originalLine,
          modifiedLine,
          lineNumber: originalIndex + 1,
        });
        originalIndex++;
        modifiedIndex++;
      } else {
        // Lines are different
        const similarity = this.calculateLineSimilarity(originalLine, modifiedLine);
        
        if (similarity > 0.7) {
          // Modified line
          differences.push({
            type: 'modified',
            originalLine,
            modifiedLine,
            lineNumber: originalIndex + 1,
            context: this.getContext(originalLine, modifiedLine),
          });
          originalIndex++;
          modifiedIndex++;
        } else {
          // Look ahead to see if we can find a match
          let foundMatch = false;
          const lookAhead = 3;
          
          for (let i = 1; i <= lookAhead && !foundMatch; i++) {
            if (originalIndex + i < originalLines.length && 
                originalLines[originalIndex + i].trim() === modifiedLine.trim()) {
              // Found match in original, mark lines as removed
              for (let j = 0; j < i; j++) {
                differences.push({
                  type: 'removed',
                  originalLine: originalLines[originalIndex + j],
                  lineNumber: originalIndex + j + 1,
                  context: this.getContext(originalLines[originalIndex + j]),
                });
              }
              originalIndex += i;
              foundMatch = true;
            } else if (modifiedIndex + i < modifiedLines.length && 
                      modifiedLines[modifiedIndex + i].trim() === originalLine.trim()) {
              // Found match in modified, mark lines as added
              for (let j = 0; j < i; j++) {
                differences.push({
                  type: 'added',
                  modifiedLine: modifiedLines[modifiedIndex + j],
                  lineNumber: modifiedIndex + j + 1,
                  context: this.getContext(modifiedLines[modifiedIndex + j]),
                });
              }
              modifiedIndex += i;
              foundMatch = true;
            }
          }
          
          if (!foundMatch) {
            // Treat as modification
            differences.push({
              type: 'modified',
              originalLine,
              modifiedLine,
              lineNumber: originalIndex + 1,
              context: this.getContext(originalLine, modifiedLine),
            });
            originalIndex++;
            modifiedIndex++;
          }
        }
      }
    }
    
    return differences;
  }

  private static calculateLineSimilarity(line1: string, line2: string): number {
    const len1 = line1.length;
    const len2 = line2.length;
    
    if (len1 === 0 && len2 === 0) return 1;
    if (len1 === 0 || len2 === 0) return 0;
    
    // Simple character-based similarity
    const minLen = Math.min(len1, len2);
    const maxLen = Math.max(len1, len2);
    
    let matches = 0;
    for (let i = 0; i < minLen; i++) {
      if (line1[i] === line2[i]) {
        matches++;
      }
    }
    
    return matches / maxLen;
  }

  private static getContext(line1?: string, line2?: string): string {
    const line = line1 || line2 || '';
    const trimmed = line.trim().toUpperCase();
    
    if (trimmed.startsWith(';') || trimmed.startsWith('(')) {
      return 'comment';
    } else if (trimmed.match(/^[GM]\d+/)) {
      const command = trimmed.match(/^([GM]\d+)/)?.[1];
      switch (command) {
        case 'G00':
        case 'G01':
          return 'movement';
        case 'G02':
        case 'G03':
          return 'arc';
        case 'G81':
        case 'G82':
        case 'G83':
          return 'drilling_cycle';
        case 'M03':
        case 'M04':
        case 'M05':
          return 'spindle_control';
        case 'M06':
          return 'tool_change';
        default:
          return 'gcode';
      }
    } else if (trimmed.startsWith('T')) {
      return 'tool_selection';
    } else if (trimmed.match(/^[SF]\d+/)) {
      return 'parameter';
    }
    
    return 'other';
  }

  private static generateSummary(
    differences: DiffLine[], 
    addedLines: number, 
    removedLines: number, 
    modifiedLines: number
  ): string {
    const summaryParts: string[] = [];
    
    // Analyze context types
    const contextCounts: Record<string, { added: number; removed: number; modified: number }> = {};
    
    differences.forEach(diff => {
      if (diff.context && diff.type !== 'unchanged') {
        if (!contextCounts[diff.context]) {
          contextCounts[diff.context] = { added: 0, removed: 0, modified: 0 };
        }
        
        if (diff.type === 'added') contextCounts[diff.context].added++;
        else if (diff.type === 'removed') contextCounts[diff.context].removed++;
        else if (diff.type === 'modified') contextCounts[diff.context].modified++;
      }
    });

    // Generate context-specific summaries
    Object.entries(contextCounts).forEach(([context, counts]) => {
      if (counts.added > 0 || counts.removed > 0 || counts.modified > 0) {
        let contextSummary = '';
        switch (context) {
          case 'spindle_control':
            if (counts.modified > 0) {
              contextSummary = `Spindle speed parameters were adjusted`;
            }
            break;
          case 'movement':
            if (counts.modified > 0) {
              contextSummary = `Tool path movements were optimized`;
            }
            break;
          case 'tool_change':
            if (counts.removed > 0) {
              contextSummary = `${counts.removed} tool change operations were removed`;
            }
            break;
          case 'parameter':
            if (counts.modified > 0) {
              contextSummary = `Cutting parameters were optimized`;
            }
            break;
        }
        
        if (contextSummary) {
          summaryParts.push(contextSummary);
        }
      }
    });

    if (summaryParts.length === 0) {
      if (addedLines > 0 && removedLines === 0 && modifiedLines === 0) {
        summaryParts.push(`${addedLines} new operations were added`);
      } else if (removedLines > 0 && addedLines === 0 && modifiedLines === 0) {
        summaryParts.push(`${removedLines} operations were removed`);
      } else if (modifiedLines > 0) {
        summaryParts.push(`${modifiedLines} operations were modified`);
      } else {
        summaryParts.push('Files are identical');
      }
    }

    return summaryParts.join('; ');
  }
}
