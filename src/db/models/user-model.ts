import mongoose, { Document, Schema } from 'mongoose';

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
            transform: function (_doc, ret) {
                ret.id = ret._id;
                delete ret._id;
                delete ret.__v;
                return ret;
            },
        },
    },
);

userSchema.index({ name: 'text', email: 'text' });

export const User = mongoose.model<IUser>('User', userSchema);
