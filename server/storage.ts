import { 
  users, projects, mcrFiles, patterns, comparisons, systemLogs,
  type User, type InsertUser,
  type Project, type InsertProject,
  type McrFile, type InsertMcrFile,
  type Pattern, type InsertPattern,
  type Comparison, type InsertComparison,
  type SystemLog, type InsertSystemLog
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Projects
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByUser(userId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, project: Partial<InsertProject>): Promise<Project>;
  deleteProject(id: string): Promise<void>;

  // MCR Files
  getMcrFile(id: string): Promise<McrFile | undefined>;
  getMcrFilesByProject(projectId: string): Promise<McrFile[]>;
  getMcrFilesByUser(userId: string): Promise<McrFile[]>;
  createMcrFile(file: InsertMcrFile): Promise<McrFile>;
  updateMcrFile(id: string, file: Partial<InsertMcrFile>): Promise<McrFile>;
  deleteMcrFile(id: string): Promise<void>;

  // Patterns
  getPattern(id: string): Promise<Pattern | undefined>;
  getPatternsByFile(fileId: string): Promise<Pattern[]>;
  createPattern(pattern: InsertPattern): Promise<Pattern>;
  updatePattern(id: string, pattern: Partial<InsertPattern>): Promise<Pattern>;
  deletePattern(id: string): Promise<void>;

  // Comparisons
  getComparison(id: string): Promise<Comparison | undefined>;
  getComparisonsByUser(userId: string): Promise<Comparison[]>;
  createComparison(comparison: InsertComparison): Promise<Comparison>;
  deleteComparison(id: string): Promise<void>;

  // System Logs
  createSystemLog(log: InsertSystemLog): Promise<SystemLog>;
  getSystemLogsByUser(userId: string): Promise<SystemLog[]>;

  // Analytics
  getAnalytics(userId: string): Promise<{
    totalFiles: number;
    totalPatterns: number;
    activeProjects: number;
    totalTimeSaved: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project || undefined;
  }

  async getProjectsByUser(userId: string): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(insertProject)
      .returning();
    return project;
  }

  async updateProject(id: string, updateProject: Partial<InsertProject>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...updateProject, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<void> {
    await db.delete(projects).where(eq(projects.id, id));
  }

  async getMcrFile(id: string): Promise<McrFile | undefined> {
    const [file] = await db.select().from(mcrFiles).where(eq(mcrFiles.id, id));
    return file || undefined;
  }

  async getMcrFilesByProject(projectId: string): Promise<McrFile[]> {
    return await db
      .select()
      .from(mcrFiles)
      .where(eq(mcrFiles.projectId, projectId))
      .orderBy(desc(mcrFiles.createdAt));
  }

  async getMcrFilesByUser(userId: string): Promise<McrFile[]> {
    return await db
      .select()
      .from(mcrFiles)
      .where(eq(mcrFiles.userId, userId))
      .orderBy(desc(mcrFiles.createdAt));
  }

  async createMcrFile(insertFile: InsertMcrFile): Promise<McrFile> {
    const [file] = await db
      .insert(mcrFiles)
      .values(insertFile)
      .returning();
    return file;
  }

  async updateMcrFile(id: string, updateFile: Partial<InsertMcrFile>): Promise<McrFile> {
    const [file] = await db
      .update(mcrFiles)
      .set({ ...updateFile, updatedAt: new Date() })
      .where(eq(mcrFiles.id, id))
      .returning();
    return file;
  }

  async deleteMcrFile(id: string): Promise<void> {
    await db.delete(mcrFiles).where(eq(mcrFiles.id, id));
  }

  async getPattern(id: string): Promise<Pattern | undefined> {
    const [pattern] = await db.select().from(patterns).where(eq(patterns.id, id));
    return pattern || undefined;
  }

  async getPatternsByFile(fileId: string): Promise<Pattern[]> {
    return await db
      .select()
      .from(patterns)
      .where(eq(patterns.fileId, fileId))
      .orderBy(desc(patterns.confidence));
  }

  async createPattern(insertPattern: InsertPattern): Promise<Pattern> {
    const [pattern] = await db
      .insert(patterns)
      .values(insertPattern)
      .returning();
    return pattern;
  }

  async updatePattern(id: string, updatePattern: Partial<InsertPattern>): Promise<Pattern> {
    const [pattern] = await db
      .update(patterns)
      .set(updatePattern)
      .where(eq(patterns.id, id))
      .returning();
    return pattern;
  }

  async deletePattern(id: string): Promise<void> {
    await db.delete(patterns).where(eq(patterns.id, id));
  }

  async getComparison(id: string): Promise<Comparison | undefined> {
    const [comparison] = await db.select().from(comparisons).where(eq(comparisons.id, id));
    return comparison || undefined;
  }

  async getComparisonsByUser(userId: string): Promise<Comparison[]> {
    return await db
      .select()
      .from(comparisons)
      .where(eq(comparisons.userId, userId))
      .orderBy(desc(comparisons.createdAt));
  }

  async createComparison(insertComparison: InsertComparison): Promise<Comparison> {
    const [comparison] = await db
      .insert(comparisons)
      .values(insertComparison)
      .returning();
    return comparison;
  }

  async deleteComparison(id: string): Promise<void> {
    await db.delete(comparisons).where(eq(comparisons.id, id));
  }

  async createSystemLog(insertLog: InsertSystemLog): Promise<SystemLog> {
    const [log] = await db
      .insert(systemLogs)
      .values(insertLog)
      .returning();
    return log;
  }

  async getSystemLogsByUser(userId: string): Promise<SystemLog[]> {
    return await db
      .select()
      .from(systemLogs)
      .where(eq(systemLogs.userId, userId))
      .orderBy(desc(systemLogs.createdAt))
      .limit(50);
  }

  async getAnalytics(userId: string): Promise<{
    totalFiles: number;
    totalPatterns: number;
    activeProjects: number;
    totalTimeSaved: number;
  }> {
    const [analytics] = await db
      .select({
        totalFiles: sql<number>`count(distinct ${mcrFiles.id})`,
        totalPatterns: sql<number>`count(distinct ${patterns.id})`,
        activeProjects: sql<number>`count(distinct case when ${projects.status} = 'active' then ${projects.id} end)`,
        totalTimeSaved: sql<number>`coalesce(sum(${patterns.estimatedTimeSaving}), 0)`,
      })
      .from(users)
      .leftJoin(mcrFiles, eq(mcrFiles.userId, users.id))
      .leftJoin(patterns, eq(patterns.fileId, mcrFiles.id))
      .leftJoin(projects, eq(projects.userId, users.id))
      .where(eq(users.id, userId));

    return analytics;
  }
}

export const storage = new DatabaseStorage();
