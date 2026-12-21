import { useEffect, useRef, useState } from 'react';
import ReactCrop from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { X, Check, RotateCcw, RotateCw } from 'lucide-react';

const CropAvatarModal = ({ src, onCrop, onClose, isUploading = false }) => {
  const [crop, setCrop] = useState({ x: 25, y: 25, width: 50, height: 50, unit: '%' });
  const [percentCrop, setPercentCrop] = useState({ x: 25, y: 25, width: 50, height: 50, unit: '%' });
  const [rotation, setRotation] = useState(0);
  const [displaySrc, setDisplaySrc] = useState(src);
  const [originalLoaded, setOriginalLoaded] = useState(false);
  const [cropReady, setCropReady] = useState(false);
  const originalImageRef = useRef(null);
  const rotatedBlobUrlRef = useRef(null);

  useEffect(() => {
    setOriginalLoaded(false);
    setCropReady(false);
  }, [src]);

  useEffect(() => {
    const image = originalImageRef.current;
    if (!originalLoaded || !image?.naturalWidth) return undefined;

    if (rotation === 0) {
      setDisplaySrc(src);
      setCropReady(true);
      return undefined;
    }

    setCropReady(false);
    const radians = (rotation * Math.PI) / 180;
    const isQuarterTurn = rotation === 90 || rotation === 270;
    const canvas = document.createElement('canvas');
    canvas.width = isQuarterTurn ? image.naturalHeight : image.naturalWidth;
    canvas.height = isQuarterTurn ? image.naturalWidth : image.naturalHeight;
    const context = canvas.getContext('2d');
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate(radians);
    context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

    const blobUrl = canvas.toDataURL('image/jpeg', 0.95);
    if (rotatedBlobUrlRef.current?.startsWith('blob:')) URL.revokeObjectURL(rotatedBlobUrlRef.current);
    rotatedBlobUrlRef.current = blobUrl;
    setDisplaySrc(blobUrl);
    setCropReady(true);
    return undefined;
  }, [rotation, src, originalLoaded]);

  useEffect(() => () => {
    if (rotatedBlobUrlRef.current?.startsWith('blob:')) URL.revokeObjectURL(rotatedBlobUrlRef.current);
  }, []);

  const handleRotate = (degrees) => {
    setRotation((current) => (current + degrees + 360) % 360);
  };

  const generateCroppedImage = async () => {
    const sourceImage = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = displaySrc;
    });

    const sourceWidth = sourceImage.naturalWidth || sourceImage.width;
    const sourceHeight = sourceImage.naturalHeight || sourceImage.height;
    const cropX = (percentCrop.x / 100) * sourceWidth;
    const cropY = (percentCrop.y / 100) * sourceHeight;
    const cropWidth = (percentCrop.width / 100) * sourceWidth;
    const cropHeight = (percentCrop.height / 100) * sourceHeight;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(cropWidth);
    canvas.height = Math.round(cropHeight);
    const context = canvas.getContext('2d');
    context.drawImage(
      sourceImage,
      cropX,
      cropY,
      cropWidth,
      cropHeight,
      0,
      0,
      canvas.width,
      canvas.height,
    );

    canvas.toBlob((blob) => {
      if (blob) onCrop(new File([blob], 'avatar.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.92);
  };

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Enter' && !isUploading) generateCroppedImage();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6" onClick={onClose}>
      <img ref={originalImageRef} src={src} alt="" className="hidden" onLoad={() => setOriginalLoaded(true)} />
      <div className="relative w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-2xl bg-white" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold text-slate-900">Crop profile photo</h2>
          <button type="button" onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="relative flex max-h-[65vh] items-center justify-center overflow-auto bg-slate-50 p-6">
          <ReactCrop
            crop={crop}
            onChange={(pixelCrop, nextPercentCrop) => {
              setCrop(pixelCrop);
              setPercentCrop(nextPercentCrop);
            }}
            onComplete={(pixelCrop, nextPercentCrop) => {
              setCrop(pixelCrop);
              setPercentCrop(nextPercentCrop);
            }}
            aspect={1}
            minWidth={15}
            minHeight={15}
            ruleOfThirds
            circularCrop
            keepSelection
          >
            <img
              src={displaySrc}
              alt="Avatar preview"
              onLoad={(event) => {
                const width = event.currentTarget.offsetWidth;
                const height = event.currentTarget.offsetHeight;
                const size = Math.min(width, height) * 0.5;
                const nextCrop = {
                  unit: 'px',
                  x: (width - size) / 2,
                  y: (height - size) / 2,
                  width: size,
                  height: size,
                };
                setCrop(nextCrop);
                setPercentCrop({
                  unit: '%',
                  x: (nextCrop.x / width) * 100,
                  y: (nextCrop.y / height) * 100,
                  width: (nextCrop.width / width) * 100,
                  height: (nextCrop.height / height) * 100,
                });
                setCropReady(true);
              }}
              style={{ maxWidth: '100%', maxHeight: '65vh' }}
            />
          </ReactCrop>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-slate-200 px-4 py-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => handleRotate(-90)} className="btn-outline h-10 w-10 rounded-lg p-0" aria-label="Rotate left">
              <RotateCcw size={18} />
            </button>
            <button type="button" onClick={() => handleRotate(90)} className="btn-outline h-10 w-10 rounded-lg p-0" aria-label="Rotate right">
              <RotateCw size={18} />
            </button>
            <span className="mx-2 text-xs text-slate-500">Rotation: {rotation}°</span>
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={isUploading} className="btn-outline rounded-full px-6 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50">Cancel</button>
            <button type="button" onClick={generateCroppedImage} disabled={!cropReady || isUploading} className="flex items-center gap-2 rounded-full bg-gradient-to-r from-brand to-brand-dark px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
              {isUploading ? 'Saving...' : <><Check size={15} /> Save Photo</>}
            </button>
          </div>
        </div>
        <p className="px-4 pb-4 text-center text-xs text-slate-500">Drag the circle to reposition. Drag corners to resize. Hold Shift to keep square.</p>
      </div>
    </div>
  );
};

export default CropAvatarModal;
