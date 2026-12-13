export type ToolCategoryId =
  | 'organize-manage'
  | 'edit-annotate'
  | 'convert-to-pdf'
  | 'convert-from-pdf'
  | 'optimize-repair'
  | 'secure-pdf';

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface PdfxToolDefinition {
  id: string;
  name: string;
  description: string;
  category: ToolCategoryId;
  runnerMode:
    | 'tab:organize'
    | 'tab:merge-split'
    | 'tab:images-to-pdf'
    | 'tab:optimize'
    | 'modal:reader'
    | 'modal:compare'
    | 'modal:custom-rotate'
    | 'modal:reverse'
    | 'modal:blank-page'
    | 'modal:divide'
    | 'modal:nup'
    | 'modal:single-page'
    | 'modal:posterize'
    | 'modal:grid-combine'
    | 'modal:booklet'
    | 'modal:attachments'
    | 'modal:sign-stamp'
    | 'modal:crop'
    | 'modal:header-footer'
    | 'modal:appearance'
    | 'modal:remove-annots'
    | 'modal:forms'
    | 'modal:remove-blanks'
    | 'modal:bookmarks'
    | 'modal:ocg'
    | 'modal:convert-to-pdf'
    | 'modal:convert-from-pdf'
    | 'modal:page-dimensions'
    | 'modal:fix-page-size'
    | 'modal:repair'
    | 'modal:secure'
    | 'modal:ocr-studio';
  presetArg?: string;
}

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    id: 'organize-manage',
    label: 'Organize & Manage',
    shortLabel: 'Organize',
    description: 'Restructure, split, impose, compare, inspect metadata, and package PDFs.',
  },
  {
    id: 'edit-annotate',
    label: 'Edit & Annotate',
    shortLabel: 'Edit',
    description: 'Sign, stamp, crop, number, fill or build forms, and clean document layers.',
  },
  {
    id: 'convert-to-pdf',
    label: 'Convert to PDF',
    shortLabel: 'To PDF',
    description: 'Turn images, text, code, markdown, emails, and archives into PDF.',
  },
  {
    id: 'convert-from-pdf',
    label: 'Convert from PDF',
    shortLabel: 'From PDF',
    description: 'Export pages to PNG, JPEG, WebP, BMP, TIFF, JSON, tables, or Word.',
  },
  {
    id: 'optimize-repair',
    label: 'Optimize & Repair',
    shortLabel: 'Optimize',
    description: 'Compress streams, standardize page geometry, repair, and rasterize.',
  },
  {
    id: 'secure-pdf',
    label: 'Secure PDF',
    shortLabel: 'Secure',
    description: 'Encrypt, flatten forms, strip metadata, and sanitize hidden scripts.',
  },
];

