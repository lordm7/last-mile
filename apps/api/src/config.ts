export interface AppConfig {
  databaseUrl: string;
  redisUrl: string;
  jwtSecret: string;
  publicWebUrl: string;
  notifier: 'console' | 'twilio';
  callPromptDelayMs: number;
  addressFixWindowMs: number;
  twilio: { sid: string; token: string; whatsappFrom: string; smsFrom: string };
}

export const APP_CONFIG = Symbol('APP_CONFIG');

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key];
  if (!value) throw new Error(`Missing required env var ${key}`);
  return value;
}

function positiveInt(env: NodeJS.ProcessEnv, key: string, fallback: number): number {
  const raw = env[key];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${key} must be a positive integer`);
  return n;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const notifier = env.NOTIFIER ?? 'console';
  if (notifier !== 'console' && notifier !== 'twilio') {
    throw new Error('NOTIFIER must be "console" or "twilio"');
  }
  return {
    databaseUrl: required(env, 'DATABASE_URL'),
    redisUrl: env.REDIS_URL ?? 'redis://localhost:6379',
    jwtSecret: required(env, 'JWT_SECRET'),
    publicWebUrl: (env.PUBLIC_WEB_URL ?? 'http://localhost:3001').replace(/\/$/, ''),
    notifier,
    callPromptDelayMs: positiveInt(env, 'CALL_PROMPT_DELAY_MS', 180000),
    addressFixWindowMs: positiveInt(env, 'ADDRESS_FIX_WINDOW_MS', 900000),
    twilio: {
      sid: env.TWILIO_ACCOUNT_SID ?? '',
      token: env.TWILIO_AUTH_TOKEN ?? '',
      whatsappFrom: env.TWILIO_WHATSAPP_FROM ?? '',
      smsFrom: env.TWILIO_SMS_FROM ?? '',
    },
  };
}
