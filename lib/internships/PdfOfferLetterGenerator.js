import fs from 'fs';
import path from 'path';
import { PDFDocument, PDFString, rgb } from 'pdf-lib';
import fontkitModule from '@pdf-lib/fontkit';
import QRCode from 'qrcode';
import {
  buildOfferLetterClauses,
  formatOfferDate,
  getOfferVerificationUrl,
  resolveWeeklyHoursText,
  sanitizeFieldText,
  validateOfferSnapshotInputs,
} from './offerLetterConfig.js';

const fontkit = fontkitModule?.default || fontkitModule;

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_LEFT = 50;
const MARGIN_RIGHT = 50;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

const COLOR_TEXT = rgb(0.11, 0.1, 0.09);
const COLOR_MUTED = rgb(0.38, 0.36, 0.33);
const COLOR_HEADING = rgb(0.478, 0.118, 0.141); // #7A1E24 maroon
const COLOR_RULE = rgb(0.8, 0.77, 0.73);
const COLOR_RULE_SOFT = rgb(0.87, 0.85, 0.82);

let cachedOfferAssets = null;

function readFirstExisting(paths) {
  for (const p of paths) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p);
      }
    } catch {
      // try next path
    }
  }
  return null;
}

function getOfferAssets() {
  if (cachedOfferAssets) return cachedOfferAssets;
  const root = process.cwd();
  const publicDir = path.join(root, 'public');
  const offerAssetsDir = path.join(root, 'lib', 'internships', 'offer-assets');
  const fontsDir = path.join(offerAssetsDir, 'fonts');

  const logoBytes = readFirstExisting([
    path.join(publicDir, 'brand', 'algomania-logo.png'),
  ]);
  const omSigBytes = readFirstExisting([
    path.join(publicDir, 'om_dandagvhalsignature.png'),
  ]);
  const ceoSigBytes = readFirstExisting([
    path.join(publicDir, 'LakhansingSignature.png'),
  ]);
  const officialSealBytes = readFirstExisting([
    path.join(offerAssetsDir, 'offer-seal-official-v2.png'),
  ]);
  const regularFontBytes = readFirstExisting([
    path.join(fontsDir, 'Tinos_400Regular.ttf'),
    path.join(root, 'node_modules', '@expo-google-fonts', 'tinos', '400Regular', 'Tinos_400Regular.ttf'),
  ]);
  const boldFontBytes = readFirstExisting([
    path.join(fontsDir, 'Tinos_700Bold.ttf'),
    path.join(root, 'node_modules', '@expo-google-fonts', 'tinos', '700Bold', 'Tinos_700Bold.ttf'),
  ]);

  cachedOfferAssets = {
    logoBytes,
    omSigBytes,
    ceoSigBytes,
    officialSealBytes,
    regularFontBytes,
    boldFontBytes,
  };
  return cachedOfferAssets;
}

/**
 * Splits rich inline segments ([{ text, bold }]) into wrapped visual lines
 * that never exceed maxWidth.
 */
function sanitizePreserveEdgeSpaces(text) {
  if (!text) return '';
  const hadLeadSpace = /^\s/.test(text);
  const hadTrailSpace = /\s$/.test(text);
  const core = sanitizeFieldText(text, '');
  if (!core) {
    return /^\s+$/.test(text) ? ' ' : '';
  }
  return `${hadLeadSpace ? ' ' : ''}${core}${hadTrailSpace ? ' ' : ''}`;
}

