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

    if (options.improveMaterialUsage) {
      const result = this.optimizeMaterialUsage(optimizedOperations, options);
      optimizedOperations = result.operations;
      if (result.improvement) {
        improvements.push(result.improvement);
      }
    }

    // Generate optimized content
    const optimizedContent = this.generateMCRContent(optimizedOperations, parsed.metadata.format);
    
    // Calculate metrics directly from operations arrays for accuracy and reliability
    const originalRuntime = parsed.metadata.estimatedRuntime;
    const optimizedRuntime = this.calculateRuntimeFromOperations(optimizedOperations);
    
    // Safety check: optimized runtime should never exceed original
    const safeOptimizedRuntime = Math.min(optimizedRuntime, originalRuntime);
    const timeSaved = Math.max(0, originalRuntime - safeOptimizedRuntime);
    const efficiencyGain = originalRuntime > 0 ? (timeSaved / originalRuntime) * 100 : 0;
    
    // CRITICAL SAFETY VALIDATION: Comprehensive validation to ensure safe execution
    const validationResult = this.validateOptimizationSafety(
      parsed.operations, 
      optimizedOperations, 
      optimizedContent, 
      filename
    );
    
    if (!validationResult.isValid) {
      console.error('SAFETY VALIDATION FAILED:', validationResult.errors);
      // Return original content if validation fails to prevent unsafe execution
      return {
        optimizedContent: content, // Return original content for safety
        improvements: [{
          type: 'safety_validation_failed',
          description: `Optimization failed safety validation: ${validationResult.errors.join(', ')}`,
          timeSaving: 0,
        }],
        metrics: {
          originalRuntime,
          optimizedRuntime: originalRuntime, // No improvement due to safety failure
          timeSaved: 0,
          efficiencyGain: 0,
        },
      };
    }
    
    if (validationResult.warnings.length > 0) {
      console.warn('Optimization warnings:', validationResult.warnings);
    }

    return {
      optimizedContent,
      improvements,
      metrics: {
        originalRuntime,
        optimizedRuntime: safeOptimizedRuntime,
        timeSaved,
        efficiencyGain,
      },
    };
  }

  private static calculateRuntimeFromOperations(operations: any[]): number {
    let totalTime = 0; // in minutes
    let currentPos = { x: 0, y: 0, z: 0 };
    let currentFeedRate = 100; // default mm/min
    
    for (const operation of operations) {
      let operationTime = 0;
      
      // Update current position and feed rate
      if (operation.coordinates) {
        const newPos = {
          x: operation.coordinates.x ?? currentPos.x,
          y: operation.coordinates.y ?? currentPos.y,
          z: operation.coordinates.z ?? currentPos.z
        };
        
        if (operation.feedRate) {
          currentFeedRate = operation.feedRate;
        }
        
        // Calculate time based on distance and feed rate
        const distance = this.calculateDistance(currentPos, newPos);
        if (distance > 0 && currentFeedRate > 0) {
          if (operation.type === 'movement' && operation.coordinates?.z && operation.coordinates.z > 0) {
            // Rapid movement - assume 3x faster than programmed feed rate
            operationTime = distance / (currentFeedRate * 3);
          } else {
            // Cutting movement - use programmed feed rate
            operationTime = distance / currentFeedRate;
          }
        }
        
        currentPos = newPos;
      }
      
      // Add operation-specific time estimates when trajectory calculation isn't available
      if (operationTime === 0) {
        switch (operation.type) {
          case 'drilling':
            // Time based on depth and feed rate
            if (operation.coordinates?.z && operation.coordinates.z < 0) {
              const depth = Math.abs(operation.coordinates.z);
              const drillFeed = operation.feedRate || currentFeedRate * 0.5; // Slower for drilling
              operationTime = (depth / drillFeed) + 0.2; // Add dwell time
            } else {
              operationTime = 0.5; // Default drilling time
            }
            break;
            
          case 'milling':
          case 'cutting':
            operationTime = 0.8; // 48 seconds per cutting operation
            break;
            
          case 'tool_change':
            operationTime = 2.0; // 2 minutes per tool change
            break;
            
          case 'speed_change':
            if (operation.command.includes('M03') || operation.command.includes('M04')) {
              operationTime = 0.1; // Spindle start time
            } else if (operation.command.includes('M05')) {
              operationTime = 0.05; // Spindle stop time
            } else {
              operationTime = 0.02; // Parameter change time
            }
            break;
            
          case 'movement':
            operationTime = 0.1; // 6 seconds per movement
            break;
            
          default:
            operationTime = 0.05; // Minimal time for other operations
            break;
        }
      }
      
      totalTime += operationTime;
    }
    
    return Math.round(totalTime);
  }

  private static validateOptimizationSafety(
    originalOperations: any[], 
    optimizedOperations: any[], 
    optimizedContent: string, 
    filename: string
  ): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. CRITICAL: Validate operation count integrity
    const criticalOriginalOps = originalOperations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting' || op.type === 'tool_change'
    );
    const criticalOptimizedOps = optimizedOperations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting' || op.type === 'tool_change'
    );

    // Allow tool changes to be reduced, but not machining operations
    const originalMachiningOps = originalOperations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
    );
    const optimizedMachiningOps = optimizedOperations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
    );

    if (optimizedMachiningOps.length < originalMachiningOps.length) {
      errors.push(`Lost ${originalMachiningOps.length - optimizedMachiningOps.length} critical machining operations`);
    }

    // 2. CRITICAL: Validate tool change sequence
    const toolChangeValidation = this.validateToolChangeSequence(optimizedOperations);
    if (!toolChangeValidation.isValid) {
      errors.push(...toolChangeValidation.errors);
    }
    warnings.push(...toolChangeValidation.warnings);

    // 3. CRITICAL: Validate generated content syntax
    try {
      const reparsed = MCRParser.parse(optimizedContent, filename);
      if (!reparsed.validation.isValid) {
        errors.push('Generated MCR content failed syntax validation: ' + reparsed.validation.errors.join(', '));
      }
      if (reparsed.operations.length === 0) {
        errors.push('Generated MCR content is empty or unparseable');
      }
      
      // Validate that reparsed operations count matches optimized operations
      const parsedMachiningOps = reparsed.operations.filter(op => 
        op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
      );
      if (parsedMachiningOps.length < optimizedMachiningOps.length * 0.9) {
        warnings.push('Generated content may be missing some machining operations');
      }
    } catch (error) {
      errors.push(`Failed to parse generated MCR content: ${error instanceof Error ? error.message : 'Parse error'}`);
    }

    // 4. SAFETY: Validate coordinate continuity and safety clearances
    const continuityValidation = this.validateCoordinateContinuity(optimizedOperations);
    if (!continuityValidation.isValid) {
      errors.push(...continuityValidation.errors);
    }
    warnings.push(...continuityValidation.warnings);

    // 5. VALIDATION: Check for dangerous rapid movements
    const rapidValidation = this.validateRapidMovements(optimizedOperations);
    warnings.push(...rapidValidation.warnings);

    // 6. INTEGRITY: Validate that all tools used are properly introduced
    const toolIntegrityValidation = this.validateToolIntegrity(optimizedOperations);
    if (!toolIntegrityValidation.isValid) {
      errors.push(...toolIntegrityValidation.errors);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  private static validateToolChangeSequence(operations: any[]): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    let currentTool = -1;
    let toolIntroduced = false;

    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      if (op.type === 'tool_change') {
        const toolNumber = op.toolNumber || op.parameters?.T;
        if (!toolNumber) {
          errors.push(`Tool change operation at index ${i} missing tool number`);
          continue;
        }
        currentTool = toolNumber;
        toolIntroduced = true;
      } else if (op.toolNumber && op.toolNumber !== currentTool && !toolIntroduced) {
        errors.push(`Operation at index ${i} uses tool T${op.toolNumber} without proper tool change`);
      } else if ((op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting') && !toolIntroduced) {
        warnings.push(`Machining operation at index ${i} without explicit tool change`);
      }
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  private static validateCoordinateContinuity(operations: any[]): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];
    
    let currentPos = { x: 0, y: 0, z: 0 };
    
    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      if (op.coordinates) {
        const newPos = {
          x: op.coordinates.x ?? currentPos.x,
          y: op.coordinates.y ?? currentPos.y,
          z: op.coordinates.z ?? currentPos.z
        };
        
        // Check for dangerous rapid descents into material
        if (op.type === 'movement' && newPos.z < currentPos.z && newPos.z < -1) {
          const distance = this.calculateDistance(currentPos, newPos);
          if (distance > 50) {
            warnings.push(`Large rapid movement (${distance.toFixed(1)}mm) at operation ${i} may be unsafe`);
          }
        }
        
        // Check for impossible coordinate jumps
        const xyDistance = Math.sqrt(
          Math.pow(newPos.x - currentPos.x, 2) + 
          Math.pow(newPos.y - currentPos.y, 2)
        );
        if (xyDistance > 1000) {
          warnings.push(`Very large coordinate jump (${xyDistance.toFixed(1)}mm) at operation ${i}`);
        }
        
        currentPos = newPos;
      }
    }

    return { isValid: errors.length === 0, errors, warnings };
  }

  private static validateRapidMovements(operations: any[]): {
    warnings: string[];
  } {
    const warnings: string[] = [];
    
    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      if (op.type === 'movement' && op.coordinates?.z && op.coordinates.z < 0) {
        // Rapid movement below workpiece surface
        warnings.push(`Rapid movement below surface (Z${op.coordinates.z}) at operation ${i} - verify clearance`);
      }
    }

    return { warnings };
  }

  private static validateToolIntegrity(operations: any[]): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    const toolsUsed = new Set<number>();
    const toolsIntroduced = new Set<number>();
    
    for (const op of operations) {
      if (op.type === 'tool_change' && op.toolNumber) {
        toolsIntroduced.add(op.toolNumber);
      }
      
      if (op.toolNumber && (op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting')) {
        toolsUsed.add(op.toolNumber);
      }
    }
    
    for (const tool of toolsUsed) {
      if (!toolsIntroduced.has(tool)) {
        errors.push(`Tool T${tool} used without proper introduction`);
      }
    }

    return { isValid: errors.length === 0, errors };
  }

  private static optimizeMaterialUsage(operations: any[], options: OptimizationOptions): {
    operations: any[];
    improvement?: { type: string; description: string; timeSaving: number; };
  } {
    let optimized = [...operations];
    let improvementsCount = 0;
    let materialSaved = 0;

    // 1. Optimize approach and exit distances
    const approachResult = this.optimizeApproachExitPaths(optimized);
    optimized = approachResult.operations;
    improvementsCount += approachResult.reductionsCount;

    // 2. Merge adjacent cutting operations with same tool
    const mergeResult = this.mergeAdjacentOperations(optimized);
    optimized = mergeResult.operations;
    improvementsCount += mergeResult.mergesCount;

    // 3. Optimize cutting direction based on material
    const directionResult = this.optimizeCuttingDirection(optimized, options.material);
    optimized = directionResult.operations;
    improvementsCount += directionResult.optimizationsCount;

    // 4. Remove unnecessary air cuts and positioning moves
    const airCutResult = this.removeUnnecessaryAirCuts(optimized);
    optimized = airCutResult.operations;
    improvementsCount += airCutResult.removedCount;

    materialSaved = improvementsCount * 0.1; // Rough estimate of material saved

    const improvement = improvementsCount > 0 ? {
      type: 'material_usage_optimization',
      description: `Applied ${improvementsCount} material usage optimizations: reduced waste paths, optimized cutting direction, merged adjacent operations`,
      timeSaving: Math.round(materialSaved * 2), // Time saved from reduced waste
    } : undefined;

    return {
      operations: optimized,
      improvement,
    };
  }

  private static optimizeApproachExitPaths(operations: any[]): {
    operations: any[];
    reductionsCount: number;
  } {
    const optimized: any[] = [];
    let reductionsCount = 0;
    let i = 0;

    while (i < operations.length) {
      const op = operations[i];
      
      // Look for long approach moves that can be shortened
      if (op.type === 'movement' && op.coordinates && 
          i + 1 < operations.length && 
          operations[i + 1].type === 'cutting') {
        
        const nextOp = operations[i + 1];
        if (nextOp.coordinates) {
          // Calculate if we can shorten the approach move
          const distance = this.calculateDistance(op.coordinates, nextOp.coordinates);
          
          if (distance > 5.0) { // If approach is longer than 5mm
            // Create shortened approach move
            const shortenedOp = {
              ...op,
              coordinates: {
                x: nextOp.coordinates.x - (nextOp.coordinates.x - op.coordinates.x) * 0.3,
                y: nextOp.coordinates.y - (nextOp.coordinates.y - op.coordinates.y) * 0.3,
                z: op.coordinates.z
              }
            };
            optimized.push(shortenedOp);
            reductionsCount++;
          } else {
            optimized.push(op);
          }
        } else {
          optimized.push(op);
        }
      } else {
        optimized.push(op);
      }
      
      i++;
    }

    return {
      operations: optimized,
      reductionsCount
    };
  }

  private static mergeAdjacentOperations(operations: any[]): {
    operations: any[];
    mergesCount: number;
  } {
    const optimized: any[] = [];
    let mergesCount = 0;
    let i = 0;

    while (i < operations.length) {
      const op = operations[i];
      
      // Look for adjacent cutting operations with same tool that can be merged
      if ((op.type === 'cutting' || op.type === 'milling') && 
          op.coordinates &&
          i + 1 < operations.length) {
        
        const nextOp = operations[i + 1];
        
        if (nextOp.type === op.type && 
            nextOp.coordinates &&
            op.toolNumber === nextOp.toolNumber &&
            op.feedRate === nextOp.feedRate) {
          
          // Check if operations are adjacent (within 2mm)
          const distance = this.calculateDistance(op.coordinates, nextOp.coordinates);
          
          if (distance <= 2.0) {
            // Create merged operation that goes directly from start to end
            const mergedOp = {
              ...op,
              coordinates: nextOp.coordinates,
              command: nextOp.command || op.command
            };
            optimized.push(mergedOp);
            mergesCount++;
            i += 2; // Skip the next operation as it's been merged
            continue;
          }
        }
      }
      
      optimized.push(op);
      i++;
    }

    return {
      operations: optimized,
      mergesCount
    };
  }

  private static optimizeCuttingDirection(operations: any[], material: string): {
    operations: any[];
    optimizationsCount: number;
  } {
    // For materials like aluminum, prefer climb milling (G02 over G03 when appropriate)
    const optimized = operations.map(op => {
      if (op.type === 'milling' && (op.command.startsWith('G03'))) {
        // Convert conventional milling to climb milling for aluminum/soft materials
        if (material.toLowerCase().includes('aluminum') || 
            material.toLowerCase().includes('plastic')) {
          return {
            ...op,
            command: op.command.replace('G03', 'G02')
          };
        }
      }
      return op;
    });

    const optimizationsCount = operations.filter((op, i) => 
      op.command !== optimized[i].command
    ).length;

    return {
      operations: optimized,
      optimizationsCount
    };
  }

  private static removeUnnecessaryAirCuts(operations: any[]): {
    operations: any[];
    removedCount: number;
  } {
    const optimized: any[] = [];
    let removedCount = 0;

    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      // Remove redundant positioning moves
      if (op.type === 'movement' && op.coordinates) {
        // Check if next operation goes to the same position
        if (i + 1 < operations.length) {
          const nextOp = operations[i + 1];
          if (nextOp.coordinates &&
              Math.abs((op.coordinates.x || 0) - (nextOp.coordinates.x || 0)) < 0.01 &&
              Math.abs((op.coordinates.y || 0) - (nextOp.coordinates.y || 0)) < 0.01 &&
              Math.abs((op.coordinates.z || 0) - (nextOp.coordinates.z || 0)) < 0.01) {
            // Skip this redundant move
            removedCount++;
            continue;
          }
        }
      }
      
      optimized.push(op);
    }

    return {
      operations: optimized,
      removedCount
    };
  }

  private static optimizeToolChanges(operations: any[]): {
    operations: any[];
    improvement?: { type: string; description: string; timeSaving: number; };
  } {
    // SAFETY: Preserve all operations in original order, only remove redundant tool changes
    const newOperations: any[] = [];
    let currentTool = -1;
    let toolChangesRemoved = 0;
    const originalToolChanges = operations.filter(op => op.type === 'tool_change').length;

    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      if (op.type === 'tool_change') {
        const toolNumber = op.toolNumber || op.parameters?.T || 1;
        
        // Only skip if this is truly redundant (same tool as current)
        if (currentTool !== toolNumber) {
          // Update the operation to ensure consistency
          const optimizedToolChange = {
            ...op,
            toolNumber,
            parameters: { ...op.parameters, T: toolNumber },
            command: op.command || `T${toolNumber} M06`
          };
          newOperations.push(optimizedToolChange);
          currentTool = toolNumber;
        } else {
          // This is a redundant tool change, increment counter
          toolChangesRemoved++;
        }
      } else {
        // Preserve all non-tool-change operations exactly as they are
        // Update current tool if operation specifies one
        if (op.toolNumber && op.toolNumber !== currentTool) {
          currentTool = op.toolNumber;
        } else if (op.parameters?.T && op.parameters.T !== currentTool) {
          currentTool = op.parameters.T;
        }
        
        newOperations.push({ ...op });
      }
    }

    const improvement = toolChangesRemoved > 0 ? {
      type: 'tool_change_optimization',
      description: `Removed ${toolChangesRemoved} redundant tool changes while preserving all operations`,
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
    // SAFETY: Only optimize rapid movements between features, NEVER reorder cutting operations
    // Identify feature groups (sequences of machining operations with the same tool)
    const featureGroups = this.identifyFeatureGroups(operations);
    
    if (featureGroups.length < 2) {
      // Not enough separate features to optimize
      return { operations };
    }

    // Only optimize the order of feature groups, preserving internal sequences
    const optimizedGroupOrder = this.optimizeFeatureGroupOrder(featureGroups);
    
    // Rebuild operations with optimized feature order but preserved internal sequences
    const newOperations: any[] = [];
    let rapidMovementsOptimized = 0;
    
    for (let i = 0; i < optimizedGroupOrder.length; i++) {
      const group = optimizedGroupOrder[i];
      
      // Add all operations in this feature group in their original order
      newOperations.push(...group.operations);
      
      // Count rapid movements that were potentially optimized
      if (i > 0) {
        const prevGroup = optimizedGroupOrder[i - 1];
        const originalGroupIndex = featureGroups.findIndex(g => g === group);
        const prevOriginalIndex = featureGroups.findIndex(g => g === prevGroup);
        
        if (Math.abs(originalGroupIndex - prevOriginalIndex) > 1) {
          rapidMovementsOptimized++;
        }
      }
    }

    const improvement = rapidMovementsOptimized > 0 ? {
      type: 'path_optimization',
      description: `Optimized travel between ${rapidMovementsOptimized} feature groups while preserving cutting sequences`,
      timeSaving: Math.round(rapidMovementsOptimized * 0.5), // Conservative estimate
    } : undefined;

    return {
      operations: newOperations,
      improvement,
    };
  }

  private static identifyFeatureGroups(operations: any[]): Array<{
    tool: number;
    startIndex: number;
    endIndex: number;
    operations: any[];
    centerPoint?: { x: number; y: number; z: number };
  }> {
    const groups: Array<{
      tool: number;
      startIndex: number;
      endIndex: number;
      operations: any[];
      centerPoint?: { x: number; y: number; z: number };
    }> = [];
    
    let currentTool = -1;
    let currentGroupStart = 0;
    let currentGroupOps: any[] = [];

    for (let i = 0; i < operations.length; i++) {
      const op = operations[i];
      
      // Detect tool changes or significant gaps
      const opTool = op.toolNumber || op.parameters?.T || currentTool;
      
      if (opTool !== currentTool && currentGroupOps.length > 0) {
        // End current group
        const centerPoint = this.calculateGroupCenterPoint(currentGroupOps);
        groups.push({
          tool: currentTool,
          startIndex: currentGroupStart,
          endIndex: i - 1,
          operations: [...currentGroupOps],
          centerPoint
        });
        
        // Start new group
        currentGroupStart = i;
        currentGroupOps = [op];
        currentTool = opTool;
      } else {
        // Continue current group
        currentGroupOps.push(op);
        if (currentTool === -1) currentTool = opTool;
      }
    }

    // Add final group
    if (currentGroupOps.length > 0) {
      const centerPoint = this.calculateGroupCenterPoint(currentGroupOps);
      groups.push({
        tool: currentTool,
        startIndex: currentGroupStart,
        endIndex: operations.length - 1,
        operations: currentGroupOps,
        centerPoint
      });
    }

    return groups;
  }

  private static calculateGroupCenterPoint(operations: any[]): { x: number; y: number; z: number } | undefined {
    const coordOps = operations.filter(op => op.coordinates);
    if (coordOps.length === 0) return undefined;

    let sumX = 0, sumY = 0, sumZ = 0;
    let count = 0;

    for (const op of coordOps) {
      if (op.coordinates.x !== undefined) {
        sumX += op.coordinates.x;
        count++;
      }
      if (op.coordinates.y !== undefined) {
        sumY += op.coordinates.y;
      }
      if (op.coordinates.z !== undefined) {
        sumZ += op.coordinates.z;
      }
    }

    return count > 0 ? {
      x: sumX / count,
      y: sumY / count,
      z: sumZ / count
    } : undefined;
  }

  private static optimizeFeatureGroupOrder(groups: Array<{
    tool: number;
    startIndex: number;
    endIndex: number;
    operations: any[];
    centerPoint?: { x: number; y: number; z: number };
  }>): Array<{
    tool: number;
    startIndex: number;
    endIndex: number;
    operations: any[];
    centerPoint?: { x: number; y: number; z: number };
  }> {
    if (groups.length <= 2) return groups;

    // Group by tool to avoid unnecessary tool changes
    const toolGroups = new Map<number, typeof groups>();
    for (const group of groups) {
      if (!toolGroups.has(group.tool)) {
        toolGroups.set(group.tool, []);
      }
      toolGroups.get(group.tool)!.push(group);
    }

    // Optimize order within each tool group using nearest neighbor
    const optimizedOrder: typeof groups = [];
    
    for (const [tool, toolGroup] of toolGroups) {
      if (toolGroup.length === 1) {
        optimizedOrder.push(...toolGroup);
        continue;
      }

      // Simple nearest neighbor for groups with center points
      const withCenters = toolGroup.filter(g => g.centerPoint);
      const withoutCenters = toolGroup.filter(g => !g.centerPoint);

      if (withCenters.length > 1) {
        const visited = new Set<number>();
        const orderedGroups = [withCenters[0]];
        visited.add(0);

        while (visited.size < withCenters.length) {
          const current = orderedGroups[orderedGroups.length - 1];
          let nearestIndex = -1;
          let nearestDistance = Infinity;

          for (let i = 0; i < withCenters.length; i++) {
            if (visited.has(i) || !current.centerPoint || !withCenters[i].centerPoint) continue;

            const distance = this.calculateDistance(current.centerPoint!, withCenters[i].centerPoint!);
            if (distance < nearestDistance) {
              nearestDistance = distance;
              nearestIndex = i;
            }
          }

          if (nearestIndex !== -1) {
            visited.add(nearestIndex);
            orderedGroups.push(withCenters[nearestIndex]);
          }
        }

        optimizedOrder.push(...orderedGroups, ...withoutCenters);
      } else {
        optimizedOrder.push(...toolGroup);
      }
    }

    return optimizedOrder;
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
    lines.push('G94 ; Feed rate per minute');
    lines.push('');

    // State tracking for modal commands
    let currentTool = -1;
    let currentSpindleSpeed = -1;
    let currentFeedRate = -1;
    let spindleState = 'off'; // 'off', 'cw', 'ccw'
    let coolantState = 'off';

    for (const op of operations) {
      // Handle all operation types comprehensively
      switch (op.type) {
        case 'tool_change':
          const toolNumber = op.toolNumber || op.parameters?.T || 1;
          if (currentTool !== toolNumber) {
            lines.push(`; Tool change to T${toolNumber}`);
            lines.push(`T${toolNumber} M06`);
            currentTool = toolNumber;
            // Reset spindle state on tool change for safety
            if (spindleState !== 'off') {
              lines.push('M05 ; Spindle stop for tool change');
              spindleState = 'off';
              currentSpindleSpeed = -1;
            }
          }
          break;

        case 'speed_change':
          // Handle spindle speed and state changes
          if (op.command.includes('M03')) {
            const speed = op.spindleSpeed || op.parameters?.S || currentSpindleSpeed;
            if (speed > 0 && (spindleState !== 'cw' || currentSpindleSpeed !== speed)) {
              lines.push(`M03 S${speed} ; Spindle CW, ${speed} RPM`);
              spindleState = 'cw';
              currentSpindleSpeed = speed;
            }
          } else if (op.command.includes('M04')) {
            const speed = op.spindleSpeed || op.parameters?.S || currentSpindleSpeed;
            if (speed > 0 && (spindleState !== 'ccw' || currentSpindleSpeed !== speed)) {
              lines.push(`M04 S${speed} ; Spindle CCW, ${speed} RPM`);
              spindleState = 'ccw';
              currentSpindleSpeed = speed;
            }
          } else if (op.command.includes('M05')) {
            if (spindleState !== 'off') {
              lines.push('M05 ; Spindle stop');
              spindleState = 'off';
            }
          } else if (op.command.includes('M08')) {
            if (coolantState !== 'on') {
              lines.push('M08 ; Coolant on');
              coolantState = 'on';
            }
          } else if (op.command.includes('M09')) {
            if (coolantState !== 'off') {
              lines.push('M09 ; Coolant off');
              coolantState = 'off';
            }
          } else if (op.parameters?.S) {
            // Standalone spindle speed change
            const speed = op.parameters.S;
            if (currentSpindleSpeed !== speed && spindleState !== 'off') {
              lines.push(`S${speed} ; Spindle speed ${speed} RPM`);
              currentSpindleSpeed = speed;
            }
          } else if (op.parameters?.F) {
            // Standalone feed rate change
            const feed = op.parameters.F;
            if (currentFeedRate !== feed) {
              lines.push(`F${feed} ; Feed rate ${feed} mm/min`);
              currentFeedRate = feed;
            }
          }
          break;

        case 'movement':
        case 'drilling':
        case 'milling':
        case 'cutting':
          // Ensure spindle is on for machining operations
          if ((op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting') && 
              spindleState === 'off' && op.spindleSpeed) {
            lines.push(`M03 S${op.spindleSpeed} ; Spindle on for machining`);
            spindleState = 'cw';
            currentSpindleSpeed = op.spindleSpeed;
          }

          // Update feed rate if changed
          if (op.feedRate && currentFeedRate !== op.feedRate) {
            currentFeedRate = op.feedRate;
          }

          // Generate movement command
          let command = this.determineGCode(op);
          
          if (op.coordinates || op.feedRate || command) {
            let line = command;
            
            // Add coordinates
            if (op.coordinates?.x !== undefined) line += ` X${op.coordinates.x}`;
            if (op.coordinates?.y !== undefined) line += ` Y${op.coordinates.y}`;
            if (op.coordinates?.z !== undefined) line += ` Z${op.coordinates.z}`;
            
            // Add parameters
            if (op.feedRate && op.feedRate !== currentFeedRate) {
              line += ` F${op.feedRate}`;
              currentFeedRate = op.feedRate;
            }
            if (op.parameters?.I !== undefined) line += ` I${op.parameters.I}`;
            if (op.parameters?.J !== undefined) line += ` J${op.parameters.J}`;
            if (op.parameters?.K !== undefined) line += ` K${op.parameters.K}`;
            if (op.parameters?.R !== undefined) line += ` R${op.parameters.R}`;
            
            lines.push(line);
          }
          break;

        default:
          // Handle any other operation types by preserving original command
          if (op.command) {
            lines.push(op.command);
          }
          break;
      }
    }

    // Add safe shutdown sequence
    lines.push('');
    lines.push('; Program end sequence');
    if (spindleState !== 'off') {
      lines.push('M05 ; Spindle stop');
    }
    if (coolantState !== 'off') {
      lines.push('M09 ; Coolant off');
    }
    lines.push('G00 Z50 ; Retract to safe height');
    lines.push('M30 ; Program end and rewind');

    return lines.join('\n');
  }

  private static determineGCode(op: any): string {
    // Determine appropriate G-code based on operation type and original command
    switch (op.type) {
      case 'movement':
        // Use rapid for positioning moves, linear for cutting moves
        return op.coordinates?.z && op.coordinates.z < 0 ? 'G01' : 'G00';
      
      case 'drilling':
        // Use appropriate drilling cycle or linear interpolation
        if (op.command.startsWith('G8')) {
          return op.command.split(' ')[0]; // Preserve drilling cycle
        }
        return 'G01';
      
      case 'milling':
      case 'cutting':
        // Preserve arc commands or use linear
        if (op.command.startsWith('G02') || op.command.startsWith('G03')) {
          return op.command.substring(0, 3);
        }
        return 'G01';
      
      default:
        // Try to extract G-code from original command
        if (op.command) {
          const gMatch = op.command.match(/^(G\d+)/);
          if (gMatch) return gMatch[1];
        }
        return 'G01'; // Safe default
    }
  }
}
