import { MCRParser } from './mcrParser';
import type { Pattern } from '@shared/schema';

interface DetectedPattern {
  type: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  confidence: number;
  suggestion: string;
  estimatedTimeSaving: number;
  metadata: any;
}

export class PatternDetectionEngine {
  static detectPatterns(content: string, filename: string): DetectedPattern[] {
    const parsed = MCRParser.parse(content, filename);
    const patterns: DetectedPattern[] = [];

    // Pattern 1: Redundant Tool Changes
    patterns.push(...this.detectRedundantToolChanges(parsed.operations));
    
    // Pattern 2: Inefficient Path Sequence
    patterns.push(...this.detectInefficientPaths(parsed.operations));
    
    // Pattern 3: Suboptimal Speed/Feed Settings
    patterns.push(...this.detectSuboptimalSpeedFeeds(parsed.operations));
    
    // Pattern 4: Unnecessary Retractions
    patterns.push(...this.detectUnnecessaryRetractions(parsed.operations));
    
    // Pattern 5: Missing Optimizations
    patterns.push(...this.detectMissingOptimizations(parsed.operations));

    return patterns;
  }

  private static detectRedundantToolChanges(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    const toolChanges = operations.filter(op => op.type === 'tool_change');
    
    let redundantChanges = 0;
    let currentTool = null;

    for (let i = 0; i < toolChanges.length; i++) {
      const toolChange = toolChanges[i];
      // Fix critical bug: properly handle case when toolChanges[i + 1] is undefined
      const nextToolIndex = i + 1 < toolChanges.length ? operations.indexOf(toolChanges[i + 1]) : operations.length;
      const nextOperations = operations.slice(operations.indexOf(toolChange) + 1, nextToolIndex);
      
      // Check if tool is used before next change
      const toolUsed = nextOperations.some(op => 
        op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
      );

      if (!toolUsed && i < toolChanges.length - 1) {
        redundantChanges++;
      }

      // Check for consecutive tool changes to same tool
      if (currentTool === toolChange.toolNumber) {
        redundantChanges++;
      }
      currentTool = toolChange.toolNumber;
    }

    if (redundantChanges > 0) {
      // Calculate confidence based on redundant/total ratio instead of fixed values
      const redundancyRatio = redundantChanges / toolChanges.length;
      const baseConfidence = 50;
      const confidence = Math.min(90, baseConfidence + (redundancyRatio * 40));
      
      patterns.push({
        type: 'redundant_tool_changes',
        description: `Found ${redundantChanges} unnecessary tool changes that can be optimized`,
        impact: redundantChanges > 5 ? 'high' : redundantChanges > 2 ? 'medium' : 'low',
        confidence: Math.round(confidence),
        suggestion: 'Consolidate operations to minimize tool changes and remove unnecessary tool selections',
        estimatedTimeSaving: redundantChanges * 2, // 2 minutes per redundant tool change
        metadata: {
          redundantChanges,
          totalToolChanges: toolChanges.length,
          redundancyRatio: Math.round(redundancyRatio * 100) / 100,
        },
      });
    }

    return patterns;
  }

