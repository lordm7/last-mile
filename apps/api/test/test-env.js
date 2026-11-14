// Loaded by Jest before every test file: points tests at the isolated test database.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://delivery:delivery@localhost:5432/delivery_test';

process.env.DATABASE_URL = TEST_DATABASE_URL;
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
process.env.JWT_SECRET = 'test-secret';
process.env.NOTIFIER = 'console';
process.env.PUBLIC_WEB_URL = 'http://web.test';

module.exports = { TEST_DATABASE_URL };
