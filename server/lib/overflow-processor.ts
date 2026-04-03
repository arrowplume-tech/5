import type { PPTXElement, ElementPosition } from "@shared/conversion-types";

export interface OverflowAnalysis {
  hasOverflow: boolean;
  overflowElements: Array<{
    element: PPTXElement;
    overflowType: 'width' | 'height' | 'both';
    overflowAmount: { width: number; height: number };
  }>;
  slideBounds: ElementPosition;
  stats: {
    totalElements: number;
    overflowCount: number;
    maxOverflow: number;
  };
}

export interface SlideSplit {
  slideIndex: number;
  elements: PPTXElement[];
  bounds: ElementPosition;
}

export class OverflowProcessor {
  private slideWidth: number;
  private slideHeight: number;
  private padding: number;

  constructor(slideWidth: number = 13.333, slideHeight: number = 7.5, padding: number = 0.25) {
    this.slideWidth = slideWidth;
    this.slideHeight = slideHeight;
    this.padding = padding;
  }

  analyzeOverflow(elements: PPTXElement[]): OverflowAnalysis {
    const slideBounds: ElementPosition = {
      x: this.padding,
      y: this.padding,
      width: this.slideWidth - this.padding * 2,
      height: this.slideHeight - this.padding * 2,
    };

    const overflowElements: OverflowAnalysis['overflowElements'] = [];
    let totalElements = 0;
    let maxOverflow = 0;

    const checkRecursive = (els: PPTXElement[]) => {
      for (const el of els) {
        totalElements++;
        
        const rightEdge = el.position.x + el.position.width;
        const bottomEdge = el.position.y + el.position.height;
        
        const overflowWidth = Math.max(0, rightEdge - (slideBounds.x + slideBounds.width));
        const overflowHeight = Math.max(0, bottomEdge - (slideBounds.y + slideBounds.height));

        if (overflowWidth > 0 || overflowHeight > 0) {
          const overflowType = overflowWidth > 0 && overflowHeight > 0 
            ? 'both' 
            : overflowWidth > 0 ? 'width' : 'height';
          
          overflowElements.push({
            element: el,
            overflowType,
            overflowAmount: { width: overflowWidth, height: overflowHeight },
          });

          maxOverflow = Math.max(maxOverflow, overflowWidth, overflowHeight);
        }

        if (el.children && el.children.length > 0) {
          checkRecursive(el.children);
        }
      }
    };

    checkRecursive(elements);

    return {
      hasOverflow: overflowElements.length > 0,
      overflowElements,
      slideBounds,
      stats: {
        totalElements,
        overflowCount: overflowElements.length,
        maxOverflow,
      },
    };
  }

  splitIntoSlides(elements: PPTXElement[]): SlideSplit[] {
    const analysis = this.analyzeOverflow(elements);

    if (!analysis.hasOverflow) {
      return [{
        slideIndex: 0,
        elements: this.cloneElements(elements),
        bounds: analysis.slideBounds,
      }];
    }

    const slides: SlideSplit[] = [];
    const currentSlideElements: PPTXElement[] = [];
    const nextSlideElements: PPTXElement[] = [];

    for (const el of elements) {
      const overflowInfo = analysis.overflowElements.find(o => o.element.id === el.id);

      if (!overflowInfo) {
        currentSlideElements.push(this.cloneElement(el));
      } else {
        if (overflowInfo.overflowType === 'height') {
          const splitResult = this.splitElementByHeight(el, analysis.slideBounds);
          if (splitResult.firstPart) {
            currentSlideElements.push(splitResult.firstPart);
          }
          if (splitResult.secondPart) {
            nextSlideElements.push(splitResult.secondPart);
          }
        } else {
          currentSlideElements.push(this.cloneElement(el));
        }
      }
    }

    slides.push({
      slideIndex: 0,
      elements: currentSlideElements,
      bounds: analysis.slideBounds,
    });

    if (nextSlideElements.length > 0) {
      const shiftedElements = nextSlideElements.map(el => ({
        ...el,
        position: {
          ...el.position,
          y: el.position.y - this.slideHeight + this.padding * 2,
        },
      }));

      const nextSlides = this.splitIntoSlides(shiftedElements);
      nextSlides.forEach((slide, idx) => {
        slides.push({
          ...slide,
          slideIndex: idx + 1,
        });
      });
    }

    return slides;
  }