  private static detectInefficientPaths(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // Restrict analysis to non-cutting travel moves only (rapid positioning/movements)
    const travelOps = operations.filter(op => {
      // Include only positioning moves, not cutting/drilling/milling operations
      return (op.type === 'movement' || 
              op.command?.startsWith('G00') || // Rapid positioning
              (op.command?.startsWith('G01') && op.type === 'movement')) && // Linear movement but not cutting
             op.coordinates;
    });
    
    if (travelOps.length < 3) return patterns;

    let totalDistance = 0;
    let optimizableDistance = 0;
    let longTravelCount = 0;

    for (let i = 1; i < travelOps.length; i++) {
      const prev = travelOps[i - 1];
      const curr = travelOps[i];
      
      if (prev.coordinates && curr.coordinates) {
        // Include Z coordinate in 3D distance calculation
        const distance = Math.sqrt(
          Math.pow((curr.coordinates.x || 0) - (prev.coordinates.x || 0), 2) +
          Math.pow((curr.coordinates.y || 0) - (prev.coordinates.y || 0), 2) +
          Math.pow((curr.coordinates.z || 0) - (prev.coordinates.z || 0), 2)
        );
        
        totalDistance += distance;
        
        // Check if this could be optimized - more sophisticated heuristic
        if (distance > 50) { // movements > 50mm could potentially be optimized
          longTravelCount++;
          // Conservative optimization estimate based on typical path reorganization
          const optimizationPotential = Math.min(distance * 0.25, distance - 20); // 25% or at least 20mm reduction
          optimizableDistance += optimizationPotential;
        }
      }
    }

    const optimizablePercentage = totalDistance > 0 ? (optimizableDistance / totalDistance) * 100 : 0;
    
    if (optimizableDistance > totalDistance * 0.1) { // If we can optimize > 10% of total distance
      // Use rapid rate (typically 5000-15000 mm/min) for time estimation
      const rapidRate = 8000; // Conservative rapid rate estimate in mm/min
      const timeSaving = Math.round(optimizableDistance / rapidRate); // in minutes
      
      // Calculate confidence based on sample size and optimization potential
      const sampleSizeBonus = Math.min(15, travelOps.length); // Up to 15 points for good sample
      const optimizationBonus = Math.min(20, optimizablePercentage); // Up to 20 points for high optimization potential
      const consistencyBonus = longTravelCount > travelOps.length * 0.3 ? 10 : 5; // Bonus for consistent pattern
      
      const confidence = Math.min(85, Math.max(50, 45 + sampleSizeBonus + optimizationBonus + consistencyBonus));
      
      patterns.push({
        type: 'inefficient_path_sequence',
        description: 'Tool path can be optimized for better material flow and reduced travel time',
        impact: timeSaving > 10 ? 'high' : timeSaving > 5 ? 'medium' : 'low',
        confidence: Math.round(confidence),
        suggestion: 'Reorder operations to minimize tool travel distance and optimize path sequence',
        estimatedTimeSaving: timeSaving,
        metadata: {
          totalDistance: Math.round(totalDistance),
          optimizableDistance: Math.round(optimizableDistance),
          travelOperations: travelOps.length,
          longTravelMoves: longTravelCount,
          optimizablePercentage: Math.round(optimizablePercentage * 10) / 10,
          averageDistance: Math.round(totalDistance / travelOps.length * 10) / 10,
        },
      });
    }

    return patterns;
  }

  private static detectSuboptimalSpeedFeeds(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    const machiningOps = operations.filter(op => 
      op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting'
    );

    if (machiningOps.length === 0) return patterns;

    // Track effective state across operations
    let currentSpindleSpeed = 1000; // Default conservative value
    let currentFeedRate = 200; // Default conservative value
    
    let lowSpeedCount = 0;
    let lowFeedCount = 0;
    const speedValues: number[] = [];
    const feedValues: number[] = [];

    // Build state-aware analysis by scanning all operations
    for (const op of operations) {
      // Update current state from speed changes
      if (op.spindleSpeed !== undefined) {
        currentSpindleSpeed = op.spindleSpeed;
      }
      if (op.feedRate !== undefined) {
        currentFeedRate = op.feedRate;
      }

      // Analyze machining operations with current effective state
      if (op.type === 'drilling' || op.type === 'milling' || op.type === 'cutting') {
        const effectiveSpeed = op.spindleSpeed ?? currentSpindleSpeed;
        const effectiveFeed = op.feedRate ?? currentFeedRate;
        
        speedValues.push(effectiveSpeed);
        feedValues.push(effectiveFeed);
        
        // Conservative thresholds for aluminum (can be material-specific later)
        if (effectiveSpeed < 1000) {
          lowSpeedCount++;
        }
        if (effectiveFeed < 200) {
          lowFeedCount++;
        }
      }
    }

    const totalMachiningOps = machiningOps.length;
    const lowSpeedPercent = (lowSpeedCount / totalMachiningOps) * 100;
    const lowFeedPercent = (lowFeedCount / totalMachiningOps) * 100;

    if (lowSpeedPercent > 30 || lowFeedPercent > 30) {
      // Calculate confidence based on consistency and magnitude of deviations
      const avgSpeed = speedValues.reduce((a, b) => a + b, 0) / speedValues.length;
      const avgFeed = feedValues.reduce((a, b) => a + b, 0) / feedValues.length;
      
      const speedDeviation = Math.abs(1000 - avgSpeed) / 1000;
      const feedDeviation = Math.abs(200 - avgFeed) / 200;
      const maxDeviation = Math.max(speedDeviation, feedDeviation);
      
      // Base confidence on sample size and deviation magnitude
      const sampleSizeBonus = Math.min(20, totalMachiningOps * 2); // Up to 20 points for sample size
      const deviationPenalty = maxDeviation * 30; // Reduce confidence for extreme deviations
      const confidence = Math.min(85, Math.max(50, 60 + sampleSizeBonus - deviationPenalty));
      
      const estimatedSaving = Math.round(totalMachiningOps * 0.1); // 6 seconds per operation
      
      patterns.push({
        type: 'suboptimal_speed_feeds',
        description: `Cutting speeds and feed rates can be increased for ${Math.max(lowSpeedPercent, lowFeedPercent).toFixed(0)}% of operations`,
        impact: estimatedSaving > 8 ? 'high' : estimatedSaving > 4 ? 'medium' : 'low',
        confidence: Math.round(confidence),
        suggestion: 'Increase spindle speeds and feed rates within safe operating parameters for the material',
        estimatedTimeSaving: estimatedSaving,
        metadata: {
          lowSpeedOperations: lowSpeedCount,
          lowFeedOperations: lowFeedCount,
          totalMachiningOperations: totalMachiningOps,
          averageSpeed: Math.round(avgSpeed),
          averageFeed: Math.round(avgFeed),
          speedConsistency: Math.round((1 - speedDeviation) * 100),
          feedConsistency: Math.round((1 - feedDeviation) * 100),
        },
      });
    }

    return patterns;
  }

