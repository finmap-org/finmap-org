import { TRANSITIONS } from './constants.js';
import { isLeafNode, getNodeData } from './types.js';
export class InteractionHandler {
    canvas = null;
    callbacks = null;
    eventListeners = new Map();
    lastHoveredNode = null;
    init(canvas, callbacks) {
        this.destroy();
        this.canvas = canvas;
        this.callbacks = callbacks;
        this.setupEventListeners();
    }
    setupEventListeners() {
        if (!this.canvas || !this.callbacks)
            return;
        const canvasSelection = d3.select(this.canvas);
        this.registerListener('click', this.createClickHandler());
        this.registerListener('mousemove', this.createMouseMoveHandler(canvasSelection));
        this.registerListener('mouseenter', this.createMouseEnterHandler(canvasSelection));
        this.registerListener('mouseleave', this.createMouseLeaveHandler(canvasSelection));
    }
    createClickHandler() {
        return (event) => {
            if (!this.callbacks || this.callbacks.isTransitioning())
                return;
            const node = this.callbacks.onNodeAtPosition(event);
            if (!node)
                return;
            if (isLeafNode(node)) {
                this.callbacks.onShowCompany(getNodeData(node));
            }
            else {
                this.callbacks.onDrill(node);
            }
        };
    }
    createMouseMoveHandler(canvasSelection) {
        return (event) => {
            if (!this.callbacks || this.callbacks.isTransitioning())
                return;
            const mouseEvent = event;
            const node = this.callbacks.onNodeAtPosition(mouseEvent);
            if (node === this.lastHoveredNode)
                return;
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
    createMouseEnterHandler(canvasSelection) {
        return () => {
            if (!this.callbacks || this.callbacks.isTransitioning())
                return;
            canvasSelection.transition().duration(TRANSITIONS.HOVER).style('filter', 'brightness(1.05)');
        };
    }
    createMouseLeaveHandler(canvasSelection) {
        return () => {
            this.lastHoveredNode = null;
            canvasSelection
                .transition()
                .duration(TRANSITIONS.HOVER)
                .style('filter', 'brightness(1)')
                .style('cursor', 'default');
            this.callbacks?.onHideTooltip();
        };
    }
    registerListener(eventType, handler) {
        if (!this.canvas)
            return;
        this.eventListeners.set(eventType, handler);
        this.canvas.addEventListener(eventType, handler);
    }
    destroy() {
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
//# sourceMappingURL=interactions.js.map