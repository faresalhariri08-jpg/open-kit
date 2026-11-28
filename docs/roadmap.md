# Expansion roadmap

Only working tools have routes and directory entries. This backlog tracks the remaining brief by implementation dependency.

| Category | Deferred utilities | Dependency and acceptance criteria |
| --- | --- | --- |
| PDF | Rotate, watermark, compress, convert, redact | Use page transforms for rotation and watermarks. Compression and conversion need worker-based rendering/encoding, fidelity tests and memory limits. Redaction requires irreversible removal of underlying content, annotations and metadata, with text and object extraction checks. |
| Images | Crop, dedicated format converter, background removal | Crop and conversion can reuse the canvas pipeline. Background removal needs a license-reviewed on-device segmentation model, lazy weight delivery and mobile benchmarks. The launch compressor already supports WebP and JPEG output. |
| Video & audio | Full format conversion, video trimming, compression, audio extraction, GIFs | Investigate WebCodecs with container parsing/muxing and a compatible WASM fallback. Verify codec support and memory on low-end devices before exposing formats. |
| Privacy | Password strength, metadata inspection and additional file types | Use a local strength-estimation library and format-aware metadata parsers, with removal verified by reinspection. |
| Developer | Regex tester, UUID generator, minifiers, Unix timestamps | Use a timeout-scoped Worker for untrusted regex, Web Crypto for UUIDs, local parsers for minification, and explicit timestamp units. |
| Networking | Public IP information, DNS lookup, URL analyzer | IP and DNS lookup require an explicitly disclosed external endpoint. URL structure analysis can remain local. |
| Text | Duplicate removal, comparison, formatting | Use Unicode-aware matching and a bounded diff algorithm. |
| Business | Quotations, VAT and profit calculators, CV builder | Reuse print templates and money logic. Keep rates user-configurable and avoid jurisdiction-specific claims without verified rules. |
| Education | Flashcards, scientific calculator, equation solver | Add local flashcard persistence with explicit export and deletion. Use a mathematical expression parser with bounded computation. |
| Design | Standalone color picker, gradients, SVG editing, favicons | Reuse the palette color control, add sandboxed SVG handling and generate icons locally. |
| General | Barcodes, date, age and time zones | Use a local barcode encoder with checksum validation and IANA timezone-aware date calculations. |

Prioritize low-dependency tools first, then benchmark CPU-heavy engines and review any service that could receive network identifiers or user inputs. Keep third-party services optional and explicitly disclosed.
