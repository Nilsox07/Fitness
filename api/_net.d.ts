export function isPrivateIp(ip: string): boolean
export function safeUrl(raw: unknown): URL | null
export function safeFetch(raw: unknown, init?: RequestInit, maxRedirects?: number): Promise<Response | null>
