import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint2Auth1798704082941 implements MigrationInterface {
  name = 'Sprint2Auth1798704082941';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email_normalized" character varying(255) NOT NULL, "password_hash" character varying(255) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_email_normalized" ON "users" ("email_normalized") `,
    );
    await queryRunner.query(`ALTER TABLE "sessions" ADD "user_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD "revoked_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sessions_user_id" ON "sessions" ("user_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "sessions" ADD CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sessions" DROP CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_sessions_user_id"`);
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'`,
    );
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "revoked_at"`);
    await queryRunner.query(`ALTER TABLE "sessions" DROP COLUMN "user_id"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_email_normalized"`);
    await queryRunner.query(`DROP TABLE "users"`);
  }
}
