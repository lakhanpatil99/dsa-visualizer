import withAuth from '../../../../../lib/auth.js';
import dbConnect from '../../../../../lib/dbConnect.js';
import { getAuthorizedOfferRecordForDownload } from '../../../../../lib/internships/offerLetterService.js';
import { generateOfferLetterPdfBytes } from '../../../../../lib/internships/PdfOfferLetterGenerator.js';

async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, message: 'Method Not Allowed' });
  }

  const { applicationId, download } = req.query || {};
  if (!applicationId || typeof applicationId !== 'string' || applicationId.length > 96) {
    return res.status(400).json({ success: false, message: 'Valid applicationId is required.' });
  }

  let isConnected = false;
  try {
    const conn = await dbConnect();
    if (conn && conn.connection && conn.connection.readyState === 1) {
      isConnected = true;
    }
  } catch (err) {
    console.warn('[offer/download] DB connection error:', err.message);
  }

  if (process.env.NODE_ENV === 'production' && !isConnected) {
    return res.status(503).json({
      success: false,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database service is temporarily unavailable.',
    });
  }

  const authCheck = await getAuthorizedOfferRecordForDownload({
    user: req.user,
    applicationId: applicationId.trim(),
    isConnected,
  });

  if (authCheck.statusCode !== 200) {
    return res.status(authCheck.statusCode).json({
      success: false,
      code: authCheck.code,
      message: authCheck.message,
    });
  }

  try {
    const pdfBytes = await generateOfferLetterPdfBytes(authCheck.offerLetter);
    const buffer = Buffer.from(pdfBytes);
    const safeFileName = `AlgoMania-Offer-Letter-${authCheck.offerLetter.offerId}.pdf`;
    const isAttachment = download === '1' || download === 'true';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${isAttachment ? 'attachment' : 'inline'}; filename="${safeFileName}"`
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('[offer/download] PDF generation failed:', err);
    return res.status(500).json({
      success: false,
      code: 'PDF_GENERATION_FAILED',
      message: err.message || 'Failed to generate Internship Offer Letter PDF.',
    });
  }
}

export default withAuth(handler, { requireEmailVerified: true, loadDbUser: false });
