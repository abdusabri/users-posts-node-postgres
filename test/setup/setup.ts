import mongoose from 'mongoose';

function getWorkerMongoUri(uri: string) {
    const workerId = process.env.JEST_WORKER_ID ?? '1';
    const parsedUri = new URL(uri);
    parsedUri.pathname = `/test-worker-${workerId}`;
    return parsedUri.toString();
}

beforeAll(async () => {
    const uri = process.env.MONGO_URI;
    if (!uri) throw new Error('MONGO_URI not set');
    await mongoose.connect(getWorkerMongoUri(uri));
});

beforeEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
    await mongoose.disconnect();
});
