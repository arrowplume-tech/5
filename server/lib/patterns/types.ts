import type { PPTXElement } from "@shared/conversion-types";

export type PatternType = 'grid' | 'timeline' | 'column-list' | 'icon-text-row';

export interface DetectedPattern {
  type: PatternType;
  elements: PPTXElement[];
  confidence: number;
  metadata?: any;
}

export interface PatternStrategy {
  detect(elements: PPTXElement[]): DetectedPattern | null;
  normalize(pattern: DetectedPattern): void;
}
