// Syncs the Prisma schema into the test database (run once after schema changes).
const { execSync } = require('child_process');
const { TEST_DATABASE_URL } = require('./test-env');

execSync('npx prisma db push --skip-generate --accept-data-loss', {
  stdio: 'inherit',
  env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
});
