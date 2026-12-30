import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { randomUUID } from "crypto";
import { AppModule } from "./app.module";
import { TransformInterceptor } from "./common/transform.interceptor";
import { HttpExceptionFilter } from "./common/http-exception.filter";

type PathMetric = { count: number; sumMs: number; maxMs: number };
type RateBucket = { count: number; resetAt: number };

const pathMetrics = new Map<string, PathMetric>();
const statusCounters = new Map<string, number>();
const rateBuckets = new Map<string, RateBucket>();
let totalRequests = 0;
let rateLimitBlockedTotal = 0;

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const corsOrigin = process.env.CORS_ORIGIN || "*";
  app.enableCors({
    origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((o) => o.trim()),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-request-id"]
  });
  app.enableShutdownHooks();
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true
    })
  );
  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new HttpExceptionFilter());

  const express = app.getHttpAdapter().getInstance();
  express.disable("x-powered-by");
  express.use(require("express").json({ limit: "10mb" }));
  express.use(require("express").urlencoded({ limit: "10mb", extended: true }));

  // HTTP Security Headers (DevSecOps baseline)
  express.use((_req: any, res: any, next: any) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    if (process.env.NODE_ENV === "production") {
      res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
    }
    next();
  });

  // In-memory sliding-window Rate Limiter for Edge Protection
  const rateWindowMs = Number(process.env.RATE_LIMIT_WINDOW_MS || "60000");
  const rateMax = Number(process.env.RATE_LIMIT_MAX_REQUESTS || "300");
  express.use((req: any, res: any, next: any) => {
    const path = req.path || "";
    if (path === "/metrics" || path === "/api/v1/health" || path === "/api/v1/ready") {
      return next();
    }
    const clientIp = String(req.headers["x-forwarded-for"] || req.ip || "unknown").split(",")[0].trim();
    const now = Date.now();
    const existing = rateBuckets.get(clientIp);
    if (!existing || now > existing.resetAt) {
      rateBuckets.set(clientIp, { count: 1, resetAt: now + rateWindowMs });
      res.setHeader("X-RateLimit-Limit", String(rateMax));
      res.setHeader("X-RateLimit-Remaining", String(Math.max(0, rateMax - 1)));
      return next();
    }
    existing.count += 1;
    res.setHeader("X-RateLimit-Limit", String(rateMax));
    res.setHeader("X-RateLimit-Remaining", String(Math.max(0, rateMax - existing.count)));
    if (existing.count > rateMax) {
      rateLimitBlockedTotal += 1;
      res.setHeader("Retry-After", String(Math.ceil((existing.resetAt - now) / 1000)));
      return res.status(429).json({
        statusCode: 429,
        message: "Too many requests, please retry later."
      });
    }
    return next();
  });

  // Request correlation ID & structured JSON logging
  express.use((req: any, res: any, next: any) => {
    const requestId = req.headers["x-request-id"] || randomUUID();
    req.requestId = requestId;
    res.setHeader("x-request-id", requestId);
    const start = Date.now();
    res.on("finish", () => {
      const durationMs = Date.now() - start;
      totalRequests += 1;
      const routeKey = `${req.method} ${req.route?.path || req.path || "unknown"}`;
      const current = pathMetrics.get(routeKey) || { count: 0, sumMs: 0, maxMs: 0 };
      current.count += 1;
      current.sumMs += durationMs;
      current.maxMs = Math.max(current.maxMs, durationMs);
      pathMetrics.set(routeKey, current);

      const code = String(res.statusCode);
      statusCounters.set(code, (statusCounters.get(code) || 0) + 1);

      console.log(
        JSON.stringify({
          service: "api-gateway",
          requestId,
          method: req.method,
          path: req.originalUrl,
          statusCode: res.statusCode,
          durationMs
        })
      );
    });
    next();
  });

  // Kubernetes Readiness Probe endpoint
  express.get("/api/v1/ready", (_req: any, res: any) => {
    res.status(200).json({
      service: "api-gateway",
      status: "ready",
      uptimeSec: Math.floor(process.uptime())
    });
  });

  express.get("/metrics", (_req: any, res: any) => {
    const cpu = process.cpuUsage();
    const mem = process.memoryUsage();
    const lines = [
      "# HELP nodejs_process_resident_memory_bytes Resident memory size in bytes",
      "# TYPE nodejs_process_resident_memory_bytes gauge",
      `nodejs_process_resident_memory_bytes ${mem.rss}`,
      "# HELP nodejs_process_heap_used_bytes Process heap used in bytes",
      "# TYPE nodejs_process_heap_used_bytes gauge",
      `nodejs_process_heap_used_bytes ${mem.heapUsed}`,
      "# HELP nodejs_process_cpu_user_microseconds Total user CPU time",
      "# TYPE nodejs_process_cpu_user_microseconds counter",
      `nodejs_process_cpu_user_microseconds ${cpu.user}`,
      "# HELP nodejs_process_cpu_system_microseconds Total system CPU time",
      "# TYPE nodejs_process_cpu_system_microseconds counter",
      `nodejs_process_cpu_system_microseconds ${cpu.system}`,
      "# HELP app_requests_total Total requests handled by service",
      "# TYPE app_requests_total counter",
      `app_requests_total{service="api-gateway"} ${totalRequests}`,
      "# HELP app_rate_limit_blocked_total Total requests blocked by edge rate limiter",
      "# TYPE app_rate_limit_blocked_total counter",
      `app_rate_limit_blocked_total{service="api-gateway"} ${rateLimitBlockedTotal}`,
      "# HELP app_request_duration_ms_sum Sum of request duration in ms by route",
      "# TYPE app_request_duration_ms_sum counter",
      "# HELP app_request_duration_ms_count Count of requests by route",
      "# TYPE app_request_duration_ms_count counter",
      "# HELP app_request_duration_ms_max Max request duration in ms by route",
      "# TYPE app_request_duration_ms_max gauge",
      "# HELP app_requests_status_total Requests by status code",
      "# TYPE app_requests_status_total counter"
    ];

    for (const [route, metric] of pathMetrics.entries()) {
      const safeRoute = route.replace(/"/g, "'");
      lines.push(`app_request_duration_ms_sum{service="api-gateway",route="${safeRoute}"} ${metric.sumMs}`);
      lines.push(`app_request_duration_ms_count{service="api-gateway",route="${safeRoute}"} ${metric.count}`);
      lines.push(`app_request_duration_ms_max{service="api-gateway",route="${safeRoute}"} ${metric.maxMs}`);
    }

    for (const [statusCode, count] of statusCounters.entries()) {
      lines.push(`app_requests_status_total{service="api-gateway",status_code="${statusCode}"} ${count}`);
    }

    res.setHeader("Content-Type", "text/plain; version=0.0.4");
    res.send(lines.join("\n"));
  });

  if (process.env.NODE_ENV === "production" && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
    console.warn(JSON.stringify({ service: "api-gateway", level: "warn", msg: "JWT_SECRET is missing or shorter than 16 characters" }));
  }

  const config = new DocumentBuilder()
    .setTitle("api-gateway API")
    .setDescription("Hardened OpenAPI contract for api-gateway")
    .setVersion("1.1.0")
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("docs", app, document);

  const port = Number(process.env.PORT || "8080");
  await app.listen(port, "0.0.0.0");
  console.log(`api-gateway listening on ${port}`);
}

bootstrap();
