import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint2Feedback1798715737880 implements MigrationInterface {
  name = 'Sprint2Feedback1798715737880';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."feedback_rating_enum" AS ENUM('helpful', 'unhelpful')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."feedback_error_category_enum" AS ENUM('math_error', 'source_error', 'method_error', 'format_error', 'plot_error', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "message_feedback" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "message_id" uuid NOT NULL, "rating" "public"."feedback_rating_enum" NOT NULL, "error_category" "public"."feedback_error_category_enum", "comment" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ab38df3ab5715f78a9f2c5f0c4a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_message_feedback_user_message" ON "message_feedback" ("user_id", "message_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "message_feedback" ADD CONSTRAINT "FK_034db2dc4ac94221ec3f8aa9fe0" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "message_feedback" ADD CONSTRAINT "FK_ca21e42f59ad7a1f2638a86aedf" FOREIGN KEY ("message_id") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "message_feedback" DROP CONSTRAINT "FK_ca21e42f59ad7a1f2638a86aedf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "message_feedback" DROP CONSTRAINT "FK_034db2dc4ac94221ec3f8aa9fe0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_message_feedback_user_message"`,
    );
    await queryRunner.query(`DROP TABLE "message_feedback"`);
    await queryRunner.query(
      `DROP TYPE "public"."feedback_error_category_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."feedback_rating_enum"`);
  }
}
