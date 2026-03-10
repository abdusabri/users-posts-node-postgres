import { Post } from '../models/post-model';

export function findPostByTitle(title: string) {
    return Post.findOne({ title });
}

export function findPosts() {
    return Post.find();
}

export function findPostById(id: string) {
    return Post.findById(id);
}

export function createNewPost(title: string, content: string, authorId: string) {
    return Post.create({ title, content, author: authorId });
}
