import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { uploadMiddleware, handleUploadError } from "./middleware/upload";
import { MCRParser } from "./services/mcrParser";
import { PatternDetectionEngine } from "./services/patternDetection";
import { OptimizationEngine } from "./services/optimization";
import { ComparisonEngine } from "./services/comparison";
import { insertMcrFileSchema, insertProjectSchema, insertPatternSchema, insertComparisonSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Ensure mock user exists in database
  const mockUserId = "user_123";
  const mockUser = await storage.getUser(mockUserId);
  
  if (!mockUser) {
    console.log("Creating mock user for development...");
    await storage.createUser({
      id: mockUserId,
      username: "demo_user",
      email: "demo@example.com",
      password: "demo_password" // This is just for development
    });
    console.log("Mock user created successfully");
  }

  // Mock auth middleware - replace with real auth
  app.use((req, res, next) => {
    // Mock user session
    (req as any).user = {
      id: mockUserId,
      username: "demo_user",
      email: "demo@example.com"
    };
    next();
  });

  // Analytics endpoint
  app.get("/api/analytics", async (req, res) => {
    try {
      const user = (req as any).user;
      const analytics = await storage.getAnalytics(user.id);
      res.json(analytics);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch analytics" });
    }
  });

  // Timeseries analytics endpoint
  app.get("/api/analytics/timeseries", async (req, res) => {
    try {
      const user = (req as any).user;
      const { range } = req.query;
      
      // Parse the range parameter (e.g., "7d", "30d", "90d")
      let days = 7; // default
      if (typeof range === 'string') {
        const match = range.match(/^(\d+)d$/);
        if (match) {
          days = parseInt(match[1], 10);
        }
      }
      
      // Limit days to reasonable values
      days = Math.min(Math.max(days, 1), 365);
      
      const timeseries = await storage.getTimeseriesAnalytics(user.id, days);
      res.json(timeseries);
    } catch (error) {
      console.error("Timeseries analytics error:", error);
      res.status(500).json({ message: "Failed to fetch timeseries analytics" });
    }
  });

  // Projects endpoints
  app.get("/api/projects", async (req, res) => {
    try {
      const user = (req as any).user;
      const projects = await storage.getProjectsByUser(user.id);
      res.json(projects);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const user = (req as any).user;
      const projectData = insertProjectSchema.parse({
        ...req.body,
        userId: user.id
      });
      
      const project = await storage.createProject(projectData);
      
      await storage.createSystemLog({
        userId: user.id,
        action: "create",
        resource: "project",
        resourceId: project.id,
        details: { name: project.name }
      });
      
      res.status(201).json(project);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid project data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create project" });
      }
    }
  });

  app.put("/api/projects/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const user = (req as any).user;
      
      const project = await storage.updateProject(id, req.body);
      
      await storage.createSystemLog({
        userId: user.id,
        action: "update",
        resource: "project",
        resourceId: project.id,
        details: { changes: req.body }
      });
      
      res.json(project);
    } catch (error) {
      res.status(500).json({ message: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const user = (req as any).user;
      
      await storage.deleteProject(id);
      
      await storage.createSystemLog({
        userId: user.id,
        action: "delete",
        resource: "project",
        resourceId: id,
        details: {}
      });
      
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete project" });
    }
  });

  // MCR Files endpoints
  app.get("/api/mcr-files", async (req, res) => {
    try {
      const user = (req as any).user;
      const { projectId } = req.query;
      
      let files;
      if (projectId) {
        files = await storage.getMcrFilesByProject(projectId as string);
      } else {
        files = await storage.getMcrFilesByUser(user.id);
      }
      
      res.json(files);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch MCR files" });
    }
  });

  app.get("/api/mcr-files/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const file = await storage.getMcrFile(id);
      
      if (!file) {
        return res.status(404).json({ message: "MCR file not found" });
      }
      
      res.json(file);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch MCR file" });
    }
  });

  // File upload endpoint
  app.post("/api/mcr-files/upload", 
    uploadMiddleware.array('files', 10),
    handleUploadError,
    async (req: any, res: any) => {
      try {
        const user = (req as any).user;
        const files = req.files as Express.Multer.File[];
        const { projectId, autoAnalysis } = req.body;

        if (!files || files.length === 0) {
          return res.status(400).json({ message: "No files uploaded" });
        }

        const uploadedFiles = [];

        for (const file of files) {
          // Validate file content is not empty
          if (file.size === 0) {
            return res.status(400).json({ 
              message: `File '${file.originalname}' is empty` 
            });
          }

          // Validate file size (additional check beyond multer limits)
          if (file.size > 50 * 1024 * 1024) { // 50MB
            return res.status(400).json({ 
              message: `File '${file.originalname}' exceeds 50MB limit` 
            });
          }

          const content = file.buffer.toString('utf-8');
          const format = file.originalname.split('.').pop()?.toLowerCase() || 'unknown';
          
          // Validate content is readable text
          if (content.includes('\0')) {
            return res.status(400).json({ 
              message: `File '${file.originalname}' appears to be binary, only text files are allowed` 
            });
          }
          
          const fileData = insertMcrFileSchema.parse({
            filename: file.originalname,
            originalName: file.originalname,
            content,
            size: file.size,
            format,
            projectId: projectId || null,
            userId: user.id,
            analysisStatus: autoAnalysis === 'true' ? 'queued' : 'pending',
            validationStatus: 'pending'
          });

          const savedFile = await storage.createMcrFile(fileData);

          // Auto-analyze if requested
          if (autoAnalysis === 'true') {
            // Start analysis asynchronously
            setImmediate(async () => {
              try {
                // Update status to analyzing before starting
                await storage.updateMcrFile(savedFile.id, { analysisStatus: 'analyzing' });
                await analyzeFile(savedFile.id, content, file.originalname);
              } catch (error) {
                console.error(`Analysis failed for file ${savedFile.id}:`, error);
                // Ensure status is updated to failed on error
                await storage.updateMcrFile(savedFile.id, { analysisStatus: 'failed' });
              }
            });
          }

          uploadedFiles.push(savedFile);

          await storage.createSystemLog({
            userId: user.id,
            action: "upload",
            resource: "mcr_file",
            resourceId: savedFile.id,
            details: { filename: file.originalname, size: file.size }
          });
        }

        res.status(201).json(uploadedFiles);
      } catch (error) {
        console.error("Upload error:", error);
        if (error instanceof z.ZodError) {
          res.status(400).json({ message: "Invalid file data", errors: error.errors });
        } else {
          res.status(500).json({ message: "Failed to upload files" });
        }
      }
    }
  );

  // Analysis endpoint
  app.post("/api/mcr-files/:id/analyze", async (req, res) => {
    try {
      const { id } = req.params;
      const user = (req as any).user;
      
      const file = await storage.getMcrFile(id);
      if (!file) {
        return res.status(404).json({ message: "MCR file not found" });
      }

      // Update status to analyzing
      await storage.updateMcrFile(id, { analysisStatus: 'analyzing' });

      // Perform analysis
      const result = await analyzeFile(id, file.content, file.filename);

      await storage.createSystemLog({
        userId: user.id,
        action: "analyze",
        resource: "mcr_file",
        resourceId: id,
        details: { patternsFound: result.patterns.length }
      });

      res.json(result);
    } catch (error) {
      console.error("Analysis error:", error);
      await storage.updateMcrFile(req.params.id, { analysisStatus: 'failed' });
      res.status(500).json({ message: "Analysis failed" });
    }
  });

  // Patterns endpoints
  app.get("/api/mcr-files/:id/patterns", async (req, res) => {
    try {
      const { id } = req.params;
      const patterns = await storage.getPatternsByFile(id);
      res.json(patterns);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch patterns" });
    }
  });

  app.patch("/api/patterns/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const pattern = await storage.updatePattern(id, req.body);
      res.json(pattern);
    } catch (error) {
      res.status(500).json({ message: "Failed to update pattern" });
    }
  });

  // Optimization endpoint
  app.post("/api/mcr-files/:id/optimize", async (req, res) => {
    try {
      const { id } = req.params;
      const user = (req as any).user;
      const options = req.body;

      const file = await storage.getMcrFile(id);
      if (!file) {
        return res.status(404).json({ message: "MCR file not found" });
      }

      const result = OptimizationEngine.optimize(file.content, file.filename, options);

      await storage.createSystemLog({
        userId: user.id,
        action: "optimize",
        resource: "mcr_file",
        resourceId: id,
        details: { timeSaved: result.metrics.timeSaved }
      });

      res.json(result);
    } catch (error) {
      console.error("Optimization error:", error);
      res.status(500).json({ message: "Optimization failed" });
    }
  });

  // Comparison endpoints
  app.post("/api/comparisons", async (req, res) => {
    try {
      const user = (req as any).user;
      const { originalFileId, modifiedFileId } = req.body;

      const originalFile = await storage.getMcrFile(originalFileId);
      const modifiedFile = await storage.getMcrFile(modifiedFileId);

      if (!originalFile || !modifiedFile) {
        return res.status(404).json({ message: "One or both files not found" });
      }

      const comparisonResult = ComparisonEngine.compare(
        originalFile.content,
        modifiedFile.content
      );

      const comparison = await storage.createComparison({
        originalFileId,
        modifiedFileId,
        userId: user.id,
        addedLines: comparisonResult.addedLines,
        removedLines: comparisonResult.removedLines,
        modifiedLines: comparisonResult.modifiedLines,
        similarity: comparisonResult.similarity.toString(),
        differences: comparisonResult.differences,
        summary: comparisonResult.summary
      });

      await storage.createSystemLog({
        userId: user.id,
        action: "compare",
        resource: "mcr_file",
        resourceId: null,
        details: { 
          originalFile: originalFile.filename,
          modifiedFile: modifiedFile.filename,
          similarity: comparisonResult.similarity
        }
      });

      res.status(201).json({ comparison, details: comparisonResult });
    } catch (error) {
      console.error("Comparison error:", error);
      res.status(500).json({ message: "Comparison failed" });
    }
  });

  app.get("/api/comparisons", async (req, res) => {
    try {
      const user = (req as any).user;
      const comparisons = await storage.getComparisonsByUser(user.id);
      res.json(comparisons);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comparisons" });
    }
  });

  // System logs endpoint
  app.get("/api/system-logs", async (req, res) => {
    try {
      const user = (req as any).user;
      const logs = await storage.getSystemLogsByUser(user.id);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch system logs" });
    }
  });

  // Helper function for file analysis
  async function analyzeFile(fileId: string, content: string, filename: string) {
    try {
      // Parse the MCR file
      const parsed = MCRParser.parse(content, filename);
      
      // Detect patterns
      const detectedPatterns = PatternDetectionEngine.detectPatterns(content, filename);

      // Update file with analysis results
      await storage.updateMcrFile(fileId, {
        analysisStatus: 'completed',
        validationStatus: parsed.validation.isValid ? 'passed' : 'failed',
        operations: parsed.operations,
        estimatedRuntime: parsed.metadata.estimatedRuntime
      });

      // Save detected patterns
      const patterns = [];
      for (const pattern of detectedPatterns) {
        const savedPattern = await storage.createPattern({
          fileId,
          type: pattern.type,
          description: pattern.description,
          impact: pattern.impact,
          confidence: pattern.confidence.toString(),
          suggestion: pattern.suggestion,
          estimatedTimeSaving: pattern.estimatedTimeSaving,
          metadata: pattern.metadata
        });
        patterns.push(savedPattern);
      }

      return { parsed, patterns };
    } catch (error) {
      await storage.updateMcrFile(fileId, { analysisStatus: 'failed' });
      throw error;
    }
  }

  const httpServer = createServer(app);
  return httpServer;
}
