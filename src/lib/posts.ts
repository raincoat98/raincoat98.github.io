import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"docs">;

export const POSTS_PER_PAGE = 12;

export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection("docs");

  return posts
    .filter((post) => !!post.data.title && !post.id.includes("examples/") && !post.data.draft)
    .sort((a, b) => {
      const aDate = a.data.created ?? a.data.date;
      const bDate = b.data.created ?? b.data.date;
      return (bDate?.getTime?.() ?? 0) - (aDate?.getTime?.() ?? 0);
    });
}

// Category lists start newest-first. Stable sorting keeps that order for ties.
export function sortCategoryPosts(posts: Post[]): Post[] {
  posts.sort((a, b) => (a.data.order ?? Infinity) - (b.data.order ?? Infinity));

  const groups = new Map<string | Post, Post[]>();
  for (const post of posts) {
    const key = post.data.series ?? post;
    const group = groups.get(key);
    if (group) group.push(post);
    else groups.set(key, [post]);
  }
  return [...groups.values()].flat();
}

export function getPostCategories(posts: Post[]): string[] {
  return [...new Set(posts.flatMap((post) => post.data.categories.map((category) => category.split("|")[0].trim())))].sort();
}
