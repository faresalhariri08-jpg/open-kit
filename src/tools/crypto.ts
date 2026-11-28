import { ToolError } from './logic'

const magic = new TextEncoder().encode('CKENC001')
const saltLength = 16
const ivLength = 12
const headerLength = magic.length + saltLength + ivLength
const tagLength = 16

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, usage: KeyUsage) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, hash: 'SHA-256', iterations: 600_000 }, material,
    { name: 'AES-GCM', length: 256 }, false, [usage])
}

export async function encryptFile(data: ArrayBuffer, password: string) {
  if (password.length < 12 || password.length > 1024) throw new ToolError('Use a passphrase of 12 to 1,024 characters.', 'استخدم عبارة مرور من 12 إلى 1024 محرفًا.')
  const salt = crypto.getRandomValues(new Uint8Array(saltLength))
  const iv = crypto.getRandomValues(new Uint8Array(ivLength))
  const header = new Uint8Array(headerLength)
  header.set(magic)
  header.set(salt, magic.length)
  header.set(iv, magic.length + saltLength)
  const key = await derive(password, salt, 'encrypt')
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, data)
  const output = new Uint8Array(header.length + encrypted.byteLength)
  output.set(header)
  output.set(new Uint8Array(encrypted), header.length)
  return output.buffer
}

export async function decryptFile(data: ArrayBuffer, password: string) {
  const bytes = new Uint8Array(data)
  if (bytes.length < headerLength + tagLength || !magic.every((byte, index) => byte === bytes[index])) {
    throw new ToolError('Choose a .ckenc file created by Open Kit.', 'اختر ملف ‎.ckenc أنشأه Open Kit.')
  }
  if (!password || password.length > 1024) throw new ToolError('Enter the file passphrase.', 'أدخل عبارة مرور الملف.')
  const salt = bytes.slice(magic.length, magic.length + saltLength)
  const iv = bytes.slice(magic.length + saltLength, headerLength)
  const key = await derive(password, salt, 'decrypt')
  try {
    return await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: bytes.subarray(0, headerLength) }, key, bytes.subarray(headerLength))
  } catch { throw new ToolError('The passphrase is incorrect or the file was altered.', 'عبارة المرور خاطئة أو تم تعديل الملف.') }
}
