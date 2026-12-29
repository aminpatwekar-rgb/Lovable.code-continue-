import { describe, expect, it, vi } from "vitest";
import { compressImage, fitWithin } from "./image-compression";

const make = (name: string, type: string, size = 1000) =>
  new File([new Uint8Array(size)], name, { type });
const jpeg = (size: number) => async () => new Blob([new Uint8Array(size)], { type: "image/jpeg" });

describe("compressImage", () => {
  it("skips files that are not JPEG, PNG or WebP", async () => {
    const encode = vi.fn(jpeg(1));
    for (const type of ["application/pdf", "text/plain", "application/zip", "image/gif", "image/heic", ""]) {
      const file = make("f", type);
      expect(await compressImage(file, encode)).toBe(file);
    }
    expect(encode).not.toHaveBeenCalled();
  });

  it("never upscales and keeps the aspect ratio", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
  });

  it("keeps the original when the result is not smaller or compression fails", async () => {
    const file = make("page.png", "image/png");
    expect(await compressImage(file, jpeg(1000))).toBe(file);
    expect(await compressImage(file, jpeg(2000))).toBe(file);
    expect(await compressImage(file, async () => null)).toBe(file);
    expect(await compressImage(file, async () => Promise.reject(new Error("decode")))).toBe(file);
  });

  it("uses the extension only when the MIME type is empty", async () => {
    expect((await compressImage(make("a.JPG", ""), jpeg(200))).type).toBe("image/jpeg");
    const pdf = make("scan.jpg", "application/pdf");
    expect(await compressImage(pdf, jpeg(200))).toBe(pdf);
  });

  it("does not decode files over the raw size cap", async () => {
    const encode = vi.fn(jpeg(1));
    const file = make("huge.jpg", "image/jpeg");
    Object.defineProperty(file, "size", { value: 101 * 1024 * 1024 });
    expect(await compressImage(file, encode)).toBe(file);
    expect(encode).not.toHaveBeenCalled();
  });

  it("returns a JPEG with matching name, type and size", async () => {
    const out = await compressImage(make("IMG.one.PNG", "image/png"), jpeg(200));
    expect([out.name, out.type, out.size]).toEqual(["IMG.one.jpg", "image/jpeg", 200]);
  });
});
