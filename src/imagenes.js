// Guarda las fotos que llegan desde el navegador como "data URL" (base64).
// El navegador ya las reduce a máximo 1200 px antes de enviarlas.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const MAX_BYTES = 3 * 1024 * 1024; // 3 MB por foto
const FIRMAS = {
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  webp: (b) => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP',
};

class ErrorFoto extends Error {}

function guardarFoto(dataUrl, carpeta) {
  const m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!m) throw new ErrorFoto('La foto debe ser una imagen JPG, PNG o WEBP.');
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const buffer = Buffer.from(m[2], 'base64');
  if (buffer.length > MAX_BYTES) throw new ErrorFoto('La foto es muy pesada. Usa una de menos de 3 MB.');
  // Se verifica el contenido real del archivo, no solo lo que dice el navegador.
  if (!FIRMAS[ext](buffer)) throw new ErrorFoto('El archivo no parece una imagen válida.');
  fs.mkdirSync(carpeta, { recursive: true });
  const nombre = crypto.randomBytes(12).toString('hex') + '.' + ext;
  fs.writeFileSync(path.join(carpeta, nombre), buffer);
  return 'uploads/' + nombre;
}

module.exports = { guardarFoto, ErrorFoto };
