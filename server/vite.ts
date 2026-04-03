import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import { nanoid } from "nanoid";

const viteLogger = createLogger();

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      
      // Inject SEO meta tags based on language URL
      const isRussian = req.originalUrl.startsWith('/ru');
      const metaTags = isRussian ? {
        title: 'SlideShot 2.0 - Конвертер HTML в PowerPoint | Генератор PPTX',
        description: 'SlideShot 2.0 - Конвертируйте HTML в PowerPoint (PPTX) мгновенно. Преобразуйте ваши HTML-дизайны в профессиональные презентации с родными фигурами и идеальным форматированием.',
        keywords: 'HTML в PowerPoint, HTML в PPTX, конвертирование HTML в презентацию, генератор PowerPoint, конвертер PPTX, автоматизация презентаций, веб в PowerPoint',
        ogTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
        ogDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно. Профессиональное качество, родные фигуры, идеальное форматирование.',
        twitterTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
        twitterDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно с SlideShot 2.0',
        canonicalUrl: 'https://slideshot.io/ru',
      } : {
        title: 'SlideShot 2.0 - Convert HTML to PowerPoint | PPTX Generator',
        description: 'SlideShot 2.0 - Convert HTML to PowerPoint (PPTX) instantly. Transform your HTML designs into professional presentations with native shapes and perfect formatting.',
        keywords: 'HTML to PowerPoint, HTML to PPTX, convert HTML to presentation, PowerPoint generator, PPTX converter, presentation automation, web to PowerPoint',
        ogTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
        ogDescription: 'Convert HTML to PowerPoint presentations instantly. Professional quality, native shapes, perfect formatting.',
        twitterTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
        twitterDescription: 'Convert HTML to PowerPoint presentations instantly with SlideShot 2.0',
        canonicalUrl: 'https://slideshot.io',
      };

      template = template.replace(/<title>[^<]*<\/title>/gi, `<title>${metaTags.title}</title>`);
      template = template.replace(/(<meta name="description" content=")[^"]*"/gi, `$1${metaTags.description}"`);
      template = template.replace(/(<meta name="keywords" content=")[^"]*"/gi, `$1${metaTags.keywords}"`);
      template = template.replace(/(<meta property="og:title" content=")[^"]*"/gi, `$1${metaTags.ogTitle}"`);
      template = template.replace(/(<meta property="og:description" content=")[^"]*"/gi, `$1${metaTags.ogDescription}"`);
      template = template.replace(/(<meta property="og:url" content=")[^"]*"/gi, `$1${metaTags.canonicalUrl}"`);
      template = template.replace(/(<meta name="twitter:title" content=")[^"]*"/gi, `$1${metaTags.twitterTitle}"`);
      template = template.replace(/(<meta name="twitter:description" content=")[^"]*"/gi, `$1${metaTags.twitterDescription}"`);
      template = template.replace(/(<link rel="canonical" href=")[^"]*"/gi, `$1${metaTags.canonicalUrl}"`);

      // In development, Vite still uses / as base
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });
}

export function serveStatic(app: Express) {
  // In production, we use /pptx as the base path due to reverse proxy
  const distPath = path.resolve(import.meta.dirname, "../dist/public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // SEO Meta Tags Middleware for production
  app.use('/pptx/*', async (req, res, next) => {
    const originalSendFile = res.sendFile;
    
    res.sendFile = function(filePath: string, ...args: any[]) {
      if (typeof filePath === 'string' && filePath.includes('index.html')) {
        // Read and modify index.html with correct meta tags
        return fs.promises.readFile(filePath, 'utf-8').then((template) => {
          const isRussian = req.originalUrl.includes('/ru');
          const metaTags = isRussian ? {
            title: 'SlideShot 2.0 - Конвертер HTML в PowerPoint | Генератор PPTX',
            description: 'SlideShot 2.0 - Конвертируйте HTML в PowerPoint (PPTX) мгновенно. Преобразуйте ваши HTML-дизайны в профессиональные презентации с родными фигурами и идеальным форматированием.',
            keywords: 'HTML в PowerPoint, HTML в PPTX, конвертирование HTML в презентацию, генератор PowerPoint, конвертер PPTX, автоматизация презентаций, веб в PowerPoint',
            ogTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
            ogDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно. Профессиональное качество, родные фигуры, идеальное форматирование.',
            twitterTitle: 'SlideShot 2.0 - Конвертер HTML в PowerPoint',
            twitterDescription: 'Конвертируйте HTML в презентации PowerPoint мгновенно с SlideShot 2.0',
            canonicalUrl: 'https://slideshot.io/ru',
          } : {
            title: 'SlideShot 2.0 - Convert HTML to PowerPoint | PPTX Generator',
            description: 'SlideShot 2.0 - Convert HTML to PowerPoint (PPTX) instantly. Transform your HTML designs into professional presentations with native shapes and perfect formatting.',
            keywords: 'HTML to PowerPoint, HTML to PPTX, convert HTML to presentation, PowerPoint generator, PPTX converter, presentation automation, web to PowerPoint',
            ogTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
            ogDescription: 'Convert HTML to PowerPoint presentations instantly. Professional quality, native shapes, perfect formatting.',
            twitterTitle: 'SlideShot 2.0 - HTML to PowerPoint Converter',
            twitterDescription: 'Convert HTML to PowerPoint presentations instantly with SlideShot 2.0',
            canonicalUrl: 'https://slideshot.io',
          };

          let html = template;
          html = html.replace(/<title>[^<]*<\/title>/gi, `<title>${metaTags.title}</title>`);
          html = html.replace(/(<meta name="description" content=")[^"]*"/gi, `$1${metaTags.description}"`);
          html = html.replace(/(<meta name="keywords" content=")[^"]*"/gi, `$1${metaTags.keywords}"`);
          html = html.replace(/(<meta property="og:title" content=")[^"]*"/gi, `$1${metaTags.ogTitle}"`);
          html = html.replace(/(<meta property="og:description" content=")[^"]*"/gi, `$1${metaTags.ogDescription}"`);
          html = html.replace(/(<meta property="og:url" content=")[^"]*"/gi, `$1${metaTags.canonicalUrl}"`);
          html = html.replace(/(<meta name="twitter:title" content=")[^"]*"/gi, `$1${metaTags.twitterTitle}"`);
          html = html.replace(/(<meta name="twitter:description" content=")[^"]*"/gi, `$1${metaTags.twitterDescription}"`);
          html = html.replace(/(<link rel="canonical" href=")[^"]*"/gi, `$1${metaTags.canonicalUrl}"`);

          res.setHeader('Content-Type', 'text/html');
          res.send(html);
        }).catch((err) => {
          next(err);
        });
      }
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (originalSendFile as any)(filePath, ...args);
    };

    next();
  });

  // Serve static assets with /pptx prefix
  app.use('/pptx', express.static(distPath, {
    // Ensure proper MIME types for assets
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.js')) {
        res.setHeader('Content-Type', 'application/javascript');
      } else if (filePath.endsWith('.css')) {
        res.setHeader('Content-Type', 'text/css');
      } else if (filePath.endsWith('.woff') || filePath.endsWith('.woff2')) {
        res.setHeader('Content-Type', 'font/woff');
      } else if (filePath.endsWith('.svg')) {
        res.setHeader('Content-Type', 'image/svg+xml');
      }
    }
  }));

  // Serve index.html for all routes under /pptx (SPA fallback)
  app.use('/pptx/*', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });

  // Also serve the root /pptx path
  app.use('/pptx', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
