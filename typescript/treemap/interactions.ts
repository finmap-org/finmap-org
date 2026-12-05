import type { Selection } from 'd3';
import type { HierarchyNode, MarketData, TreemapNode } from './types.js';
import { TRANSITIONS } from './constants.js';
import { isLeafNode, getNodeData } from './types.js';

interface InteractionCallbacks {
  onDrill: (node: HierarchyNode) => void;
  onShowCompany: (data: MarketData) => void;
  onShowTooltip: (data: MarketData, event: MouseEvent, node?: HierarchyNode) => void;
  onHideTooltip: () => void;
  onNodeAtPosition: (event: MouseEvent) => TreemapNode | null;
  isTransitioning: () => boolean;
}

type CanvasSelection = Selection<HTMLCanvasElement, unknown, null, undefined>;

export class InteractionHandler {
  private canvas: HTMLCanvasElement | null = null;
  private callbacks: InteractionCallbacks | null = null;
  private eventListeners: Map<string, EventListener> = new Map();
  private lastHoveredNode: TreemapNode | null = null;

  init(canvas: HTMLCanvasElement, callbacks: InteractionCallbacks): void {
    this.destroy();
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    if (!this.canvas || !this.callbacks) return;

    const canvasSelection = d3.select(this.canvas);
    this.registerListener('click', this.createClickHandler());
    this.registerListener('mousemove', this.createMouseMoveHandler(canvasSelection));
    this.registerListener('mouseenter', this.createMouseEnterHandler(canvasSelection));
    this.registerListener('mouseleave', this.createMouseLeaveHandler(canvasSelection));
  }

  private createClickHandler(): EventListener {
    return (event: Event): void => {
      if (!this.callbacks || this.callbacks.isTransitioning()) return;

      const node = this.callbacks.onNodeAtPosition(event as MouseEvent);
      if (!node) return;

      if (isLeafNode(node)) {
        this.callbacks.onShowCompany(getNodeData(node));
      } else {
        this.callbacks.onDrill(node);
      }
    };
  }

  private createMouseMoveHandler(canvasSelection: CanvasSelection): EventListener {
    return (event: Event): void => {
      if (!this.callbacks || this.callbacks.isTransitioning()) return;

      const mouseEvent = event as MouseEvent;
      const node = this.callbacks.onNodeAtPosition(mouseEvent);
      if (node === this.lastHoveredNode) return;
      this.lastHoveredNode = node;

      if (!node) {
        this.callbacks.onHideTooltip();
        canvasSelection.style('cursor', 'default');
        return;
      }

      this.callbacks.onShowTooltip(getNodeData(node), mouseEvent, node);
      canvasSelection.style('cursor', 'pointer');
    };
  }

  private createMouseEnterHandler(canvasSelection: CanvasSelection): EventListener {
    return (): void => {
      if (!this.callbacks || this.callbacks.isTransitioning()) return;

      canvasSelection
        .transition()
        .duration(TRANSITIONS.HOVER)
        .style('filter', 'brightness(1.05)');
    };
  }

  private createMouseLeaveHandler(canvasSelection: CanvasSelection): EventListener {
    return (): void => {
      this.lastHoveredNode = null;
      canvasSelection
        .transition()
        .duration(TRANSITIONS.HOVER)
        .style('filter', 'brightness(1)')
        .style('cursor', 'default');
      this.callbacks?.onHideTooltip();
    };
  }

  private registerListener(eventType: string, handler: EventListener): void {
    if (!this.canvas) return;
    this.eventListeners.set(eventType, handler);
    this.canvas.addEventListener(eventType, handler);
  }

  destroy(): void {
    if (this.canvas) {
      this.eventListeners.forEach((listener, eventType) => {
        this.canvas?.removeEventListener(eventType, listener);
      });
    }
    this.eventListeners.clear();
    this.lastHoveredNode = null;
    this.canvas = null;
    this.callbacks = null;
  }
}
