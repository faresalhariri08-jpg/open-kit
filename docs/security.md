# Security and limits

## Data flow

The site uses local browser APIs and bundled dependencies. It contains no file upload API, analytics SDK, account, database or server-side processor. Persisted application data includes preferences, tool ID lists, and drafts users explicitly save on this device. Saved drafts may contain user-entered text and can be cleared from each supported tool. External payment, contact, affiliate, and sponsor actions require a click. A host can still log requests for pages and assets.

The HTML and Cloudflare Pages headers restrict requests, workers and scripts to this origin. The policy also blocks form submissions and active object embeds. WebAssembly compilation is enabled for the local engines. React renders user text as text. Image inputs are restricted to supported raster formats and output downloads use Blob URLs. Serve over HTTPS and review dependencies before public release.

## File encryption format

`CKENC001` contains an eight-byte format marker, 16 random salt bytes, a 12-byte random IV, and AES-256-GCM ciphertext with a 16-byte authentication tag. A 600,000-iteration PBKDF2-HMAC-SHA-256 derivation uses the UTF-8 passphrase and per-file salt. The header is authenticated as additional data. All cryptographic operations use Web Crypto. The output filename uses the original filename with a new extension, so rename it if the name is sensitive. File length is visible. Retain the original until you verify the decrypted copy and store the passphrase separately.

## Browser and input limits

| Area | Limits and behavior |
| --- | --- |
| PDF | Up to 20 files and 64 MiB total, unencrypted documents, up to 3,000 input/output pages as checked by the processor. Page copying may omit document-level bookmarks and forms. |
| Images | JPEG, PNG and WebP, 24 MiB input, up to 8,192 px per side and 32 megapixels. Canvas creates a raster output, may flatten animation, and removes original embedded metadata. JPEG flattens transparency to white. |
| Audio | Browser-supported formats, 16 MiB input, 15 minutes maximum and mono/stereo. WAV output is capped at 64 MiB. Decoding occurs before duration and geometry limits can be verified. |
| Hashing and encryption | 100 MiB hash input and 32 MiB encryption input. Hashing uses SHA-2. Browser support and available memory may impose a lower limit. |
| QR code | 1,200 UTF-8 bytes, downloadable PNG. |
| Text | Up to 250,000 input characters. JSON formatting also limits nesting and output size. Character count uses Unicode code points. |
| Invoice | Up to 20 line items. Print export depends on the browser print dialog. |
| Storage and timer | Preferences are device-local. Countdown state is page-local and accounts for background-tab throttling while the page remains open. |

Expanded file forms accept up to 96 MiB per field and 40 files. Individual tools can impose tighter limits. Video and audio transcoding accept up to 48 MiB combined, 90 seconds per file, and video up to 1920 × 1080. Heavy media processing runs in a Worker. OCR and PDF rendering use separate engine workers, and OCR models are served locally. The PDF rendering helpers accept up to 100 pages, and image-only PDF export accepts up to 20 pages. Reviewed redaction rectangles replace pixels in a newly created PDF after rasterization. Original layers, attachments, fields and text are omitted. Review the result before sharing.

FFmpeg assets are from the pinned [FFmpeg.wasm core](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.12.10) and are distributed under its GPL terms. The [upstream core source and build instructions](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.12.10/build) describe the included codecs. The bundled font used for video overlays includes its license notice. Static reference data uses the [IANA service and port registry](https://www.iana.org/assignments/service-names-port-numbers/service-names-port-numbers.xhtml), [CIAAW abridged atomic weights](https://www.ciaaw.org/abridged-atomic-weights.htm), and [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF).

References: [Web Crypto AES-GCM parameters](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams) and [Web Crypto SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto).
