import type { Role } from "../../generated/prisma/client";

declare global {
    namespace Express {
        interface Request {
            user?: { id: number; nama: string; email: string; role: Role };
        }
    }
}

export {};