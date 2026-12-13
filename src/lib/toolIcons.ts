import type { ComponentType } from 'react';
import {
  IconAdjustmentsHorizontal,
  IconArrowsExchange,
  IconArrowsShuffle,
  IconArrowsSplit,
  IconBolt,
  IconBook2,
  IconBookmarkEdit,
  IconColumns2,
  IconCompass,
  IconContrast2,
  IconCrop,
  IconDownload,
  IconDroplet,
  IconEraser,
  IconEye,
  IconFileBroken,
  IconFileCertificate,
  IconFileCode2,
  IconFileDiff,
  IconFileExport,
  IconFileInfo,
  IconFileLock,
  IconFileOrientation,
  IconFilePencil,
  IconFilePlus,
  IconFileScissors,
  IconFileSettings,
  IconFileStack,
  IconFileText,
  IconFileTypeBmp,
  IconFileTypeDocx,
  IconFileTypeJpg,
  IconFileTypePdf,
  IconFileTypePng,
  IconFileTypePpt,
  IconFileTypeSvg,
  IconFileTypeTxt,
  IconFileTypeXls,
  IconFileTypeZip,
  IconFileTypography,
  IconFileVector,
  IconFileX,
  IconForms,
  IconGrid3x3,
  IconHash,
  IconJson,
  IconLayoutBoardSplit,
  IconLayoutCollage,
  IconLayoutGrid,
  IconLayoutNavbar,
  IconListNumbers,
  IconLock,
  IconLockOpen,
  IconMail,
  IconMarkdown,
  IconMaximize,
  IconPalette,
  IconPaperclip,
  IconPhoto,
  IconPhotoScan,
  IconRotateClockwise2,
  IconRubberStamp,
  IconRulerMeasure,
  IconScan,
  IconShieldCheck,
  IconShieldLock,
  IconShieldOff,
  IconSignature,
  IconStack2,
  IconTable,
  IconTag,
  IconTextColor,
  IconTextOutline,
  IconTool,
  type IconProps,
} from '@tabler/icons-react';
import type { PdfxToolDefinition, ToolCategoryId } from '../data/toolsCatalog';

export type TablerToolIcon = ComponentType<IconProps>;

const TOOL_ICON_MAP: Record<string, TablerToolIcon> = {
  // Organize & Manage
  'pdf-multi-tool': IconFileSettings,
  'merge-pdf': IconFileStack,
  'split-pdf': IconFileScissors,
  'extract-pages': IconFileExport,
  'organize-pdf': IconLayoutGrid,
  'delete-pages': IconFileX,
  'rotate-pdf': IconRotateClockwise2,
  'rotate-custom-degrees': IconCompass,
  'reverse-pages': IconArrowsExchange,
  'add-blank-page': IconFilePlus,
  'divide-pages': IconColumns2,
  'n-up-pdf': IconLayoutCollage,
  'combine-single-page': IconMaximize,
  'alternate-merge': IconArrowsShuffle,
  'ocr-pdf': IconScan,
  'add-attachments': IconPaperclip,
  'extract-attachments': IconDownload,
  'edit-attachments': IconFilePencil,
  'view-metadata': IconFileInfo,
  'edit-metadata': IconTag,
  'pdf-to-zip': IconFileTypeZip,
  'compare-pdfs': IconFileDiff,
  'posterize-pdf': IconLayoutBoardSplit,
  'grid-combine': IconGrid3x3,
  'pdf-booklet': IconBook2,
  'pdf-reader': IconEye,

  // Edit & Annotate
  'edit-pdf': IconFilePencil,
  'sign-pdf': IconSignature,
  'crop-pdf': IconCrop,
  'edit-bookmarks': IconBookmarkEdit,
  'table-of-contents': IconListNumbers,
  'page-numbers': IconHash,
  'add-watermark': IconDroplet,
  'header-footer': IconLayoutNavbar,
  'invert-colors': IconContrast2,
  'background-color': IconPalette,
  'change-text-color': IconTextColor,
  'add-stamps': IconRubberStamp,
  'remove-annotations': IconEraser,
  'form-filler': IconForms,
  'form-creator': IconAdjustmentsHorizontal,
  'remove-blank-pages': IconArrowsSplit,
  'deskew-pdf': IconFileOrientation,
  'ocg-manager': IconStack2,

  // Convert to PDF
  'image-to-pdf': IconPhoto,
  'jpg-to-pdf': IconFileTypeJpg,
  'png-to-pdf': IconFileTypePng,
  'webp-to-pdf': IconPhotoScan,
  'svg-to-pdf': IconFileTypeSvg,
  'bmp-to-pdf': IconFileTypeBmp,
  'heic-to-pdf': IconPhoto,
  'tiff-to-pdf': IconPhotoScan,
  'txt-to-pdf': IconFileTypeTxt,
  'json-to-pdf': IconJson,
  'psd-to-pdf': IconFileVector,
  'word-to-pdf': IconFileTypeDocx,
  'excel-to-pdf': IconFileTypeXls,
  'powerpoint-to-pdf': IconFileTypePpt,
  'xps-to-pdf': IconFileText,
  'rtf-to-pdf': IconFileTypography,
  'epub-to-pdf': IconBook2,
  'mobi-to-pdf': IconBook2,
  'markdown-to-pdf': IconMarkdown,
  'email-to-pdf': IconMail,
  'cbz-to-pdf': IconFileTypeZip,
  'djvu-to-pdf': IconFileCode2,

  // Convert from PDF
  'pdf-to-jpg': IconFileTypeJpg,
  'pdf-to-png': IconFileTypePng,
  'pdf-to-webp': IconPhoto,
  'pdf-to-bmp': IconFileTypeBmp,
  'pdf-to-tiff': IconPhotoScan,
  'pdf-to-greyscale': IconContrast2,
  'pdf-to-json': IconJson,
  'pdf-to-docx': IconFileTypeDocx,
  'pdf-to-pptx': IconFileTypePpt,
  'pdf-to-excel': IconFileTypeXls,
  'extract-images': IconPhotoScan,
  'pdf-to-pdfa': IconFileCertificate,
  'extract-tables': IconTable,

  // Optimize & Repair
  'compress-pdf': IconBolt,
  'fix-page-size': IconRulerMeasure,
  'page-dimensions': IconRulerMeasure,
  'linearize-pdf': IconFileTypePdf,
  'repair-pdf': IconFileBroken,
  'remove-restrictions': IconShieldOff,
  'rasterize-pdf': IconGrid3x3,
  'font-to-outline': IconTextOutline,

  // Secure PDF
  'encrypt-pdf': IconFileLock,
  'decrypt-pdf': IconLockOpen,
  'sanitize-pdf': IconShieldCheck,
  'flatten-pdf': IconStack2,
  'remove-metadata': IconEraser,
  'change-permissions': IconShieldLock,
};

export function getToolIcon(tool: PdfxToolDefinition): TablerToolIcon {
  return TOOL_ICON_MAP[tool.id] ?? IconFileText;
}

export function getCategoryIcon(category: ToolCategoryId): TablerToolIcon {
  switch (category) {
    case 'organize-manage':
      return IconLayoutGrid;
    case 'edit-annotate':
      return IconFilePencil;
    case 'convert-to-pdf':
      return IconFilePlus;
    case 'convert-from-pdf':
      return IconFileExport;
    case 'optimize-repair':
      return IconTool;
    case 'secure-pdf':
      return IconLock;
  }
}
