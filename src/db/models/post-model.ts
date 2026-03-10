import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IPost extends Document {
    title: string;
    content: string;
    author: Types.ObjectId;
}

const postSchema = new Schema<IPost>(
    {
        title: {
            type: String,
            required: true,
            unique: true,
        },
        content: {
            type: String,
            required: true,
        },
        author: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: function (_doc, ret) {
                ret.id = ret._id;
                delete ret._id;
                delete ret.__v;
                return ret;
            },
        },
    },
);

export const Post = mongoose.model<IPost>('Post', postSchema);