  private static detectUnnecessaryRetractions(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // Expand analysis beyond just 'movement' type - include all operations with Z coordinates
    const zOperations = operations.filter(op => op.coordinates?.z !== undefined);
    
    if (zOperations.length < 3) return patterns;
    
    let unnecessaryRetractions = 0;
    let totalRetractions = 0;
    let excessiveRetractions = 0;
    const safeZThreshold = 5; // Safe clearance height in mm
    const excessiveRetractionThreshold = 15; // Movements > 15mm up considered potentially excessive

    for (let i = 1; i < zOperations.length - 1; i++) {
      const prev = zOperations[i - 1];
      const current = zOperations[i];
      const next = zOperations[i + 1];
      
      if (prev.coordinates?.z !== undefined && 
          current.coordinates?.z !== undefined && 
          next.coordinates?.z !== undefined) {
        
        const prevZ = prev.coordinates.z;
        const currentZ = current.coordinates.z;
        const nextZ = next.coordinates.z;
        
        // Detect upward Z movement (potential retraction)
        const upwardMovement = currentZ - prevZ;
        const downwardMovement = currentZ - nextZ;
        
        if (upwardMovement > safeZThreshold) {
          totalRetractions++;
          
          // Check for excessive retraction followed by immediate plunge
          if (upwardMovement > excessiveRetractionThreshold && downwardMovement > safeZThreshold) {
            // Look at operation types to understand context
            const prevIsCutting = this.isCuttingOperation(prev);
            const nextIsCutting = this.isCuttingOperation(next);
            
            // Unnecessary if retracting excessively between cutting operations at similar Z levels
            if (prevIsCutting && nextIsCutting && Math.abs(prevZ - nextZ) < safeZThreshold) {
              unnecessaryRetractions++;
            }
            
            excessiveRetractions++;
          }
          
          // Also check for consecutive retractions without intermediate cutting
          if (i < zOperations.length - 2) {
            const nextNext = zOperations[i + 2];
            if (nextNext.coordinates?.z !== undefined) {
              const nextUpward = nextNext.coordinates.z - nextZ;
              if (nextUpward > safeZThreshold && !this.isCuttingOperation(next)) {
                unnecessaryRetractions++;
              }
            }
          }
        }
      }
    }

    if (unnecessaryRetractions > 0 || excessiveRetractions > 0) {
      // Calculate confidence based on frequency and pattern consistency
      const retractionFrequency = totalRetractions > 0 ? unnecessaryRetractions / totalRetractions : 0;
      const sampleSize = Math.min(zOperations.length / 10, 20); // Up to 20 points for sample size
      const patternStrength = Math.min(30, retractionFrequency * 100); // Up to 30 points for high frequency
      const consistencyBonus = excessiveRetractions > totalRetractions * 0.2 ? 15 : 5; // Bonus for consistent excessive patterns
      
      const baseConfidence = 45;
      const confidence = Math.min(85, Math.max(50, baseConfidence + sampleSize + patternStrength + consistencyBonus));
      
      const totalProblematicRetractions = Math.max(unnecessaryRetractions, excessiveRetractions);
      
      patterns.push({
        type: 'unnecessary_retractions',
        description: `Found ${totalProblematicRetractions} excessive or unnecessary retractions that can be optimized`,
        impact: totalProblematicRetractions > 10 ? 'high' : totalProblematicRetractions > 5 ? 'medium' : 'low',
        confidence: Math.round(confidence),
        suggestion: 'Optimize Z-axis movements to reduce unnecessary retractions while maintaining safety clearances',
        estimatedTimeSaving: totalProblematicRetractions * 0.2, // 12 seconds per unnecessary retraction
        metadata: {
          unnecessaryRetractions,
          excessiveRetractions,
          totalRetractions,
          totalZOperations: zOperations.length,
          retractionFrequency: Math.round(retractionFrequency * 100) / 100,
          averageRetractionHeight: totalRetractions > 0 ? Math.round((unnecessaryRetractions + excessiveRetractions) / totalRetractions * 10) / 10 : 0,
        },
      });
    }

    return patterns;
  }
  
