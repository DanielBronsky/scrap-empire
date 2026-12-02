/** Project-relative path → URL served by Vite (dev: project root, prod: copied into dist). */
export function assetUrl(p: string): string {
  return import.meta.env.BASE_URL + p.split('/').map(encodeURIComponent).join('/');
}
