// Frontend defaults until the team agrees on the backend upload policy.
export const IMAGE_POLICY = {
  maxSizeBytes: 5 * 1024 * 1024,
  formats: [
    { label: 'JPG', mimeType: 'image/jpeg' },
    { label: 'PNG', mimeType: 'image/png' },
    { label: 'WebP', mimeType: 'image/webp' },
    { label: 'GIF', mimeType: 'image/gif' },
  ],
} as const;

export const IMAGE_ACCEPT = IMAGE_POLICY.formats.map(format => format.mimeType).join(',');
export const IMAGE_FORMATS = IMAGE_POLICY.formats.map(format => format.label).join(', ');
export const IMAGE_REQUIREMENTS = `${IMAGE_FORMATS}. Max ${IMAGE_POLICY.maxSizeBytes / (1024 * 1024)} MB per image.`;
