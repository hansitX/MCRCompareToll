import { MCRParser } from './mcrParser';
import { PatternDetectionEngine } from './patternDetection';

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

export class OptimizationEngine {
  static optimize(content: string, filename: string, options: OptimizationOptions): OptimizationResult {
    const parsed = MCRParser.parse(content, filename);
    const patterns = PatternDetectionEngine.detectPatterns(content, filename);
    
    let optimizedOperations = [...parsed.operations];
    const improvements: { type: string; description: string; timeSaving: number; }[] = [];

    // Apply optimizations based on detected patterns and options
    if (options.reduceToolChanges) {
      const result = this.optimizeToolChanges(optimizedOperations);
      optimizedOperations = result.operations;
      if (result.improvement) {
        improvements.push(result.improvement);
      }
    }

    if (options.optimizePaths) {
      const result = this.optimizePaths(optimizedOperations);
      optimizedOperations = result.operations;
      if (result.improvement) {
        improvements.push(result.improvement);
      }
    }

    if (options.minimizeTime) {
      const result = this.optimizeSpeedFeeds(optimizedOperations, options);
      optimizedOperations = result.operations;
      if (result.improvement) {
        improvements.push(result.improvement);
      }
    }

    // Generate optimized content
    const optimizedContent = this.generateMCRContent(optimizedOperations, parsed.metadata.format);
    
    // Calculate metrics
    const originalRuntime = parsed.metadata.estimatedRuntime;
    const optimizedParsed = MCRParser.parse(optimizedContent, filename);
    const optimizedRuntime = optimizedParsed.metadata.estimatedRuntime;
    const timeSaved = originalRuntime - optimizedRuntime;
    const efficiencyGain = originalRuntime > 0 ? (timeSaved / originalRuntime) * 100 : 0;

    return {
      optimizedContent,
      improvements,
      metrics: {
        originalRuntime,
        optimizedRuntime,
        timeSaved,
        efficiencyGain,
      },
    };
  }

  private static optimizeToolChanges(operations: any[]): {
    operations: any[];
    improvement?: { type: string; description: string; timeSaving: number; };
  } {
    const optimized = [...operations];
    let toolChangesRemoved = 0;
    
    // Group operations by tool and reorganize
    const toolGroups = new Map<number, any[]>();
    const nonToolOps: any[] = [];
    
    for (const op of operations) {
      if (op.type === 'tool_change' || op.toolNumber) {
        const toolNumber = op.toolNumber || op.parameters?.T || 1;
        if (!toolGroups.has(toolNumber)) {
          toolGroups.set(toolNumber, []);
        }
        toolGroups.get(toolNumber)!.push(op);
      } else {
        nonToolOps.push(op);
      }
    }

    // Rebuild operations with optimized tool usage
    const newOperations: any[] = [];
    let currentTool = -1;

    for (const [toolNumber, toolOps] of Array.from(toolGroups)) {
      if (currentTool !== toolNumber) {
        // Add tool change
        newOperations.push({
          type: 'tool_change',
          command: `T${toolNumber} M06`,
          parameters: { T: toolNumber },
          lineNumber: newOperations.length + 1,
          toolNumber,
        });
        currentTool = toolNumber;
      }

      // Add all operations for this tool
      newOperations.push(...toolOps.filter((op: any) => op.type !== 'tool_change'));
    }

    // Calculate improvement
    const originalToolChanges = operations.filter(op => op.type === 'tool_change').length;
    const optimizedToolChanges = newOperations.filter(op => op.type === 'tool_change').length;
    toolChangesRemoved = originalToolChanges - optimizedToolChanges;

    const improvement = toolChangesRemoved > 0 ? {
      type: 'tool_change_optimization',
      description: `Consolidated operations to reduce tool changes by ${toolChangesRemoved}`,
      timeSaving: toolChangesRemoved * 2, // 2 minutes per tool change
    } : undefined;

    return {
      operations: newOperations,
      improvement,
    };
  }

  private static optimizePaths(operations: any[]): {
    operations: any[];
    improvement?: { type: string; description: string; timeSaving: number; };
  } {
    const movementOps = operations.filter(op => op.coordinates);
    if (movementOps.length < 3) {
      return { operations };
    }

    // Simple nearest neighbor optimization
    const optimizedMovements = [...movementOps];
    const visited = new Set<number>();
    const newOrder: any[] = [optimizedMovements[0]];
    visited.add(0);

    let current = optimizedMovements[0];
    
    while (visited.size < optimizedMovements.length) {
      let nearestIndex = -1;
      let nearestDistance = Infinity;

      for (let i = 0; i < optimizedMovements.length; i++) {
        if (visited.has(i)) continue;

        const candidate = optimizedMovements[i];
        const distance = this.calculateDistance(current.coordinates, candidate.coordinates);
        
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = i;
        }
      }

      if (nearestIndex !== -1) {
        visited.add(nearestIndex);
        current = optimizedMovements[nearestIndex];
        newOrder.push(current);
      }
    }

    // Rebuild full operation list with optimized order
    const nonMovementOps = operations.filter(op => !op.coordinates);
    const newOperations = [...nonMovementOps, ...newOrder];

    const improvement = {
      type: 'path_optimization',
      description: 'Optimized tool path sequence to minimize travel distance',
      timeSaving: Math.round(newOrder.length * 0.2), // Rough estimate
    };

