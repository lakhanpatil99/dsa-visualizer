import { PDFDocument, PDFString, rgb, StandardFonts } from 'pdf-lib';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { getCertificateTheme, hexToRgbValues } from './certificateThemes.js';
import { CERTIFICATE_LAYOUT } from './certificateLayout.js';
import {
  buildInternshipCertificateViewModel,
  toPdfSafeText,
} from '../internships/projectDetails.js';
import { buildCompetitionCertificateViewModel } from './competitionStats.js';
import {
  getPdfSealFilename,
  SEAL_DISPLAY_SIZE,
  SEAL_PDF_VIEWBOX_SCALE,
} from './certificateSeals.js';
import {
  LAUREL_LEFT_PATH,
  LAUREL_RIGHT_PATH,
  STAR_EMBLEM_PATH,
  SHIELD_EMBLEM_PATH,
  CROWN_EMBLEM_PATH,
  GRAD_CAP_PATH
} from './certificateMedallions.js';

function toPdfRgb(hex) {
  const { r, g, b } = hexToRgbValues(hex);
  return rgb(r, g, b);
}

// In-memory buffer cache for static brand assets (avoids repeated synchronous disk reads on each generation)
let cachedStaticAssets = null;

function getStaticAssets() {
  if (cachedStaticAssets) return cachedStaticAssets;
  const publicDir = path.join(process.cwd(), 'public');
  let aicteBytes = null;
  let logoBytes = null;
  let msmeBytes = null;
  let sigBytes = null;
  let omSigBytes = null;

  try {
    const aictePath = path.join(publicDir, 'All_India_Council_for_Technical_Education_logo.png');
    if (fs.existsSync(aictePath)) aicteBytes = fs.readFileSync(aictePath);
  } catch (e) {
    console.warn('AICTE logo asset load failed:', e.message);
  }

  try {
    const logoPath = path.join(publicDir, 'brand', 'algomania-logo.png');
    if (fs.existsSync(logoPath)) logoBytes = fs.readFileSync(logoPath);
  } catch (e) {
    console.warn('Logo asset load failed:', e.message);
  }

  try {
    const msmePath = path.join(publicDir, 'msme.png');
    if (fs.existsSync(msmePath)) msmeBytes = fs.readFileSync(msmePath);
  } catch (e) {
    console.warn('MSME logo asset load failed:', e.message);
  }

  try {
    const sigPath = path.join(publicDir, 'LakhansingSignature.png');
    if (fs.existsSync(sigPath)) sigBytes = fs.readFileSync(sigPath);
  } catch (e) {
    console.warn('Signature asset load failed:', e.message);
  }

  try {
    const omSigPath = path.join(publicDir, 'om_dandagvhalsignature.png');
    if (fs.existsSync(omSigPath)) omSigBytes = fs.readFileSync(omSigPath);
  } catch (e) {
    console.warn('Om Dandagvhal signature asset load failed:', e.message);
  }

  // Pre-rendered 2048x2048 lossless transparent PNG seal assets (literal paths for Next/Vercel file tracing)
  const sealsDir = path.join(process.cwd(), 'lib', 'certificates', 'seal-assets');
  const sealFiles = [
    'seal-bronze.png',
    'seal-bronze-sample.png',
    'seal-silver.png',
    'seal-silver-sample.png',
    'seal-gold.png',
    'seal-gold-sample.png',
    'seal-internship.png',
    'seal-internship-sample.png',
    'seal-webinar.png',
    'seal-webinar-sample.png',
  ];
  const sealAssets = {};
  for (const fileName of sealFiles) {
    try {
      const filePath = path.join(sealsDir, fileName);
      if (fs.existsSync(filePath)) {
        sealAssets[fileName] = fs.readFileSync(filePath);
      }
    } catch (e) {
      console.warn(`Seal asset load failed (${fileName}):`, e.message);
    }
  }

  cachedStaticAssets = { aicteBytes, logoBytes, msmeBytes, sigBytes, omSigBytes, sealAssets };
  return cachedStaticAssets;
}

/**
 * Universal AlgoMania Institutional PDF Certificate Generator.
 * Implements the canonical layout specification defined in CERTIFICATE_LAYOUT.
 * - Perfectly balanced vertical distribution (zero dead space)
 * - Exact vector laurel positioning (fully contained within the medallion core)
 * - Safe dedicated footer zone with zero overlap
 * - Clean three-column footer without unwanted vertical separator lines
 * - In-memory asset caching and direct buffer processing for fast generation
 */