export const PDFX_TOOLS: PdfxToolDefinition[] = [
  // Organize & Manage
  {
    id: 'pdf-multi-tool',
    name: 'PDF Multi Tool',
    description: 'All-in-one PDF editor for merge, split, organize, delete, rotate, and extract',
    category: 'organize-manage',
    runnerMode: 'tab:organize',
  },
  {
    id: 'merge-pdf',
    name: 'Merge PDF',
    description: 'Combine multiple PDFs into one document',
    category: 'organize-manage',
    runnerMode: 'tab:merge-split',
  },
  {
    id: 'split-pdf',
    name: 'Split PDF',
    description: 'Separate specific pages or divide by page ranges',
    category: 'organize-manage',
    runnerMode: 'tab:merge-split',
  },
  {
    id: 'extract-pages',
    name: 'Extract Pages',
    description: 'Extract specific pages to a new file',
    category: 'organize-manage',
    runnerMode: 'tab:organize',
  },
  {
    id: 'organize-pdf',
    name: 'Organize PDF',
    description: 'Reorder, duplicate, and delete pages with drag-and-drop',
    category: 'organize-manage',
    runnerMode: 'tab:organize',
  },
  {
    id: 'delete-pages',
    name: 'Delete Pages',
    description: 'Remove unwanted pages from PDF files',
    category: 'organize-manage',
    runnerMode: 'tab:organize',
  },
  {
    id: 'rotate-pdf',
    name: 'Rotate PDF',
    description: 'Rotate pages by 90°, 180°, or 270°',
    category: 'organize-manage',
    runnerMode: 'tab:organize',
  },
  {
    id: 'rotate-custom-degrees',
    name: 'Rotate by Custom Degrees',
    description: 'Rotate pages by any angle for straightening scans',
    category: 'organize-manage',
    runnerMode: 'modal:custom-rotate',
  },
  {
    id: 'reverse-pages',
    name: 'Reverse Pages',
    description: 'Reverse the page order of a PDF',
    category: 'organize-manage',
    runnerMode: 'modal:reverse',
  },
  {
    id: 'add-blank-page',
    name: 'Add Blank Page',
    description: 'Insert blank pages at any position',
    category: 'organize-manage',
    runnerMode: 'modal:blank-page',
  },
  {
    id: 'divide-pages',
    name: 'Divide Pages',
    description: 'Split pages horizontally or vertically',
    category: 'organize-manage',
    runnerMode: 'modal:divide',
  },
  {
    id: 'n-up-pdf',
    name: 'N-up PDF',
    description: 'Combine multiple pages on a single sheet (2-up, 4-up, etc.)',
    category: 'organize-manage',
    runnerMode: 'modal:nup',
  },
  {
    id: 'combine-single-page',
    name: 'Combine to Single Page',
    description: 'Stitch all pages into one continuous page',
    category: 'organize-manage',
    runnerMode: 'modal:single-page',
  },
  {
    id: 'alternate-merge',
    name: 'Alternate Merge',
    description: 'Interleave pages from multiple PDFs',
    category: 'organize-manage',
    runnerMode: 'tab:merge-split',
  },
  {
    id: 'ocr-pdf',
    name: 'OCR PDF',
    description: 'Hybrid local text + Tesseract OCR, Draw-a-Table, region exclusion, and Markdown export',
    category: 'organize-manage',
    runnerMode: 'modal:ocr-studio',
    presetArg: 'pdf',
  },
  {
    id: 'add-attachments',
    name: 'Add Attachments',
    description: 'Embed files into PDF documents',
    category: 'organize-manage',
    runnerMode: 'modal:attachments',
    presetArg: 'add',
  },
  {
    id: 'extract-attachments',
    name: 'Extract Attachments',
    description: 'Download embedded files from PDFs',
    category: 'organize-manage',
    runnerMode: 'modal:attachments',
    presetArg: 'extract',
  },
  {
    id: 'edit-attachments',
    name: 'Edit Attachments',
    description: 'View, rename, or remove embedded files',
    category: 'organize-manage',
    runnerMode: 'modal:attachments',
    presetArg: 'edit',
  },
  {
    id: 'view-metadata',
    name: 'View Metadata',
    description: 'View PDF properties, author, dates, and keywords',
    category: 'organize-manage',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'edit-metadata',
    name: 'Edit Metadata',
    description: 'Modify PDF title, author, subject, and keywords',
    category: 'organize-manage',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'pdf-to-zip',
    name: 'PDF to ZIP',
    description: 'Package multiple PDFs into a ZIP archive',
    category: 'organize-manage',
    runnerMode: 'modal:attachments',
    presetArg: 'zip',
  },
  {
    id: 'compare-pdfs',
    name: 'Compare PDFs',
    description: 'Compare two PDFs side-by-side with difference highlighting',
    category: 'organize-manage',
    runnerMode: 'modal:compare',
  },
  {
    id: 'posterize-pdf',
    name: 'Posterize PDF',
    description: 'Split large pages into multiple printable sheets',
    category: 'organize-manage',
    runnerMode: 'modal:posterize',
  },
  {
    id: 'grid-combine',
    name: 'Grid Combine',
    description: 'Combine multiple PDFs into a grid layout with custom spacing',
    category: 'organize-manage',
    runnerMode: 'modal:grid-combine',
  },
  {
    id: 'pdf-booklet',
    name: 'PDF Booklet',
    description: 'Arrange pages for booklet printing (saddle stitch)',
    category: 'organize-manage',
    runnerMode: 'modal:booklet',
  },
  {
    id: 'pdf-reader',
    name: 'PDF Reader',
    description: 'Read and view PDF documents in a clean interface',
    category: 'organize-manage',
    runnerMode: 'modal:reader',
  },

  // Edit & Annotate
  {
    id: 'edit-pdf',
    name: 'Edit PDF',
    description: 'Add text, images, annotations, highlights, and shapes',
    category: 'edit-annotate',
    runnerMode: 'modal:sign-stamp',
    presetArg: 'text',
  },
  {
    id: 'sign-pdf',
    name: 'Sign PDF',
    description: 'Draw, type, upload, or scan a photo of your handwritten signature',
    category: 'edit-annotate',
    runnerMode: 'modal:sign-stamp',
    presetArg: 'sign',
  },
  {
    id: 'crop-pdf',
    name: 'Crop PDF',
    description: 'Trim margins and remove unwanted areas',
    category: 'edit-annotate',
    runnerMode: 'modal:crop',
  },
  {
    id: 'edit-bookmarks',
    name: 'Edit Bookmarks',
    description: 'Add, edit, and manage PDF navigation bookmarks',
    category: 'edit-annotate',
    runnerMode: 'modal:bookmarks',
  },
  {
    id: 'table-of-contents',
    name: 'Table of Contents',
    description: 'Generate clickable table of contents from bookmarks',
    category: 'edit-annotate',
    runnerMode: 'modal:bookmarks',
    presetArg: 'toc',
  },
  {
    id: 'page-numbers',
    name: 'Page Numbers',
    description: 'Add customizable page numbering',
    category: 'edit-annotate',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'add-watermark',
    name: 'Add Watermark',
    description: 'Apply text or image watermarks',
    category: 'edit-annotate',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'header-footer',
    name: 'Header & Footer',
    description: 'Add headers and footers with page numbers and dates',
    category: 'edit-annotate',
    runnerMode: 'modal:header-footer',
  },
  {
    id: 'invert-colors',
    name: 'Invert Colors',
    description: 'Create dark mode versions of documents',
    category: 'edit-annotate',
    runnerMode: 'modal:appearance',
    presetArg: 'invert',
  },
  {
    id: 'background-color',
    name: 'Background Color',
    description: 'Change or add page background colors',
    category: 'edit-annotate',
    runnerMode: 'modal:appearance',
    presetArg: 'background',
  },
  {
    id: 'change-text-color',
    name: 'Change Text Color',
    description: 'Modify the color tint of document text and ink',
    category: 'edit-annotate',
    runnerMode: 'modal:appearance',
    presetArg: 'tint',
  },
  {
    id: 'add-stamps',
    name: 'Add Stamps',
    description: 'Apply preset or custom stamps (Approved, Rejected, etc.)',
    category: 'edit-annotate',
    runnerMode: 'modal:sign-stamp',
    presetArg: 'stamp',
  },
  {
    id: 'remove-annotations',
    name: 'Remove Annotations',
    description: 'Strip comments, highlights, and markup',
    category: 'edit-annotate',
    runnerMode: 'modal:remove-annots',
  },
  {
    id: 'form-filler',
    name: 'Form Filler',
    description: 'Complete interactive PDF forms',
    category: 'edit-annotate',
    runnerMode: 'modal:forms',
    presetArg: 'fill',
  },
  {
    id: 'form-creator',
    name: 'Form Creator',
    description: 'Add text fields, checkboxes, and dropdowns to create forms',
    category: 'edit-annotate',
    runnerMode: 'modal:forms',
    presetArg: 'create',
  },
  {
    id: 'remove-blank-pages',
    name: 'Remove Blank Pages',
    description: 'Auto-detect and remove empty pages',
    category: 'edit-annotate',
    runnerMode: 'modal:remove-blanks',
  },
  {
    id: 'deskew-pdf',
    name: 'Deskew PDF',
    description: 'Straighten skewed scanned pages with sub-degree precision',
    category: 'edit-annotate',
    runnerMode: 'modal:custom-rotate',
  },
  {
    id: 'ocg-manager',
    name: 'OCG Manager',
    description: 'Manage Optional Content Groups (layers) in PDFs',
    category: 'edit-annotate',
    runnerMode: 'modal:ocg',
  },

  // Convert to PDF
  {
    id: 'image-to-pdf',
    name: 'Image to PDF',
    description: 'Convert any image format to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'tab:images-to-pdf',
  },
  {
    id: 'jpg-to-pdf',
    name: 'JPG to PDF',
    description: 'Convert JPEG images to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'tab:images-to-pdf',
  },
  {
    id: 'png-to-pdf',
    name: 'PNG to PDF',
    description: 'Convert PNG images with transparency support',
    category: 'convert-to-pdf',
    runnerMode: 'tab:images-to-pdf',
  },
  {
    id: 'webp-to-pdf',
    name: 'WebP to PDF',
    description: 'Convert modern WebP images to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'tab:images-to-pdf',
  },
  {
    id: 'svg-to-pdf',
    name: 'SVG to PDF',
    description: 'Convert vector graphics to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'svg',
  },
  {
    id: 'bmp-to-pdf',
    name: 'BMP to PDF',
    description: 'Convert bitmap images to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'bmp',
  },
  {
    id: 'heic-to-pdf',
    name: 'HEIC to PDF',
    description: 'Convert Apple HEIC photos to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'heic',
  },
  {
    id: 'tiff-to-pdf',
    name: 'TIFF to PDF',
    description: 'Convert TIFF images to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'tiff',
  },
  {
    id: 'txt-to-pdf',
    name: 'TXT to PDF',
    description: 'Convert plain text files to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'txt',
  },
  {
    id: 'json-to-pdf',
    name: 'JSON to PDF',
    description: 'Convert JSON data with syntax highlighting',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'json',
  },
  {
    id: 'psd-to-pdf',
    name: 'PSD to PDF',
    description: 'Convert Photoshop PSD preview or composite layers to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'psd',
  },
  {
    id: 'word-to-pdf',
    name: 'Word to PDF',
    description: 'Convert Microsoft Word (.docx) documents to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'docx',
  },
  {
    id: 'excel-to-pdf',
    name: 'Excel to PDF',
    description: 'Convert Excel spreadsheets (.xlsx / .csv) to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'xlsx',
  },
  {
    id: 'powerpoint-to-pdf',
    name: 'PowerPoint to PDF',
    description: 'Convert PowerPoint (.pptx) slides to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'pptx',
  },
  {
    id: 'xps-to-pdf',
    name: 'XPS to PDF',
    description: 'Convert XPS documents to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'xps',
  },
  {
    id: 'rtf-to-pdf',
    name: 'RTF to PDF',
    description: 'Convert Rich Text Format files to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'rtf',
  },
  {
    id: 'epub-to-pdf',
    name: 'EPUB to PDF',
    description: 'Convert EPUB ebooks to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'epub',
  },
  {
    id: 'mobi-to-pdf',
    name: 'MOBI to PDF',
    description: 'Convert MOBI ebooks to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'mobi',
  },
  {
    id: 'markdown-to-pdf',
    name: 'Markdown to PDF',
    description: 'Convert Markdown files to PDF with styling',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'markdown',
  },
  {
    id: 'markdown-to-excel',
    name: 'Markdown to Excel',
    description: 'Parse GFM Markdown tables into multi-sheet .xlsx Excel workbooks',
    category: 'convert-to-pdf',
    runnerMode: 'modal:ocr-studio',
    presetArg: 'md2xlsx',
  },
  {
    id: 'email-to-pdf',
    name: 'Email to PDF',
    description: 'Convert email files (EML) to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'eml',
  },
  {
    id: 'cbz-to-pdf',
    name: 'CBZ to PDF',
    description: 'Convert comic book archives (.cbz) to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'cbz',
  },
  {
    id: 'djvu-to-pdf',
    name: 'DjVu to PDF',
    description: 'Extract DjVu text/metadata layers to PDF',
    category: 'convert-to-pdf',
    runnerMode: 'modal:convert-to-pdf',
    presetArg: 'djvu',
  },

  // Convert from PDF
  {
    id: 'pdf-to-jpg',
    name: 'PDF to JPG',
    description: 'Extract pages as JPEG images',
    category: 'convert-from-pdf',
    runnerMode: 'tab:organize',
  },
  {
    id: 'pdf-to-png',
    name: 'PDF to PNG',
    description: 'Export pages as PNG with transparency',
    category: 'convert-from-pdf',
    runnerMode: 'tab:organize',
  },
  {
    id: 'pdf-to-webp',
    name: 'PDF to WebP',
    description: 'Convert to modern WebP format',
    category: 'convert-from-pdf',
    runnerMode: 'tab:organize',
  },
  {
    id: 'pdf-to-bmp',
    name: 'PDF to BMP',
    description: 'Export as bitmap (.bmp) images',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'bmp',
  },
  {
    id: 'pdf-to-tiff',
    name: 'PDF to TIFF',
    description: 'Convert to high-quality TIFF images',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'tiff',
  },
  {
    id: 'pdf-to-greyscale',
    name: 'PDF to Greyscale',
    description: 'Convert colorful PDFs to black and white',
    category: 'convert-from-pdf',
    runnerMode: 'modal:appearance',
    presetArg: 'greyscale',
  },
  {
    id: 'pdf-to-json',
    name: 'PDF to JSON',
    description: 'Extract text and metadata as JSON',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'json',
  },
  {
    id: 'pdf-to-docx',
    name: 'PDF to DOCX',
    description: 'Convert PDF text into an editable Word (.docx) document',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'docx',
  },
  {
    id: 'pdf-to-pptx',
    name: 'PDF to PowerPoint',
    description: 'Convert PDF pages into editable PowerPoint (.pptx) slides',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'pptx',
  },
  {
    id: 'pdf-to-excel',
    name: 'PDF to Excel',
    description: 'Extract tables to spreadsheet (.csv / .xlsx) format',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'tables',
  },
  {
    id: 'extract-images',
    name: 'Extract Images',
    description: 'Export high-resolution raster snapshots from PDF pages',
    category: 'convert-from-pdf',
    runnerMode: 'tab:organize',
  },
  {
    id: 'pdf-to-pdfa',
    name: 'PDF to PDF/A',
    description: 'Normalize PDF structure and metadata for archival compliance',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'pdfa',
  },
  {
    id: 'extract-tables',
    name: 'Extract Tables',
    description: 'Extract tables from PDF as structured JSON or CSV',
    category: 'convert-from-pdf',
    runnerMode: 'modal:convert-from-pdf',
    presetArg: 'tables',
  },
  {
    id: 'pdf-to-markdown',
    name: 'PDF to Markdown',
    description: 'Convert text or scanned PDFs to Markdown with hybrid OCR and Draw-a-Table',
    category: 'convert-from-pdf',
    runnerMode: 'modal:ocr-studio',
    presetArg: 'pdf',
  },
  {
    id: 'image-to-markdown',
    name: 'Image to Markdown',
    description: 'Recognize PNG/JPEG screenshots into clean Markdown with local OCR',
    category: 'convert-from-pdf',
    runnerMode: 'modal:ocr-studio',
    presetArg: 'image',
  },

  // Optimize & Repair
  {
    id: 'compress-pdf',
    name: 'Compress PDF',
    description: 'Reduce file size while maintaining quality',
    category: 'optimize-repair',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'fix-page-size',
    name: 'Fix Page Size',
    description: 'Standardize page dimensions (A4, Letter, Legal)',
    category: 'optimize-repair',
    runnerMode: 'modal:fix-page-size',
  },
  {
    id: 'page-dimensions',
    name: 'Page Dimensions',
    description: 'Analyze and view page sizes in pt, mm, and inches',
    category: 'optimize-repair',
    runnerMode: 'modal:page-dimensions',
  },
  {
    id: 'linearize-pdf',
    name: 'Linearize PDF',
    description: 'Rebuild object streams for fast streaming and viewing',
    category: 'optimize-repair',
    runnerMode: 'modal:repair',
    presetArg: 'linearize',
  },
  {
    id: 'repair-pdf',
    name: 'Repair PDF',
    description: 'Rebuild xref tables and recover structurally damaged PDFs',
    category: 'optimize-repair',
    runnerMode: 'modal:repair',
    presetArg: 'repair',
  },
  {
    id: 'remove-restrictions',
    name: 'Remove Restrictions',
    description: 'Clear restrictive permission dictionaries on unlocked PDFs',
    category: 'optimize-repair',
    runnerMode: 'modal:repair',
    presetArg: 'unrestrict',
  },
  {
    id: 'rasterize-pdf',
    name: 'Rasterize PDF',
    description: 'Convert vector elements to images for compatibility',
    category: 'optimize-repair',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'font-to-outline',
    name: 'Font to Outline',
    description: 'Convert text fonts to embedded rasterized outlines',
    category: 'optimize-repair',
    runnerMode: 'tab:optimize',
  },

  // Secure PDF
  {
    id: 'encrypt-pdf',
    name: 'Encrypt PDF',
    description: 'Lock PDF inside an offline AES-256-GCM password vault',
    category: 'secure-pdf',
    runnerMode: 'modal:secure',
    presetArg: 'encrypt',
  },
  {
    id: 'decrypt-pdf',
    name: 'Decrypt PDF',
    description: 'Unlock an AES-256 PDFX vault or inspect unprotected PDF',
    category: 'secure-pdf',
    runnerMode: 'modal:secure',
    presetArg: 'decrypt',
  },
  {
    id: 'sanitize-pdf',
    name: 'Sanitize PDF',
    description: 'Remove metadata, scripts, annotations, and hidden actions',
    category: 'secure-pdf',
    runnerMode: 'modal:secure',
    presetArg: 'sanitize',
  },
  {
    id: 'flatten-pdf',
    name: 'Flatten PDF',
    description: 'Merge annotations and form fields into static page content',
    category: 'secure-pdf',
    runnerMode: 'modal:secure',
    presetArg: 'flatten',
  },
  {
    id: 'remove-metadata',
    name: 'Remove Metadata',
    description: 'Strip author, dates, and other metadata',
    category: 'secure-pdf',
    runnerMode: 'tab:optimize',
  },
  {
    id: 'change-permissions',
    name: 'Change Permissions',
    description: 'Audit or flatten document action/permission flags',
    category: 'secure-pdf',
    runnerMode: 'modal:secure',
    presetArg: 'sanitize',
  },
];
