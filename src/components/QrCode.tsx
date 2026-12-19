import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** QR code ne contenant qu'une URL stable (aucune donnée sensible) ; l'accès reste soumis à la connexion. */
export function QrCode({ value, size = 140 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => { QRCode.toDataURL(value, { width: size, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc).catch(() => setSrc('')); }, [value, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code : ${value}`} /> : null;
}