  private static isCuttingOperation(operation: any): boolean {
    return operation.type === 'drilling' || 
           operation.type === 'milling' || 
           operation.type === 'cutting' ||
           (operation.command && (
             operation.command.includes('G81') || // Drilling cycle
             operation.command.includes('G82') || // Drilling cycle with dwell
             operation.command.includes('G83')    // Peck drilling
           ));
  }

  private static detectMissingOptimizations(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // Check for missing ramping on entries
    const drillingOps = operations.filter(op => op.type === 'drilling');
    const rampingCandidates = drillingOps.filter(op => {
      // Enhanced heuristic: operations with direct plunge could benefit from ramping
      return op.coordinates?.z && op.coordinates.z < -5;
    });

    if (rampingCandidates.length > 0 && drillingOps.length > 0) {
      // Calculate confidence based on drilling depth and frequency
      const rampingRatio = rampingCandidates.length / drillingOps.length;
      const avgDepth = rampingCandidates.reduce((sum, op) => sum + Math.abs(op.coordinates?.z || 0), 0) / rampingCandidates.length;
      
      // Base confidence on ratio of deep drilling operations and their depth
      const ratioBonus = Math.min(25, rampingRatio * 50); // Up to 25 points for high ratio
      const depthBonus = Math.min(20, (avgDepth - 5) * 2); // Up to 20 points for deeper operations
      const sampleBonus = Math.min(10, drillingOps.length); // Up to 10 points for good sample size
      
      const baseConfidence = 45;
      const confidence = Math.min(80, Math.max(50, baseConfidence + ratioBonus + depthBonus + sampleBonus));
      
      patterns.push({
        type: 'missing_ramping',
        description: `${rampingCandidates.length} drilling operations could benefit from ramping entries`,
        impact: rampingCandidates.length > drillingOps.length * 0.6 ? 'high' : 'medium',
        confidence: Math.round(confidence),
        suggestion: 'Add ramping or helical entry moves for deep drilling operations to improve tool life and reduce tool wear',
        estimatedTimeSaving: 0, // No direct time saving, but improves quality and tool life
        metadata: {
          candidateOperations: rampingCandidates.length,
          totalDrillingOps: drillingOps.length,
          rampingRatio: Math.round(rampingRatio * 100) / 100,
          averageDepth: Math.round(avgDepth * 10) / 10,
          deepestOperation: Math.min(...rampingCandidates.map(op => op.coordinates?.z || 0)),
        },
      });
    }

    return patterns;
  }
}
