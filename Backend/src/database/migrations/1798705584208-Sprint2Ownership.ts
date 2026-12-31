import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint2Ownership1798705584208 implements MigrationInterface {
  name = 'Sprint2Ownership1798705584208';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "files" ADD "owner_user_id" uuid`);
    await queryRunner.query(
      `ALTER TABLE "conversations" ADD "owner_user_id" uuid`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" ADD "title" character varying(255)`,
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_files_owner_user_id" ON "files" ("owner_user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_conversations_owner_user_id" ON "conversations" ("owner_user_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "files" ADD CONSTRAINT "FK_d23e9020a4d6c33663df6e47d01" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" ADD CONSTRAINT "FK_b568d5f504f9e113a74b7d81e4e" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "conversations" DROP CONSTRAINT "FK_b568d5f504f9e113a74b7d81e4e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "files" DROP CONSTRAINT "FK_d23e9020a4d6c33663df6e47d01"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_conversations_owner_user_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_files_owner_user_id"`);
    await queryRunner.query(
      `ALTER TABLE "messages" ALTER COLUMN "citations_json" SET DEFAULT '[]'`,
    );
    await queryRunner.query(`ALTER TABLE "conversations" DROP COLUMN "title"`);
    await queryRunner.query(
      `ALTER TABLE "conversations" DROP COLUMN "owner_user_id"`,
    );
    await queryRunner.query(`ALTER TABLE "files" DROP COLUMN "owner_user_id"`);
  }
}
