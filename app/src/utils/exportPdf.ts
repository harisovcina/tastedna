import { jsPDF } from 'jspdf';
import type { Ingredient } from '../types/flavor';
import { groupColor } from './colors';
import { getFoodGroup } from './foodGroups';

// ── Types ──

export interface PdfEdgeData {
  fromId: string;
  toId: string;
  overlapScore: number;
  type: 'harmony' | 'contrast' | 'bridge' | 'none';
  isClassic: boolean;
  typeLabel: string;
}

export interface PdfConnectionSummary {
  harmony: number;
  contrast: number;
  bridge: number;
  classic: number;
  total: number;
}

interface ExportParams {
  blueprintName: string;
  ingredients: Ingredient[];
  edges: PdfEdgeData[];
  connectionSummary: PdfConnectionSummary;
  overallHarmony: number;
  svgElement: SVGSVGElement;
}

// ── Constants ──

/** A4 dimensions in pt */
const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 48;
const CONTENT_W = PAGE_W - MARGIN * 2;

const COLORS = {
  fg: '#1a1a1a',
  fgMuted: '#6b7280',
  fgDim: '#9ca3af',
  harmony: '#e07a5f',
  bridge: '#81b29a',
  contrast: '#264653',
  accent: '#e07a5f',
  gradientStart: '#264653',
  gradientMid: '#81b29a',
  gradientEnd: '#e07a5f',
  barBg: '#e5e7eb',
  classic: '#b45309',
  classicBg: '#fef3c7',
} as const;

// ── SVG → PNG rasterizer ──

/**
 * Clone the SVG, resolve CSS vars & images, rasterize to a 2× PNG data URL.
 */
async function rasterizeSvg(svg: SVGSVGElement): Promise<string> {
  const clone = svg.cloneNode(true) as SVGSVGElement;

  // Reset zoom/pan transform on the .zoom-layer group
  const zoomLayer = clone.querySelector('.zoom-layer');
  if (zoomLayer) {
    zoomLayer.setAttribute('transform', '');
  }

  // Resolve CSS custom properties → literal hex values
  const computed = getComputedStyle(svg);
  const cssVarPattern = /var\(--([^)]+)\)/g;

  clone.querySelectorAll('*').forEach((el) => {
    const htmlEl = el as SVGElement;
    const style = htmlEl.getAttribute('style');
    if (style && cssVarPattern.test(style)) {
      htmlEl.setAttribute(
        'style',
        style.replace(cssVarPattern, (_, varName: string) => {
          return computed.getPropertyValue(`--${varName}`).trim() || '#888';
        }),
      );
    }
    // Also resolve fill/stroke attributes that might use var()
    for (const attr of ['fill', 'stroke']) {
      const val = htmlEl.getAttribute(attr);
      if (val && cssVarPattern.test(val)) {
        htmlEl.setAttribute(
          attr,
          val.replace(cssVarPattern, (_, varName: string) => {
            return computed.getPropertyValue(`--${varName}`).trim() || '#888';
          }),
        );
      }
    }
  });

  // Convert <image> in <pattern> to base64 data URIs
  const images = clone.querySelectorAll('image');
  await Promise.all(
    Array.from(images).map(async (img) => {
      const href = img.getAttribute('href') || img.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (!href || href.startsWith('data:')) return;

      try {
        const response = await fetch(href);
        const blob = await response.blob();
        const dataUrl = await blobToDataUrl(blob);
        img.setAttribute('href', dataUrl);
        img.removeAttributeNS('http://www.w3.org/1999/xlink', 'href');
      } catch {
        // Fallback: replace image pattern with a colored circle
        const parent = img.parentElement;
        if (parent?.tagName === 'pattern') {
          const w = parseFloat(img.getAttribute('width') || '56');
          const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          rect.setAttribute('width', String(w));
          rect.setAttribute('height', String(w));
          rect.setAttribute('fill', '#d1d5db');
          parent.replaceChild(rect, img);
        }
      }
    }),
  );

  // Serialize and create Blob
  const svgWidth = parseInt(svg.getAttribute('width') || '500');
  const svgHeight = parseInt(svg.getAttribute('height') || '500');
  clone.setAttribute('width', String(svgWidth));
  clone.setAttribute('height', String(svgHeight));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  // Draw to 2× canvas
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = svgWidth * scale;
  canvas.height = svgHeight * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);

  return new Promise<string>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      ctx.drawImage(image, 0, 0, svgWidth, svgHeight);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to rasterize SVG'));
    };
    image.src = url;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ── PDF builder ──

/**
 * Generate and download an editorial-quality PDF for a Flavor Lab blueprint.
 */
