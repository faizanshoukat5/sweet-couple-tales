/** Finding every file a person stored, so deleting an account leaves none behind. Pure, so it can be tested on its own. */

/** where your own files live: a folder named after your user id in each of these */
export const OWN_BUCKETS = ['memory-photos', 'album-photos', 'chat_attachments'] as const;

export interface Entry { name: string; id: string | null }
export type ListPage = (folder: string, offset: number, limit: number) => Promise<Entry[]>;

/** every file under `folder`, folders inside folders included (storage lists one level at a time, a page at a time) */
export async function listAllFiles(list: ListPage, folder: string, pageSize = 100): Promise<string[]> {
  const files: string[] = [];
  const folders = [folder];
  while (folders.length) {
    const at = folders.shift()!;
    for (let offset = 0; ; offset += pageSize) {
      const page = await list(at, offset, pageSize);
      for (const entry of page) (entry.id === null ? folders : files).push(`${at}/${entry.name}`);
      if (page.length < pageSize) break;
    }
  }
  return files;
}

export function inGroups<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}
