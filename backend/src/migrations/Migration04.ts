import { Migration } from "@mikro-orm/migrations";
import { executeScript } from "@edifice.io/edifice-nestjs-core";

export class Migration04 extends Migration {
  async up(): Promise<void> {
    await executeScript(this, "04-drop-ticket.sql");
  }

  async down(): Promise<void> {
    await executeScript(this, "04-rollback.sql");
  }
}
