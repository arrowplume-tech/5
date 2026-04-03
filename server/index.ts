import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";

const app = express();

// 🚨 ГЛОБАЛЬНАЯ ОБРАБОТКА НЕОБРАБОТАННЫХ ОШИБОК
// Предотвращение краша при ошибках сети/TLS
process.on('unhandledRejection', (reason: Error | string, promise: Promise<any>) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  
  // Игнорируем ошибки TLS/сети - они ожидаемы и не критичны
  if (message.includes('ECONNRESET') || message.includes('ETIMEDOUT') || message.includes('TLS') || message.includes('socket disconnected')) {
    console.warn('[GLOBAL] ⚠️ Network error (ignored):', message.substring(0, 80));
    return; // Не логируем stack trace для сетевых ошибок
  }
  
  console.error('[GLOBAL] Unhandled Promise Rejection:', message);
  console.error('[GLOBAL] Promise:', promise);
});

process.on('uncaughtException', (error: Error) => {
  console.error('[GLOBAL] Uncaught Exception:', error.message);
  console.error('[GLOBAL] Stack:', error.stack);
  
  // Критичные ошибки могут потребовать перезагрузки
  if (error.message.includes('out of memory')) {
    console.error('[GLOBAL] 🔴 OUT OF MEMORY - restarting process');
    process.exit(1);
  }
});

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
