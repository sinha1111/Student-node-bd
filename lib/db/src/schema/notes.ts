import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

export const notesTable = pgTable("notes", {
  id:           serial("id").primaryKey(),
  title:        text("title").notNull(),
  description:  text("description").notNull(),
  content:      text("content"),
  class:        text("class").notNull(),
  subject:      text("subject").notNull(),
  fileUrl:      text("file_url").notNull(),
  uploaderId:   integer("uploader_id").notNull().references(() => usersTable.id),
  uploaderName: text("uploader_name").notNull(),
  status:       text("status").notNull().default("pending"),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
});

export const insertNoteSchema = createInsertSchema(notesTable).omit({ id: true, createdAt: true });
export type InsertNote = z.infer<typeof insertNoteSchema>;
export type Note      = typeof notesTable.$inferSelect;
