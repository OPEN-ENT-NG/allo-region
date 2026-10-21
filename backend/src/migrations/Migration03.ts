import { Migration } from "@mikro-orm/migrations";
import { executeScript } from "@edifice.io/edifice-nestjs-core";

export class Migration03 extends Migration {
  async up(): Promise<void> {
    await executeScript(this, "03-ticket.sql");
  }

  async down(): Promise<void> {
    await executeScript(this, "03-rollback.sql");
  }
}
