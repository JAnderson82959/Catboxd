/** The login is only ever read on the server, so scripts on a page cannot see it. */
export const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production" };
