import { REQUEST_CONSTRAINTS } from "@edifice.io/alloregion-client-rest";
import { File, MulterOptions } from "@nest-lab/fastify-multer";
import { BadRequestException } from "@nestjs/common";
import { imageType } from "@app/common/image-type";
import { TicketPhoto } from "@app/ticketing/ticketing.client";

export const PHOTOS_FIELD = "photos";
export const PHOTO_TYPE_ERROR = "alloregion.request.photos.error.type";

const ACCEPTED_TYPES = new Set<string>(REQUEST_CONSTRAINTS.photoMimeTypes);
// category, title, description, location, structureId and uai.
const TEXT_FIELDS = 6;

// Limits are applied while parsing, so an oversized photo is rejected before being fully buffered.
export const PHOTO_UPLOAD_OPTIONS: MulterOptions = {
  limits: {
    fileSize: REQUEST_CONSTRAINTS.maxPhotoBytes,
    files: REQUEST_CONSTRAINTS.maxPhotos,
    fields: TEXT_FIELDS,
    parts: REQUEST_CONSTRAINTS.maxPhotos + TEXT_FIELDS,
  },
  fileFilter: (_request, file, callback) => {
    if (ACCEPTED_TYPES.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new BadRequestException(PHOTO_TYPE_ERROR), false);
  },
};

// The file filter only sees the type the browser declares: the content tells a real photo.
export const toTicketPhotos = (files: File[] = []): TicketPhoto[] =>
  files.flatMap(({ buffer, mimetype, originalname }) => {
    if (!buffer) return [];
    const type = imageType(buffer);
    if (!type || !ACCEPTED_TYPES.has(type)) {
      throw new BadRequestException(PHOTO_TYPE_ERROR);
    }
    return [{ buffer, mimetype, originalname }];
  });
