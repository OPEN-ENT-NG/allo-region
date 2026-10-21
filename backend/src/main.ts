import multipart from "@fastify/multipart";
import { AppModule } from "./app.module";
import { bootstrapUtils } from "@edifice.io/edifice-nestjs-core";

async function bootstrap() {
  console.log("Starting application...");
  // Nothing is stored: the core still starts MikroORM (migrations, health check), which refuses to run without entities.
  process.env.MIKRO_ORM_DISCOVERY_WARN_WHEN_NO_ENTITIES ??= "false";
  const nestApp = await bootstrapUtils.createApp(
    AppModule,
    bootstrapUtils.createAppOptions(),
  );
  // Only declares the multipart content type: @nest-lab/fastify-multer parses the parts itself.
  await nestApp.register(multipart);
  await bootstrapUtils.startApp(nestApp);
}

bootstrap().catch((error) => {
  console.error("Error during bootstrap:", error);
  process.exit(1);
});
