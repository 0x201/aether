import {
  ConsoleLogger,
  INestApplication,
  Logger,
  NestApplicationOptions,
  ValidationPipe,
} from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { NestFactory } from "@nestjs/core"
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger"
import { apiReference } from "@scalar/nestjs-api-reference"

import { AppModule } from "./app.module.js"
import { AppConfig, KeycloakConfig } from "./config/config.interface.js"

function useSwaggerModule(app: INestApplication, configService: ConfigService<AppConfig, true>) {
  const openApi = new DocumentBuilder()
    .setTitle("Bookstore Api")
    .setDescription("The bookstore api Scalar UI")
    .setVersion("1.0")
    .addTag("Bookstore-api")
    .addOAuth2()
    .build()

  const document = SwaggerModule.createDocument(app, openApi)
  const keycloakConfig = configService.getOrThrow<KeycloakConfig>("keycloak")!

  app.use(
    "/scalar",
    apiReference({
      theme: "kepler",
      showDeveloperTools: "never",
      hideClientButton: true,
      content: document,
      authentication: {
        preferredSecurityScheme: "oauth2AuthorizationCode",
        securitySchemes: {
          oauth2AuthorizationCode: {
            flows: {
              authorizationCode: {
                "x-scalar-client-id": keycloakConfig.clientId,
                clientSecret: keycloakConfig.clientSecret,
                authorizationUrl: `${keycloakConfig.authServerUrl}/realms/${keycloakConfig.realm}/protocol/openid-connect/auth`,
                tokenUrl: `${keycloakConfig.authServerUrl}/realms/${keycloakConfig.realm}/protocol/openid-connect/token`,
                scopes: keycloakConfig.scopes,
                "x-usePkce": "no",
              },
            },
          },
        },
      },
    }),
  )
}

async function bootstrap() {
  const appOptions: NestApplicationOptions = {
    logger: new ConsoleLogger({
      logLevels: ["error", "warn", "log", "debug", "verbose"],
      json: true,
      colors: true,
    }),
  }
  const app = await NestFactory.create(AppModule, appOptions)
  const logger = new Logger(app.constructor.name)

  app.enableShutdownHooks()

  const configService = app.get<ConfigService<AppConfig, true>>(ConfigService)
  const port = configService.get<number>("PORT") || 3000

  app.setGlobalPrefix("/api", { exclude: ["/health"] })
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  )
  useSwaggerModule(app, configService)

  await app.listen(port)
  logger.log(`Application is running on: ${await app.getUrl()}`)
}

bootstrap()
