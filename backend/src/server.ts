import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";

// ==============================================
// SEGURANÇA - Proteção contra CSRF
// ==============================================

import { requireTrustedOrigin } from "./shared/request-security";

// ==============================================
// MONGODB - Conexão e catálogo
// ==============================================

import {
  connectMongo,
  disconnectMongo
} from "./config/mongoDB/mongo";

import { ProductRepository } from "./modules/catalog/mongoDB/product.repository";

import { CatalogService } from "./modules/catalog/mongoDB/catalog.service";

import { createCatalogRoutes } from "./modules/catalog/mongoDB/catalog.routes";

// ==============================================
// REDIS - Conexão, carrinho e sessões
// ==============================================

import {
  connectRedis,
  disconnectRedis
} from "./config/redis/redis";

import { CartRepository } from "./modules/cart/redis/cart.repository";

import { CartService } from "./modules/cart/redis/cart.service";

import { createCartRoutes } from "./modules/cart/redis/cart.routes";

import { SessionRepository } from "./modules/session/redis/session.repository";

// ==============================================
// POSTGRESQL - Usuários, endereços, estoque, pedidos e outbox
// ==============================================

import {
  connectPostgres,
  disconnectPostgres
} from "./config/postgres/postgres";

import { UserRepository } from "./modules/auth/postgres/user.repository";
import { AuthService } from "./modules/auth/postgres/auth.service";
import { createAuthenticate } from "./modules/auth/postgres/auth.middleware";
import { createAuthRoutes } from "./modules/auth/postgres/auth.routes";

import { AddressRepository } from "./modules/addresses/postgres/address.repository";
import { AddressService } from "./modules/addresses/postgres/address.service";
import { createAddressRoutes } from "./modules/addresses/postgres/address.routes";

import { InventoryRepository } from "./modules/inventory/postgres/inventory.repository";
import { InventoryService } from "./modules/inventory/postgres/inventory.service";
import { createInventoryRoutes } from "./modules/inventory/postgres/inventory.routes";

import { OrderRepository } from "./modules/orders/postgres/order.repository";
import { OrderService } from "./modules/orders/postgres/order.service";
import { createOrderRoutes } from "./modules/orders/postgres/order.routes";

import { OutboxRepository } from "./modules/outbox/postgres/outbox.repository";
import { OutboxProcessor } from "./modules/outbox/outbox.processor";
import { createOutboxRoutes } from "./modules/outbox/outbox.routes";

// ==============================================
// DOCUMENTAÇÃO - Swagger
// ==============================================

import { openApiSpec } from "./docs/openapi";

// Intervalo do processador da outbox (PostgreSQL -> MongoDB).
const OUTBOX_INTERVAL_MS = Number(process.env.OUTBOX_INTERVAL_MS ?? 5000);

// ==============================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ==============================================

