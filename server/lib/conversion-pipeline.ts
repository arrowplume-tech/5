import { HTMLParser } from "./html-parser";
import { PlaywrightLayoutCollector } from "./playwright-layout-collector";
import { ElementClassifier } from "./element-classifier";
import { StyleConverter } from "./style-converter";
import { PPTXGenerator } from "./pptx-generator";
import { LayoutPatternDetector } from "./layout-pattern-detector";
import { HTMLPreprocessor } from "./html-preprocessor";
import { ElementOptimizer } from "./element-optimizer";
import { ZIndexProcessor } from "./z-index-processor";
import { OverflowProcessor } from "./overflow-processor";
import type { ConversionOptions, ConversionLog, PPTXElement, ParsedElement } from "@shared/conversion-types";

export interface PipelineMetrics {
  totalTime: number;
  stepTimes: {
    preprocess: number;
    collection: number;
    classification: number;
    patternDetection: number;
    styleTranslation: number;
    zIndexProcessing: number;
    optimization: number;
    overflowCheck: number;
    generation: number;
  };
  elementCounts: {
    parsed: number;
    classified: number;
    optimized: number;
  };
  optimizationStats?: {
    removedEmpty: number;
    mergedTexts: number;
    simplified: number;
    duplicates: number;
  };
  overflowAnalysis?: {
    hasOverflow: boolean;
    overflowCount: number;
  };
}

const LOG_LEVEL: 'debug' | 'info' | 'warn' = 'info';

function shouldLog(level: 'debug' | 'info' | 'warn'): boolean {
  const levels = { debug: 0, info: 1, warn: 2 };
  return levels[level] >= levels[LOG_LEVEL];
}

export class ConversionPipeline {
  private logs: ConversionLog[] = [];
  private browserCollector: PlaywrightLayoutCollector | null = null;
  private metrics: PipelineMetrics = {
    totalTime: 0,
    stepTimes: {
      preprocess: 0,
      collection: 0,
      classification: 0,
      patternDetection: 0,
      styleTranslation: 0,
      zIndexProcessing: 0,
      optimization: 0,
      overflowCheck: 0,
      generation: 0,
    },
    elementCounts: {
      parsed: 0,
      classified: 0,
      optimized: 0,
    },
  };

