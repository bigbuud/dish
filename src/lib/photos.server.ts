// Alleen op de server. Eigen foto's staan als losse bestanden in DATA_DIR/photos, zodat recipes.json klein blijft.
import { promises as fs } from "node:fs";
import path from "node:path";

const dir = () => path.join(process.env.DATA_DIR || path.resolve("data"), "photos");

/** Alleen namen die we zelf maakten: zo kan niemand een ander bestand opvragen of wissen. */
export const isPhotoName = (name: string) => /^[0-9a-f-]{36}\.jpg$/.test(name);

export async function writePhoto(dataUrl: string): Promise<string> {
  const name = `${crypto.randomUUID()}.jpg`;
  await fs.mkdir(dir(), { recursive: true });
  await fs.writeFile(path.join(dir(), name), Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64"));
  return name;
}

export async function readPhoto(name: string): Promise<Buffer | null> {
  if (!isPhotoName(name)) return null;
  return fs.readFile(path.join(dir(), name)).catch(() => null);
}

export async function removePhotos(names: string[]): Promise<void> {
  await Promise.all(names.filter(isPhotoName).map((n) => fs.rm(path.join(dir(), n), { force: true })));
}