export async function exportBlueprintPdf(params: ExportParams): Promise<void> {
  const { blueprintName, ingredients, edges, connectionSummary, overallHarmony, svgElement } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  let y = MARGIN;

  // Helper: check if we need a new page
  const ensureSpace = (needed: number) => {
    if (y + needed > PAGE_H - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // ── Header ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(COLORS.fgDim);
  doc.text('TasteDNA', MARGIN, y + 10);

  const dateStr = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  doc.text(dateStr, PAGE_W - MARGIN, y + 10, { align: 'right' });
  y += 30;

  // ── Blueprint title ──
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(28);
  doc.setTextColor(COLORS.fg);
  const titleText = blueprintName.length > 60
    ? blueprintName.slice(0, 57) + '…'
    : blueprintName;
  const titleLines = doc.splitTextToSize(titleText, CONTENT_W) as string[];
  titleLines.forEach((line: string) => {
    ensureSpace(36);
    doc.text(line, MARGIN, y + 28);
    y += 34;
  });
  y += 4;

  // Terracotta accent line
  doc.setDrawColor(COLORS.accent);
  doc.setLineWidth(2.5);
  doc.line(MARGIN, y, MARGIN + Math.min(CONTENT_W * 0.4, 200), y);
  y += 24;

  // ── SVG Graph ──
  try {
    const pngDataUrl = await rasterizeSvg(svgElement);
    const graphWidth = Math.min(CONTENT_W, 360);
    const svgW = parseInt(svgElement.getAttribute('width') || '500');
    const svgH = parseInt(svgElement.getAttribute('height') || '500');
    const graphHeight = graphWidth * (svgH / svgW);
    const graphX = MARGIN + (CONTENT_W - graphWidth) / 2;

    ensureSpace(graphHeight + 16);
    doc.addImage(pngDataUrl, 'PNG', graphX, y, graphWidth, graphHeight);
    y += graphHeight + 20;
  } catch {
    // Skip graph if rasterization fails
    y += 8;
  }

  // ── Overall Harmony score ──
  ensureSpace(70);

  const harmonyPct = Math.round(overallHarmony * 100);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(36);
  doc.setTextColor(COLORS.fg);
  doc.text(`${harmonyPct}%`, PAGE_W / 2, y + 36, { align: 'center' });
  y += 42;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(COLORS.fgMuted);
  doc.text('Overall Harmony', PAGE_W / 2, y + 10, { align: 'center' });
  y += 20;

  // Gradient progress bar
  const barWidth = Math.min(CONTENT_W * 0.7, 300);
  const barHeight = 8;
  const barX = (PAGE_W - barWidth) / 2;

  // Background bar
  doc.setFillColor(COLORS.barBg);
  drawRoundedRect(doc, barX, y, barWidth, barHeight, 4);

  // Filled portion with gradient stops
  const filledWidth = barWidth * overallHarmony;
  if (filledWidth > 0) {
    const steps = Math.max(1, Math.ceil(filledWidth / 2));
    const stepW = filledWidth / steps;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const color = interpolateGradient(t);
      doc.setFillColor(color.r, color.g, color.b);
      const sx = barX + i * stepW;
      const sw = Math.min(stepW + 1, barX + filledWidth - sx);
      if (i === 0) {
        drawRoundedRect(doc, sx, y, sw + 2, barHeight, 4, true, false);
      } else if (i === steps - 1) {
        drawRoundedRect(doc, sx, y, sw, barHeight, 4, false, true);
      } else {
        doc.rect(sx, y, sw + 1, barHeight, 'F');
      }
    }
  }
  y += barHeight + 18;

  // ── Connection summary badges ──
  ensureSpace(30);
  const badges: { count: number; label: string; color: string }[] = [];
  if (connectionSummary.harmony > 0) badges.push({ count: connectionSummary.harmony, label: 'Harmony', color: COLORS.harmony });
  if (connectionSummary.bridge > 0) badges.push({ count: connectionSummary.bridge, label: 'Bridge', color: COLORS.bridge });
  if (connectionSummary.contrast > 0) badges.push({ count: connectionSummary.contrast, label: 'Contrast', color: COLORS.contrast });

  if (badges.length > 0) {
    const badgeStr = badges.map(b => `${b.count} ${b.label}`);
    const totalWidth = badgeStr.reduce((sum, s) => {
      doc.setFontSize(10);
      return sum + doc.getTextWidth(`● ${s}`) + 20;
    }, -20);
    let bx = (PAGE_W - totalWidth) / 2;

    badges.forEach((badge) => {
      doc.setFillColor(badge.color);
      doc.circle(bx + 3, y + 4, 3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(badge.color);
      doc.text(`${badge.count} ${badge.label}`, bx + 10, y + 7);
      bx += doc.getTextWidth(`${badge.count} ${badge.label}`) + 30;
    });
    y += 18;
  }

  // Classic pairings badge
  if (connectionSummary.classic > 0) {
    ensureSpace(24);
    const classicText = `★ ${connectionSummary.classic} classic pairing${connectionSummary.classic !== 1 ? 's' : ''}`;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const tw = doc.getTextWidth(classicText);
    const classicX = (PAGE_W - tw - 16) / 2;

    doc.setFillColor(COLORS.classicBg);
    drawRoundedRect(doc, classicX, y - 2, tw + 16, 18, 9);
    doc.setTextColor(COLORS.classic);
    doc.text(classicText, classicX + 8, y + 10);
    y += 24;
  }

  y += 8;

  // ── INGREDIENTS section ──
  ensureSpace(40);
  drawSectionHeader(doc, 'INGREDIENTS', y);
  y += 22;

  // Ingredient pills in a wrapping row
  let pillX = MARGIN;
  const pillH = 18;
  const pillGap = 8;
  const pillPadding = 12;

  for (const ing of ingredients) {
    const color = groupColor(getFoodGroup(ing.category).groupId);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const textW = doc.getTextWidth(ing.name);
    const pillW = textW + pillPadding * 2 + 12; // 12 for the dot

    // Wrap to next line
    if (pillX + pillW > PAGE_W - MARGIN) {
      pillX = MARGIN;
      y += pillH + 6;
      ensureSpace(pillH + 6);
    }

    // Colored dot
    doc.setFillColor(color);
    doc.circle(pillX + 8, y + pillH / 2, 4, 'F');

    // Label
    doc.setTextColor(COLORS.fg);
    doc.text(ing.name, pillX + 16, y + pillH / 2 + 3);

    pillX += pillW + pillGap;
  }
  y += pillH + 16;

  // ── PAIRINGS section ──
  const validEdges = edges.filter(e => e.type !== 'none');
  if (validEdges.length > 0) {
    ensureSpace(40);
    drawSectionHeader(doc, 'PAIRINGS', y);
    y += 22;

    const ingMap = new Map(ingredients.map(i => [i.id, i]));

    for (const edge of validEdges) {
      ensureSpace(22);
      const fromIng = ingMap.get(edge.fromId);
      const toIng = ingMap.get(edge.toId);
      if (!fromIng || !toIng) continue;

      const typeColor = edge.type === 'harmony' ? COLORS.harmony
        : edge.type === 'bridge' ? COLORS.bridge
        : COLORS.contrast;

      // Type dot
      doc.setFillColor(typeColor);
      doc.circle(MARGIN + 4, y + 5, 3, 'F');

      // Pairing text
      const pctStr = `${Math.round(edge.overlapScore * 100)}%`;
      const pairingText = `${fromIng.name} ↔ ${toIng.name}  ·  ${pctStr}  ·  ${edge.typeLabel}`;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(COLORS.fg);
      doc.text(pairingText, MARGIN + 14, y + 8);

      // Classic star
      if (edge.isClassic) {
        const textW = doc.getTextWidth(pairingText);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(COLORS.classic);
        doc.text(' ★', MARGIN + 14 + textW, y + 8);
      }

      y += 18;
    }
    y += 8;
  }

  // ── Footer ──
  // Draw at bottom of last page
  const footerY = PAGE_H - MARGIN + 10;
  doc.setDrawColor(COLORS.barBg);
  doc.setLineWidth(0.5);
  doc.line(MARGIN, footerY - 10, PAGE_W - MARGIN, footerY - 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(COLORS.fgDim);
  doc.text('Generated by TasteDNA  ·  tastedna.app', PAGE_W / 2, footerY, { align: 'center' });

  // ── Download ──
  const safeName = blueprintName
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 40);
  doc.save(`${safeName || 'blueprint'}.pdf`);
}

// ── Drawing helpers ──

function drawSectionHeader(doc: jsPDF, label: string, y: number) {
  const lineY = y + 5;
  doc.setFont('courier', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(COLORS.fgDim);

  const labelW = doc.getTextWidth(label);
  const dashWidth = 20;
  const totalW = dashWidth + 8 + labelW + 8 + dashWidth;
  const startX = MARGIN;

  doc.setDrawColor(COLORS.barBg);
  doc.setLineWidth(0.5);
  doc.line(startX, lineY, startX + dashWidth, lineY);
  doc.text(label, startX + dashWidth + 8, lineY + 3);
  doc.line(startX + dashWidth + 8 + labelW + 8, lineY, startX + totalW + 40, lineY);
}

function drawRoundedRect(
  doc: jsPDF,
  x: number, y: number,
  w: number, h: number,
  r: number,
  leftRound = true,
  rightRound = true,
) {
  // jsPDF doesn't have per-side rounded rects, so approximate with full rounded rect
  // when both sides should be round, or plain rect for partial
  if (leftRound && rightRound) {
    doc.roundedRect(x, y, w, h, r, r, 'F');
  } else {
    doc.rect(x, y, w, h, 'F');
  }
}

/** Interpolate gradient: contrast → bridge → harmony */
function interpolateGradient(t: number): { r: number; g: number; b: number } {
  // #264653 → #81b29a → #e07a5f
  const colors = [
    { r: 38, g: 70, b: 83 },   // contrast
    { r: 129, g: 178, b: 154 }, // bridge
    { r: 224, g: 122, b: 95 },  // harmony
  ];

  const segment = t < 0.5 ? 0 : 1;
  const localT = t < 0.5 ? t * 2 : (t - 0.5) * 2;
  const from = colors[segment];
  const to = colors[segment + 1];

  return {
    r: Math.round(from.r + (to.r - from.r) * localT),
    g: Math.round(from.g + (to.g - from.g) * localT),
    b: Math.round(from.b + (to.b - from.b) * localT),
  };
}
