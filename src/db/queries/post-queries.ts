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

export function updatePostById(id: string, title: string, content: string) {
    return Post.findByIdAndUpdate(id, { title, content }, { new: true });
}

export function deletePostById(id: string) {
    return Post.findByIdAndDelete(id);
}

export function deletePostsByAuthorId(authorId: string) {
    return Post.deleteMany({ author: authorId });
}
