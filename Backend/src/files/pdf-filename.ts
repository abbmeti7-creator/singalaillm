const utf8Decoder = new TextDecoder('utf-8', { fatal: true });

export function restorePdfFilename(name: string): string {
  // Multipart filenames from some clients reach Multer as Latin-1 bytes.
  if (Array.from(name).some((character) => character.charCodeAt(0) > 255)) {
    return name;
  }
  try {
    const decoded = utf8Decoder.decode(Buffer.from(name, 'latin1'));
    return /\p{Script=Arabic}/u.test(decoded) ? decoded : name;
  } catch {
    return name;
  }
}
