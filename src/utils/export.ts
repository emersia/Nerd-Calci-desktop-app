import { jsPDF } from 'jspdf';
import type { CalcFile, SheetEvaluation } from '../engine';

export function buildCopyWithResultsText(evaluation: SheetEvaluation): string {
  const maxCodeLen = Math.min(
    64,
    Math.max(
      12,
      ...evaluation.lines.map((l) => (l.resultText ? l.raw.trimEnd().length : 0))
    )
  );
  return evaluation.lines
    .map((line) => {
      if (!line.raw.trim()) return '';
      if (!line.resultText || line.resultKind === 'empty') return line.raw;
      const padded = line.raw.trimEnd().padEnd(maxCodeLen, ' ');
      const prefix = line.resultKind === 'error' ? '= Error: ' + (line.error ?? '') : `= ${line.resultText}`;
      return `${padded}  ${prefix}`;
    })
    .join('\n');
}

export async function exportSheetToPng(
  file: CalcFile,
  evaluation: SheetEvaluation,
  isDark: boolean
): Promise<void> {
  const dpr = 2;
  const width = 920;
  const padX = 48;
  const headerH = 88;
  const lineH = 28;
  const footerH = 44;
  const height = Math.max(260, headerH + evaluation.lines.length * lineH + footerH + 24);

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);

  const bg = isDark ? '#0F131A' : '#FAFBFD';
  const cardBg = isDark ? '#151B24' : '#FFFFFF';
  const border = isDark ? '#263041' : '#DFE4EC';
  const text = isDark ? '#E8EDF5' : '#1A1F2B';
  const muted = isDark ? '#7E8CA1' : '#64748B';
  const resultColor = isDark ? '#8CBCFF' : '#1851A8';
  const errorColor = isDark ? '#FF8A80' : '#C62828';
  const commentColor = isDark ? '#6E7E94' : '#768396';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = cardBg;
  ctx.fillRect(24, 24, width - 48, height - 48);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(24.5, 24.5, width - 49, height - 49);

  // Title
  ctx.fillStyle = text;
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(file.name, padX, 66);

  ctx.fillStyle = muted;
  ctx.font = '400 12px "Plus Jakarta Sans", system-ui, sans-serif';
  const metaParts = ['NerdCalci Web', new Date().toLocaleDateString()];
  if (file.tags.length > 0) metaParts.push(file.tags.join(', '));
  ctx.fillText(metaParts.join('  ·  '), padX, 88);

  // Hairline divider
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(padX, headerH + 14);
  ctx.lineTo(width - padX, headerH + 14);
  ctx.stroke();

  // Lines
  const resultDividerX = width - 270;
  ctx.strokeStyle = border;
  ctx.beginPath();
  ctx.moveTo(resultDividerX, headerH + 22);
  ctx.lineTo(resultDividerX, height - footerH);
  ctx.stroke();

  let y = headerH + 42;
  for (const line of evaluation.lines) {
    // Line number
    ctx.fillStyle = muted;
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(line.lineNumber), padX + 20, y);

    // Code
    ctx.textAlign = 'left';
    ctx.font = '400 13px "JetBrains Mono", monospace';
    const isCommentOnly = !line.code.trim() && Boolean(line.comment);
    ctx.fillStyle = isCommentOnly ? commentColor : text;
    const clippedCode = line.raw.length > 58 ? line.raw.slice(0, 57) + '…' : line.raw;
    ctx.fillText(clippedCode, padX + 36, y);

    // Result
    if (line.resultText) {
      ctx.textAlign = 'right';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.fillStyle = line.resultKind === 'error' ? errorColor : resultColor;
      const clippedRes = line.resultText.length > 26 ? line.resultText.slice(0, 25) + '…' : line.resultText;
      ctx.fillText(clippedRes, width - padX, y);
    }

    y += lineH;
  }

  ctx.textAlign = 'left';
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const slug = file.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'sheet';
  a.href = dataUrl;
  a.download = `${slug}.png`;
  a.click();
}

export function exportSheetToPdf(file: CalcFile, evaluation: SheetEvaluation): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  const resultX = pageWidth - margin;
  const lineH = 20;

  let y = margin;

  const drawHeader = (isFirstPage: boolean) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isFirstPage ? 16 : 11);
    doc.setTextColor(26, 31, 43);
    doc.text(file.name, margin, y);
    y += isFirstPage ? 16 : 12;

    if (isFirstPage) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(90, 100, 117);
      const parts = ['NerdCalci Web', new Date().toLocaleDateString()];
      if (file.tags.length > 0) parts.push(`Tags: ${file.tags.join(', ')}`);
      doc.text(parts.join('  ·  '), margin, y);
      y += 12;
    }

    doc.setDrawColor(223, 228, 236);
    doc.setLineWidth(0.75);
    doc.line(margin, y, margin + contentWidth, y);
    y += 18;
  };

  drawHeader(true);

  for (const line of evaluation.lines) {
    if (y > pageHeight - margin - 24) {
      doc.addPage();
      y = margin;
      drawHeader(false);
    }

    // Line number
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(123, 134, 152);
    doc.text(String(line.lineNumber).padStart(2, ' '), margin, y);

    // Code
    doc.setFont('courier', 'normal');
    doc.setFontSize(9.5);
    if (!line.code.trim() && line.comment) {
      doc.setTextColor(118, 131, 150);
    } else {
      doc.setTextColor(26, 31, 43);
    }
    const maxCodeChars = 56;
    const codeText = line.raw.length > maxCodeChars ? line.raw.slice(0, maxCodeChars - 1) + '…' : line.raw;
    doc.text(codeText, margin + 26, y);

    // Result
    if (line.resultText) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.5);
      if (line.resultKind === 'error') {
        doc.setTextColor(198, 40, 40);
      } else {
        doc.setTextColor(24, 81, 168);
      }
      doc.text(line.resultText, resultX, y, { align: 'right' });
    }

    y += lineH;
  }

  const slug = file.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'sheet';
  doc.save(`${slug}.pdf`);
}
