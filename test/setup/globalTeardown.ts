import type { MongoMemoryServer } from 'mongodb-memory-server';

export = async function globalTeardown() {
    const instance: MongoMemoryServer | undefined = (global as any).__MONGOINSTANCE;
    if (instance) {
        await instance.stop();
    }
};
