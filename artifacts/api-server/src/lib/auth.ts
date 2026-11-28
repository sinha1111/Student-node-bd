import jwt from "jsonwebtoken";

const SECRET = process.env["SESSION_SECRET"];

if (!SECRET || SECRET.length < 32) {
  throw new Error("SESSION_SECRET must be configured with at least 32 characters");
}
const signingSecret: string = SECRET;

export interface JwtPayload {
  id:    number;
  email: string;
  role:  string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, signingSecret, { expiresIn: "30d" });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, signingSecret) as unknown as JwtPayload;
}