export async function generateCertificatePdf(certData) {
  const {
    certificateId = 'ALG-SAMPLE-0000',
    recipientName = 'Honored Scholar',
    type = 'internship',
    title = 'Software Engineering Program',
    domain = 'Software Engineering',
    tier = null,
    milestoneCount = null,
    duration = '2 Months',
    startDate = null,
    endDate = null,
    issueDate = new Date(),
    verificationUrl = `https://www.algomania.in/certificates/verify/${certificateId}`
  } = certData;

  const themeConfig = getCertificateTheme(type);
  const layout = CERTIFICATE_LAYOUT;

  const colors = {
    primary: toPdfRgb(themeConfig.colors.primary),
    secondary: toPdfRgb(themeConfig.colors.secondary),
    accent: toPdfRgb(themeConfig.colors.accent),
    background: toPdfRgb(themeConfig.colors.background),
    innerBg: toPdfRgb(themeConfig.colors.innerBg),
    textDark: toPdfRgb(themeConfig.colors.textDark),
    textMuted: toPdfRgb(themeConfig.colors.textMuted),
    ribbonBg: toPdfRgb(themeConfig.colors.ribbonBg),
    ribbonText: toPdfRgb(themeConfig.colors.ribbonText),
    ribbonBorder: toPdfRgb(themeConfig.colors.ribbonBorder),
    plaqueBg: toPdfRgb(themeConfig.colors.plaqueBg),
    plaqueBorder: toPdfRgb(themeConfig.colors.plaqueBorder),
    sealOuter: toPdfRgb(themeConfig.colors.sealOuter),
    sealCore: toPdfRgb(themeConfig.colors.sealCore),
    sealLaurel: toPdfRgb(themeConfig.colors.sealLaurel),
    sealText: toPdfRgb(themeConfig.colors.sealText),
    sealSubtext: toPdfRgb(themeConfig.colors.sealSubtext)
  };

  // Exact A4 Landscape dimensions (points)
  const width = layout.canvas.width;
  const height = layout.canvas.height;

  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([width, height]);

  // Load standard fonts
  const fontSerifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontSerifItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontSerif = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontSansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSans = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // 1. Warm Parchment Background Fill
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height,
    color: colors.background
  });

  // 2. Outer Ornamental Border
  const margin = layout.margins.outer;
  page.drawRectangle({
    x: margin,
    y: margin,
    width: width - margin * 2,
    height: height - margin * 2,
    color: colors.innerBg,
    borderColor: colors.primary,
    borderWidth: 1.75
  });

  // 3. Inner Delicate Decorative Border with Indented Corners
  const innerMargin = layout.margins.inner;
  page.drawRectangle({
    x: innerMargin,
    y: innerMargin,
    width: width - innerMargin * 2,
    height: height - innerMargin * 2,
    borderColor: colors.secondary,
    borderWidth: 0.75
  });

  // Corner Bracket & Accent Details (Institutional framing)
  const cornerIndent = layout.margins.cornerIndent;
  const corners = [
    { x: innerMargin, y: height - innerMargin, dx: 1, dy: -1 },
    { x: width - innerMargin, y: height - innerMargin, dx: -1, dy: -1 },
    { x: innerMargin, y: innerMargin, dx: 1, dy: 1 },
    { x: width - innerMargin, y: innerMargin, dx: -1, dy: 1 }
  ];

  for (const c of corners) {
    page.drawLine({
      start: { x: c.x, y: c.y + c.dy * cornerIndent },
      end: { x: c.x + c.dx * cornerIndent, y: c.y + c.dy * cornerIndent },
      thickness: 0.75,
      color: colors.accent
    });
    page.drawLine({
      start: { x: c.x + c.dx * cornerIndent, y: c.y },
      end: { x: c.x + c.dx * cornerIndent, y: c.y + c.dy * cornerIndent },
      thickness: 0.75,
      color: colors.accent
    });
    page.drawLine({
      start: { x: c.x + c.dx * 2, y: c.y + c.dy * 10 },
      end: { x: c.x + c.dx * 10, y: c.y + c.dy * 2 },
      thickness: 0.75,
      color: colors.secondary
    });
  }

  // 4. Embed Brand Assets from in-memory cache
  const { aicteBytes, logoBytes, msmeBytes, sigBytes, omSigBytes, sealAssets } = getStaticAssets();

  // Upper Left AICTE Official Logo (All_India_Council_for_Technical_Education_logo.png)
  if (aicteBytes && layout.header.aicte) {
    try {
      const aicteImg = await pdfDoc.embedPng(aicteBytes);
      const aicteHeight = layout.header.aicte.size;
      const aicteWidth = (aicteHeight / aicteImg.height) * aicteImg.width;
      page.drawImage(aicteImg, {
        x: layout.header.aicte.x,
        y: layout.header.aicte.y,
        width: aicteWidth,
        height: aicteHeight
      });
    } catch (e) {
      console.warn('AICTE logo embed failed:', e.message);
    }
  }

  // Main AlgoMania Wordmark Logo (centered near top)
  if (logoBytes) {
    try {
      const logoImg = await pdfDoc.embedPng(logoBytes);
      const logoWidth = layout.header.logo.width;
      const logoHeight = (logoWidth / logoImg.width) * logoImg.height;
      page.drawImage(logoImg, {
        x: (width - logoWidth) / 2,
        y: layout.header.logo.y,
        width: logoWidth,
        height: logoHeight
      });
    } catch (e) {
      console.warn('Logo embed failed:', e.message);
    }
  }

  // Upper Right MSME Official Logo (msme.png) — proportionally scaled, balanced symmetry
  if (msmeBytes && layout.header.msme) {
    try {
      const msmeImg = await pdfDoc.embedPng(msmeBytes);
      const msmeHeight = layout.header.msme.height;
      const msmeWidth = (msmeHeight / msmeImg.height) * msmeImg.width;
      page.drawImage(msmeImg, {
        x: width - layout.header.msme.rightMargin - msmeWidth,
        y: layout.header.msme.y,
        width: msmeWidth,
        height: msmeHeight
      });
    } catch (e) {
      console.warn('MSME logo embed failed:', e.message);
    }
  }

  // 5. Shaped Category Ribbon / Cartouche
  const categoryText = themeConfig.categoryLabel;
  const ribbonCenterY = layout.ribbon.centerY;
  const ribbonTextWidth = fontSansBold.widthOfTextAtSize(categoryText, layout.ribbon.fontSize);
  const ribbonWidth = Math.max(layout.ribbon.minWidth, ribbonTextWidth + 48);
  const ribbonHeight = layout.ribbon.height;
  const ribbonLeft = (width - ribbonWidth) / 2;
  const ribbonRight = (width + ribbonWidth) / 2;
  const ribbonBottom = ribbonCenterY - ribbonHeight / 2;

  // Draw main ribbon body with swallowtail framing
  page.drawRectangle({
    x: ribbonLeft,
    y: ribbonBottom,
    width: ribbonWidth,
    height: ribbonHeight,
    color: colors.ribbonBg,
    borderColor: colors.ribbonBorder,
    borderWidth: 1.25
  });

  // Inner ribbon highlight frame
  page.drawRectangle({
    x: ribbonLeft + 2,
    y: ribbonBottom + 2,
    width: ribbonWidth - 4,
    height: ribbonHeight - 4,
    borderColor: colors.secondary,
    borderWidth: 0.5
  });

  // Left & right ornamental horizontal flourish extensions
  const flourishLen = layout.ribbon.flourishLength;
  page.drawLine({
    start: { x: ribbonLeft - flourishLen, y: ribbonCenterY },
    end: { x: ribbonLeft - 4, y: ribbonCenterY },
    thickness: 1,
    color: colors.secondary
  });
  page.drawCircle({
    x: ribbonLeft - flourishLen,
    y: ribbonCenterY,
    size: 2,
    color: colors.accent
  });

  page.drawLine({
    start: { x: ribbonRight + 4, y: ribbonCenterY },
    end: { x: ribbonRight + flourishLen, y: ribbonCenterY },
    thickness: 1,
    color: colors.secondary
  });
  page.drawCircle({
    x: ribbonRight + flourishLen,
    y: ribbonCenterY,
    size: 2,
    color: colors.accent
  });

  // Category Ribbon Text
  page.drawText(categoryText, {
    x: (width - ribbonTextWidth) / 2,
    y: ribbonCenterY - 3.5,
    size: layout.ribbon.fontSize,
    font: fontSansBold,
    color: colors.ribbonText
  });

  // 6. "PROUDLY PRESENTED TO"
  const certifyText = 'P R O U D L Y   P R E S E N T E D   T O';
  const certifyWidth = fontSans.widthOfTextAtSize(certifyText, layout.certifyNotice.fontSize);
  page.drawText(certifyText, {
    x: (width - certifyWidth) / 2,
    y: layout.certifyNotice.y,
    size: layout.certifyNotice.fontSize,
    font: fontSans,
    color: colors.textMuted
  });

  const viewModel = buildInternshipCertificateViewModel(certData);
  const compViewModel = buildCompetitionCertificateViewModel(certData, themeConfig);
  const isEnrichedCard = viewModel.hasProjectDetails || compViewModel.hasMilestoneDetails;

  // 7. Recipient Name (Prominent Serif with boundary scaling)
  const safeRecipient = toPdfSafeText(recipientName || 'Honored Scholar', 120) || 'Honored Scholar';
  let nameSize = isEnrichedCard
    ? Math.min(layout.recipient.baseFontSize, 29)
    : layout.recipient.baseFontSize;
  let nameWidth = fontSerifBold.widthOfTextAtSize(safeRecipient, nameSize);
  const maxNameWidth = layout.recipient.maxWidth;
  if (nameWidth > maxNameWidth) {
    nameSize = Math.floor(nameSize * (maxNameWidth / nameWidth));
    nameWidth = fontSerifBold.widthOfTextAtSize(safeRecipient, nameSize);
  }
  page.drawText(safeRecipient, {
    x: (width - nameWidth) / 2,
    y: isEnrichedCard ? layout.recipient.y + 3 : layout.recipient.y,
    size: nameSize,
    font: fontSerifBold,
    color: colors.primary
  });

  // Helper to draw centered single-line clamped text cleanly inside middle safe zone
  const drawCenteredClamped = (rawText, { y, baseSize, minSize = 5.8, maxWidth = 680, font = fontSans, color = colors.textDark }) => {
    const cleanText = toPdfSafeText(rawText);
    if (!cleanText) return;
    let textToDraw = cleanText;
    let size = baseSize;
    let textWidth = font.widthOfTextAtSize(textToDraw, size);
    if (textWidth > maxWidth) {
      size = Math.max(minSize, Math.floor(size * (maxWidth / textWidth) * 10) / 10);
      textWidth = font.widthOfTextAtSize(textToDraw, size);
      while (textWidth > maxWidth && textToDraw.length > 6) {
        textToDraw = `${textToDraw.slice(0, -4).trimEnd()}...`;
        textWidth = font.widthOfTextAtSize(textToDraw, size);
      }
    }
    page.drawText(textToDraw, {
      x: (width - textWidth) / 2,
      y,
      size,
      font,
      color,
    });
  };

  // 8. Narrative & Optional Enriched Internship / Competition Stats
  if (compViewModel.hasMilestoneDetails) {
    let nextY = 364;
    const stepLine = (rawText, opts = {}) => {
      if (!rawText) return;
      drawCenteredClamped(rawText, { y: nextY, ...opts });
      nextY -= opts.step || 12;
    };

    stepLine(compViewModel.summaryNarrative, {
      baseSize: 9.2,
      minSize: 7.0,
      maxWidth: 700,
      font: fontSerifItalic,
      color: colors.textMuted,
      step: 12.5,
    });

    if (compViewModel.periodLine) {
      stepLine(compViewModel.periodLine, {
        baseSize: 8.2,
        minSize: 6.4,
        maxWidth: 680,
        font: fontSansBold,
        color: colors.textDark,
        step: 12,
      });
    }

    if (compViewModel.difficultyLine) {
      stepLine(`DIFFICULTY: ${compViewModel.difficultyLine}`, {
        baseSize: 8.0,
        minSize: 6.2,
        maxWidth: 680,
        font: fontSans,
        color: colors.textDark,
        step: 12,
      });
    }

    if (compViewModel.topicsLine) {
      stepLine(`TOPICS: ${compViewModel.topicsLine}`, {
        baseSize: 7.8,
        minSize: 6.0,
        maxWidth: 690,
        font: fontSans,
        color: colors.textDark,
        step: 12,
      });
    }

    if (compViewModel.languageAcceptanceLine) {
      stepLine(compViewModel.languageAcceptanceLine, {
        baseSize: 7.8,
        minSize: 6.0,
        maxWidth: 690,
        font: fontSans,
        color: colors.textDark,
        step: 12,
      });
    }

    if (compViewModel.hardestLine) {
      stepLine(`HARDEST SOLVED: ${compViewModel.hardestLine}`, {
        baseSize: 7.6,
        minSize: 5.8,
        maxWidth: 690,
        font: fontSansBold,
        color: colors.primary,
        step: 12,
      });
    }

    if (compViewModel.tierNote) {
      stepLine(compViewModel.tierNote, {
        baseSize: 7.1,
        minSize: 5.8,
        maxWidth: 690,
        font: fontSerifItalic,
        color: colors.textMuted,
        step: 10,
      });
    }
  } else if (viewModel.hasProjectDetails) {
    if (viewModel.collegeBranchLine) {
      drawCenteredClamped(viewModel.collegeBranchLine, {
        y: 363,
        baseSize: 8.5,
        minSize: 6.5,
        maxWidth: 680,
        font: fontSansBold,
        color: colors.textMuted,
      });
    }

    drawCenteredClamped(viewModel.completionLine, {
      y: 350,
      baseSize: 9.8,
      minSize: 7.2,
      maxWidth: 700,
      font: fontSerifItalic,
      color: colors.textMuted,
    });

    if (viewModel.periodHoursLine) {
      drawCenteredClamped(viewModel.periodHoursLine, {
        y: 338,
        baseSize: 8.5,
        minSize: 6.8,
        maxWidth: 680,
        font: fontSansBold,
        color: colors.textDark,
      });
    }

    drawCenteredClamped(`PROJECT: ${viewModel.projectTitle}`, {
      y: 325,
      baseSize: 8.8,
      minSize: 6.8,
      maxWidth: 680,
      font: fontSansBold,
      color: colors.primary,
    });

    drawCenteredClamped(`"${viewModel.projectSummary}"`, {
      y: 314,
      baseSize: 8.2,
      minSize: 6.2,
      maxWidth: 690,
      font: fontSerifItalic,
      color: colors.textDark,
    });

    drawCenteredClamped(`SKILLS: ${viewModel.skillsLine}`, {
      y: 302,
      baseSize: 8,
      minSize: 6.2,
      maxWidth: 690,
      font: fontSans,
      color: colors.textDark,
    });

    if (viewModel.achievements[0]) {
      drawCenteredClamped(`- ${viewModel.achievements[0]}`, {
        y: 291,
        baseSize: 7.1,
        minSize: 5.8,
        maxWidth: 700,
        font: fontSans,
        color: colors.textMuted,
      });
    }
    if (viewModel.achievements[1]) {
      drawCenteredClamped(`- ${viewModel.achievements[1]}`, {
        y: 282,
        baseSize: 7.1,
        minSize: 5.8,
        maxWidth: 700,
        font: fontSans,
        color: colors.textMuted,
      });
    }
  } else {
    let line1 = '';
    let line2 = '';

    if (themeConfig.id === 'internship') {
      line1 = themeConfig.narrative.line1(duration);
      line2 = themeConfig.narrative.line2(domain);
    } else if (themeConfig.id === 'webinar') {
      const rawWebinarDate = startDate || certData?.metadata?.webinarDate || null;
      const formattedSessionDate = rawWebinarDate
        ? new Date(rawWebinarDate).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : null;
      line1 = themeConfig.narrative.line1(formattedSessionDate);
      line2 = themeConfig.narrative.line2(title);
    } else {
      line1 = themeConfig.narrative.line1;
      line2 = themeConfig.narrative.line2(milestoneCount);
    }

    const safeLine1 = toPdfSafeText(line1) || line1;
    const safeLine2 = toPdfSafeText(line2) || line2;

    let l1Size = layout.narrative.fontSize;
    let l1Width = fontSerifItalic.widthOfTextAtSize(safeLine1, l1Size);
    if (l1Width > layout.narrative.maxWidth) {
      l1Size = Math.floor(l1Size * (layout.narrative.maxWidth / l1Width) * 10) / 10;
      l1Width = fontSerifItalic.widthOfTextAtSize(safeLine1, l1Size);
    }
    page.drawText(safeLine1, {
      x: (width - l1Width) / 2,
      y: layout.narrative.line1Y,
      size: l1Size,
      font: fontSerifItalic,
      color: colors.textMuted
    });

    let l2Size = layout.narrative.fontSize;
    let l2Width = fontSerifBold.widthOfTextAtSize(safeLine2, l2Size);
    if (l2Width > layout.narrative.maxWidth) {
      l2Size = Math.floor(l2Size * (layout.narrative.maxWidth / l2Width) * 10) / 10;
      l2Width = fontSerifBold.widthOfTextAtSize(safeLine2, l2Size);
    }
    page.drawText(safeLine2, {
      x: (width - l2Width) / 2,
      y: layout.narrative.line2Y,
      size: l2Size,
      font: fontSerifBold,
      color: colors.textDark
    });
  }

  // 9. Credential Information Plaque Box
  const boxWidth = 520; // CERTIFICATE_LAYOUT.plaque.boxWidth
  const boxHeight = isEnrichedCard ? 26 : layout.plaque.boxHeight;
  const boxX = (width - boxWidth) / 2;
  const boxY = layout.plaque.boxY;

  page.drawRectangle({
    x: boxX,
    y: boxY,
    width: boxWidth,
    height: boxHeight,
    color: colors.plaqueBg,
    borderColor: colors.plaqueBorder,
    borderWidth: 1
  });

  const formattedDate = new Date(issueDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const dateSub = toPdfSafeText(`Issued on: ${formattedDate}   ·   Credential ID: ${certificateId}`);
  let dSize = layout.plaque.fontSize;
  let dWidth = fontSans.widthOfTextAtSize(dateSub, dSize);
  if (dWidth > boxWidth - 28) {
    dSize = Math.floor(dSize * ((boxWidth - 28) / dWidth) * 10) / 10;
    dWidth = fontSans.widthOfTextAtSize(dateSub, dSize);
  }
  page.drawText(dateSub, {
    x: (width - dWidth) / 2,
    y: isEnrichedCard ? boxY + 9 : boxY + 12,
    size: dSize,
    font: fontSans,
    color: colors.textDark
  });

  // --- 10. BOTTOM THREE-COLUMN FOOTER SECTION (Clean Triad Without Unwanted Vertical Lines) ---
  const bottom = layout.bottomRow;

  // --- 10. BOTTOM TRIAD SECTION: [QR CODE] --- [ACHIEVEMENT SEAL] --- [OM DANDAGVHAL] [LAKHANSING PATIL] ---
  // A. Left Column: Scannable QR Code
  const qrX = bottom.qr.x;
  const qrY = bottom.qr.y;
  const qrSize = bottom.qr.size;

  try {
    const qrBuffer = await QRCode.toBuffer(verificationUrl, {
      type: 'png',
      margin: 1,
      width: 140,
      color: { dark: themeConfig.colors.textDark, light: themeConfig.colors.innerBg }
    });
    const qrImg = await pdfDoc.embedPng(qrBuffer);

    page.drawImage(qrImg, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize
    });

    page.drawText('Scan to Verify', {
      x: qrX,
      y: bottom.qr.scanTextY,
      size: 8,
      font: fontSansBold,
      color: colors.primary
    });

    page.drawText('Official Credential', {
      x: qrX,
      y: bottom.qr.subTextY,
      size: 6.5,
      font: fontSans,
      color: colors.textMuted
    });
  } catch (qrErr) {
    console.error('Error embedding QR code into PDF:', qrErr);
  }

  // B. Center Column: Enhanced Official Achievement Seal (2048x2048 high-DPI PNG from SVG, or legacy vector medallion fallback)
  const sealCenterX = bottom.seal.centerX;
  const sealCenterY = bottom.seal.centerY;
  const sealOuterR = bottom.seal.outerRadius;
  const sealFilename = getPdfSealFilename(type, tier, Boolean(certData?.isSample));
  const sealPngBytes = sealFilename && sealAssets ? sealAssets[sealFilename] : null;
  let drewRasterSeal = false;

  if (sealPngBytes) {
    try {
      const sealImg = await pdfDoc.embedPng(sealPngBytes);
      const displaySize = bottom.seal.displaySize || SEAL_DISPLAY_SIZE;
      const drawSize = displaySize * SEAL_PDF_VIEWBOX_SCALE;
      page.drawImage(sealImg, {
        x: sealCenterX - drawSize / 2,
        y: sealCenterY - drawSize / 2,
        width: drawSize,
        height: drawSize
      });
      drewRasterSeal = true;
    } catch (sealErr) {
      console.warn(`Seal PNG embed failed (${sealFilename}), using vector fallback:`, sealErr.message);
    }
  }

  if (!drewRasterSeal) {
    // Legacy vector medallion fallback (used for webinar / unknown certificate types)
    // Outer Scalloped / Milled / Beveled Rim per Theme
  if (themeConfig.id === 'competition_gold') {
    const numPoints = 32;
    for (let i = 0; i < numPoints; i++) {
      const angle = (i * 2 * Math.PI) / numPoints;
      const px = sealCenterX + Math.cos(angle) * (sealOuterR + 1.5);
      const py = sealCenterY + Math.sin(angle) * (sealOuterR + 1.5);
      page.drawCircle({
        x: px,
        y: py,
        size: 3.2,
        color: colors.accent
      });
    }
  } else if (themeConfig.id === 'competition_bronze') {
    const numBeads = 24;
    for (let i = 0; i < numBeads; i++) {
      const angle = (i * 2 * Math.PI) / numBeads;
      const px = sealCenterX + Math.cos(angle) * (sealOuterR + 1);
      const py = sealCenterY + Math.sin(angle) * (sealOuterR + 1);
      page.drawCircle({
        x: px,
        y: py,
        size: 2.8,
        color: colors.secondary
      });
    }
  } else if (themeConfig.id === 'competition_silver') {
    const numTicks = 16;
    for (let i = 0; i < numTicks; i++) {
      const angle = (i * 2 * Math.PI) / numTicks;
      page.drawLine({
        start: {
          x: sealCenterX + Math.cos(angle) * (sealOuterR - 2.5),
          y: sealCenterY + Math.sin(angle) * (sealOuterR - 2.5)
        },
        end: {
          x: sealCenterX + Math.cos(angle) * (sealOuterR + 2.5),
          y: sealCenterY + Math.sin(angle) * (sealOuterR + 2.5)
        },
        thickness: 0.85,
        color: colors.accent
      });
    }
  } else {
    // Internship: Technical bezel with 8 compass pips
    const numPips = 8;
    for (let i = 0; i < numPips; i++) {
      const angle = (i * 2 * Math.PI) / numPips;
      page.drawCircle({
        x: sealCenterX + Math.cos(angle) * (sealOuterR + 1),
        y: sealCenterY + Math.sin(angle) * (sealOuterR + 1),
        size: 2.4,
        color: colors.secondary
      });
    }
  }

  // Outer primary ring
  page.drawCircle({
    x: sealCenterX,
    y: sealCenterY,
    size: sealOuterR,
    color: colors.sealOuter,
    borderColor: colors.accent,
    borderWidth: 1.5
  });

  // Concentric metallic relief ring
  page.drawCircle({
    x: sealCenterX,
    y: sealCenterY,
    size: sealOuterR - 4.5,
    borderColor: colors.accent,
    borderWidth: 0.75
  });

  // Solid Core Circle in Theme Color
  page.drawCircle({
    x: sealCenterX,
    y: sealCenterY,
    size: bottom.seal.coreRadius,
    color: colors.sealCore,
    borderColor: colors.accent,
    borderWidth: 1
  });

  // Draw Laurel Wreath Branches & Emblem with exact SVG Y-inversion compensation
  try {
    const laurelScale = bottom.seal.laurelScale;
    const laurelX = sealCenterX - 50 * laurelScale;
    const laurelY = sealCenterY + 50 * laurelScale;

    page.drawSvgPath(LAUREL_LEFT_PATH, {
      x: laurelX,
      y: laurelY,
      scale: laurelScale,
      color: colors.sealLaurel
    });

    page.drawSvgPath(LAUREL_RIGHT_PATH, {
      x: laurelX,
      y: laurelY,
      scale: laurelScale,
      color: colors.sealLaurel
    });

    let emblemPath = STAR_EMBLEM_PATH;
    if (themeConfig.id === 'competition_silver') emblemPath = SHIELD_EMBLEM_PATH;
    else if (themeConfig.id === 'competition_gold') emblemPath = CROWN_EMBLEM_PATH;
    else if (themeConfig.id === 'internship' || themeConfig.id === 'webinar') emblemPath = GRAD_CAP_PATH;

    page.drawSvgPath(emblemPath, {
      x: laurelX,
      y: laurelY,
      scale: laurelScale,
      color: colors.sealLaurel
    });
  } catch (svgErr) {
    console.warn('Vector laurel rendering note:', svgErr.message);
  }

  // Medallion Typography (Proportionally scaled with enhanced seal size)
  const sealTitle = themeConfig.seal.institution;
  const stSize = 7.5;
  const stWidth = fontSansBold.widthOfTextAtSize(sealTitle, stSize);
  page.drawText(sealTitle, {
    x: sealCenterX - stWidth / 2,
    y: sealCenterY + 20,
    size: stSize,
    font: fontSansBold,
    color: colors.sealText
  });

  const milestoneText = typeof themeConfig.seal.milestone === 'function'
    ? themeConfig.seal.milestone(milestoneCount)
    : themeConfig.seal.milestone;
  const mSize = (themeConfig.id === 'internship' || themeConfig.id === 'webinar') ? 9 : 10.5;
  const mWidth = fontSansBold.widthOfTextAtSize(milestoneText, mSize);
  page.drawText(milestoneText, {
    x: sealCenterX - mWidth / 2,
    y: sealCenterY + 4,
    size: mSize,
    font: fontSansBold,
    color: colors.sealText
  });

  const tierSub = themeConfig.seal.tierLabel;
  const tsSize = 6.5;
  const tsWidth = fontSansBold.widthOfTextAtSize(tierSub, tsSize);
  page.drawText(tierSub, {
    x: sealCenterX - tsWidth / 2,
    y: sealCenterY - 10,
    size: tsSize,
    font: fontSansBold,
    color: colors.sealSubtext
  });

    const sealFoot = themeConfig.seal.badgeText;
    const sfSize = 5.5;
    const sfWidth = fontSans.widthOfTextAtSize(sealFoot, sfSize);
    page.drawText(sealFoot, {
      x: sealCenterX - sfWidth / 2,
      y: sealCenterY - 22,
      size: sfSize,
      font: fontSans,
      color: colors.sealSubtext
    });
  }

  // C. Right Column: Dual Signatures (Om Dandagvhal beside Lakhansing Patil)
  const sigRight = bottom.signatoryRight || bottom.signature;
  const sigLeft = bottom.signatoryLeft;

  // 1. Signatory 1: Om Dandagvhal (Chief Technology Officer (CTO))
  if (omSigBytes) {
    try {
      const omSigImg = await pdfDoc.embedPng(omSigBytes);
      const omSigHeight = (sigLeft.width / omSigImg.width) * omSigImg.height;

      page.drawImage(omSigImg, {
        x: sigLeft.x + (sigLeft.lineWidth - sigLeft.width) / 2,
        y: sigLeft.y, // 103 pt (compensates for transparent padding so visible stroke sits above lineY: 132)
        width: sigLeft.width, // 136 pt (enlarged visible stroke matches Lakhansing's visual weight)
        height: omSigHeight
      });
    } catch (e) {
      console.warn('Om Dandagvhal signature embed failed:', e.message);
    }
  }

  // Signature rule line for Om Dandagvhal
  page.drawLine({
    start: { x: sigLeft.x, y: sigLeft.lineY },
    end: { x: sigLeft.x + sigLeft.lineWidth, y: sigLeft.lineY },
    thickness: 1,
    color: colors.primary
  });

  // Name & Title for Om Dandagvhal
  const omName = sigLeft.name || 'Om Dandagvhal';
  const omNameWidth = fontSansBold.widthOfTextAtSize(omName, 10);
  page.drawText(omName, {
    x: sigLeft.x + (sigLeft.lineWidth - omNameWidth) / 2,
    y: sigLeft.nameY,
    size: 10,
    font: fontSansBold,
    color: colors.textDark
  });

  const omTitle = sigLeft.title || 'Chief Technology Officer (CTO)';
  const omTitleWidth = fontSans.widthOfTextAtSize(omTitle, 8.5);
  page.drawText(omTitle, {
    x: sigLeft.x + (sigLeft.lineWidth - omTitleWidth) / 2,
    y: sigLeft.titleY,
    size: 8.5,
    font: fontSans,
    color: colors.primary
  });

  // 2. Signatory 2: Lakhansing Patil (Founder & CEO)
  if (sigBytes) {
    try {
      const sigImg = await pdfDoc.embedPng(sigBytes);
      const sigHeight = (sigRight.width / sigImg.width) * sigImg.height;

      page.drawImage(sigImg, {
        x: sigRight.x + (bottom.signature.lineWidth - sigRight.width) / 2,
        y: sigRight.y + 6,
        width: sigRight.width,
        height: sigHeight
      });
    } catch (e) {
      console.warn('Founder signature embed failed:', e.message);
    }
  }

  // Signature rule line for Lakhansing Patil
  page.drawLine({
    start: { x: sigRight.x, y: bottom.signature.lineY },
    end: { x: sigRight.x + bottom.signature.lineWidth, y: bottom.signature.lineY },
    thickness: 1,
    color: colors.primary
  });

  // Name & Title for Lakhansing Patil
  const founderName = sigRight.name || 'Lakhansing Patil';
  const founderNameWidth = fontSansBold.widthOfTextAtSize(founderName, 10);
  page.drawText(founderName, {
    x: sigRight.x + (sigRight.lineWidth - founderNameWidth) / 2,
    y: sigRight.nameY,
    size: 10,
    font: fontSansBold,
    color: colors.textDark
  });

  const founderTitle = sigRight.title || 'Founder & CEO';
  const ftWidth = fontSans.widthOfTextAtSize(founderTitle, 8.5);
  page.drawText(founderTitle, {
    x: sigRight.x + (sigRight.lineWidth - ftWidth) / 2,
    y: sigRight.titleY,
    size: 8.5,
    font: fontSans,
    color: colors.primary
  });

  // 11. Verification URL Footnote (Safe dedicated zone at y=44)
  const footnoteLabel = 'Verify certificate authenticity: ';
  const footnote = `${footnoteLabel}${verificationUrl}`;
  let fnSize = layout.footer.fontSize;
  let fnWidth = fontSans.widthOfTextAtSize(footnote, fnSize);
  if (fnWidth > width - 100) {
    fnSize = Math.floor(fnSize * ((width - 100) / fnWidth) * 10) / 10;
    fnWidth = fontSans.widthOfTextAtSize(footnote, fnSize);
  }
  const fnX = (width - fnWidth) / 2;
  const fnY = 44; // CERTIFICATE_LAYOUT.footer.y (Safe dedicated zone at y=44)
  page.drawText(footnote, {
    x: fnX,
    y: 44, // CERTIFICATE_LAYOUT.footer.y (Safe dedicated zone at y=44)
    size: fnSize,
    font: fontSans,
    color: colors.textMuted
  });

  // Make the full dynamic verification URL clickable in the downloaded PDF
  if (verificationUrl) {
    const labelWidth = fontSans.widthOfTextAtSize(footnoteLabel, fnSize);
    const urlWidth = fontSans.widthOfTextAtSize(verificationUrl, fnSize);
    const urlX = fnX + labelWidth;
    const linkAnnotRef = pdfDoc.context.register(
      pdfDoc.context.obj({
        Type: 'Annot',
        Subtype: 'Link',
        Rect: [urlX, fnY - 3, urlX + urlWidth, fnY + fnSize + 3],
        Border: [0, 0, 0],
        A: {
          Type: 'Action',
          S: 'URI',
          URI: PDFString.of(verificationUrl)
        }
      })
    );
    page.node.addAnnot(linkAnnotRef);
  }

  return await pdfDoc.save();
}
