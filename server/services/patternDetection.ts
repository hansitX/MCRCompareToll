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
      const nextOperations = operations.slice(operations.indexOf(toolChange) + 1, operations.indexOf(toolChanges[i + 1]) || operations.length);
      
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
      patterns.push({
        type: 'redundant_tool_changes',
        description: `Found ${redundantChanges} unnecessary tool changes that can be optimized`,
        impact: redundantChanges > 5 ? 'high' : redundantChanges > 2 ? 'medium' : 'low',
        confidence: Math.min(95, 70 + (redundantChanges * 5)),
        suggestion: 'Consolidate operations to minimize tool changes and remove unnecessary tool selections',
        estimatedTimeSaving: redundantChanges * 2, // 2 minutes per redundant tool change
        metadata: {
          redundantChanges,
          totalToolChanges: toolChanges.length,
        },
      });
    }

    return patterns;
  }

  private static detectInefficientPaths(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    const movementOps = operations.filter(op => op.coordinates);
    
    if (movementOps.length < 3) return patterns;

    let totalDistance = 0;
    let optimizableDistance = 0;

    for (let i = 1; i < movementOps.length; i++) {
      const prev = movementOps[i - 1];
      const curr = movementOps[i];
      
      if (prev.coordinates && curr.coordinates) {
        const distance = Math.sqrt(
          Math.pow((curr.coordinates.x || 0) - (prev.coordinates.x || 0), 2) +
          Math.pow((curr.coordinates.y || 0) - (prev.coordinates.y || 0), 2)
        );
        
        totalDistance += distance;
        
        // Check if this could be optimized (simple heuristic)
        if (distance > 50) { // movements > 50mm could potentially be optimized
          optimizableDistance += distance * 0.3; // assume 30% reduction possible
        }
      }
    }

    if (optimizableDistance > totalDistance * 0.1) { // If we can optimize > 10% of total distance
      const timeSaving = Math.round(optimizableDistance / 1000 * 0.5); // rough estimate
      
      patterns.push({
        type: 'inefficient_path_sequence',
        description: 'Tool path can be optimized for better material flow and reduced travel time',
        impact: timeSaving > 10 ? 'high' : timeSaving > 5 ? 'medium' : 'low',
        confidence: 75,
        suggestion: 'Reorder operations to minimize tool travel distance and optimize path sequence',
        estimatedTimeSaving: timeSaving,
        metadata: {
          totalDistance: Math.round(totalDistance),
          optimizableDistance: Math.round(optimizableDistance),
          movementOperations: movementOps.length,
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

    let lowSpeedCount = 0;
    let lowFeedCount = 0;

    for (const op of machiningOps) {
      // Conservative thresholds for aluminum
      if (op.spindleSpeed && op.spindleSpeed < 1000) {
        lowSpeedCount++;
      }
      if (op.feedRate && op.feedRate < 200) {
        lowFeedCount++;
      }
    }

    const totalMachiningOps = machiningOps.length;
    if (totalMachiningOps > 0) {
      const lowSpeedPercent = (lowSpeedCount / totalMachiningOps) * 100;
      const lowFeedPercent = (lowFeedCount / totalMachiningOps) * 100;

      if (lowSpeedPercent > 30 || lowFeedPercent > 30) {
        const estimatedSaving = Math.round(totalMachiningOps * 0.1); // 6 seconds per operation
        
        patterns.push({
          type: 'suboptimal_speed_feeds',
          description: `Cutting speeds and feed rates can be increased for ${Math.max(lowSpeedPercent, lowFeedPercent).toFixed(0)}% of operations`,
          impact: estimatedSaving > 8 ? 'high' : estimatedSaving > 4 ? 'medium' : 'low',
          confidence: 80,
          suggestion: 'Increase spindle speeds and feed rates within safe operating parameters for the material',
          estimatedTimeSaving: estimatedSaving,
          metadata: {
            lowSpeedOperations: lowSpeedCount,
            lowFeedOperations: lowFeedCount,
            totalMachiningOperations: totalMachiningOps,
          },
        });
      }
    }

    return patterns;
  }

  private static detectUnnecessaryRetractions(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    const movements = operations.filter(op => op.type === 'movement' && op.coordinates?.z);
    
    let unnecessaryRetractions = 0;
    let lastZ = 0;

    for (let i = 1; i < movements.length; i++) {
      const current = movements[i];
      const prev = movements[i - 1];
      
      if (current.coordinates?.z && prev.coordinates?.z) {
        const zDiff = current.coordinates.z - prev.coordinates.z;
        
        // Check for excessive retraction followed by immediate plunge
        if (zDiff > 10 && i < movements.length - 1) {
          const next = movements[i + 1];
          if (next.coordinates?.z && next.coordinates.z < current.coordinates.z - 5) {
            unnecessaryRetractions++;
          }
        }
      }
    }

    if (unnecessaryRetractions > 0) {
      patterns.push({
        type: 'unnecessary_retractions',
        description: `Found ${unnecessaryRetractions} excessive retractions that can be optimized`,
        impact: unnecessaryRetractions > 10 ? 'high' : unnecessaryRetractions > 5 ? 'medium' : 'low',
        confidence: 85,
        suggestion: 'Optimize Z-axis movements to reduce unnecessary retractions while maintaining safety',
        estimatedTimeSaving: unnecessaryRetractions * 0.2, // 12 seconds per unnecessary retraction
        metadata: {
          unnecessaryRetractions,
          totalZMovements: movements.length,
        },
      });
    }

    return patterns;
  }

  private static detectMissingOptimizations(operations: any[]): DetectedPattern[] {
    const patterns: DetectedPattern[] = [];
    
    // Check for missing ramping on entries
    const drillingOps = operations.filter(op => op.type === 'drilling');
    const rampingCandidates = drillingOps.filter(op => {
      // Simple heuristic: operations with direct plunge could benefit from ramping
      return op.coordinates?.z && op.coordinates.z < -5;
    });

    if (rampingCandidates.length > 0) {
      patterns.push({
        type: 'missing_ramping',
        description: `${rampingCandidates.length} drilling operations could benefit from ramping entries`,
        impact: 'medium',
        confidence: 70,
        suggestion: 'Add ramping or helical entry moves for deep drilling operations to improve tool life',
        estimatedTimeSaving: 0, // No time saving, but improves quality
        metadata: {
          candidateOperations: rampingCandidates.length,
          totalDrillingOps: drillingOps.length,
        },
      });
    }

    return patterns;
  }
}
