import { eq } from 'drizzle-orm';
import { getDb } from '../client';
import type { IPost } from '../../constants-types';
import { posts } from '../schema';

const postSelection = {
    id: posts.id,
    title: posts.title,
    content: posts.content,
    author: posts.authorId,
    createdAt: posts.createdAt,
    updatedAt: posts.updatedAt,
};

export async function findPostByTitle(title: string): Promise<IPost | null> {
    const db = await getDb();
    const [post] = await db
        .select(postSelection)
        .from(posts)
        .where(eq(posts.title, title))
        .limit(1);
    return post ?? null;
}

export async function findPosts(): Promise<IPost[]> {
    const db = await getDb();
    return db.select(postSelection).from(posts);
}

export async function findPostById(id: string): Promise<IPost | null> {
    const db = await getDb();
    const [post] = await db.select(postSelection).from(posts).where(eq(posts.id, id)).limit(1);
    return post ?? null;
}

export async function createNewPost(
    title: string,
    content: string,
    authorId: string,
): Promise<IPost> {
    const db = await getDb();
    const [post] = await db
        .insert(posts)
        .values({ title, content, authorId })
        .returning(postSelection);

    return post;
}

export async function updatePostById(
    id: string,
    title: string,
    content: string,
): Promise<IPost | null> {
    const db = await getDb();
    const [post] = await db
        .update(posts)
        .set({ title, content, updatedAt: new Date() })
        .where(eq(posts.id, id))
        .returning(postSelection);

    return post ?? null;
}

export async function deletePostById(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.id, id));
}

export async function deletePostsByAuthorId(authorId: string): Promise<void> {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.authorId, authorId));
}