function layoutRichSegments(segments, regularFont, boldFont, fontSize, maxWidth) {
  const tokens = [];
  for (const seg of segments) {
    const safe = sanitizePreserveEdgeSpaces(seg.text);
    if (!safe) continue;
    const parts = safe.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      tokens.push({
        text: part,
        bold: Boolean(seg.bold),
        isSpace: /^\s+$/.test(part),
      });
    }
  }

  const lines = [];
  let currentLine = [];
  let currentWidth = 0;

  for (const token of tokens) {
    const font = token.bold ? boldFont : regularFont;
    if (token.isSpace && currentLine.length === 0) {
      continue;
    }

    const tokenWidth = font.widthOfTextAtSize(token.text, fontSize);
    if (currentWidth + tokenWidth <= maxWidth || currentLine.length === 0) {
      // Handle an extra-long single token (e.g. massive continuous string)
      if (!token.isSpace && tokenWidth > maxWidth && currentLine.length === 0) {
        let chunk = '';
        for (const ch of token.text) {
          const next = chunk + ch;
          if (font.widthOfTextAtSize(next, fontSize) > maxWidth && chunk) {
            lines.push([{ text: chunk, bold: token.bold }]);
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        if (chunk) {
          currentLine.push({ text: chunk, bold: token.bold });
          currentWidth = font.widthOfTextAtSize(chunk, fontSize);
        }
        continue;
      }

      currentLine.push(token);
      currentWidth += tokenWidth;
    } else {
      // Trim trailing spaces on completed line
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      if (currentLine.length > 0) {
        lines.push(currentLine);
      }
      currentLine = [];
      currentWidth = 0;
      if (!token.isSpace) {
        currentLine.push(token);
        currentWidth = tokenWidth;
      }
    }
  }

  while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
    currentLine.pop();
  }
  if (currentLine.length > 0) {
    lines.push(currentLine);
  }

  return lines;
}

function drawRichLines(page, lines, { x, startY, fontSize, lineHeight, regularFont, boldFont, color = COLOR_TEXT }) {
  let y = startY;
  for (const line of lines) {
    let cursorX = x;
    for (const run of line) {
      const font = run.bold ? boldFont : regularFont;
      page.drawText(run.text, {
        x: cursorX,
        y,
        size: fontSize,
        font,
        color,
      });
      cursorX += font.widthOfTextAtSize(run.text, fontSize);
    }
    y -= lineHeight;
  }
  return y;
}

function addUriLinkAnnotation(pdfDoc, page, rect, url) {
  try {
    const context = pdfDoc.context;
    const action = context.obj({
      Type: 'Action',
      S: 'URI',
      URI: PDFString.of(url),
    });
    const linkAnnotation = context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: rect,
      Border: [0, 0, 0],
      A: action,
    });
    const annots = page.node.Annots();
    const ref = context.register(linkAnnotation);
    if (annots) {
      annots.push(ref);
    } else {
      page.node.set(context.obj('Annots'), context.obj([ref]));
    }
  } catch {
    // Non-fatal if link annotation cannot be registered
  }
}

function drawHeaderAndFooter(page, { pageNumber, offerId, logoImage, regularFont, boldFont }) {
  const headerTopY = A4_HEIGHT - 28;

  // 1.6x enlarged AlgoMania logo (from 36pt to 58pt height, crisp 3:1 aspect ratio)
  const logoHeight = 58;
  if (logoImage) {
    const logoWidth = (logoImage.width / logoImage.height) * logoHeight;
    page.drawImage(logoImage, {
      x: MARGIN_LEFT,
      y: headerTopY - logoHeight,
      width: logoWidth,
      height: logoHeight,
    });
  }

  const rightLines = [
    { text: 'Udyam (MSME) registered: UDYAM-MH-23-0455092', bold: true, color: COLOR_TEXT, size: 8.5 },
    { text: 'House No. 62/2 A, Datt Nagar, Mauli Chowk, Ambad, Nashik 422010', bold: false, color: COLOR_MUTED, size: 8.3 },
    { text: 'teamalgomania@gmail.com | www.algomania.in', bold: false, color: COLOR_MUTED, size: 8.3 },
  ];

  let ry = headerTopY - 14;
  for (const item of rightLines) {
    const f = item.bold ? boldFont : regularFont;
    const w = f.widthOfTextAtSize(item.text, item.size);
    page.drawText(item.text, {
      x: A4_WIDTH - MARGIN_RIGHT - w,
      y: ry,
      size: item.size,
      font: f,
      color: item.color,
    });
    ry -= 12;
  }

  const headerRuleY = headerTopY - logoHeight - 8;
  page.drawLine({
    start: { x: MARGIN_LEFT, y: headerRuleY },
    end: { x: A4_WIDTH - MARGIN_RIGHT, y: headerRuleY },
    thickness: 0.75,
    color: COLOR_RULE,
  });

  // Footer
  const footerRuleY = 48;
  page.drawLine({
    start: { x: MARGIN_LEFT, y: footerRuleY },
    end: { x: A4_WIDTH - MARGIN_RIGHT, y: footerRuleY },
    thickness: 0.65,
    color: COLOR_RULE_SOFT,
  });

  const footerTextY = 34;
  page.drawText(`Ref: ${offerId}`, {
    x: MARGIN_LEFT,
    y: footerTextY,
    size: 8.5,
    font: regularFont,
    color: COLOR_MUTED,
  });

  const pageLabel = `Page ${pageNumber} of 2`;
  const pageLabelWidth = regularFont.widthOfTextAtSize(pageLabel, 8.5);
  page.drawText(pageLabel, {
    x: A4_WIDTH - MARGIN_RIGHT - pageLabelWidth,
    y: footerTextY,
    size: 8.5,
    font: regularFont,
    color: COLOR_MUTED,
  });

  return headerRuleY - 20;
}

