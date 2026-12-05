import type { MarketData, TreemapNode } from './types.js';
import { COLOR_SCALE, COLORS, LAYOUT, FONT } from './constants.js';
import { formatCurrency } from '../utils.js';
import { isLeafNode, getDisplayName, getNodeChange, getNodeData } from './types.js';
import { getConfig, EXCHANGE_INFO } from '../config.js';
import { getCurrencyInfo } from '../currency/index.js';

interface NodeTextOptions {
  node: TreemapNode;
  width: number;
  height: number;
  data: MarketData;
  context: CanvasRenderingContext2D;
  currencySign: string;
}

interface WrappedTextOptions {
  x: number;
  y: number;
  maxWidth: number;
  lineHeight: number;
  maxLines: number;
}

export class CanvasRenderer {
  render(nodes: TreemapNode[], context: CanvasRenderingContext2D): void {
    const { currency } = getConfig();
    const currencySign = getCurrencyInfo(currency).symbol;

    for (const node of nodes) {
      if (!node.parent) continue;

      const width = node.x1 - node.x0;
      const height = node.y1 - node.y0;
      if (width < 2 || height < 2) continue;

      this.renderNode(node, width, height, context, currencySign);
    }
  }

  private renderNode(
    node: TreemapNode,
    width: number,
    height: number,
    context: CanvasRenderingContext2D,
    currencySign: string,
  ): void {
    context.fillStyle = COLOR_SCALE(getNodeChange(node));
    context.fillRect(node.x0, node.y0, width, height);

    context.strokeStyle = COLORS.SECTOR_STROKE;
    context.lineWidth = 1;
    context.strokeRect(node.x0, node.y0, width, height);

    if (width > 30 && height > 20) {
      this.renderNodeText({
        node,
        width,
        height,
        data: getNodeData(node),
        context,
        currencySign,
      });
    }
  }

  private renderNodeText(options: NodeTextOptions): void {
    if (isLeafNode(options.node)) {
      this.renderLeafText(options);
    } else {
      this.renderSectorText(options);
    }
  }

  private renderLeafText({
    node,
    width,
    height,
    data,
    context,
    currencySign,
  }: NodeTextOptions): void {
    context.save();
    context.fillStyle = COLORS.TEXT_WHITE;
    context.textAlign = 'left';
    context.textBaseline = 'top';

    const padding = LAYOUT.PADDING.TEXT;
    const x = node.x0 + padding;
    let y = node.y0 + padding;
    const maxWidth = width - padding * 2;
    const area = width * height;
    const baseFontSize = Math.max(8, Math.min(14, Math.sqrt(area) / 15));
    const lineHeight = Math.round(baseFontSize * 1.2);

    const config = getConfig();
    const exchangeInfo = data.exchange ? EXCHANGE_INFO[data.exchange] : null;
    const ticker = data.ticker;
    const name = exchangeInfo
      ? getDisplayName(data, config.language, exchangeInfo.language)
      : data.nameEng || ticker;

    context.font = `bold ${baseFontSize}px ${FONT.FAMILY}`;
    this.drawText(ticker, x, y, maxWidth, context);
    y += lineHeight + 2;

    if (height > baseFontSize * 4) {
      context.font = `${baseFontSize * 0.9}px ${FONT.FAMILY}`;
      const lines = this.drawWrappedText(name, {
        x,
        y,
        maxWidth,
        lineHeight,
        maxLines: 2,
      }, context);
      y += lines * lineHeight + 2;
    }

    if (height > baseFontSize * 6) {
      context.font = `${baseFontSize * 0.8}px ${FONT.FAMILY}`;
      const change = data.priceChangePct ?? 0;
      const changeText = `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
      this.drawText(
        `${d3.format('.2f')(data.priceLastSale)} (${changeText})`,
        x,
        y,
        maxWidth,
        context,
      );
      y += lineHeight + 2;
    }

    if (height > baseFontSize * 8) {
      context.font = `${baseFontSize * 0.8}px ${FONT.FAMILY}`;
      const amount = data.positionValue ?? data.marketCap;
      const label = data.positionValue !== undefined ? 'Position: ' : 'Cap: ';
      this.drawText(
        label + formatCurrency(amount, currencySign),
        x,
        y,
        maxWidth,
        context,
      );
    }

    context.restore();
  }

  private renderSectorText({ node, data, context, width }: NodeTextOptions): void {
    const config = getConfig();
    const exchangeInfo = data.exchange ? EXCHANGE_INFO[data.exchange] : null;
    const name = exchangeInfo
      ? getDisplayName(data, config.language, exchangeInfo.language)
      : data.nameEng || data.ticker || '';

    context.save();
    context.font = `bold 12px ${FONT.FAMILY}`;
    context.fillStyle = COLORS.TEXT_WHITE;
    context.textAlign = 'left';
    context.textBaseline = 'top';
    context.shadowColor = COLORS.TEXT_SHADOW;
    context.shadowBlur = 2;
    context.shadowOffsetX = 1;
    context.shadowOffsetY = 1;

    const padding = LAYOUT.PADDING.TEXT;
    this.drawText(
      name,
      node.x0 + padding,
      node.y0 + padding,
      width - padding * 2,
      context,
    );
    context.restore();
  }

  private drawText(
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    context: CanvasRenderingContext2D,
  ): void {
    if (context.measureText(text).width <= maxWidth) {
      context.fillText(text, x, y);
      return;
    }

    let truncated = text;
    while (
      truncated.length > 1 &&
      context.measureText(truncated + '...').width > maxWidth
    ) {
      truncated = truncated.slice(0, -1);
    }
    context.fillText(truncated + '...', x, y);
  }

  private drawWrappedText(
    text: string,
    options: WrappedTextOptions,
    context: CanvasRenderingContext2D,
  ): number {
    const words = text.split(' ');
    let line = '';
    let lineCount = 0;
    let currentY = options.y;

    for (const word of words) {
      if (lineCount >= options.maxLines) break;
      const candidate = line + word + ' ';

      if (
        context.measureText(candidate).width > options.maxWidth &&
        line !== ''
      ) {
        context.fillText(line.trim(), options.x, currentY);
        lineCount++;
        currentY += options.lineHeight;
        line = word + ' ';
      } else {
        line = candidate;
      }
    }

    if (line.trim() && lineCount < options.maxLines) {
      context.fillText(line.trim(), options.x, currentY);
      lineCount++;
    }

    return lineCount;
  }
}
