import { eq } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import { getDb } from '../client';
import type { IPost } from '../models/post-model';
import { posts } from '../schema';

function mapPost(post: typeof posts.$inferSelect): IPost {
    return {
        id: post.id,
        title: post.title,
        content: post.content,
        author: post.authorId,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
    };
}

export async function findPostByTitle(title: string) {
    const db = await getDb();
    const [post] = await db.select().from(posts).where(eq(posts.title, title)).limit(1);
    return post ? mapPost(post) : null;
}

export async function findPosts() {
    const db = await getDb();
    const rows = await db.select().from(posts);
    return rows.map(mapPost);
}

export async function findPostById(id: string) {
    const db = await getDb();
    const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
    return post ? mapPost(post) : null;
}

export async function createNewPost(title: string, content: string, authorId: string) {
    const db = await getDb();
    const [post] = await db
        .insert(posts)
        .values({ id: uuidv7(), title, content, authorId })
        .returning();

    return mapPost(post);
}

export async function updatePostById(id: string, title: string, content: string) {
    const db = await getDb();
    const [post] = await db
        .update(posts)
        .set({ title, content, updatedAt: new Date() })
        .where(eq(posts.id, id))
        .returning();

    return post ? mapPost(post) : null;
}

export async function deletePostById(id: string) {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.id, id));
}

export async function deletePostsByAuthorId(authorId: string) {
    const db = await getDb();
    await db.delete(posts).where(eq(posts.authorId, authorId));
}
