import mongoose, {
    Schema,
    type CallbackWithoutResultAndOptionalError,
    type Document,
    type Query,
} from 'mongoose';
import { HOBBY_FREQUENCY_MIN_PER_WEEK } from '../../constants-types/field-limits';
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
            min: HOBBY_FREQUENCY_MIN_PER_WEEK,
        },
    },
    { _id: false },
);

export interface IUser extends Document {
    name: string;
    email: string;
    passwordHash: string;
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
        passwordHash: {
            type: String,
            required: true,
            select: false,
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
                delete ret.passwordHash;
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
