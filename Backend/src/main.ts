import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

export function configureApp(app: INestApplication): void {
  const configService = app.get(ConfigService);
  const sessionSecret = configService.getOrThrow<string>('session.secret');
  const corsOrigin = configService.getOrThrow<string>('app.corsOrigin');

  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser(sessionSecret));
  app.enableCors({
    origin: corsOrigin,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.enableShutdownHooks();
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('AI Signals Tutor API')
    .setDescription('Sprint 1 Backend API for AI Signals Tutor')
    .setVersion('1.0')
    .addCookieAuth('sid')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port') ?? 3000;
  await app.listen(port);
}

if (require.main === module) {
  void bootstrap();
}
