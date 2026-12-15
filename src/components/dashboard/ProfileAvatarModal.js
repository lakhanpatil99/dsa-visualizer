import React, { useEffect, useRef, useState, useCallback } from 'react';

const CROP_VIEWPORT_SIZE = 240;
const EXPORT_AVATAR_SIZE = 256;
const PROCESSING_DURATION_MS = 2400;
const MAX_SOURCE_FILE_BYTES = 12 * 1024 * 1024;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getRotatedDimensions(width, height, rotationDeg) {
  const normalized = ((rotationDeg % 360) + 360) % 360;
  if (normalized === 90 || normalized === 270) {
    return { width: height, height: width };
  }
  return { width, height };
}

function computeCropGeometry(imgWidth, imgHeight, zoom, offsetX, offsetY, rotationDeg, boxSize = CROP_VIEWPORT_SIZE) {
  if (!imgWidth || !imgHeight) {
    return { drawScale: 1, clampedX: 0, clampedY: 0, maxOffsetX: 0, maxOffsetY: 0 };
  }
  const rotated = getRotatedDimensions(imgWidth, imgHeight, rotationDeg);
  const baseScale = Math.max(boxSize / rotated.width, boxSize / rotated.height);
  const drawScale = baseScale * zoom;
  const scaledW = rotated.width * drawScale;
  const scaledH = rotated.height * drawScale;
  const maxOffsetX = Math.max(0, (scaledW - boxSize) / 2);
  const maxOffsetY = Math.max(0, (scaledH - boxSize) / 2);
  return {
    drawScale,
    clampedX: clamp(offsetX, -maxOffsetX, maxOffsetX),
    clampedY: clamp(offsetY, -maxOffsetY, maxOffsetY),
    maxOffsetX,
    maxOffsetY,
  };
}

const PROCESSING_STEPS = [
  { atMs: 0, label: 'Cropping circular avatar frame…', progress: 32 },
  { atMs: 800, label: 'Optimizing resolution & balance…', progress: 70 },
  { atMs: 1650, label: 'Updating your AlgoMania profile…', progress: 96 },
];

