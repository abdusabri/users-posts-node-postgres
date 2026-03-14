import { eq } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import { getDb } from '../client';
import type { IPost } from '../models/post-model';
import { posts, type PostRow } from '../schema';

function mapPost(post: PostRow): IPost {
    return {
        id: post.id,
        title: post.title,
        content: post.content,
        author: post.authorId,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
    };
}

export async function findPostByTitle(title: string): Promise<IPost | null> {
    const db = await getDb();
    const [post] = await db.select().from(posts).where(eq(posts.title, title)).limit(1);
    return post ? mapPost(post) : null;
}

export async function findPosts(): Promise<IPost[]> {
    const db = await getDb();
    const rows = await db.select().from(posts);
    return rows.map(mapPost);
}

export async function findPostById(id: string): Promise<IPost | null> {
    const db = await getDb();
    const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
    return post ? mapPost(post) : null;
}

export async function createNewPost(
    title: string,
    content: string,
    authorId: string,
): Promise<IPost> {
    const db = await getDb();
    const [post] = await db
        .insert(posts)
        .values({ id: uuidv7(), title, content, authorId })
        .returning();

    return mapPost(post);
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
        .returning();

    return post ? mapPost(post) : null;
}

export async function deletePostById(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.id, id));
}

export async function deletePostsByAuthorId(authorId: string): Promise<void> {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.authorId, authorId));
}
