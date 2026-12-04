import { MongoMemoryServer } from 'mongodb-memory-server-core';

export function startLocalMongo(dbPath) {
  process.env.MONGOMS_DOWNLOAD_IGNORE_MISSING_HEADER ??= 'true';
  const args = ['--setParameter', 'diagnosticDataCollectionEnabled=false', '--wiredTigerCacheSizeGB', '0.25'];
  if (process.platform !== 'win32') args.unshift('--nounixsocket');
  return MongoMemoryServer.create({
    binary: { version: process.platform === 'linux' && process.arch === 'x64' ? '7.0.31' : '8.2.6' },
    instance: {
      dbPath, storageEngine: 'wiredTiger',
      args,
    },
  });
}
