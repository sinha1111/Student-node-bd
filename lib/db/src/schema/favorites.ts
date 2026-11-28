import { pgTable, serial, integer, timestamp, unique } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { notesTable } from "./notes";

export const favoritesTable = pgTable("favorites", {
  id:        serial("id").primaryKey(),
  userId:    integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  noteId:    integer("note_id").notNull().references(() => notesTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.userId, t.noteId)]);

export type Favorite = typeof favoritesTable.$inferSelect;