export default function ProfileAvatarModal({
  isOpen,
  currentPhotoUrl,
  userName,
  onClose,
  onSaveAvatar,
  onRemoveAvatar,
}) {
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const previewCanvasRef = useRef(null);
  const loadedImageRef = useRef(null);
  const dragStateRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });
  const timersRef = useRef([]);

  const [stage, setStage] = useState('select'); // 'select' | 'crop' | 'processing' | 'success'
  const [imageDims, setImageDims] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1.1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [processingStatus, setProcessingStatus] = useState(PROCESSING_STEPS[0].label);
  const [processingProgress, setProcessingProgress] = useState(18);
  const [croppedPreviewUrl, setCroppedPreviewUrl] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const resetModalState = useCallback(() => {
    clearTimers();
    loadedImageRef.current = null;
    setStage('select');
    setImageDims({ width: 0, height: 0 });
    setZoom(1.1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setProcessingStatus(PROCESSING_STEPS[0].label);
    setProcessingProgress(18);
    setCroppedPreviewUrl('');
    setErrorMessage('');
  }, [clearTimers]);

  useEffect(() => {
    if (!isOpen) {
      resetModalState();
    }
    return () => clearTimers();
  }, [isOpen, resetModalState, clearTimers]);

  // Close with Escape when not actively uploading
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && stage !== 'processing') {
        onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, stage, onClose]);

  // Draw live interactive crop preview on canvas whenever crop parameters change
  useEffect(() => {
    if (stage !== 'crop' || !previewCanvasRef.current || !loadedImageRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = loadedImageRef.current;
    const { drawScale, clampedX, clampedY } = computeCropGeometry(
      imageDims.width,
      imageDims.height,
      zoom,
      offset.x,
      offset.y,
      rotation,
      CROP_VIEWPORT_SIZE
    );

    ctx.clearRect(0, 0, CROP_VIEWPORT_SIZE, CROP_VIEWPORT_SIZE);
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, CROP_VIEWPORT_SIZE, CROP_VIEWPORT_SIZE);

    ctx.save();
    ctx.translate(CROP_VIEWPORT_SIZE / 2 + clampedX, CROP_VIEWPORT_SIZE / 2 + clampedY);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      (-imageDims.width * drawScale) / 2,
      (-imageDims.height * drawScale) / 2,
      imageDims.width * drawScale,
      imageDims.height * drawScale
    );
    ctx.restore();
  }, [stage, imageDims, zoom, offset, rotation]);

  const handleSelectedFile = (file) => {
    setErrorMessage('');
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMessage('Please choose a valid image file (PNG, JPEG, or WebP).');
      return;
    }

    if (file.size > MAX_SOURCE_FILE_BYTES) {
      setErrorMessage('Image file is larger than 12 MB. Please select a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        setErrorMessage('Could not read the selected image. Please try another file.');
        return;
      }

      const img = new window.Image();
      img.onload = () => {
        loadedImageRef.current = img;
        setImageDims({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
        setZoom(1.1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
        setStage('crop');
      };
      img.onerror = () => {
        setErrorMessage('Unable to decode this image format. Please choose PNG, JPEG, or WebP.');
      };
      img.src = dataUrl;
    };
    reader.onerror = () => {
      setErrorMessage('Unable to load the selected file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0] || null;
    e.target.value = '';
    if (file) handleSelectedFile(file);
  };

  const handlePointerDown = (e) => {
    if (stage !== 'crop') return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { clampedX, clampedY } = computeCropGeometry(
      imageDims.width,
      imageDims.height,
      zoom,
      offset.x,
      offset.y,
      rotation
    );
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: clampedX,
      originY: clampedY,
    };
  };

  const handlePointerMove = (e) => {
    if (!dragStateRef.current.active || stage !== 'crop') return;
    const dx = e.clientX - dragStateRef.current.startX;
    const dy = e.clientY - dragStateRef.current.startY;
    const { clampedX, clampedY } = computeCropGeometry(
      imageDims.width,
      imageDims.height,
      zoom,
      dragStateRef.current.originX + dx,
      dragStateRef.current.originY + dy,
      rotation
    );
    setOffset({ x: clampedX, y: clampedY });
  };

  const handlePointerUp = (e) => {
    dragStateRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer already released
    }
  };

  const renderCircularExportDataUrl = () => {
    const img = loadedImageRef.current;
    if (!img || !imageDims.width || !imageDims.height) return '';

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = EXPORT_AVATAR_SIZE;
    exportCanvas.height = EXPORT_AVATAR_SIZE;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return '';

    const { drawScale, clampedX, clampedY } = computeCropGeometry(
      imageDims.width,
      imageDims.height,
      zoom,
      offset.x,
      offset.y,
      rotation,
      CROP_VIEWPORT_SIZE
    );
    const ratio = EXPORT_AVATAR_SIZE / CROP_VIEWPORT_SIZE;

    ctx.clearRect(0, 0, EXPORT_AVATAR_SIZE, EXPORT_AVATAR_SIZE);
    ctx.save();
    ctx.beginPath();
    ctx.arc(EXPORT_AVATAR_SIZE / 2, EXPORT_AVATAR_SIZE / 2, EXPORT_AVATAR_SIZE / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, EXPORT_AVATAR_SIZE, EXPORT_AVATAR_SIZE);

    ctx.translate(
      EXPORT_AVATAR_SIZE / 2 + clampedX * ratio,
      EXPORT_AVATAR_SIZE / 2 + clampedY * ratio
    );
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      (-imageDims.width * drawScale * ratio) / 2,
      (-imageDims.height * drawScale * ratio) / 2,
      imageDims.width * drawScale * ratio,
      imageDims.height * drawScale * ratio
    );
    ctx.restore();

    let output = exportCanvas.toDataURL('image/jpeg', 0.86);
    if (output.length > 220000) {
      output = exportCanvas.toDataURL('image/jpeg', 0.72);
    }
    return output;
  };

  const handleSaveCroppedAvatar = async () => {
    setErrorMessage('');
    const croppedDataUrl = renderCircularExportDataUrl();
    if (!croppedDataUrl) {
      setErrorMessage('Could not export cropped photo. Please re-select the image.');
      return;
    }

    setCroppedPreviewUrl(croppedDataUrl);
    setStage('processing');
    setProcessingStatus(PROCESSING_STEPS[0].label);
    setProcessingProgress(PROCESSING_STEPS[0].progress);

    clearTimers();
    for (const step of PROCESSING_STEPS.slice(1)) {
      const id = window.setTimeout(() => {
        setProcessingStatus(step.label);
        setProcessingProgress(step.progress);
      }, step.atMs);
      timersRef.current.push(id);
    }

    try {
      await Promise.all([
        onSaveAvatar(croppedDataUrl),
        new Promise((resolve) => {
          const id = window.setTimeout(resolve, PROCESSING_DURATION_MS);
          timersRef.current.push(id);
        }),
      ]);

      clearTimers();
      setProcessingProgress(100);
      setProcessingStatus('Profile picture updated!');
      setStage('success');

      const closeId = window.setTimeout(() => {
        onClose?.();
      }, 650);
      timersRef.current.push(closeId);
    } catch (err) {
      clearTimers();
      setStage('crop');
      setErrorMessage(err?.message || 'Could not update profile picture right now. Please try again.');
    }
  };

  const handleRemoveExisting = async () => {
    if (typeof onRemoveAvatar !== 'function') return;
    setErrorMessage('');
    setStage('processing');
    setProcessingStatus('Resetting profile avatar to initials…');
    setProcessingProgress(60);

    try {
      await Promise.all([
        onRemoveAvatar(),
        new Promise((resolve) => {
          const id = window.setTimeout(resolve, 1400);
          timersRef.current.push(id);
        }),
      ]);
      setProcessingProgress(100);
      setStage('success');
      const closeId = window.setTimeout(() => onClose?.(), 450);
      timersRef.current.push(closeId);
    } catch (err) {
      setStage('select');
      setErrorMessage(err?.message || 'Unable to remove photo right now.');
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Update profile photo"
      className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-[#1A1916]/65 backdrop-blur-xs animate-fadeIn"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] shadow-2xl overflow-hidden text-[#24231F] dark:text-[#FFFDF8]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DED9CE]/70 dark:border-[#383630] flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
              Profile Avatar Studio
            </p>
            <h3 className="text-base sm:text-lg font-black tracking-tight">
              {stage === 'crop'
                ? 'Crop Circular Photo'
                : stage === 'processing' || stage === 'success'
                  ? 'Updating Profile Picture'
                  : 'Upload Profile Photo'}
            </h3>
          </div>
          {stage !== 'processing' && stage !== 'success' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close avatar uploader"
              className="w-9 h-9 rounded-xl border border-[#DED9CE] dark:border-[#383630] flex items-center justify-center text-sm font-bold hover:border-[#24231F] dark:hover:border-[#FFFDF8] transition-colors"
            >
              ×
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl text-xs font-mono font-semibold bg-[#FDEDEA] dark:bg-[#3D251D] text-[#C93B14] dark:text-[#FFBDA8] border border-[#EF592A]/30"
            >
              {errorMessage}
            </div>
          )}

          {/* Hidden native inputs for Storage and Camera capture */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/*"
            onChange={handleFileInputChange}
            className="hidden"
            data-testid="avatar-storage-input"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleFileInputChange}
            className="hidden"
            data-testid="avatar-camera-input"
          />

          {stage === 'select' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-24 h-24 rounded-full p-1 bg-gradient-to-tr from-[#28533D] via-[#407B5B] to-[#EF592A] shadow-md">
                  <div className="w-full h-full rounded-full overflow-hidden bg-[#FAF8F3] dark:bg-[#1A1916] flex items-center justify-center">
                    {currentPhotoUrl ? (
                      <img
                        src={currentPhotoUrl}
                        alt={userName || 'Current avatar'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-2xl font-black text-[#28533D] dark:text-[#A9D1B9]">
                        {(userName || 'A').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[#69665F] dark:text-[#A09D95] max-w-xs leading-relaxed">
                  Choose a photo from your device or take a selfie. You&apos;ll be able to zoom, rotate, and crop it into a crisp circle.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#28533D] dark:hover:border-[#6EE7B7] transition-all text-center"
                >
                  <span className="w-10 h-10 rounded-full bg-[#E4E9DD] dark:bg-[#28382F] text-[#28533D] dark:text-[#A9D1B9] flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </span>
                  <span className="text-xs font-bold">Choose from Storage</span>
                  <span className="text-[10px] font-mono text-[#8E8B83]">PNG · JPG · WebP</span>
                </button>

                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1D1C19] hover:border-[#EF592A] transition-all text-center"
                >
                  <span className="w-10 h-10 rounded-full bg-[#FDEDEA] dark:bg-[#3D251D] text-[#EF592A] flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                  </span>
                  <span className="text-xs font-bold">Use Camera</span>
                  <span className="text-[10px] font-mono text-[#8E8B83]">Take live photo</span>
                </button>
              </div>

              {currentPhotoUrl && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    onClick={handleRemoveExisting}
                    className="text-xs font-mono font-semibold text-[#C93B14] dark:text-[#FFBDA8] hover:underline"
                  >
                    Remove current profile photo
                  </button>
                </div>
              )}
            </div>
          )}

          {stage === 'crop' && (
            <div className="space-y-4">
              <div className="flex flex-col items-center">
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ width: CROP_VIEWPORT_SIZE, height: CROP_VIEWPORT_SIZE, touchAction: 'none' }}
                  className="relative rounded-2xl overflow-hidden border border-[#DED9CE] dark:border-[#383630] cursor-grab active:cursor-grabbing select-none shadow-inner"
                >
                  <canvas
                    ref={previewCanvasRef}
                    width={CROP_VIEWPORT_SIZE}
                    height={CROP_VIEWPORT_SIZE}
                    className="block w-full h-full"
                  />
                  {/* Circular Mask Overlay */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#FFFDF8]/90 shadow-[0_0_0_9999px_rgba(24,23,20,0.58)]"
                  />
                </div>
                <p className="mt-2 text-[11px] font-mono text-[#69665F] dark:text-[#A09D95]">
                  Drag image to center your face inside the circle
                </p>
              </div>

              {/* Zoom & Rotate Controls */}
              <div className="space-y-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1D1C19] border border-[#DED9CE] dark:border-[#383630] p-3.5">
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-mono font-bold text-[#69665F] dark:text-[#A09D95] w-12">
                    Zoom
                  </span>
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.05"
                    value={zoom}
                    onChange={(e) => {
                      const nextZoom = Number(e.target.value);
                      setZoom(nextZoom);
                      const { clampedX, clampedY } = computeCropGeometry(
                        imageDims.width,
                        imageDims.height,
                        nextZoom,
                        offset.x,
                        offset.y,
                        rotation
                      );
                      setOffset({ x: clampedX, y: clampedY });
                    }}
                    aria-label="Zoom cropped profile photo"
                    className="flex-1 accent-[#28533D]"
                  />
                  <span className="text-[11px] font-mono font-bold w-10 text-right">
                    {zoom.toFixed(1)}x
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold border border-[#DED9CE] dark:border-[#383630] hover:border-[#24231F] dark:hover:border-[#FFFDF8] transition-colors"
                  >
                    ↻ Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => setStage('select')}
                    className="px-3 py-1.5 rounded-lg text-xs font-mono font-semibold text-[#69665F] dark:text-[#A09D95] hover:text-[#24231F] dark:hover:text-white transition-colors"
                  >
                    Choose Different Photo
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] text-xs font-bold hover:border-[#24231F] dark:hover:border-[#FFFDF8] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveCroppedAvatar}
                  className="flex-[1.5] py-2.5 rounded-xl bg-[#28533D] hover:bg-[#1F4230] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  Save & Apply Avatar →
                </button>
              </div>
            </div>
          )}

          {(stage === 'processing' || stage === 'success') && (
            <div className="py-6 flex flex-col items-center text-center space-y-5">
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Orbital progress halo */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full border-4 ${
                    stage === 'success'
                      ? 'border-[#28533D]'
                      : 'border-[#E4E9DD] dark:border-[#383630] border-t-[#EF592A] border-r-[#28533D] animate-spin'
                  }`}
                />
                <div className="w-[88px] h-[88px] rounded-full overflow-hidden bg-[#FAF8F3] dark:bg-[#1D1C19] shadow-md flex items-center justify-center">
                  {croppedPreviewUrl ? (
                    <img
                      src={croppedPreviewUrl}
                      alt="Uploading circular avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-xl font-black text-[#28533D]">
                      {(userName || 'A').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                {stage === 'success' && (
                  <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#28533D] text-white flex items-center justify-center shadow-md border-2 border-[#FFFDF8] dark:border-[#24231F]">
                    ✓
                  </span>
                )}
              </div>

              <div className="w-full max-w-xs space-y-2">
                <p className="text-sm font-bold text-[#24231F] dark:text-[#FFFDF8]">
                  {processingStatus}
                </p>
                <div className="h-2 w-full rounded-full overflow-hidden bg-[#E4E9DD] dark:bg-[#383630]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#28533D] to-[#EF592A] transition-all duration-700 ease-out"
                    style={{ width: `${processingProgress}%` }}
                  />
                </div>
                <p className="text-[11px] font-mono text-[#8E8B83]">
                  Syncing real time across your workspace…
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
