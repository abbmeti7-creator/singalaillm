import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1796503458881 implements MigrationInterface {
  name = 'Init1796503458881';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."file_status_enum" AS ENUM('processing', 'ready', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "files" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "session_id" uuid NOT NULL, "original_name" character varying(255) NOT NULL, "mime_type" character varying(127) NOT NULL, "size_bytes" integer NOT NULL, "sha256" character(64) NOT NULL, "storage_key" character varying(255) NOT NULL, "provider_file_id" character varying(255), "provider_vector_store_id" character varying(255), "status" "public"."file_status_enum" NOT NULL DEFAULT 'processing', "error_message" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6c16b9093a142e0e7613b04a3d9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_files_session_id" ON "files" ("session_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "conversations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "session_id" uuid NOT NULL, "file_id" uuid NOT NULL, "provider_conversation_ref" character varying(255), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_ee34f4f7ced4ec8681f26bf04ef" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_conversations_session_id" ON "conversations" ("session_id") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."message_role_enum" AS ENUM('user', 'assistant')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."message_status_enum" AS ENUM('pending', 'completed', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "seq" SERIAL NOT NULL, "conversation_id" uuid NOT NULL, "client_message_id" character varying(100), "parent_message_id" uuid, "role" "public"."message_role_enum" NOT NULL, "content" text NOT NULL, "status" "public"."message_status_enum" NOT NULL, "citations_json" jsonb NOT NULL DEFAULT '[]'::jsonb, "error_code" character varying(64), "model" character varying(100), "prompt_version" character varying(64), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_18325f38ae6de43878487eff986" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_messages_conversation_client_msg_user" ON "messages" ("conversation_id", "client_message_id") WHERE "client_message_id" IS NOT NULL AND "role" = 'user'`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_messages_conversation_seq" ON "messages" ("conversation_id", "seq") `,
    );
    await queryRunner.query(
      `ALTER TABLE "files" ADD CONSTRAINT "FK_73ecff86bd2964ea1f8db5f671b" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" ADD CONSTRAINT "FK_285e84ab2537d6af999be71aa55" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" ADD CONSTRAINT "FK_7dcf5141e3dbaa860f67ac39bc9" FOREIGN KEY ("file_id") REFERENCES "files"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "messages" ADD CONSTRAINT "FK_3bc55a7c3f9ed54b520bb5cfe23" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "messages" DROP CONSTRAINT "FK_3bc55a7c3f9ed54b520bb5cfe23"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" DROP CONSTRAINT "FK_7dcf5141e3dbaa860f67ac39bc9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "conversations" DROP CONSTRAINT "FK_285e84ab2537d6af999be71aa55"`,
    );
    await queryRunner.query(
      `ALTER TABLE "files" DROP CONSTRAINT "FK_73ecff86bd2964ea1f8db5f671b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."idx_messages_conversation_seq"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_messages_conversation_client_msg_user"`,
    );
    await queryRunner.query(`DROP TABLE "messages"`);
    await queryRunner.query(`DROP TYPE "public"."message_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."message_role_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_conversations_session_id"`,
    );
    await queryRunner.query(`DROP TABLE "conversations"`);
    await queryRunner.query(`DROP INDEX "public"."idx_files_session_id"`);
    await queryRunner.query(`DROP TABLE "files"`);
    await queryRunner.query(`DROP TYPE "public"."file_status_enum"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
  }
}
