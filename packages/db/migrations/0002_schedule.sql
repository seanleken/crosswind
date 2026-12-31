CREATE TYPE "public"."airline_status" AS ENUM('draft', 'live');--> statement-breakpoint
CREATE TABLE "aircraft_family" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aircraft_type" (
	"icao" text PRIMARY KEY NOT NULL,
	"family_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "airline" (
	"icao" text PRIMARY KEY NOT NULL,
	"iata" text NOT NULL,
	"name" text NOT NULL,
	"status" "airline_status" DEFAULT 'draft' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "airport" (
	"icao" text PRIMARY KEY NOT NULL,
	"iata" text NOT NULL,
	"name" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"time_zone" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schedule_dataset" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "schedule_dataset_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"airline_icao" text NOT NULL,
	"source" text NOT NULL,
	"licence" text NOT NULL,
	"week_start" date NOT NULL,
	"week_end" date NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schedule_dataset_airline_icao_source_week_start_unique" UNIQUE("airline_icao","source","week_start")
);
--> statement-breakpoint
CREATE TABLE "scheduled_leg" (
	"dataset_id" integer NOT NULL,
	"flight_number" text NOT NULL,
	"origin_icao" text NOT NULL,
	"destination_icao" text NOT NULL,
	"departure_local" text NOT NULL,
	"arrival_local" text NOT NULL,
	"arrival_day_offset" smallint NOT NULL,
	"block_minutes" integer NOT NULL,
	"days_of_week" smallint NOT NULL,
	"valid_from" date NOT NULL,
	"valid_to" date NOT NULL,
	"family_id" text NOT NULL,
	"aircraft_type_icao" text,
	"registrations" jsonb NOT NULL,
	CONSTRAINT "scheduled_leg_dataset_id_flight_number_origin_icao_destination_icao_departure_local_arrival_local_arrival_day_offset_block_minutes_pk" PRIMARY KEY("dataset_id","flight_number","origin_icao","destination_icao","departure_local","arrival_local","arrival_day_offset","block_minutes"),
	CONSTRAINT "days_of_week_range" CHECK ("scheduled_leg"."days_of_week" between 1 and 127),
	CONSTRAINT "block_minutes_positive" CHECK ("scheduled_leg"."block_minutes" > 0)
);
--> statement-breakpoint
ALTER TABLE "aircraft_type" ADD CONSTRAINT "aircraft_type_family_id_aircraft_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."aircraft_family"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_dataset" ADD CONSTRAINT "schedule_dataset_airline_icao_airline_icao_fk" FOREIGN KEY ("airline_icao") REFERENCES "public"."airline"("icao") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_leg" ADD CONSTRAINT "scheduled_leg_dataset_id_schedule_dataset_id_fk" FOREIGN KEY ("dataset_id") REFERENCES "public"."schedule_dataset"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_leg" ADD CONSTRAINT "scheduled_leg_origin_icao_airport_icao_fk" FOREIGN KEY ("origin_icao") REFERENCES "public"."airport"("icao") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_leg" ADD CONSTRAINT "scheduled_leg_destination_icao_airport_icao_fk" FOREIGN KEY ("destination_icao") REFERENCES "public"."airport"("icao") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_leg" ADD CONSTRAINT "scheduled_leg_family_id_aircraft_family_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."aircraft_family"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scheduled_leg" ADD CONSTRAINT "scheduled_leg_aircraft_type_icao_aircraft_type_icao_fk" FOREIGN KEY ("aircraft_type_icao") REFERENCES "public"."aircraft_type"("icao") ON DELETE no action ON UPDATE no action;