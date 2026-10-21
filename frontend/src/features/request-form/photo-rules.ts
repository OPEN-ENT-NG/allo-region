import { REQUEST_CONSTRAINTS } from "@edifice.io/alloregion-client-rest";

const ACCEPTED_TYPES = new Set<string>(REQUEST_CONSTRAINTS.photoMimeTypes);

export const PHOTO_LIMITS = {
  max: REQUEST_CONSTRAINTS.maxPhotos,
  size: REQUEST_CONSTRAINTS.maxPhotoBytes / (1024 * 1024),
};

export const validatePhotos = (photos: File[]): true | string => {
  if (photos.length > REQUEST_CONSTRAINTS.maxPhotos) {
    return "alloregion.request.photos.error.count";
  }
  if (photos.some(({ type }) => !ACCEPTED_TYPES.has(type))) {
    return "alloregion.request.photos.error.type";
  }
  if (photos.some(({ size }) => size > REQUEST_CONSTRAINTS.maxPhotoBytes)) {
    return "alloregion.request.photos.error.size";
  }
  return true;
};
