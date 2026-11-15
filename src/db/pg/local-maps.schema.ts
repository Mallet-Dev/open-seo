import {
  pgTable,
  text,
  integer,
  doublePrecision,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { projects } from "./app.schema";
import { organization } from "./better-auth-schema";

export const mapsCampaigns = pgTable(
  "maps_campaigns",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    identityKind: text("identity_kind").notNull(),
    identityValue: text("identity_value").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("maps_campaigns_project_idx").on(
      table.projectId,
      table.organizationId,
    ),
  ],
);

export const mapsRuns = pgTable(
  "maps_runs",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => mapsCampaigns.id, { onDelete: "cascade" }),
    payloadHash: text("payload_hash").notNull(),
    provenance: text("provenance").notNull(),
    query: text("query").notNull(),
    languageCode: text("language_code").notNull(),
    source: text("source").notNull(),
    searchType: text("search_type").notNull(),
    device: text("device").notNull(),
    depth: integer("depth").notNull(),
    zoom: integer("zoom").notNull(),
    rankBasis: text("rank_basis").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("maps_runs_campaign_idx").on(table.campaignId, table.createdAt),
  ],
);

export const mapsPoints = pgTable(
  "maps_points",
  {
    id: text("id").primaryKey(),
    runId: text("run_id")
      .notNull()
      .references(() => mapsRuns.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    row: integer("row").notNull(),
    col: integer("col").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    status: text("status").notNull(),
    observedAt: text("observed_at"),
    coverage: text("coverage"),
    message: text("message"),
  },
  (table) => [
    uniqueIndex("maps_points_cell_idx").on(table.runId, table.row, table.col),
  ],
);

export const mapsResults = pgTable(
  "maps_results",
  {
    id: text("id").primaryKey(),
    ordinal: integer("ordinal").notNull(),
    pointId: text("point_id")
      .notNull()
      .references(() => mapsPoints.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    cid: text("cid"),
    placeId: text("place_id"),
    rank: integer("rank").notNull(),
  },
  (table) => [
    uniqueIndex("maps_results_rank_idx").on(table.pointId, table.rank),
  ],
);

export const mapsScanRequests = pgTable(
  "maps_scan_requests",
  {
    id: text("id").primaryKey(),
    campaignId: text("campaign_id")
      .notNull()
      .references(() => mapsCampaigns.id, { onDelete: "cascade" }),
    requestHash: text("request_hash").notNull(),
    identityKind: text("identity_kind", { enum: ["cid", "placeId"] }).notNull(),
    identityValue: text("identity_value").notNull(),
    query: text("query").notNull(),
    wireKeyword: text("wire_keyword").notNull(),
    languageCode: text("language_code").notNull(),
    source: text("source").notNull(),
    device: text("device", { enum: ["desktop", "mobile"] }).notNull(),
    os: text("os", { enum: ["windows", "android"] }).notNull(),
    depth: integer("depth").notNull(),
    zoom: integer("zoom").notNull(),
    rankBasis: text("rank_basis", { enum: ["absolute", "group"] }).notNull(),
    priority: integer("priority").notNull(),
    searchPlaces: integer("search_places").notNull(),
    searchThisArea: integer("search_this_area").notNull(),
    pointCount: integer("point_count").notNull(),
    state: text("state", { enum: ["prepared", "approved"] }).notNull(),
    approvedByUserId: text("approved_by_user_id"),
    approvedAt: text("approved_at"),
    pricingVersion: text("pricing_version"),
    approvalMode: text("approval_mode", { enum: ["hosted", "self_hosted"] }),
    approvedEstimateUsd: doublePrecision("approved_estimate_usd"),
    approvedEstimateCredits: integer("approved_estimate_credits"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [
    index("maps_scan_requests_campaign_idx").on(
      table.campaignId,
      table.createdAt,
    ),
  ],
);
export const mapsScanPoints = pgTable(
  "maps_scan_points",
  {
    id: text("id").primaryKey(),
    scanId: text("scan_id")
      .notNull()
      .references(() => mapsScanRequests.id, { onDelete: "cascade" }),
    ordinal: integer("ordinal").notNull(),
    row: integer("row").notNull(),
    col: integer("col").notNull(),
    latitude: doublePrecision("latitude").notNull(),
    longitude: doublePrecision("longitude").notNull(),
    locationCoordinate: text("location_coordinate").notNull(),
    tag: text("tag").notNull(),
    state: text("state", { enum: ["prepared", "submitting"] }).notNull(),
    claimId: text("claim_id"),
    claimedAt: text("claimed_at"),
  },
  (table) => [
    uniqueIndex("maps_scan_points_order_idx").on(table.scanId, table.ordinal),
    uniqueIndex("maps_scan_points_cell_idx").on(
      table.scanId,
      table.row,
      table.col,
    ),
    uniqueIndex("maps_scan_points_tag_idx").on(table.tag),
    uniqueIndex("maps_scan_points_claim_idx").on(table.claimId),
  ],
);