async function main() {
  const app = express();

  const port = Number(process.env.PORT ?? 3001);

  // ==============================================
  // SEGURANÇA - Configuração do ambiente
  // ==============================================

  //Origem autorizada do frontend Next.js.
  const frontendOrigin =
    process.env.FRONTEND_ORIGIN ??
    "http://localhost:3000";

  //Origem do próprio backend, incluindo Swagger.
  const backendOrigin =
    process.env.BACKEND_ORIGIN ??
    `http://localhost:${port}`;

  //Segredo utilizado para assinar e validar o cookie do carrinho visitante.
  //Deve estar definido no arquivo .env.
  //O valor nunca deve ser enviado ao navegador.
  const cookieSecret = process.env.COOKIE_SECRET;

  if (
    !cookieSecret ||
    Buffer.byteLength(cookieSecret, "utf8") < 32
  ) {
    throw new Error(
      "COOKIE_SECRET deve possuir pelo menos 32 bytes."
    );
  }

  // ==============================================
  // CORS - Comunicação com o frontend
  // ==============================================

  //Permite requisições do frontend Next.js.
  //credentials: true permite o envio de cookies nas requisições feitas pelo navegador.
  app.use(
    cors({
      origin: frontendOrigin,
      credentials: true
    })
  );

  // ==============================================
  // MIDDLEWARES - JSON e cookies
  // ==============================================

  //Permite receber dados no formato JSON.
  app.use(express.json());

  //Interpreta os cookies recebidos.
  //O segredo permite verificar os cookies assinados por meio de req.signedCookies.
  //O cookie de login permanece validado pelo Redis.
  app.use(cookieParser(cookieSecret));

  // ==============================================
  // SEGURANÇA - Proteção contra CSRF
  // ==============================================

  // Verifica a origem de requisições que modificam dados, como POST, PUT, PATCH e DELETE.
  //São aceitas as origens autorizadas do frontend e do próprio backend (Swagger).
  //Requisições com origem ausente ou não autorizada serão recusadas com HTTP 403.
  const trustedOriginMiddleware = requireTrustedOrigin([
    frontendOrigin,
    backendOrigin
  ]);

  // Aplica a proteção aos módulos relacionados à autenticação, ao carrinho e às compras.
  //As rotas da Outbox permanecem inalteradas.
  for (const route of [
    "/api/auth",
    "/api/cart",
    "/api/addresses",
    "/api/orders"
  ]) {
    app.use(route, trustedOriginMiddleware);
  }

  // ==============================================
  // CONEXÕES COM OS BANCOS
  // ==============================================

  const db = await connectMongo();
  const redis = await connectRedis();
  await connectPostgres();

  // ==============================================
  // MONGODB - Catálogo
  // ==============================================

  const productRepository = new ProductRepository(db);
  const catalogService = new CatalogService(productRepository);

  // ==============================================
  // REDIS - Carrinho e sessões
  // ==============================================

  //Reutilizamos o CatalogService para verificar se os produtos existem no MongoDB.
  const cartService = new CartService(
    new CartRepository(redis),
    catalogService
  );

  const sessionRepository = new SessionRepository(redis);

  // ==============================================
  // POSTGRESQL - Domínio transacional
  // ==============================================

  const authService = new AuthService(
    new UserRepository(),
    sessionRepository
  );

  const addressService = new AddressService(
    new AddressRepository()
  );

  const inventoryRepository = new InventoryRepository();
  const inventoryService = new InventoryService(
    inventoryRepository
  );

  const outboxRepository = new OutboxRepository();

  //O checkout integra os três bancos (Seção 5 do relatório).
  const orderService = new OrderService(
    new OrderRepository(),
    inventoryRepository,
    outboxRepository,
    addressService,
    cartService,
    catalogService
  );

  const outboxProcessor = new OutboxProcessor(
    outboxRepository,
    productRepository
  );

  // ==============================================
  // AUTENTICAÇÃO
  // ==============================================

  // Identifica o usuário (req.user) a partir de session:{tokenId}, armazenado no Redis.
  //Precisa vir antes das rotas:
  // - Usuário autenticado: cart:{userId}
  // - Visitante: cart:guest:{uuid}
  app.use(
    "/api",
    createAuthenticate(sessionRepository)
  );

  // ==============================================
  // ROTAS
  // ==============================================

  app.use(
    "/api",
    createAuthRoutes(authService, cartService)
  );

  app.use(
    "/api",
    createCatalogRoutes(catalogService)
  );

  app.use(
    "/api",
    createInventoryRoutes(inventoryService)
  );

  app.use(
    "/api",
    createCartRoutes(cartService)
  );

  app.use(
    "/api",
    createAddressRoutes(addressService)
  );

  app.use(
    "/api",
    createOrderRoutes(orderService)
  );

  app.use(
    "/api",
    createOutboxRoutes(outboxRepository, outboxProcessor)
  );

  // ==============================================
  // SWAGGER
  // ==============================================

  app.get("/docs.json", (_req, res) => {
    res.json(openApiSpec);
  });

  //withCredentials: o Swagger envia o cookie de sessão definido pelo login nas chamadas seguintes.
  app.use(
    "/docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec, {
      customSiteTitle: "Muambas UNIFEI - API",
      swaggerOptions: {
        withCredentials: true,
        persistAuthorization: true,
        displayRequestDuration: true
      }
    })
  );

  // ==============================================
  // ROTA DE VERIFICAÇÃO
  // ==============================================

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok"
    });
  });

  // ==============================================
  // INICIALIZAÇÃO DO SERVIDOR
  // ==============================================

  const server = app.listen(port, () => {
    console.log(
      `Servidor rodando em http://localhost:${port}`
    );

    console.log(
      `Swagger disponível em http://localhost:${port}/docs`
    );
  });

  //Sincronização PostgreSQL -> MongoDB em segundo plano.
  outboxProcessor.start(OUTBOX_INTERVAL_MS);

  //Encerra o servidor e as conexões com os bancos.
  function shutdown() {
    outboxProcessor.stop();

    server.close(async () => {
      await Promise.allSettled([
        disconnectMongo(),
        disconnectRedis(),
        disconnectPostgres()
      ]);

      process.exit(0);
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

// ==============================================
// TRATAMENTO DE FALHAS NA INICIALIZAÇÃO
// ==============================================

main().catch(async (error) => {
  console.error("Erro ao iniciar servidor:", error);

  // Tenta fechar as conexões existentes.
  await Promise.allSettled([
    disconnectMongo(),
    disconnectRedis(),
    disconnectPostgres()
  ]);

  process.exitCode = 1;
});