  async convert(html: string, options: ConversionOptions): Promise<{ buffer: Buffer; logs: ConversionLog[]; metrics: PipelineMetrics }> {
    this.logs = [];
    this.metrics = {
      totalTime: 0,
      stepTimes: {
        preprocess: 0,
        collection: 0,
        classification: 0,
        patternDetection: 0,
        styleTranslation: 0,
        zIndexProcessing: 0,
        optimization: 0,
        overflowCheck: 0,
        generation: 0,
      },
      elementCounts: {
        parsed: 0,
        classified: 0,
        optimized: 0,
      },
    };

    const totalStartTime = Date.now();
    this.addLog("info", "🚀 Starting SlideShot 3.0 conversion pipeline...");

    try {
      let processedHtml = html;

      const preprocessStart = Date.now();
      const preprocessor = new HTMLPreprocessor();
      const preprocessResult = preprocessor.preprocess(html);
      processedHtml = preprocessResult.html;
      this.metrics.stepTimes.preprocess = Date.now() - preprocessStart;

      if (preprocessResult.warnings.length > 0) {
        preprocessResult.warnings.forEach(w => this.addLog("warning", `Preprocessor: ${w}`));
      }
      this.addLog("info", `✅ HTML preprocessed (${preprocessResult.stats.originalLength} → ${preprocessResult.stats.processedLength} bytes)`);

      let parsedElements: ParsedElement[];

      const collectionStart = Date.now();
      if (options.useBrowserLayout !== false) {
        if (shouldLog('info')) console.log("[Pipeline] Step 1: Playwright layout collection");
        
        try {
          if (!this.browserCollector) {
            this.browserCollector = new PlaywrightLayoutCollector();
            await this.browserCollector.initialize();
          }

          const browserElements = await this.browserCollector.collectLayout(processedHtml);
          parsedElements = this.filterDecorativeElements(browserElements as unknown as ParsedElement[], options);
          
          this.addLog("success", `✅ Collected ${parsedElements.length} elements via Playwright`);
        } catch (browserError) {
          console.error("[Pipeline] Playwright failed, using JSDOM fallback", browserError);
          const parser = new HTMLParser(processedHtml);
          parsedElements = parser.parse();
          this.addLog("warning", `⚠️ Using JSDOM parser fallback`);
        }
      } else {
        const parser = new HTMLParser(processedHtml);
        parsedElements = parser.parse();
      }
      this.metrics.stepTimes.collection = Date.now() - collectionStart;
      this.metrics.elementCounts.parsed = this.countParsedElements(parsedElements);

      const classificationStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 2: Classifying elements");
      
      const classifier = new ElementClassifier();
      let classifiedElements = classifier.classify(parsedElements);
      
      this.addLog("success", `Classified ${this.countElements(classifiedElements)} PPTX objects`);
      this.metrics.stepTimes.classification = Date.now() - classificationStart;
      this.metrics.elementCounts.classified = this.countElements(classifiedElements);

      const patternStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 3: Semantic layout analysis");
      try {
        const patternDetector = new LayoutPatternDetector();
        patternDetector.process(classifiedElements);
        this.addLog("info", "Layout patterns applied");
      } catch (e) {
        console.warn(`[Pipeline] Pattern detection warning:`, e);
      }
      this.metrics.stepTimes.patternDetection = Date.now() - patternStart;

      const styleStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 4: Converting styles");
      const styleConverter = new StyleConverter();
      this.convertAllStyles(parsedElements, classifiedElements, styleConverter);
      this.addLog("success", "Styles converted");
      this.metrics.stepTimes.styleTranslation = Date.now() - styleStart;

      const zIndexStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 5: Processing z-index and stacking");
      const zIndexProcessor = new ZIndexProcessor();
      const zIndexResult = zIndexProcessor.process(classifiedElements);
      classifiedElements = zIndexResult.elements;
      this.addLog("info", `Z-index processed (${zIndexResult.analysis.reorderedElements} reordered)`);
      this.metrics.stepTimes.zIndexProcessing = Date.now() - zIndexStart;

      const overflowStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 6: Checking overflow");
      const overflowProcessor = new OverflowProcessor(options.slideWidth, options.slideHeight);
      const overflowAnalysis = overflowProcessor.analyzeOverflow(classifiedElements);
      this.metrics.stepTimes.overflowCheck = Date.now() - overflowStart;
      this.metrics.overflowAnalysis = {
        hasOverflow: overflowAnalysis.hasOverflow,
        overflowCount: overflowAnalysis.stats.overflowCount,
      };
      if (overflowAnalysis.hasOverflow) {
        this.addLog("warning", `⚠️ ${overflowAnalysis.stats.overflowCount} elements overflow slide bounds`);
        classifiedElements = overflowProcessor.clipToSlideBounds(classifiedElements);
      }

      const optimizationStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 7: Optimizing elements");
      const optimizer = new ElementOptimizer();
      const optimizeResult = optimizer.optimize(classifiedElements);
      classifiedElements = optimizeResult.elements;
      this.metrics.stepTimes.optimization = Date.now() - optimizationStart;
      this.metrics.elementCounts.optimized = this.countElements(classifiedElements);
      this.metrics.optimizationStats = {
        removedEmpty: optimizeResult.stats.removedEmptyElements,
        mergedTexts: optimizeResult.stats.mergedTextRuns,
        simplified: optimizeResult.stats.simplifiedShapes,
        duplicates: optimizeResult.stats.removedDuplicates,
      };

      const generationStart = Date.now();
      if (shouldLog('info')) console.log("[Pipeline] Step 8: Generating PPTX");
      
      const generator = new PPTXGenerator(options);
      await generator.generate(classifiedElements);
      
      const buffer = await generator.toBuffer();
      this.addLog("success", `✅ PowerPoint generated (${(buffer.length / 1024).toFixed(1)} KB)`);
      this.metrics.stepTimes.generation = Date.now() - generationStart;

      this.metrics.totalTime = Date.now() - totalStartTime;
      this.logMetrics();

      return { buffer, logs: this.logs, metrics: this.metrics };
      
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error("[Pipeline] CRITICAL ERROR:", error);
      this.addLog("error", `Conversion failed: ${errorMessage}`);
      this.metrics.totalTime = Date.now() - totalStartTime;
      throw error;
    }
  }

