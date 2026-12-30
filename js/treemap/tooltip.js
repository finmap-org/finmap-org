import { COLOR_SCALE, COLORS, LAYOUT, TRANSITIONS } from './constants.js';
import { getDisplayName, getNodeData } from './types.js';
import { formatCurrency } from '../utils.js';
import { getConfig, EXCHANGE_INFO } from '../config.js';
import { getCurrencyInfo } from '../currency/index.js';
export class TooltipComponent {
    element = null;
    isVisible = false;
    currentData = null;
    isFollowing = false;
    isSticky = false;
    rafId = null;
    pendingMouseEvent = null;
    container = null;
    hideTimeout = null;
    init(container) {
        this.destroy();
        this.container = container ?? null;
        this.createElement();
        this.setupEventListeners();
    }
    createElement() {
        const template = document.getElementById('tooltip');
        const clone = template.content.cloneNode(true);
        const div = document.createElement('div');
        div.className = 'tooltip';
        div.appendChild(clone);
        document.body.appendChild(div);
        this.element = div;
    }
    setupEventListeners() {
        if (!this.container)
            return;
        this.container.addEventListener('contextmenu', this.handleRightClick);
        this.container.addEventListener('click', this.handleClick);
    }
    handleRightClick = (event) => {
        event.preventDefault();
        const node = event.target?.__data__;
        if (node) {
            this.showSticky(getNodeData(node), event, node);
        }
    };
    handleClick = () => {
        if (this.isSticky && this.isVisible) {
            this.hide();
        }
    };
    handleMouseMove = (event) => {
        this.pendingMouseEvent = event;
        if (this.rafId === null) {
            this.rafId = requestAnimationFrame(() => {
                if (this.pendingMouseEvent && this.isFollowing) {
                    this.position(this.pendingMouseEvent);
                }
                this.rafId = null;
                this.pendingMouseEvent = null;
            });
        }
    };
    startFollowing() {
        if (this.isFollowing || !this.container)
            return;
        this.isFollowing = true;
        this.container.addEventListener('mousemove', this.handleMouseMove);
    }
    stopFollowing() {
        if (!this.isFollowing || !this.container)
            return;
        this.isFollowing = false;
        this.container.removeEventListener('mousemove', this.handleMouseMove);
        if (this.rafId !== null) {
            cancelAnimationFrame(this.rafId);
            this.rafId = null;
        }
    }
    show(data, event, node) {
        if (!this.element || !data)
            return;
        this.clearHideTimeout();
        if (this.currentData === data && this.isVisible && !this.isSticky) {
            this.position(event);
            return;
        }
        this.currentData = data;
        this.isSticky = false;
        const currencySign = getCurrencyInfo(getConfig().currency).symbol;
        this.updateTooltipContent(data, node, currencySign);
        this.position(event);
        this.showElement();
        this.startFollowing();
    }
    showSticky(data, event, node) {
        if (!this.element || !data)
            return;
        this.clearHideTimeout();
        this.stopFollowing();
        this.currentData = data;
        this.isSticky = true;
        const currencySign = getCurrencyInfo(getConfig().currency).symbol;
        this.updateTooltipContent(data, node, currencySign);
        this.position(event);
        this.showElement();
    }
    clearHideTimeout() {
        if (this.hideTimeout === null)
            return;
        clearTimeout(this.hideTimeout);
        this.hideTimeout = null;
    }
    updateTooltipContent(data, node, currencySign) {
        if (!this.element)
            return;
        const change = data.priceChangePct ?? 0;
        this.element.style.background = COLOR_SCALE(change);
        this.element.style.color = COLORS.TEXT_WHITE;
        this.element.style.border = '2px solid white';
        const nodeValue = node?.value ?? 0;
        const percentParent = node?.parent?.value ? (nodeValue / node.parent.value) * 100 : 100;
        let root = node;
        while (root?.parent)
            root = root.parent;
        const percentRoot = root?.value ? (nodeValue / root.value) * 100 : 100;
        this.populateTooltipData(data, currencySign, percentParent, percentRoot, node);
    }
    populateTooltipData(data, currencySign, percentParent, percentRoot, node) {
        if (!this.element)
            return;
        const config = getConfig();
        const exchangeInfo = data.exchange ? EXCHANGE_INFO[data.exchange] : null;
        const displayName = exchangeInfo
            ? getDisplayName(data, config.language, exchangeInfo.language)
            : data.nameEng || data.ticker;
        const formatNumber = (value) => d3.format(',.0f')(value);
        const formatPercent = (value) => d3.format('.2f')(value);
        const positionValue = node?.value !== undefined && data.isPortfolio ? node.value : (data.positionValue ?? 0);
        const values = {
            '.tooltip-ticker': data.ticker,
            '.tooltip-name': displayName,
            '.tooltip-price': `${formatPercent(data.priceLastSale)} (${d3.format('+.2f')(data.priceChangePct ?? 0)}%)`,
            '.tooltip-position': `Position: ${formatCurrency(positionValue, currencySign)}`,
            '.tooltip-marketcap': `MarketCap: ${formatCurrency(data.marketCap, currencySign)}`,
            '.tooltip-value': `Value: ${formatCurrency(data.value, currencySign)}`,
            '.tooltip-volume': `Volume: ${formatNumber(data.volume)}`,
            '.tooltip-trades': `Trades: ${formatNumber(data.numTrades)}`,
            '.tooltip-exchange': `Exchange: ${data.exchange ?? 'N/A'}`,
            '.tooltip-industry': `Industry: ${data.industry || 'N/A'}`,
            '.tooltip-sector-percent': `% of Sector: ${formatPercent(percentParent)}%`,
            '.tooltip-total-percent': `% of Total: ${formatPercent(percentRoot)}%`,
            '.tooltip-items': `Items: ${formatNumber(data.nestedItemsCount)}`,
        };
        for (const [selector, value] of Object.entries(values)) {
            const element = this.element.querySelector(selector);
            if (element)
                element.textContent = value;
        }
    }
    showElement() {
        if (!this.element)
            return;
        this.element.style.visibility = 'visible';
        this.element.style.opacity = '1';
        this.isVisible = true;
    }
    position(event) {
        if (!this.element)
            return;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        this.element.style.visibility = 'hidden';
        this.element.style.opacity = '1';
        const { width, height } = this.element.getBoundingClientRect();
        const offset = LAYOUT.TOOLTIP_OFFSET;
        const left = event.clientX + width + offset > viewportWidth
            ? event.clientX - width - offset
            : event.clientX + offset;
        const top = event.clientY + height + offset > viewportHeight
            ? event.clientY - height - offset
            : event.clientY + offset;
        this.element.style.visibility = 'visible';
        this.element.style.left = `${Math.max(0, Math.min(left, viewportWidth - width))}px`;
        this.element.style.top = `${Math.max(0, Math.min(top, viewportHeight - height))}px`;
        this.element.style.opacity = '1';
    }
    hide() {
        if (!this.element || !this.isVisible)
            return;
        this.isVisible = false;
        this.isSticky = false;
        this.stopFollowing();
        this.element.style.opacity = '0';
        this.clearHideTimeout();
        this.hideTimeout = window.setTimeout(() => {
            this.hideTimeout = null;
            if (!this.element)
                return;
            this.element.style.background = 'white';
            this.element.style.color = 'rgb(68, 68, 68)';
            this.element.style.border = '1px solid rgb(214, 214, 214)';
        }, TRANSITIONS.TOOLTIP);
    }
    destroy() {
        this.clearHideTimeout();
        this.stopFollowing();
        if (this.container) {
            this.container.removeEventListener('contextmenu', this.handleRightClick);
            this.container.removeEventListener('click', this.handleClick);
        }
        this.element?.remove();
        this.element = null;
        this.isVisible = false;
        this.isSticky = false;
        this.currentData = null;
        this.container = null;
    }
}
//# sourceMappingURL=tooltip.js.map