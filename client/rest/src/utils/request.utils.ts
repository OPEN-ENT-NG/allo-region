// Shared by the backend validation and the frontend form so both sides enforce the same limits.
// The description length and the photo types are those of the Region's API.
// The location the user gives follows their school's name within the Region's 128 characters.
export const REQUEST_CONSTRAINTS = {
  titleMaxLength: 80,
  descriptionMaxLength: 255,
  locationMaxLength: 50,
  maxPhotos: 3,
  maxPhotoBytes: 2 * 1024 * 1024,
  photoMimeTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export const REQUEST_CATEGORIES = [
  "catering",
  "boarding",
  "heating",
  "sanitary",
  "lighting-electricity",
  "outdoor-areas",
  "living-environment",
  "furniture",
  "digital",
] as const;

export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];
