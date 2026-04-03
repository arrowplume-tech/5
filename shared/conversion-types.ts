import { z } from "zod";

// Conversion request from frontend
export const conversionOptionsSchema = z.object({
  slideWidth: z.number().optional().default(13.333),
  slideHeight: z.number().optional().default(7.5),
  preserveImages: z.boolean().optional().default(true),
  optimizeShapes: z.boolean().optional().default(true),
  mergeTextBoxes: z.boolean().optional().default(false),
  useBrowserLayout: z.boolean().optional().default(true),
});

export type ConversionOptions = z.infer<typeof conversionOptionsSchema>;

export const conversionRequestSchema = z.object({
  html: z.string().min(1, "HTML content is required"),
  options: conversionOptionsSchema.optional(),
});

export type ConversionRequest = z.infer<typeof conversionRequestSchema>;

// Element classification
export interface ParsedElement {
  id: string;
  tagName: string;
  textContent: string;
  styles: ComputedStyles;
  // ★ NEW: HTML атрибуты (colspan, rowspan, src, href и т.д.)
  attributes?: Record<string, string>;
  position: ElementPosition;
  children: ParsedElement[];
}

export interface ComputedStyles {
  backgroundColor?: string;
  color?: string;
  fontSize?: string;
  fontFamily?: string;
  fontWeight?: string;
  fontStyle?: string;
  textAlign?: string;
  width?: string;
  height?: string;
  borderRadius?: string;
  borderWidth?: string;
  borderStyle?: string;
  borderColor?: string;
  borderTopWidth?: string;
  borderRightWidth?: string;
  borderBottomWidth?: string;
  borderLeftWidth?: string;
  borderTopColor?: string;
  borderRightColor?: string;
  borderBottomColor?: string;
  borderLeftColor?: string;
  borderTopStyle?: string;
  borderRightStyle?: string;
  borderBottomStyle?: string;
  borderLeftStyle?: string;
  padding?: string;
  margin?: string;
  display?: string;
  position?: string;
  top?: string;
  left?: string;
  transform?: string;
  opacity?: string;
  boxShadow?: string;
  textDecoration?: string;
  lineHeight?: string;
  verticalAlign?: string;
  src?: string; // ★ STAGE 9: Image URL or Base64 for <img> elements
}

export interface ElementPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

// PowerPoint element types
export type PPTXShapeType =
  | "rect"
  | "roundRect"
  | "ellipse"
  | "triangle"
  | "line"
  | "text"
  | "table"
  | "image"
  | "skip";

// ★ STAGE 2: Gradient Fill
export interface GradientStop {
  color: string;
  position: number;
  alpha?: number;
}

export interface GradientFill {
  type: "linear" | "radial";
  angle?: number;
  stops: GradientStop[];
}

// ★ STAGE 2: Rich Text Run
export interface TextRun {
  text: string;
  fontFace?: string;
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  subscript?: boolean;
  superscript?: boolean;
  highlight?: string;
  hyperlink?: string;
  lang?: string;
  breakLine?: boolean; // ★ STAGE 8: Line break marker for <br> elements
}

// ★ STAGE 2: Complex Borders
export interface SingleSidedBorder {
  side: "top" | "right" | "bottom" | "left";
  color: string;
  width: number;
  dashType: "solid" | "dash" | "dot" | "lgDash" | "dashDot" | "sysDash" | "sysDot";
}

// ★ STAGE 2: Table Cell with Rich Text
export interface TableCell {
  text?: string;
  textRuns?: TextRun[];
  isHeader: boolean;
  styles: PPTXStyles;
  rowSpan?: number;
  colSpan?: number;
}

export interface TableRow {
  cells: TableCell[];
  height?: number;
}

export interface TableData {
  rows: TableRow[];
  numCols: number;
  colWidths?: number[];
}

// ★ STAGE 2: List Item with Rich Text
export interface ListItemData {
  text: string;
  textRuns?: TextRun[];
  fontSize?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  fontFace?: string;
  bullet?: boolean | string;
  level?: number;
}

// ★ STAGE 2: Unified Styles Interface
export interface PPTXStyles {
  // Shape Visuals
  fill?: string | GradientFill;
  fillOpacity?: number;
  
  line?: {
    color: string;
    width: number;
    dashType?: "solid" | "dash" | "dot" | "lgDash" | "dashDot" | "sysDash" | "sysDot";
    transparency?: number;
  };
  
  // ★ NEW: Detailed borders for table cells (top/right/bottom/left)
  borders?: {
    top?: { color: string; width: number; type?: string };
    right?: { color: string; width: number; type?: string };
    bottom?: { color: string; width: number; type?: string };
    left?: { color: string; width: number; type?: string };
  };
  
  singleSidedBorders?: SingleSidedBorder[];
  borderRadius?: number;
  
  shadow?: {
    type: "outer" | "inner";
    blur: number;
    offset: { x: number; y: number };
    color: string;
    opacity: number;
    angle?: number;
  };

  // Text & Typography
  fontFace?: string;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  
  // Alignment & Spacing
  align?: "left" | "center" | "right" | "justify";
  valign?: "top" | "middle" | "bottom";
  padding?: { top: number; right: number; bottom: number; left: number };
  
  opacity?: number;
}

// ★ STAGE 1 & 2: Main Element Interface with Composite Support
export interface PPTXElement {
  id: string;
  type: PPTXShapeType;
  tagName?: string;
  
  position: ElementPosition;
  styles: PPTXStyles;
  
  // Content Strategy
  text?: string;              // Simple text (fallback)
  textRuns?: TextRun[];       // Rich text (primary for composites)
  isComposite?: boolean;      // ★ CRITICAL: Shape + Text merged (Stage 1)
  
  // ★ STAGE 9: Images
  src?: string;               // Image URL or Base64 for <img> elements
  
  // Structure
  children?: PPTXElement[];
  
  // Specialized
  tableData?: TableData;
  listItems?: ListItemData[];
  isListContainer?: boolean;
}

// Conversion log
export interface ConversionLog {
  level: "info" | "success" | "warning" | "error" | "element";
  message: string;
  timestamp: Date;
  elementData?: {
    id: string;
    tag: string;
    text: string;
    htmlPosition?: string;
    pptxPosition?: string;
    pptxType?: string;
    status?: "ok" | "warning" | "error";
    issue?: string;
  };
}
