import mongoose, {
    Schema,
    type CallbackWithoutResultAndOptionalError,
    type Document,
    type Query,
} from 'mongoose';
import type { IPost } from './post-model';

export interface IHobby {
    name: string;
    frequencyPerWeek: number;
}

export const HobbySchema = new Schema<IHobby>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        frequencyPerWeek: {
            type: Number,
            required: true,
            min: 1,
        },
    },
    { _id: false },
);

export interface IUser extends Document {
    name: string;
    email: string;
    favoriteFoods?: string[];
    hobbies?: IHobby[];
    posts?: IPost[];
}

const userSchema = new Schema<IUser>(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            index: true,
        },
        favoriteFoods: {
            type: [String],
            required: false,
        },
        hobbies: {
            type: [HobbySchema],
            required: false,
        },
    },
    {
        timestamps: true,
        toJSON: {
            virtuals: true,
            transform: function (_doc, ret) {
                ret.id = ret._id;
                delete ret._id;
                delete ret.__v;
                return ret;
            },
        },
        toObject: { virtuals: true },
    },
);

userSchema.index({ name: 'text', email: 'text' });
userSchema.virtual('posts', {
    ref: 'Post',
    localField: '_id',
    foreignField: 'author',
});

function autoPopulatePosts(
    this: Query<unknown, IUser>,
    next: CallbackWithoutResultAndOptionalError,
) {
    this.populate('posts');
    next();
}

userSchema.pre('find', autoPopulatePosts);
userSchema.pre('findOne', autoPopulatePosts);

export const User = mongoose.model<IUser>('User', userSchema);
