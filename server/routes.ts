import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { ConversionPipeline } from "./lib/conversion-pipeline";
import { conversionRequestSchema } from "@shared/conversion-types";

export async function registerRoutes(app: Express): Promise<Server> {
  // Define API routes that support both /api and /pptx/api paths
  const convertRoutes = ['/api/convert', '/pptx/api/convert'];
  const testRoutes = ['/api/convert/test', '/pptx/api/convert/test'];
  const fetchUrlRoutes = ['/api/fetch-url', '/pptx/api/fetch-url'];
  
  // POST /api/convert или /pptx/api/convert - Convert HTML to PowerPoint
  app.post(convertRoutes, async (req, res) => {
    const pipeline = new ConversionPipeline();
    
    try {
      // Validate request body
      const validation = conversionRequestSchema.safeParse(req.body);
      
      if (!validation.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: validation.error.message,
        });
      }

      const { html, options } = validation.data;

      // Debug: Log incoming HTML structure
      console.log("\n=== DEBUG: RAW HTML RECEIVED ===");
      console.log("HTML length:", html.length);
      
      // Check for different CSS sources
      const styleTags = (html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).length;
      const linkTags = (html.match(/<link[^>]*stylesheet[^>]*>/gi) || []).length;
      const inlineStyles = (html.match(/style\s*=/gi) || []).length;
      const importStatements = (html.match(/@import/gi) || []).length;
      
      console.log("CSS Sources found:");
      console.log("  - <style> tags:", styleTags);
      console.log("  - <link stylesheet>:", linkTags);
      console.log("  - inline style= attributes:", inlineStyles);
      console.log("  - @import statements:", importStatements);
      
      // Show first 1500 chars of HTML
      console.log("\nHTML preview (first 1500 chars):");
      console.log(html.substring(0, 1500));
      console.log("=== END DEBUG ===\n");

      // Ensure we have proper defaults (wide screen 16:9 - 33.87 cm x 19.05 cm = 13.333" x 7.5")
      const conversionOptions = {
        slideWidth: options?.slideWidth || 13.333,
        slideHeight: options?.slideHeight || 7.5,
        preserveImages: options?.preserveImages ?? true,
        optimizeShapes: options?.optimizeShapes ?? true,
        mergeTextBoxes: options?.mergeTextBoxes ?? false,
        useBrowserLayout: options?.useBrowserLayout ?? true,
      };

      // Run conversion pipeline
      console.log("[API] Starting conversion with options:", conversionOptions);
      const startTime = Date.now();
      const { buffer, logs, metrics } = await pipeline.convert(html, conversionOptions);
      const duration = Date.now() - startTime;
      console.log(`[API] ✅ Conversion completed in ${duration}ms, buffer size: ${(buffer.length / 1024).toFixed(2)}KB`);

      // Check if buffer is too large (>100MB)
      const MAX_BUFFER_SIZE = 100 * 1024 * 1024; // 100MB
      if (buffer.length > MAX_BUFFER_SIZE) {
        console.warn(`[API] ⚠️ PPTX file is very large: ${(buffer.length / 1024 / 1024).toFixed(2)}MB`);
      }

      // Encode to base64
      console.log("[API] Encoding file to base64...");
      const base64File = buffer.toString("base64");
      console.log(`[API] ✓ Base64 encoded: ${(base64File.length / 1024).toFixed(2)}KB`);
      
      // Send response
      console.log("[API] Sending response...");
      res.json({
        success: true,
        logs: logs.map(log => ({
          level: log.level,
          message: log.message,
          timestamp: log.timestamp.toISOString(),
        })),
        metrics: {
          totalTime: metrics.totalTime,
          stepTimes: metrics.stepTimes,
          elementCounts: metrics.elementCounts,
          optimizationStats: metrics.optimizationStats,
        },
        downloadUrl: `/api/convert/download/${Date.now()}`,
        filename: `slideshot-${Date.now()}.pptx`,
        file: base64File,
      });
      console.log("[API] ✅ Response sent successfully");
    } catch (error) {
      console.error("[API] Conversion error:", error);
      
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      const errorStack = error instanceof Error ? error.stack : "";
      
      console.error("[API] Error stack:", errorStack);
      
      res.status(500).json({
        error: "Conversion failed",
        details: errorMessage,
        stack: process.env.NODE_ENV === "development" ? errorStack : undefined,
        timestamp: new Date().toISOString(),
      });
    } finally {
      try {
        await pipeline.cleanup();
        console.log("[API] Pipeline cleanup completed");
      } catch (cleanupError) {
        console.error("[API] Cleanup error:", cleanupError);
      }
    }
  });

  // GET /api/convert/test или /pptx/api/convert/test - Test endpoint
  app.get(testRoutes, (req, res) => {
    res.json({ 
      status: "ok", 
      message: "SlideShot 2.0 API is running" 
    });
  });

  // POST /api/fetch-url или /pptx/api/fetch-url - Fetch HTML from external URL (proxy)
  app.post(fetchUrlRoutes, async (req, res) => {
    try {
      const { url } = req.body;
      
      if (!url || typeof url !== 'string') {
        return res.status(400).json({
          error: "Invalid request",
          details: "URL is required and must be a string",
        });
      }

      // Validate URL format
      try {
        new URL(url);
      } catch {
        return res.status(400).json({
          error: "Invalid URL",
          details: "Please provide a valid HTTP(S) URL",
        });
      }

      console.log("[API] Fetching URL:", url);
      
      // Fetch with timeout and custom headers
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000); // 60 second timeout for slow servers
      
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
      });
      
      clearTimeout(timeout);
      
      if (!response.ok) {
        return res.status(response.status).json({
          error: "Failed to fetch URL",
          details: `Server returned ${response.status} ${response.statusText}`,
        });
      }

      const html = await response.text();
      
      res.json({
        success: true,
        html: html,
        contentType: response.headers.get('content-type'),
        url: response.url, // May differ from input if redirected
      });
    } catch (error) {
      console.error("[API] Fetch URL error:", error);
      
      const errorMessage = error instanceof Error ? error.message : "Failed to fetch URL";
      
      res.status(500).json({
        error: "Failed to fetch URL",
        details: errorMessage,
      });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