    return {
      operations: newOperations,
      improvement,
    };
  }

  private static optimizeSpeedFeeds(operations: any[], options: OptimizationOptions): {
    operations: any[];
    improvement?: { type: string; description: string; timeSaving: number; };
  } {
    const optimized = operations.map(op => {
      if (op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting') {
        const newOp = { ...op };
        
        // Apply material-specific optimizations
        const speedMultiplier = this.getSpeedMultiplier(options.material, options.safetyFactor);
        const feedMultiplier = this.getFeedMultiplier(options.material, options.safetyFactor);

        if (op.spindleSpeed && op.spindleSpeed < options.maxSpindleSpeed) {
          const newSpeed = Math.min(
            op.spindleSpeed * speedMultiplier,
            options.maxSpindleSpeed
          );
          newOp.spindleSpeed = Math.round(newSpeed);
          newOp.parameters = { ...newOp.parameters, S: newOp.spindleSpeed };
        }

        if (op.feedRate && op.feedRate < options.maxFeedRate) {
          const newFeed = Math.min(
            op.feedRate * feedMultiplier,
            options.maxFeedRate
          );
          newOp.feedRate = Math.round(newFeed);
          newOp.parameters = { ...newOp.parameters, F: newOp.feedRate };
        }

        return newOp;
      }
      return op;
    });

    const machiningOps = operations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
    );

    const improvement = machiningOps.length > 0 ? {
      type: 'speed_feed_optimization',
      description: 'Adjusted cutting parameters for improved efficiency',
      timeSaving: Math.round(machiningOps.length * 0.15), // Rough estimate
    } : undefined;

    return {
      operations: optimized,
      improvement,
    };
  }

  private static calculateDistance(coord1: any, coord2: any): number {
    const dx = (coord2.x || 0) - (coord1.x || 0);
    const dy = (coord2.y || 0) - (coord1.y || 0);
    const dz = (coord2.z || 0) - (coord1.z || 0);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private static getSpeedMultiplier(material: string, safetyFactor: string): number {
    const baseMultipliers: Record<string, number> = {
      'aluminum': 1.4,
      'steel': 1.2,
      'stainless steel': 1.1,
      'plastic': 1.6,
      'titanium': 1.05,
    };

    const safetyMultipliers: Record<string, number> = {
      'conservative': 0.8,
      'standard': 1.0,
      'aggressive': 1.3,
    };

    return (baseMultipliers[material.toLowerCase()] || 1.2) * (safetyMultipliers[safetyFactor] || 1.0);
  }

  private static getFeedMultiplier(material: string, safetyFactor: string): number {
    const baseMultipliers: Record<string, number> = {
      'aluminum': 1.5,
      'steel': 1.3,
      'stainless steel': 1.2,
      'plastic': 1.8,
      'titanium': 1.1,
    };

    const safetyMultipliers: Record<string, number> = {
      'conservative': 0.9,
      'standard': 1.0,
      'aggressive': 1.2,
    };

    return (baseMultipliers[material.toLowerCase()] || 1.3) * (safetyMultipliers[safetyFactor] || 1.0);
  }

  private static generateMCRContent(operations: any[], format: string): string {
    const lines: string[] = [];
    
    // Add header
    lines.push('; Optimized Manufacturing Control Resource File');
    lines.push('; Generated by MCR Analyzer');
    lines.push('');
    
    // Add initialization
    lines.push('G90 ; Absolute positioning');
    lines.push('G21 ; Metric units');
    lines.push('');

    let currentTool = -1;
    let currentSpindle = -1;

    for (const op of operations) {
      if (op.type === 'tool_change') {
        if (currentTool !== op.toolNumber) {
          lines.push(`; Tool change to T${op.toolNumber}`);
          lines.push(`T${op.toolNumber} M06`);
          currentTool = op.toolNumber;
        }
      } else if (op.spindleSpeed && currentSpindle !== op.spindleSpeed) {
        lines.push(`M03 S${op.spindleSpeed} ; Spindle on, ${op.spindleSpeed} RPM`);
        currentSpindle = op.spindleSpeed;
      }

      // Generate command based on operation type
      let command = '';
      switch (op.type) {
        case 'movement':
          command = op.coordinates?.z && op.coordinates.z < 0 ? 'G01' : 'G00';
          break;
        case 'drilling':
          command = 'G01';
          break;
        case 'milling':
          command = op.command.startsWith('G02') || op.command.startsWith('G03') ? 
            op.command.substring(0, 3) : 'G01';
          break;
        default:
          command = op.command.split(' ')[0];
      }

      if (op.coordinates || op.feedRate) {
        let line = command;
        if (op.coordinates?.x !== undefined) line += ` X${op.coordinates.x}`;
        if (op.coordinates?.y !== undefined) line += ` Y${op.coordinates.y}`;
        if (op.coordinates?.z !== undefined) line += ` Z${op.coordinates.z}`;
        if (op.feedRate) line += ` F${op.feedRate}`;
        
        lines.push(line);
      }
    }

    // Add footer
    lines.push('');
    lines.push('M05 ; Spindle stop');
    lines.push('M30 ; Program end');

    return lines.join('\n');
  }
}
