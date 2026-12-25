# Font Embedding

This folder is optional. Add Korean font files here when you want exports to
embed a specific font instead of relying on the local system fallback.

| File name | Used for |
| --- | --- |
| `NotoSansKR-Regular.otf` | PPTX/PDF regular text for `Noto Sans KR` |
| `NotoSansKR-Bold.otf` | PDF bold text for `Noto Sans KR` |
| `IBMPlexSansKR-Regular.otf` | PPTX/PDF regular text for `IBM Plex Sans KR` |
| `IBMPlexSansKR-Bold.otf` | PDF bold text for `IBM Plex Sans KR` |

Notes:

- PPTX export embeds supported fonts when the export option is enabled.
- PDF export uses the font files above when present. Otherwise it falls back to a
  Korean system font: `malgun.ttf` and `malgunbd.ttf` on Windows, AppleGothic on
  macOS, NanumGothic on Linux.
- If no Korean-capable font is available, PDF export rejects Korean text with a
  clear error instead of creating a broken PDF.
- Font files are not committed by default. Download OTF/TTF files from an
  appropriately licensed source and place them in this folder.