/**
 * Normalizes a persisted or verified offer record into drawing parameters.
 */
function normalizeOfferRenderData(offerRecord) {
  if (offerRecord && offerRecord.snapshot && offerRecord.offerId && offerRecord.applicationId) {
    const s = offerRecord.snapshot;
    return {
      offerId: sanitizeFieldText(offerRecord.offerId),
      applicationId: sanitizeFieldText(offerRecord.applicationId),
      issueDateText: formatOfferDate(s.issuedAt || offerRecord.issuedAt) || '30 December 2026',
      fullName: sanitizeFieldText(s.fullName),
      firstName: sanitizeFieldText(s.firstName) || sanitizeFieldText(s.fullName).split(/\s+/)[0] || 'Candidate',
      academicYear: sanitizeFieldText(s.academicYear),
      branch: sanitizeFieldText(s.branch),
      college: sanitizeFieldText(s.college),
      domain: sanitizeFieldText(s.domain, 'java').toLowerCase(),
      roleTitle: sanitizeFieldText(s.roleTitle),
      duration: sanitizeFieldText(s.duration, '1_month').toLowerCase(),
      durationLabel: sanitizeFieldText(s.durationLabel),
      startDateText: formatOfferDate(s.startDate),
      endDateText: formatOfferDate(s.endDate),
      weeklyHoursText: s.weeklyHoursText || resolveWeeklyHoursText(s.weeklyHours),
      verificationUrl: offerRecord.verificationUrl || getOfferVerificationUrl(offerRecord.offerId),
      ctoName: s.issuerNames?.ctoName || 'Om Dandagvhal',
      ctoRole: s.issuerNames?.ctoRole || 'Chief Technology Officer',
      ceoName: s.issuerNames?.ceoName || 'Lakhansing Patil',
      ceoRole: s.issuerNames?.ceoRole || 'Founder and CEO',
    };
  }

  throw new Error('Offer letter snapshot is incomplete and cannot be rendered.');
}

/**
 * Generates the official 2-page A4 Portrait Internship Offer Letter PDF.
 * Returns raw Uint8Array PDF bytes. Never includes SPECIMEN watermark.
 */
