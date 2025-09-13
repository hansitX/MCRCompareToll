interface ParsedOperation {
  type: 'drilling' | 'milling' | 'cutting' | 'tool_change' | 'movement' | 'speed_change';
  command: string;
  parameters: Record<string, number | string>;
  lineNumber: number;
  coordinates?: { x?: number; y?: number; z?: number };
  feedRate?: number;
  spindleSpeed?: number;
  toolNumber?: number;
}

interface ParsedMCR {
  operations: ParsedOperation[];
  metadata: {
    format: string;
    version?: string;
    totalOperations: number;
    estimatedRuntime: number; // in minutes
    operationCounts: Record<string, number>;
  };
  validation: {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  };
}

export class MCRParser {
  static parse(content: string, filename: string): ParsedMCR {
    const lines = content.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    const operations: ParsedOperation[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];
    const operationCounts: Record<string, number> = {};

    let currentTool = 1;
    let currentSpindleSpeed = 1000;
    let currentFeedRate = 100;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;

      // Skip comments
      if (line.startsWith(';') || line.startsWith('(')) {
        continue;
      }

      try {
        const operation = this.parseLine(line, lineNumber, {
          currentTool,
          currentSpindleSpeed,
          currentFeedRate,
        });

        if (operation) {
          operations.push(operation);
          operationCounts[operation.type] = (operationCounts[operation.type] || 0) + 1;

          // Update current state
          if (operation.toolNumber !== undefined) {
            currentTool = operation.toolNumber;
          }
          if (operation.spindleSpeed !== undefined) {
            currentSpindleSpeed = operation.spindleSpeed;
          }
          if (operation.feedRate !== undefined) {
            currentFeedRate = operation.feedRate;
          }
        }
      } catch (error) {
        errors.push(`Line ${lineNumber}: ${error instanceof Error ? error.message : 'Parse error'}`);
      }
    }

    const estimatedRuntime = this.calculateEstimatedRuntime(operations);
    const format = this.detectFormat(filename, content);

    return {
      operations,
      metadata: {
        format,
        totalOperations: operations.length,
        estimatedRuntime,
        operationCounts,
      },
      validation: {
        isValid: errors.length === 0,
        errors,
        warnings,
      },
    };
  }

  private static parseLine(
    line: string,
    lineNumber: number,
    context: {
      currentTool: number;
      currentSpindleSpeed: number;
      currentFeedRate: number;
    }
  ): ParsedOperation | null {
    const trimmedLine = line.trim().toUpperCase();
    
    if (!trimmedLine) return null;

    const parameters: Record<string, number | string> = {};
    const coordinates: { x?: number; y?: number; z?: number } = {};

    // Extract G-code command
    const gCodeMatch = trimmedLine.match(/^([GM]\d+)/);
    if (!gCodeMatch) {
      // Check for other commands like T (tool), S (spindle), F (feed)
      if (trimmedLine.startsWith('T')) {
        const toolMatch = trimmedLine.match(/T(\d+)/);
        if (toolMatch) {
          return {
            type: 'tool_change',
            command: trimmedLine,
            parameters: { tool: parseInt(toolMatch[1]) },
            lineNumber,
            toolNumber: parseInt(toolMatch[1]),
          };
        }
      }
      return null;
    }

    const command = gCodeMatch[1];

    // Extract parameters (X, Y, Z, F, S, etc.)
    const paramMatches = Array.from(trimmedLine.matchAll(/([A-Z])([+-]?\d+\.?\d*)/g));
    for (const match of paramMatches) {
      const param = match[1];
      const value = parseFloat(match[2]);
      parameters[param] = value;

      // Extract coordinates
      if (param === 'X') coordinates.x = value;
      if (param === 'Y') coordinates.y = value;
      if (param === 'Z') coordinates.z = value;
    }

    // Determine operation type based on G-code
    let type: ParsedOperation['type'];
    let feedRate = parameters.F as number || context.currentFeedRate;
    let spindleSpeed = parameters.S as number || context.currentSpindleSpeed;

    switch (command) {
      case 'G00': // Rapid positioning
      case 'G01': // Linear interpolation
        type = coordinates.z !== undefined && coordinates.z < 0 ? 'drilling' : 'movement';
        break;
      case 'G02': // Circular interpolation (clockwise)
      case 'G03': // Circular interpolation (counter-clockwise)
        type = 'milling';
        break;
      case 'G81': // Drilling cycle
      case 'G82': // Drilling cycle with dwell
      case 'G83': // Peck drilling
        type = 'drilling';
        break;
      case 'M03': // Spindle on clockwise
      case 'M04': // Spindle on counter-clockwise
      case 'M05': // Spindle stop
        type = 'speed_change';
        break;
      case 'M06': // Tool change
        type = 'tool_change';
        break;
      default:
        type = 'movement';
    }

    return {
      type,
      command: trimmedLine,
      parameters,
      lineNumber,
      coordinates: Object.keys(coordinates).length > 0 ? coordinates : undefined,
      feedRate: feedRate !== context.currentFeedRate ? feedRate : undefined,
      spindleSpeed: spindleSpeed !== context.currentSpindleSpeed ? spindleSpeed : undefined,
      toolNumber: parameters.T as number,
    };
  }

  private static calculateEstimatedRuntime(operations: ParsedOperation[]): number {
    let totalTime = 0; // in minutes

    for (const operation of operations) {
      switch (operation.type) {
        case 'drilling':
          totalTime += 0.5; // 30 seconds per drilling operation
          break;
        case 'milling':
          totalTime += 1.0; // 1 minute per milling operation
          break;
        case 'cutting':
          totalTime += 0.8; // 48 seconds per cutting operation
          break;
        case 'tool_change':
          totalTime += 2.0; // 2 minutes per tool change
          break;
        case 'movement':
          totalTime += 0.1; // 6 seconds per movement
          break;
        case 'speed_change':
          totalTime += 0.05; // 3 seconds per speed change
          break;
      }
    }

    return Math.round(totalTime);
  }

  private static detectFormat(filename: string, content: string): string {
    const extension = filename.split('.').pop()?.toLowerCase();
    
    if (extension === 'mcr') return 'MCR';
    if (extension === 'gcode' || extension === 'nc') return 'G-Code';
    
    // Try to detect from content
    if (content.includes('MCR')) return 'MCR';
    if (content.includes('G90') || content.includes('G91')) return 'G-Code';
    
    return 'Unknown';
  }
}
