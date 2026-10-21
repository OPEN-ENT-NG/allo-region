import { Migration } from "@mikro-orm/migrations";
import { executeScript } from "@edifice.io/edifice-nestjs-core";

export class Migration02 extends Migration {
  async up(): Promise<void> {
    await executeScript(this, "02-apps-user.sql");
  }

  async down(): Promise<void> {
    await executeScript(this, "02-rollback.sql");
  }
}
