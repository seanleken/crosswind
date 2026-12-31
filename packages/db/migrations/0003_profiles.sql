CREATE TABLE "base" (
	"airline_icao" text NOT NULL,
	"family_id" text NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"airports" text[] NOT NULL,
	CONSTRAINT "base_airline_icao_family_id_code_pk" PRIMARY KEY("airline_icao","family_id","code")
);
--> statement-breakpoint
CREATE TABLE "roster_profile" (
	"airline_icao" text NOT NULL,
	"family_id" text NOT NULL,
	"roster_type" text NOT NULL,
	"rule_set_id" text NOT NULL,
	"profile" jsonb NOT NULL,
	CONSTRAINT "roster_profile_airline_icao_family_id_pk" PRIMARY KEY("airline_icao","family_id")
);
--> statement-breakpoint
CREATE TABLE "rule_set" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"limits" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "base" ADD CONSTRAINT "base_airline_icao_family_id_roster_profile_airline_icao_family_id_fk" FOREIGN KEY ("airline_icao","family_id") REFERENCES "public"."roster_profile"("airline_icao","family_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_profile" ADD CONSTRAINT "roster_profile_airline_icao_airline_icao_fk" FOREIGN KEY ("airline_icao") REFERENCES "public"."airline"("icao") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_profile" ADD CONSTRAINT "roster_profile_family_id_aircraft_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."aircraft_family"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_profile" ADD CONSTRAINT "roster_profile_rule_set_id_rule_set_id_fk" FOREIGN KEY ("rule_set_id") REFERENCES "public"."rule_set"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE VIEW "public"."route" AS (select "scheduled_leg"."dataset_id", "schedule_dataset"."airline_icao", "scheduled_leg"."family_id", "scheduled_leg"."origin_icao", "scheduled_leg"."destination_icao", sum(bit_count("scheduled_leg"."days_of_week"::int::bit(7)))::int as "weekly_departures" from "scheduled_leg" inner join "schedule_dataset" on "schedule_dataset"."id" = "scheduled_leg"."dataset_id" group by "scheduled_leg"."dataset_id", "schedule_dataset"."airline_icao", "scheduled_leg"."family_id", "scheduled_leg"."origin_icao", "scheduled_leg"."destination_icao");