  private logMetrics(): void {
    console.log("\n[Pipeline] 📊 Performance Metrics:");
    console.log(`[Pipeline]    Total time: ${this.metrics.totalTime}ms`);
    console.log(`[Pipeline]    Preprocess: ${this.metrics.stepTimes.preprocess}ms`);
    console.log(`[Pipeline]    Collection: ${this.metrics.stepTimes.collection}ms`);
    console.log(`[Pipeline]    Classification: ${this.metrics.stepTimes.classification}ms`);
    console.log(`[Pipeline]    Pattern Detection: ${this.metrics.stepTimes.patternDetection}ms`);
    console.log(`[Pipeline]    Style Translation: ${this.metrics.stepTimes.styleTranslation}ms`);
    console.log(`[Pipeline]    Z-Index Processing: ${this.metrics.stepTimes.zIndexProcessing}ms`);
    console.log(`[Pipeline]    Overflow Check: ${this.metrics.stepTimes.overflowCheck}ms`);
    console.log(`[Pipeline]    Optimization: ${this.metrics.stepTimes.optimization}ms`);
    console.log(`[Pipeline]    Generation: ${this.metrics.stepTimes.generation}ms`);
    console.log(`[Pipeline] 📈 Element Counts:`);
    console.log(`[Pipeline]    Parsed: ${this.metrics.elementCounts.parsed}`);
    console.log(`[Pipeline]    Classified: ${this.metrics.elementCounts.classified}`);
    console.log(`[Pipeline]    Optimized: ${this.metrics.elementCounts.optimized}`);
    
    if (this.metrics.optimizationStats) {
      console.log(`[Pipeline] 🔧 Optimization Stats:`);
      console.log(`[Pipeline]    Removed empty: ${this.metrics.optimizationStats.removedEmpty}`);
      console.log(`[Pipeline]    Merged texts: ${this.metrics.optimizationStats.mergedTexts}`);
      console.log(`[Pipeline]    Simplified shapes: ${this.metrics.optimizationStats.simplified}`);
      console.log(`[Pipeline]    Removed duplicates: ${this.metrics.optimizationStats.duplicates}`);
    }

    if (this.metrics.overflowAnalysis?.hasOverflow) {
      console.log(`[Pipeline] ⚠️ Overflow detected: ${this.metrics.overflowAnalysis.overflowCount} elements`);
    }
  }

  private convertAllStyles(parsed: ParsedElement[], pptx: PPTXElement[], converter: StyleConverter): void {
    const parsedMap = new Map<string, ParsedElement>();
    const mapRecursive = (els: ParsedElement[]) => {
      els.forEach(el => {
        parsedMap.set(el.id, el);
        if (el.children) mapRecursive(el.children);
      });
    };
    mapRecursive(parsed);

    const applyRecursive = (els: PPTXElement[]) => {
      els.forEach(el => {
        const source = parsedMap.get(el.id);
        if (source) {
          converter.convertStyles(source, el);
        }
        if (el.children) applyRecursive(el.children);
      });
    };
    
    applyRecursive(pptx);
  }

  private filterDecorativeElements(elements: ParsedElement[], options: ConversionOptions): ParsedElement[] {
    const slideWidth = options.slideWidth || 13.333;
    const slideHeight = options.slideHeight || 7.5;
    
    return elements.filter(el => {
      if (el.tagName === 'body' || el.tagName === 'html') return false;
      if (el.position.width > slideWidth * 2) return false;
      return true;
    });
  }

  private countElements(elements: PPTXElement[]): number {
    let count = 0;
    const traverse = (els: PPTXElement[]) => {
      els.forEach(el => {
        count++;
        if (el.children) traverse(el.children);
      });
    };
    traverse(elements);
    return count;
  }

  private countParsedElements(elements: ParsedElement[]): number {
    let count = 0;
    const traverse = (els: ParsedElement[]) => {
      els.forEach(el => {
        count++;
        if (el.children) traverse(el.children);
      });
    };
    traverse(elements);
    return count;
  }

  private addLog(level: ConversionLog["level"], message: string): void {
    this.logs.push({ level, message, timestamp: new Date() });
  }

  async cleanup(): Promise<void> {
    if (this.browserCollector) {
      await this.browserCollector.close();
      this.browserCollector = null;
    }
  }
}
