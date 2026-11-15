import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { projects } from "./app.schema";
import { organization } from "./better-auth-schema";
import { reviewTaskStates } from "@/shared/local-reviews";

export const businessReviewTasks = sqliteTable(
  "business_review_tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    identityKind: text("identity_kind", { enum: ["cid", "placeId"] }).notNull(),
    identityValue: text("identity_value").notNull(),
    locationCode: integer("location_code").notNull(),
    languageCode: text("language_code").notNull(),
    depth: integer("depth").notNull(),
    sortBy: text("sort_by", {
      enum: ["newest", "highest_rating", "lowest_rating", "relevant"],
    }).notNull(),
    includeOtherSources: integer("include_other_sources").notNull(),
    state: text("state", { enum: reviewTaskStates }).notNull(),
    providerTaskId: text("provider_task_id"),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    index("business_review_tasks_scope_idx").on(
      table.projectId,
      table.organizationId,
    ),
    uniqueIndex("business_review_tasks_provider_idx").on(table.providerTaskId),
  ],
);
