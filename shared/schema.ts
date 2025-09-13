import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, decimal, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").notNull().default("active"), // active, completed, on_hold
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const mcrFiles = pgTable("mcr_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  content: text("content").notNull(),
  size: integer("size").notNull(),
  format: text("format").notNull(), // mcr, gcode, nc
  version: text("version"),
  projectId: varchar("project_id").references(() => projects.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  analysisStatus: text("analysis_status").notNull().default("pending"), // pending, analyzing, completed, failed
  validationStatus: text("validation_status").notNull().default("pending"), // pending, passed, failed
  operations: jsonb("operations"), // parsed operations data
  estimatedRuntime: integer("estimated_runtime"), // in minutes
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const patterns = pgTable("patterns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  fileId: varchar("file_id").notNull().references(() => mcrFiles.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // tool_change, path_optimization, speed_feed, etc
  description: text("description").notNull(),
  impact: text("impact").notNull(), // high, medium, low
  confidence: decimal("confidence", { precision: 5, scale: 2 }).notNull(), // 0-100
  suggestion: text("suggestion").notNull(),
  estimatedTimeSaving: integer("estimated_time_saving"), // in minutes
  applied: boolean("applied").notNull().default(false),
  metadata: jsonb("metadata"), // additional pattern-specific data
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const comparisons = pgTable("comparisons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  originalFileId: varchar("original_file_id").notNull().references(() => mcrFiles.id, { onDelete: "cascade" }),
  modifiedFileId: varchar("modified_file_id").notNull().references(() => mcrFiles.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  addedLines: integer("added_lines").notNull().default(0),
  removedLines: integer("removed_lines").notNull().default(0),
  modifiedLines: integer("modified_lines").notNull().default(0),
  similarity: decimal("similarity", { precision: 5, scale: 2 }).notNull(), // 0-100
  differences: jsonb("differences"), // detailed diff data
  summary: text("summary"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const systemLogs = pgTable("system_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }),
  action: text("action").notNull(),
  resource: text("resource").notNull(),
  resourceId: varchar("resource_id"),
  details: jsonb("details"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  mcrFiles: many(mcrFiles),
  comparisons: many(comparisons),
  systemLogs: many(systemLogs),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  mcrFiles: many(mcrFiles),
}));

export const mcrFilesRelations = relations(mcrFiles, ({ one, many }) => ({
  user: one(users, {
    fields: [mcrFiles.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [mcrFiles.projectId],
    references: [projects.id],
  }),
  patterns: many(patterns),
  originalComparisons: many(comparisons, {
    relationName: "originalFile",
  }),
  modifiedComparisons: many(comparisons, {
    relationName: "modifiedFile",
  }),
}));

export const patternsRelations = relations(patterns, ({ one }) => ({
  file: one(mcrFiles, {
    fields: [patterns.fileId],
    references: [mcrFiles.id],
  }),
}));

export const comparisonsRelations = relations(comparisons, ({ one }) => ({
  user: one(users, {
    fields: [comparisons.userId],
    references: [users.id],
  }),
  originalFile: one(mcrFiles, {
    fields: [comparisons.originalFileId],
    references: [mcrFiles.id],
    relationName: "originalFile",
  }),
  modifiedFile: one(mcrFiles, {
    fields: [comparisons.modifiedFileId],
    references: [mcrFiles.id],
    relationName: "modifiedFile",
  }),
}));

export const systemLogsRelations = relations(systemLogs, ({ one }) => ({
  user: one(users, {
    fields: [systemLogs.userId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMcrFileSchema = createInsertSchema(mcrFiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertPatternSchema = createInsertSchema(patterns).omit({
  id: true,
  createdAt: true,
});

export const insertComparisonSchema = createInsertSchema(comparisons).omit({
  id: true,
  createdAt: true,
});

export const insertSystemLogSchema = createInsertSchema(systemLogs).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;

export type McrFile = typeof mcrFiles.$inferSelect;
export type InsertMcrFile = z.infer<typeof insertMcrFileSchema>;

export type Pattern = typeof patterns.$inferSelect;
export type InsertPattern = z.infer<typeof insertPatternSchema>;

export type Comparison = typeof comparisons.$inferSelect;
export type InsertComparison = z.infer<typeof insertComparisonSchema>;

export type SystemLog = typeof systemLogs.$inferSelect;
export type InsertSystemLog = z.infer<typeof insertSystemLogSchema>;
