import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isPhotoName, readPhoto, removePhotos, restorePhoto, writePhoto } from "@/lib/photos.server";

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "dish-"));
  process.env.DATA_DIR = dir;
});
afterAll(async () => {
  delete process.env.DATA_DIR;
  await rm(dir, { recursive: true, force: true });
});

describe("eigen foto's", () => {
  it("bewaart, leest en wist een foto", async () => {
    const name = await writePhoto(`data:image/jpeg;base64,${Buffer.from("foto").toString("base64")}`);
    expect(isPhotoName(name)).toBe(true);
    expect((await readPhoto(name))?.toString()).toBe("foto");
    await removePhotos([name]);
    expect(await readPhoto(name)).toBeNull();
    expect(await restorePhoto(name)).toBe(true);
    expect((await readPhoto(name))?.toString()).toBe("foto");
  });
  it("weigert andere paden", async () => {
    expect(isPhotoName("../recipes.json")).toBe(false);
    expect(await readPhoto("../recipes.json")).toBeNull();
  });
});
