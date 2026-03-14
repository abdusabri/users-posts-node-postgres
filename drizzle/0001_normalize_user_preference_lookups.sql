CREATE TABLE "favorite_foods" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" varchar(50) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "favorite_foods_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "hobbies" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"name" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hobbies_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "user_favorite_foods" DROP CONSTRAINT "user_favorite_foods_user_id_name_unique";--> statement-breakpoint
ALTER TABLE "user_hobbies" DROP CONSTRAINT "user_hobbies_user_id_name_unique";--> statement-breakpoint
ALTER TABLE "user_favorite_foods" ADD COLUMN "favorite_food_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "user_hobbies" ADD COLUMN "hobby_id" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "user_favorite_foods" ADD CONSTRAINT "user_favorite_foods_favorite_food_id_favorite_foods_id_fk" FOREIGN KEY ("favorite_food_id") REFERENCES "public"."favorite_foods"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_hobbies" ADD CONSTRAINT "user_hobbies_hobby_id_hobbies_id_fk" FOREIGN KEY ("hobby_id") REFERENCES "public"."hobbies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_favorite_foods" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "user_hobbies" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "user_favorite_foods" ADD CONSTRAINT "user_favorite_foods_user_id_favorite_food_id_unique" UNIQUE("user_id","favorite_food_id");--> statement-breakpoint
ALTER TABLE "user_hobbies" ADD CONSTRAINT "user_hobbies_user_id_hobby_id_unique" UNIQUE("user_id","hobby_id");