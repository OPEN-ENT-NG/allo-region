import { REQUEST_CONSTRAINTS } from "@edifice.io/alloregion-client-rest";
import { validatePhotos } from "./photo-rules";

const photo = (type = "image/jpeg", size = 16) =>
  new File([new Uint8Array(size)], "photo", { type });

describe("validatePhotos", () => {
  it("accepts three photos", () => {
    expect(validatePhotos([photo(), photo(), photo()])).toBe(true);
  });

  it.each(["image/jpeg", "image/png", "image/webp"])(
    "accepts a %s photo",
    (type) => {
      expect(validatePhotos([photo(type)])).toBe(true);
    },
  );

  it("refuses a fourth photo", () => {
    expect(validatePhotos(Array.from({ length: 4 }, () => photo()))).toBe(
      "alloregion.request.photos.error.count",
    );
  });

  it.each(["application/pdf", "image/heic"])("refuses a %s file", (type) => {
    expect(validatePhotos([photo(type)])).toBe(
      "alloregion.request.photos.error.type",
    );
  });

  it("refuses a photo above 2 MB", () => {
    expect(
      validatePhotos([
        photo("image/jpeg", REQUEST_CONSTRAINTS.maxPhotoBytes + 1),
      ]),
    ).toBe("alloregion.request.photos.error.size");
  });
});
