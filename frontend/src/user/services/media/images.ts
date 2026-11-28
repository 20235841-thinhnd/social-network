import { IMAGE_FORMATS, IMAGE_POLICY } from '../../constants/images';

export type ImageSelection =
  | { kind: 'empty' }
  | { kind: 'saved'; url: string }
  | { kind: 'local'; file: File; previewUrl: string }
  | { kind: 'removed' };

export class ImageSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageSelectionError';
  }
}

export function formatImageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateImageFile(file: File): void {
  if (!file.size) throw new ImageSelectionError('This file is empty. Please choose another image.');
  if (!IMAGE_POLICY.formats.some(format => format.mimeType === file.type.toLowerCase())) {
    throw new ImageSelectionError(`Choose a supported image: ${IMAGE_FORMATS}.`);
  }
  if (file.size > IMAGE_POLICY.maxSizeBytes) {
    throw new ImageSelectionError(
      `This image is too large. Choose an image no larger than ${formatImageSize(IMAGE_POLICY.maxSizeBytes)}.`
    );
  }
}

const interrupted = () =>
  new ImageSelectionError('Image selection was interrupted. Please try again.');

function readImageData(file: File, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(interrupted());
      return;
    }
    const reader = new FileReader();
    const cleanup = () => {
      reader.onload = null;
      reader.onerror = null;
      reader.onabort = null;
      signal?.removeEventListener('abort', abort);
    };
    const fail = (error: ImageSelectionError) => {
      cleanup();
      reject(error);
    };
    const abort = () => {
      cleanup();
      reader.abort();
      reject(interrupted());
    };
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string' || !result.startsWith('data:image/')) {
        fail(new ImageSelectionError('Could not read this image. Please choose it again.'));
        return;
      }
      cleanup();
      resolve(result);
    };
    reader.onerror = () =>
      fail(new ImageSelectionError('Could not read this image. Please choose it again.'));
    reader.onabort = () => fail(interrupted());
    signal?.addEventListener('abort', abort, { once: true });
    try {
      reader.readAsDataURL(file);
    } catch {
      fail(new ImageSelectionError('Could not read this image. Please choose it again.'));
    }
  });
}

function ensureImageOpens(previewUrl: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(interrupted());
      return;
    }
    const image = new Image();
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      signal?.removeEventListener('abort', abort);
    };
    const abort = () => {
      cleanup();
      image.src = '';
      reject(interrupted());
    };
    image.onload = () => {
      const valid = image.naturalWidth > 0 && image.naturalHeight > 0;
      cleanup();
      if (valid) resolve();
      else
        reject(
          new ImageSelectionError('This image cannot be opened. Please choose another image.')
        );
    };
    image.onerror = () => {
      cleanup();
      reject(new ImageSelectionError('This image cannot be opened. Please choose another image.'));
    };
    signal?.addEventListener('abort', abort, { once: true });
    image.src = previewUrl;
  });
}

export async function selectImageFile(file: File, signal?: AbortSignal): Promise<ImageSelection> {
  validateImageFile(file);
  const previewUrl = await readImageData(file, signal);
  await ensureImageOpens(previewUrl, signal);
  return { kind: 'local', file, previewUrl };
}

// Compatibility adapter for the existing mock/JSON API. Once the backend upload
// contract is agreed, replace the local-file branch with file upload and return
// the stored URL. The UI never submits a preview URL as an uploaded image.
export async function prepareImageValue(selection: ImageSelection): Promise<string | undefined> {
  switch (selection.kind) {
    case 'local':
      validateImageFile(selection.file);
      return readImageData(selection.file);
    case 'saved':
      return selection.url;
    case 'removed':
      // Current JSON adapters use an empty string to explicitly clear an image.
      return '';
    case 'empty':
      return undefined;
  }
}