  private splitElementByHeight(
    element: PPTXElement, 
    slideBounds: ElementPosition
  ): { firstPart: PPTXElement | null; secondPart: PPTXElement | null } {
    const splitY = slideBounds.y + slideBounds.height;
    const elementBottom = element.position.y + element.position.height;

    if (element.position.y >= splitY) {
      return { firstPart: null, secondPart: this.cloneElement(element) };
    }

    if (elementBottom <= splitY) {
      return { firstPart: this.cloneElement(element), secondPart: null };
    }

    const firstPart: PPTXElement = this.cloneElement(element);
    firstPart.position = {
      ...firstPart.position,
      height: splitY - element.position.y,
    };

    const secondPart: PPTXElement = this.cloneElement(element);
    secondPart.position = {
      ...secondPart.position,
      y: splitY,
      height: elementBottom - splitY,
    };

    if (element.text) {
      const splitRatio = firstPart.position.height / element.position.height;
      const splitIndex = Math.floor(element.text.length * splitRatio);
      
      firstPart.text = element.text.substring(0, splitIndex);
      secondPart.text = element.text.substring(splitIndex);
    }

    console.log(`[OverflowProcessor] ✂ Split element ${element.id} at Y=${splitY.toFixed(2)}"`);

    return { firstPart, secondPart };
  }

  private cloneElements(elements: PPTXElement[]): PPTXElement[] {
    return elements.map(el => this.cloneElement(el));
  }

  private cloneElement(element: PPTXElement): PPTXElement {
    return {
      ...element,
      styles: { ...element.styles },
      position: { ...element.position },
      children: element.children ? this.cloneElements(element.children) : undefined,
    };
  }

  clipToSlideBounds(elements: PPTXElement[]): PPTXElement[] {
    const slideBounds: ElementPosition = {
      x: 0,
      y: 0,
      width: this.slideWidth,
      height: this.slideHeight,
    };

    return elements.map(el => this.clipElement(el, slideBounds));
  }

  private clipElement(element: PPTXElement, bounds: ElementPosition): PPTXElement {
    const clipped = this.cloneElement(element);

    if (clipped.position.x < bounds.x) {
      const overflow = bounds.x - clipped.position.x;
      clipped.position.x = bounds.x;
      clipped.position.width = Math.max(0.1, clipped.position.width - overflow);
    }

    if (clipped.position.y < bounds.y) {
      const overflow = bounds.y - clipped.position.y;
      clipped.position.y = bounds.y;
      clipped.position.height = Math.max(0.1, clipped.position.height - overflow);
    }

    const rightEdge = clipped.position.x + clipped.position.width;
    const boundsRight = bounds.x + bounds.width;
    if (rightEdge > boundsRight) {
      clipped.position.width = boundsRight - clipped.position.x;
    }

    const bottomEdge = clipped.position.y + clipped.position.height;
    const boundsBottom = bounds.y + bounds.height;
    if (bottomEdge > boundsBottom) {
      clipped.position.height = boundsBottom - clipped.position.y;
    }

    if (clipped.children) {
      clipped.children = clipped.children.map(child => this.clipElement(child, bounds));
    }

    return clipped;
  }

  getVisibleElements(elements: PPTXElement[]): PPTXElement[] {
    const slideBounds: ElementPosition = {
      x: 0,
      y: 0,
      width: this.slideWidth,
      height: this.slideHeight,
    };

    return elements.filter(el => this.isElementVisible(el, slideBounds));
  }

  private isElementVisible(element: PPTXElement, bounds: ElementPosition): boolean {
    const rightEdge = element.position.x + element.position.width;
    const bottomEdge = element.position.y + element.position.height;

    if (rightEdge < bounds.x || element.position.x > bounds.x + bounds.width) {
      return false;
    }

    if (bottomEdge < bounds.y || element.position.y > bounds.y + bounds.height) {
      return false;
    }

    return true;
  }
}
