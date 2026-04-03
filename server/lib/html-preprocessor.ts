export interface PreprocessedHTML {
  html: string;
  stats: {
    originalLength: number;
    processedLength: number;
    removedScripts: number;
    removedStyles: number;
    normalizedElements: number;
  };
  warnings: string[];
}

export class HTMLPreprocessor {
  private warnings: string[] = [];
  private stats = {
    originalLength: 0,
    processedLength: 0,
    removedScripts: 0,
    removedStyles: 0,
    normalizedElements: 0,
  };
  private extractedStyles: string[] = [];

  preprocess(html: string): PreprocessedHTML {
    this.warnings = [];
    this.stats = {
      originalLength: html.length,
      processedLength: 0,
      removedScripts: 0,
      removedStyles: 0,
      normalizedElements: 0,
    };
    this.extractedStyles = [];

    let processed = html;

    processed = this.removeDangerousContent(processed);
    processed = this.normalizeWhitespace(processed);
    processed = this.normalizeAttributes(processed);
    processed = this.extractInlineStyles(processed);
    processed = this.wrapInDocument(processed);

    this.stats.processedLength = processed.length;

    return {
      html: processed,
      stats: this.stats,
      warnings: this.warnings,
    };
  }

  private removeDangerousContent(html: string): string {
    let result = html;

    const scriptRegex = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;
    const scriptMatches = result.match(scriptRegex);
    if (scriptMatches) {
      this.stats.removedScripts = scriptMatches.length;
      this.warnings.push(`Removed ${scriptMatches.length} <script> tags`);
    }
    result = result.replace(scriptRegex, '');

    const eventHandlers = /\s*on\w+\s*=\s*["'][^"']*["']/gi;
    result = result.replace(eventHandlers, '');

    const javascriptHref = /href\s*=\s*["']javascript:[^"']*["']/gi;
    result = result.replace(javascriptHref, 'href="#"');

    const styleRegex = /<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi;
    const styleMatches = result.match(styleRegex);
    if (styleMatches) {
      this.stats.removedStyles = styleMatches.length;
      this.warnings.push(`Found ${styleMatches.length} <style> tags (will be preserved in <head>)`);
      this.extractedStyles = styleMatches;
    }
    result = result.replace(styleRegex, '');

    const iframeRegex = /<iframe\b[^>]*>.*?<\/iframe>/gi;
    result = result.replace(iframeRegex, '');

    const objectRegex = /<(object|embed|applet)\b[^>]*>.*?<\/\1>/gi;
    result = result.replace(objectRegex, '');

    return result;
  }

  private normalizeWhitespace(html: string): string {
    let result = html;

    result = result.replace(/\r\n/g, '\n');

    result = result.replace(/\n\s*\n\s*\n/g, '\n\n');

    result = result.replace(/>\s+</g, '><');

    return result.trim();
  }

  private normalizeAttributes(html: string): string {
    let result = html;
    let normalizedCount = 0;

    const ampRegex = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/g;
    result = result.replace(ampRegex, '&amp;');
    normalizedCount++;

    const emptyAttrRegex = /(\w+)\s*=\s*["']\s*["']/g;
    result = result.replace(emptyAttrRegex, (match, attr) => {
      normalizedCount++;
      return '';
    });

    const booleanAttrRegex = /(\w+)\s*=\s*["']\1["']/g;
    result = result.replace(booleanAttrRegex, '$1=""');

    this.stats.normalizedElements = normalizedCount;

    return result;
  }

  private extractInlineStyles(html: string): string {
    return html;
  }

  private wrapInDocument(html: string): string {
    // Build styles to insert in head
    const extraStyles = this.extractedStyles.length > 0 
      ? '\n' + this.extractedStyles.join('\n') + '\n'
      : '';

    if (html.includes('<!DOCTYPE') || html.includes('<html')) {
      // If HTML already has structure, insert styles before </head>
      if (html.includes('</head>')) {
        return html.replace('</head>', `${extraStyles}</head>`);
      }
      // If has <head> but no closing tag
      if (html.includes('<head>')) {
        return html.replace('<head>', `<head>${extraStyles}`);
      }
      return html;
    }

    const hasHead = html.includes('<head');
    const hasBody = html.includes('<body');

    if (hasHead && hasBody) {
      return `<!DOCTYPE html><html>${html.replace('</head>', `${extraStyles}</head>`)}</html>`;
    }

    if (hasBody) {
      return `<!DOCTYPE html><html><head><meta charset="UTF-8">${extraStyles}</head>${html}</html>`;
    }

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
  </style>
  ${extraStyles}
</head>
<body>${html}</body>
</html>`;
  }

  extractStyles(html: string): { inline: string[]; embedded: string[] } {
    const inlineStyles: string[] = [];
    const embeddedStyles: string[] = [];

    const styleAttrRegex = /style\s*=\s*["']([^"']+)["']/gi;
    let match;
    while ((match = styleAttrRegex.exec(html)) !== null) {
      inlineStyles.push(match[1]);
    }

    const styleTagRegex = /<style[^>]*>([\s\S]*?)<\/style>/gi;
    while ((match = styleTagRegex.exec(html)) !== null) {
      embeddedStyles.push(match[1]);
    }

    return { inline: inlineStyles, embedded: embeddedStyles };
  }
}