export async function generateOfferLetterPdfBytes(offerRecord) {
  if (!offerRecord) {
    throw new Error('Offer letter record is required.');
  }

  const data = normalizeOfferRenderData(offerRecord);
  if (!data.offerId || !data.applicationId || !data.fullName || !data.college || !data.branch || !data.academicYear || !data.roleTitle || !data.startDateText || !data.endDateText) {
    throw new Error('Cannot generate offer letter PDF: required snapshot fields are missing.');
  }

  const assets = getOfferAssets();
  if (!assets.regularFontBytes || !assets.boldFontBytes) {
    throw new Error('Embedded Tinos fonts not found in lib/internships/offer-assets/fonts.');
  }
  if (!assets.officialSealBytes || !assets.logoBytes || !assets.omSigBytes || !assets.ceoSigBytes) {
    throw new Error('Required official offer letter brand/signature/seal assets are missing.');
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const regularFont = await pdfDoc.embedFont(assets.regularFontBytes, { subset: false });
  const boldFont = await pdfDoc.embedFont(assets.boldFontBytes, { subset: false });

  const logoImage = await pdfDoc.embedPng(assets.logoBytes);
  const omSigImage = await pdfDoc.embedPng(assets.omSigBytes);
  const ceoSigImage = await pdfDoc.embedPng(assets.ceoSigBytes);
  const officialSealImage = await pdfDoc.embedPng(assets.officialSealBytes);

  const qrBuffer = await QRCode.toBuffer(data.verificationUrl, {
    type: 'png',
    width: 220,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#1B1917', light: '#FFFFFF' },
  });
  const qrImage = await pdfDoc.embedPng(qrBuffer);

  pdfDoc.setTitle(`AlgoMania Internship Offer Letter - ${data.fullName}`);
  pdfDoc.setAuthor('AlgoMania');
  pdfDoc.setSubject(`Internship Offer Letter (${data.offerId})`);
  pdfDoc.setCreator('AlgoMania Offer Letter Generator');

  // --- PAGE 1 ---
  const page1 = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const p1TopY = drawHeaderAndFooter(page1, {
    pageNumber: 1,
    offerId: data.offerId,
    logoImage,
    regularFont,
    boldFont,
  });

  const clauses = buildOfferLetterClauses({
    domain: data.domain,
    weeklyHoursText: data.weeklyHoursText,
  });

  // Compute adaptive vertical layout for Page 1 so it NEVER spills past y = 66
  const p1Profiles = [
    { bodySize: 10.3, lineH: 14.4, clauseGap: 10, nameSize: 11.5, subSize: 9.8, titleSize: 16.5 },
    { bodySize: 9.8, lineH: 13.6, clauseGap: 8, nameSize: 11.0, subSize: 9.4, titleSize: 16.0 },
    { bodySize: 9.2, lineH: 12.6, clauseGap: 6.5, nameSize: 10.4, subSize: 8.9, titleSize: 15.0 },
  ];

  let chosenP1 = p1Profiles[p1Profiles.length - 1];
  for (const prof of p1Profiles) {
    const nameLines = layoutRichSegments(
      [{ text: data.fullName, bold: true }],
      regularFont,
      boldFont,
      prof.nameSize,
      CONTENT_WIDTH
    );
    const subLines = layoutRichSegments(
      [{ text: `${data.academicYear}, ${data.branch}, ${data.college}`, bold: false }],
      regularFont,
      boldFont,
      prof.subSize,
      CONTENT_WIDTH
    );
    const subjLines = layoutRichSegments(
      [{ text: `Subject: Offer of a remote internship as ${data.roleTitle}`, bold: true }],
      regularFont,
      boldFont,
      prof.bodySize,
      CONTENT_WIDTH
    );
    const introLines = layoutRichSegments(
      [
        { text: 'Following the review of your application, we are pleased to offer you the position of ', bold: false },
        { text: data.roleTitle, bold: true },
        { text: ' in the AlgoMania mentored internship programme. The internship is for ', bold: false },
        { text: data.durationLabel, bold: true },
        { text: ', from ', bold: false },
        { text: data.startDateText, bold: true },
        { text: ' to ', bold: false },
        { text: data.endDateText, bold: true },
        { text: ', and will be conducted remotely. The terms of this offer are set out below. Please read both pages before accepting.', bold: false },
      ],
      regularFont,
      boldFont,
      prof.bodySize,
      CONTENT_WIDTH
    );

    let simY = p1TopY;
    simY -= 24; // Date + Application ID row
    simY -= 28; // OFFER OF INTERNSHIP heading
    simY -= 16; // "To,"
    simY -= nameLines.length * (prof.nameSize + 3.5);
    simY -= subLines.length * (prof.subSize + 3.2) + 8;
    simY -= subjLines.length * prof.lineH + 6;
    simY -= prof.lineH + 4; // Dear FirstName,
    simY -= introLines.length * prof.lineH + 10;

    for (const c of clauses.page1) {
      const cLines = layoutRichSegments(
        [
          { text: `${c.title} `, bold: true },
          { text: c.body, bold: false },
        ],
        regularFont,
        boldFont,
        prof.bodySize,
        CONTENT_WIDTH
      );
      simY -= cLines.length * prof.lineH + prof.clauseGap;
    }

    if (simY >= 64) {
      chosenP1 = prof;
      break;
    }
  }

  let y1 = p1TopY;
  // Date / Application ID row
  page1.drawText(`Date: ${data.issueDateText}`, {
    x: MARGIN_LEFT,
    y: y1,
    size: 9.5,
    font: regularFont,
    color: COLOR_MUTED,
  });
  const appIdLabel = `Application ID: ${data.applicationId}`;
  const appIdW = regularFont.widthOfTextAtSize(appIdLabel, 9.5);
  page1.drawText(appIdLabel, {
    x: A4_WIDTH - MARGIN_RIGHT - appIdW,
    y: y1,
    size: 9.5,
    font: regularFont,
    color: COLOR_MUTED,
  });
  y1 -= 26;

  // Title
  const offerHeading = 'OFFER OF INTERNSHIP';
  const offerHeadingW = boldFont.widthOfTextAtSize(offerHeading, chosenP1.titleSize);
  page1.drawText(offerHeading, {
    x: (A4_WIDTH - offerHeadingW) / 2,
    y: y1,
    size: chosenP1.titleSize,
    font: boldFont,
    color: COLOR_HEADING,
  });
  y1 -= 28;

  // Addressee
  page1.drawText('To,', {
    x: MARGIN_LEFT,
    y: y1,
    size: chosenP1.bodySize,
    font: regularFont,
    color: COLOR_TEXT,
  });
  y1 -= 15;

  const nameLines = layoutRichSegments(
    [{ text: data.fullName, bold: true }],
    regularFont,
    boldFont,
    chosenP1.nameSize,
    CONTENT_WIDTH
  );
  y1 = drawRichLines(page1, nameLines, {
    x: MARGIN_LEFT,
    startY: y1,
    fontSize: chosenP1.nameSize,
    lineHeight: chosenP1.nameSize + 3.5,
    regularFont,
    boldFont,
    color: COLOR_TEXT,
  });

  const subLines = layoutRichSegments(
    [{ text: `${data.academicYear}, ${data.branch}, ${data.college}`, bold: false }],
    regularFont,
    boldFont,
    chosenP1.subSize,
    CONTENT_WIDTH
  );
  y1 = drawRichLines(page1, subLines, {
    x: MARGIN_LEFT,
    startY: y1,
    fontSize: chosenP1.subSize,
    lineHeight: chosenP1.subSize + 3.2,
    regularFont,
    boldFont,
    color: COLOR_MUTED,
  });
  y1 -= 8;

  const subjLines = layoutRichSegments(
    [{ text: `Subject: Offer of a remote internship as ${data.roleTitle}`, bold: true }],
    regularFont,
    boldFont,
    chosenP1.bodySize,
    CONTENT_WIDTH
  );
  y1 = drawRichLines(page1, subjLines, {
    x: MARGIN_LEFT,
    startY: y1,
    fontSize: chosenP1.bodySize,
    lineHeight: chosenP1.lineH,
    regularFont,
    boldFont,
    color: COLOR_TEXT,
  });
  y1 -= 6;

  page1.drawText(`Dear ${data.firstName},`, {
    x: MARGIN_LEFT,
    y: y1,
    size: chosenP1.bodySize,
    font: regularFont,
    color: COLOR_TEXT,
  });
  y1 -= chosenP1.lineH + 4;

  const introLines = layoutRichSegments(
    [
      { text: 'Following the review of your application, we are pleased to offer you the position of ', bold: false },
      { text: data.roleTitle, bold: true },
      { text: ' in the AlgoMania mentored internship programme. The internship is for ', bold: false },
      { text: data.durationLabel, bold: true },
      { text: ', from ', bold: false },
      { text: data.startDateText, bold: true },
      { text: ' to ', bold: false },
      { text: data.endDateText, bold: true },
      { text: ', and will be conducted remotely. The terms of this offer are set out below. Please read both pages before accepting.', bold: false },
    ],
    regularFont,
    boldFont,
    chosenP1.bodySize,
    CONTENT_WIDTH
  );
  y1 = drawRichLines(page1, introLines, {
    x: MARGIN_LEFT,
    startY: y1,
    fontSize: chosenP1.bodySize,
    lineHeight: chosenP1.lineH,
    regularFont,
    boldFont,
    color: COLOR_TEXT,
  });
  y1 -= 10;

  for (const clause of clauses.page1) {
    const cLines = layoutRichSegments(
      [
        { text: `${clause.title} `, bold: true },
        { text: clause.body, bold: false },
      ],
      regularFont,
      boldFont,
      chosenP1.bodySize,
      CONTENT_WIDTH
    );
    y1 = drawRichLines(page1, cLines, {
      x: MARGIN_LEFT,
      startY: y1,
      fontSize: chosenP1.bodySize,
      lineHeight: chosenP1.lineH,
      regularFont,
      boldFont,
      color: COLOR_TEXT,
    });
    y1 -= chosenP1.clauseGap;
  }

  // --- PAGE 2 ---
  const page2 = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const p2TopY = drawHeaderAndFooter(page2, {
    pageNumber: 2,
    offerId: data.offerId,
    logoImage,
    regularFont,
    boldFont,
  });

  let y2 = p2TopY;
  const p2Size = 10.1;
  const p2LineH = 14.0;
  const p2ClauseGap = 9.0;

  for (const clause of clauses.page2) {
    const cLines = layoutRichSegments(
      [
        { text: `${clause.title} `, bold: true },
        { text: clause.body, bold: false },
      ],
      regularFont,
      boldFont,
      p2Size,
      CONTENT_WIDTH
    );
    y2 = drawRichLines(page2, cLines, {
      x: MARGIN_LEFT,
      startY: y2,
      fontSize: p2Size,
      lineHeight: p2LineH,
      regularFont,
      boldFont,
      color: COLOR_TEXT,
    });
    y2 -= p2ClauseGap;
  }

  y2 -= 6;
  page2.drawText('We look forward to working with you.', {
    x: MARGIN_LEFT,
    y: y2,
    size: p2Size,
    font: regularFont,
    color: COLOR_TEXT,
  });
  y2 -= 16;

  const forLabel = 'For ';
  const forW = regularFont.widthOfTextAtSize(forLabel, p2Size);
  page2.drawText(forLabel, {
    x: MARGIN_LEFT,
    y: y2,
    size: p2Size,
    font: regularFont,
    color: COLOR_TEXT,
  });
  page2.drawText('AlgoMania,', {
    x: MARGIN_LEFT + forW,
    y: y2,
    size: p2Size,
    font: boldFont,
    color: COLOR_TEXT,
  });

  // Signatures & Official Seal Row (no boxes)
  const sigRowBaseY = Math.max(y2 - 72, 206);

  // Left signature: Om Dandagvhal
  const omSigH = 44;
  const omSigW = (omSigImage.width / omSigImage.height) * omSigH;
  page2.drawImage(omSigImage, {
    x: MARGIN_LEFT,
    y: sigRowBaseY + 15,
    width: Math.min(omSigW, 130),
    height: omSigH,
  });
  page2.drawText(data.ctoName, {
    x: MARGIN_LEFT,
    y: sigRowBaseY + 4,
    size: 10,
    font: boldFont,
    color: COLOR_TEXT,
  });
  page2.drawText(data.ctoRole, {
    x: MARGIN_LEFT,
    y: sigRowBaseY - 9,
    size: 9,
    font: regularFont,
    color: COLOR_MUTED,
  });

  // Center official seal
  const sealSize = 72;
  page2.drawImage(officialSealImage, {
    x: (A4_WIDTH - sealSize) / 2,
    y: sigRowBaseY - 8,
    width: sealSize,
    height: sealSize,
  });

  // Right signature: Lakhansing Patil
  const ceoColX = A4_WIDTH - MARGIN_RIGHT - 135;
  const ceoSigH = 38;
  const ceoSigW = (ceoSigImage.width / ceoSigImage.height) * ceoSigH;
  page2.drawImage(ceoSigImage, {
    x: ceoColX,
    y: sigRowBaseY + 18,
    width: Math.min(ceoSigW, 135),
    height: ceoSigH,
  });
  page2.drawText(data.ceoName, {
    x: ceoColX,
    y: sigRowBaseY + 4,
    size: 10,
    font: boldFont,
    color: COLOR_TEXT,
  });
  page2.drawText(data.ceoRole, {
    x: ceoColX,
    y: sigRowBaseY - 9,
    size: 9,
    font: regularFont,
    color: COLOR_MUTED,
  });

  // Subtle rule before Acceptance section
  const acceptRuleY = sigRowBaseY - 26;
  page2.drawLine({
    start: { x: MARGIN_LEFT, y: acceptRuleY },
    end: { x: A4_WIDTH - MARGIN_RIGHT, y: acceptRuleY },
    thickness: 0.65,
    color: COLOR_RULE_SOFT,
  });

  // Acceptance Block (Left) + Verification QR (Right)
  const acceptStartY = acceptRuleY - 18;
  const acceptTextWidth = CONTENT_WIDTH - 102;
  const acceptLines = layoutRichSegments(
    [
      { text: 'Acceptance. ', bold: true },
      { text: 'I confirm that I am 18 or older, that my details are correct, and that I have read and accept the terms of this offer.', bold: false },
    ],
    regularFont,
    boldFont,
    9.6,
    acceptTextWidth
  );

  let ay = drawRichLines(page2, acceptLines, {
    x: MARGIN_LEFT,
    startY: acceptStartY,
    fontSize: 9.6,
    lineHeight: 13.4,
    regularFont,
    boldFont,
    color: COLOR_TEXT,
  });

  ay -= 14;
  page2.drawText('Signature: _____________________________', {
    x: MARGIN_LEFT,
    y: ay,
    size: 9.6,
    font: regularFont,
    color: COLOR_TEXT,
  });
  ay -= 18;
  page2.drawText('Date: __________________________________', {
    x: MARGIN_LEFT,
    y: ay,
    size: 9.6,
    font: regularFont,
    color: COLOR_TEXT,
  });

  const qrSize = 74;
  const qrX = A4_WIDTH - MARGIN_RIGHT - qrSize;
  const qrY = Math.max(acceptStartY - qrSize + 4, 62);
  page2.drawImage(qrImage, {
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
  });

  const qrCaption = 'Scan to verify';
  const qrCapW = regularFont.widthOfTextAtSize(qrCaption, 7.6);
  page2.drawText(qrCaption, {
    x: qrX + (qrSize - qrCapW) / 2,
    y: qrY - 10,
    size: 7.6,
    font: regularFont,
    color: COLOR_MUTED,
  });

  addUriLinkAnnotation(
    pdfDoc,
    page2,
    [qrX, qrY - 12, qrX + qrSize, qrY + qrSize],
    data.verificationUrl
  );

  return pdfDoc.save();
}

export function buildValidatedOfferSnapshot(application, issuedAt = new Date()) {
  return validateOfferSnapshotInputs(application, issuedAt);
}
