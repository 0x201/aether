import { MigrationInterface, QueryRunner } from "typeorm";

export class Initial1796983282689 implements MigrationInterface {
    name = 'Initial1796983282689'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "bookstore"."books" ("created_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" character varying(200) NOT NULL DEFAULT '', "last_modified_time" TIMESTAMP WITH TIME ZONE DEFAULT now(), "last_modified_by" character varying(200), "id" SERIAL NOT NULL, "title" character varying(512) NOT NULL, "price" numeric(18,2) NOT NULL, "isbn" character varying(16) NOT NULL, "description" character varying(2048), "publish_date" date, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "books_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "books_isbn_idx" ON "bookstore"."books"  ("isbn") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "books_title_id_idx" ON "bookstore"."books"  ("title", "id") `);
        await queryRunner.query(`CREATE TABLE "bookstore"."book_author" ("id" SERIAL NOT NULL, "book_id" integer NOT NULL, "author_id" integer NOT NULL, CONSTRAINT "book_author_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "book_author_author_id_book_id_idx" ON "bookstore"."book_author"  ("author_id", "book_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "book_author_book_id_author_id_idx" ON "bookstore"."book_author"  ("book_id", "author_id") `);
        await queryRunner.query(`CREATE TABLE "bookstore"."authors" ("created_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" character varying(200) NOT NULL DEFAULT '', "last_modified_time" TIMESTAMP WITH TIME ZONE DEFAULT now(), "last_modified_by" character varying(200), "id" SERIAL NOT NULL, "first_name" character varying(50) NOT NULL, "last_name" character varying(50) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "authors_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "bookstore"."roles" ("created_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" character varying(200) NOT NULL DEFAULT '', "last_modified_time" TIMESTAMP WITH TIME ZONE DEFAULT now(), "last_modified_by" character varying(200), "id" SERIAL NOT NULL, "name" character varying(200) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "roles_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "roles_name_idx" ON "bookstore"."roles"  ("name") `);
        await queryRunner.query(`CREATE TABLE "bookstore"."role_menu" ("id" SERIAL NOT NULL, "menu_id" integer NOT NULL, "role_id" integer NOT NULL, "assigned_at" TIMESTAMP WITH TIME ZONE NOT NULL, "assigned_by" character varying(100), CONSTRAINT "role_menu_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "role_menu_role_id_menu_id_idx" ON "bookstore"."role_menu"  ("role_id", "menu_id") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "role_menu_role_id_role_id_idx" ON "bookstore"."role_menu"  ("menu_id", "role_id") `);
        await queryRunner.query(`CREATE TABLE "bookstore"."menus" ("created_time" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "created_by" character varying(200) NOT NULL DEFAULT '', "last_modified_time" TIMESTAMP WITH TIME ZONE DEFAULT now(), "last_modified_by" character varying(200), "id" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "title" character varying(100) NOT NULL, "icon" character varying, "route" character varying, "order" integer NOT NULL, "parent_id" integer, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "menus_parent_id_check" CHECK ("parent_id" IS NULL OR ("parent_id" > 0 AND "parent_id" <> "id")), CONSTRAINT "menus_pk" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "menus_parent_id_idx" ON "bookstore"."menus"  ("parent_id") `);
        await queryRunner.query(`ALTER TABLE "bookstore"."book_author" ADD CONSTRAINT "book_author_book_id_fk" FOREIGN KEY ("book_id") REFERENCES "bookstore"."books"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookstore"."book_author" ADD CONSTRAINT "book_author_author_id_fk" FOREIGN KEY ("author_id") REFERENCES "bookstore"."authors"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookstore"."role_menu" ADD CONSTRAINT "role_menu_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "bookstore"."roles"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookstore"."role_menu" ADD CONSTRAINT "role_menu_menu_id_fk" FOREIGN KEY ("menu_id") REFERENCES "bookstore"."menus"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "bookstore"."menus" ADD CONSTRAINT "menus_parent_id_fk" FOREIGN KEY ("parent_id") REFERENCES "bookstore"."menus"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "bookstore"."menus" DROP CONSTRAINT "menus_parent_id_fk"`);
        await queryRunner.query(`ALTER TABLE "bookstore"."role_menu" DROP CONSTRAINT "role_menu_menu_id_fk"`);
        await queryRunner.query(`ALTER TABLE "bookstore"."role_menu" DROP CONSTRAINT "role_menu_role_id_fk"`);
        await queryRunner.query(`ALTER TABLE "bookstore"."book_author" DROP CONSTRAINT "book_author_author_id_fk"`);
        await queryRunner.query(`ALTER TABLE "bookstore"."book_author" DROP CONSTRAINT "book_author_book_id_fk"`);
        await queryRunner.query(`DROP INDEX "bookstore"."menus_parent_id_idx"`);
        await queryRunner.query(`DROP TABLE "bookstore"."menus"`);
        await queryRunner.query(`DROP INDEX "bookstore"."role_menu_role_id_role_id_idx"`);
        await queryRunner.query(`DROP INDEX "bookstore"."role_menu_role_id_menu_id_idx"`);
        await queryRunner.query(`DROP TABLE "bookstore"."role_menu"`);
        await queryRunner.query(`DROP INDEX "bookstore"."roles_name_idx"`);
        await queryRunner.query(`DROP TABLE "bookstore"."roles"`);
        await queryRunner.query(`DROP TABLE "bookstore"."authors"`);
        await queryRunner.query(`DROP INDEX "bookstore"."book_author_book_id_author_id_idx"`);
        await queryRunner.query(`DROP INDEX "bookstore"."book_author_author_id_book_id_idx"`);
        await queryRunner.query(`DROP TABLE "bookstore"."book_author"`);
        await queryRunner.query(`DROP INDEX "bookstore"."books_title_id_idx"`);
        await queryRunner.query(`DROP INDEX "bookstore"."books_isbn_idx"`);
        await queryRunner.query(`DROP TABLE "bookstore"."books"`);
    }

}
