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

interface MachiningState {
  currentTool: number;
  currentSpindleSpeed: number;
  currentFeedRate: number;
  currentPosition: { x: number; y: number; z: number };
  spindleOn: boolean;
  previousPosition: { x: number; y: number; z: number };
}

export class MCRParser {
  static parse(content: string, filename: string): ParsedMCR {
    // Strip inline comments and filter empty lines
    const lines = content.split('\n')
      .map(line => this.stripInlineComments(line.trim()))
      .filter(line => line.length > 0);
    
    const operations: ParsedOperation[] = [];
    const errors: string[] = [];
    const warnings: string[] = [];
    const operationCounts: Record<string, number> = {};

    // Initialize machining state
    const state: MachiningState = {
      currentTool: 1,
      currentSpindleSpeed: 1000,
      currentFeedRate: 100,
      currentPosition: { x: 0, y: 0, z: 0 },
      spindleOn: false,
      previousPosition: { x: 0, y: 0, z: 0 }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineNumber = i + 1;

      // Skip comment-only lines
      if (line.startsWith(';') || line.startsWith('(') || line.startsWith('%')) {
        continue;
      }

      try {
        const operation = this.parseLine(line, lineNumber, state, warnings);

        if (operation) {
          operations.push(operation);
          operationCounts[operation.type] = (operationCounts[operation.type] || 0) + 1;

          // Update machining state
          this.updateMachiningState(state, operation);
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

  private static stripInlineComments(line: string): string {
    // Remove inline comments (;comment or (comment))
    return line.replace(/\s*[\(;].*$/, '').trim();
  }

  private static updateMachiningState(state: MachiningState, operation: ParsedOperation): void {
    // Update tool
    if (operation.toolNumber !== undefined) {
      state.currentTool = operation.toolNumber;
    }

    // Update spindle speed
    if (operation.spindleSpeed !== undefined) {
      state.currentSpindleSpeed = operation.spindleSpeed;
    }

    // Update feed rate
    if (operation.feedRate !== undefined) {
      state.currentFeedRate = operation.feedRate;
    }

    // Update spindle state
    if (operation.command.includes('M03') || operation.command.includes('M04')) {
      state.spindleOn = true;
    } else if (operation.command.includes('M05')) {
      state.spindleOn = false;
    }

    // Update position
    if (operation.coordinates) {
      state.previousPosition = { ...state.currentPosition };
      if (operation.coordinates.x !== undefined) state.currentPosition.x = operation.coordinates.x;
      if (operation.coordinates.y !== undefined) state.currentPosition.y = operation.coordinates.y;
      if (operation.coordinates.z !== undefined) state.currentPosition.z = operation.coordinates.z;
    }
  }

  private static calculateDistance(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): number {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private static parseLine(
    line: string,
    lineNumber: number,
    state: MachiningState,
    warnings: string[]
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
      // Handle standalone F, S commands
      if (trimmedLine.startsWith('F') || trimmedLine.startsWith('S')) {
        return {
          type: 'speed_change',
          command: trimmedLine,
          parameters: {},
          lineNumber,
        };
      }
      
      warnings.push(`Line ${lineNumber}: Unknown command format: ${trimmedLine}`);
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

    // Validate required parameters for specific commands
    if ((command === 'G02' || command === 'G03') && 
        !('I' in parameters || 'J' in parameters || 'R' in parameters)) {
      warnings.push(`Line ${lineNumber}: ${command} requires I/J or R parameter for arc definition`);
    }

    // Calculate new position for engagement detection
    const newPosition = {
      x: coordinates.x ?? state.currentPosition.x,
      y: coordinates.y ?? state.currentPosition.y,
      z: coordinates.z ?? state.currentPosition.z
    };

    // Determine operation type based on G-code and machining state
    let type: ParsedOperation['type'];
    let feedRate = parameters.F as number || state.currentFeedRate;
    let spindleSpeed = parameters.S as number || state.currentSpindleSpeed;

    switch (command) {
      case 'G00': // Rapid positioning
        type = 'movement';
        break;
        
      case 'G01': // Linear interpolation - improved classification
        type = this.classifyG01Movement(state, newPosition, coordinates);
        break;
        
      case 'G02': // Circular interpolation (clockwise)
      case 'G03': // Circular interpolation (counter-clockwise)
        // Milling if spindle is on and we're at or below workpiece level
        type = state.spindleOn && newPosition.z <= 0 ? 'milling' : 'movement';
        break;
        
      case 'G81': // Drilling cycle
      case 'G82': // Drilling cycle with dwell
      case 'G83': // Peck drilling
      case 'G84': // Tapping cycle
      case 'G85': // Boring cycle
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
        
      case 'M08': // Coolant on
      case 'M09': // Coolant off
        type = 'speed_change';
        break;
        
      default:
        type = 'movement';
        warnings.push(`Line ${lineNumber}: Unknown G/M code: ${command}`);
    }

    return {
      type,
      command: trimmedLine,
      parameters,
      lineNumber,
      coordinates: Object.keys(coordinates).length > 0 ? coordinates : undefined,
      feedRate: feedRate !== state.currentFeedRate ? feedRate : undefined,
      spindleSpeed: spindleSpeed !== state.currentSpindleSpeed ? spindleSpeed : undefined,
      toolNumber: parameters.T as number,
    };
  }

  private static classifyG01Movement(
    state: MachiningState, 
    newPosition: { x: number; y: number; z: number },
    coordinates?: { x?: number; y?: number; z?: number }
  ): ParsedOperation['type'] {
    // If no coordinates provided, it's just a parameter update
    if (!coordinates) return 'movement';

    const currentZ = state.currentPosition.z;
    const newZ = newPosition.z;
    const hasXYMovement = coordinates.x !== undefined || coordinates.y !== undefined;
    const hasZMovement = coordinates.z !== undefined;

    // Drilling: Direct Z plunge with spindle on and Z goes negative
    if (hasZMovement && !hasXYMovement && newZ < currentZ && newZ < 0 && state.spindleOn) {
      return 'drilling';
    }

    // Cutting: XY movement with spindle on and at/below workpiece level (Z <= 0)
    if (hasXYMovement && state.spindleOn && newZ <= 0) {
      return 'cutting';
    }

    // Milling: Any movement with spindle on at workpiece level (fallback for complex movements)
    if (state.spindleOn && newZ <= 0) {
      return 'cutting';  // Treat as cutting for now
    }

    // All other G01 movements are positioning moves
    return 'movement';
  }

  private static calculateEstimatedRuntime(operations: ParsedOperation[]): number {
    let totalTime = 0; // in minutes
    let currentPos = { x: 0, y: 0, z: 0 };

    for (const operation of operations) {
      let operationTime = 0;
      
      // Try to calculate trajectory-based time when possible
      if (operation.coordinates && operation.feedRate) {
        const newPos = {
          x: operation.coordinates.x ?? currentPos.x,
          y: operation.coordinates.y ?? currentPos.y,
          z: operation.coordinates.z ?? currentPos.z
        };
        
        const distance = this.calculateDistance(currentPos, newPos);
        if (distance > 0) {
          // Time = distance / feedRate (feedRate is typically in mm/min)
          operationTime = distance / operation.feedRate;
        }
        
        currentPos = newPos;
      }
      
      // Fallback to operation type-based estimation
      if (operationTime === 0) {
        switch (operation.type) {
          case 'drilling':
            operationTime = 0.5; // 30 seconds per drilling operation
            break;
          case 'milling':
            operationTime = 1.0; // 1 minute per milling operation
            break;
          case 'cutting':
            operationTime = 0.8; // 48 seconds per cutting operation
            break;
          case 'tool_change':
            operationTime = 2.0; // 2 minutes per tool change
            break;
          case 'movement':
            operationTime = 0.1; // 6 seconds per movement
            break;
          case 'speed_change':
            operationTime = 0.05; // 3 seconds per speed change
            break;
        }
      }
      
      totalTime += operationTime;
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
