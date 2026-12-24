import { handleRequest } from '@/server/http';

// Every /api/... request goes to one handler; see src/server/routes.ts for the routes.
export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
