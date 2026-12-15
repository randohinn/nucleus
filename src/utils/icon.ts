const sharp: typeof import('sharp').default = require('sharp');

const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256];
const ICO_HEADER_SIZE = 6;
const ICO_DIRECTORY_ENTRY_SIZE = 16;

/**
 * Build an ICO container with PNG images at the same sizes as the old converter.
 * PNG-compressed icon entries are supported by Windows Vista and later, including
 * the 256px entry used by Electron installers.
 */
export const convertPngToIco = async (input: Buffer) => {
  const images = await Promise.all(ICON_SIZES.map(size => sharp(input)
    .resize(size, size, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()));

  const imageDataSize = images.reduce((total, image) => total + image.length, 0);
  const output = Buffer.alloc(
    ICO_HEADER_SIZE + (ICO_DIRECTORY_ENTRY_SIZE * images.length) + imageDataSize,
  );

  output.writeUInt16LE(0, 0);
  output.writeUInt16LE(1, 2);
  output.writeUInt16LE(images.length, 4);

  let imageOffset = ICO_HEADER_SIZE + (ICO_DIRECTORY_ENTRY_SIZE * images.length);
  images.forEach((image, index) => {
    const size = ICON_SIZES[index];
    const entryOffset = ICO_HEADER_SIZE + (index * ICO_DIRECTORY_ENTRY_SIZE);
    output.writeUInt8(size === 256 ? 0 : size, entryOffset);
    output.writeUInt8(size === 256 ? 0 : size, entryOffset + 1);
    output.writeUInt8(0, entryOffset + 2);
    output.writeUInt8(0, entryOffset + 3);
    output.writeUInt16LE(1, entryOffset + 4);
    output.writeUInt16LE(32, entryOffset + 6);
    output.writeUInt32LE(image.length, entryOffset + 8);
    output.writeUInt32LE(imageOffset, entryOffset + 12);
    image.copy(output, imageOffset);
    imageOffset += image.length;
  });

  return output;
};
